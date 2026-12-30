import {afterEach,describe,expect,it,vi} from "vitest";
import {collectProviderSnapshot} from "@/lib/connectors/providers";
import {connectorManifest,type ProviderConfig,type ProviderTransport} from "@/lib/connectors/contracts";

const tenant="07100000-0000-4000-8000-000000000001",principal="07100000-0000-4000-8000-000000000002",resource="07100000-0000-4000-8000-000000000003",role="07100000-0000-4000-8000-000000000004",other="07100000-0000-4000-8000-000000000005";
const until=()=>new Date(Date.now()+60000).toISOString();
const config=(delegated=false):ProviderConfig=>({workspaceId:tenant,connectionId:other,provider:"microsoft365",expectedTenant:tenant,credentialRef:"SYNTHETIC_M365_READ",approvedScopes:[...connectorManifest("microsoft365").requiredScopes,...(delegated?["Directory.Read.All"]:[])],approvedUserIds:[],installationRevision:2,permissionInventory:{servicePrincipalIds:[principal],includeDelegatedGrants:delegated,approvedUntil:until(),installationRevision:2}});
const credential=(c:ProviderConfig)=>({accessToken:"synthetic-private-read-credential",grantedScopes:[...c.approvedScopes],expiresAt:until()});
const assignment={id:"assignment-fixture",principalId:principal,principalType:"ServicePrincipal",resourceId:resource,appRoleId:role};
const delegatedGrant={id:"grant-fixture",clientId:principal,resourceId:resource,consentType:"AllPrincipals",principalId:null,scope:"Mail.Read User.Read"};
function transport(overrides:Record<string,unknown>={},calls:string[]=[]):ProviderTransport{
 return async(input,init)=>{
  const u=new URL(String(input));calls.push(u.href);expect(init?.method).toBe("GET");expect(init?.redirect).toBe("error");expect(init?.signal).toBeDefined();
  if(u.pathname==="/v1.0/organization")return Response.json(overrides.organization??{value:[{id:tenant}]});
  if(u.pathname==="/v1.0/servicePrincipals")return Response.json({value:[{id:principal,displayName:"Synthetic workload",accountEnabled:true},{id:other,displayName:"Unselected candidate",accountEnabled:true}]});
  if(u.pathname.endsWith("appRoleAssignments"))return Response.json(overrides.application??{value:[assignment]});
  if(u.pathname.endsWith("oauth2PermissionGrants"))return Response.json(overrides.delegated??{value:[delegatedGrant]});
  throw new Error("Unexpected synthetic URL");
 };
}
afterEach(()=>vi.useRealTimers());
describe("B55 explicit Microsoft permission candidate inventory; synthetic Graph transport",()=>{
 it("keeps default inventory backward compatible with no permission endpoint calls or grant-completeness claim",async()=>{
  const c=config(true);delete c.permissionInventory;const calls:string[]=[];
  const result=await collectProviderSnapshot(c,async()=>credential(c),transport({},calls));
  expect(result).toMatchObject({status:"observed",complete:true,mode:"monitor_only",providerRevocation:"unverified"});expect(calls).toHaveLength(2);expect(result.permissionInventory).toBeUndefined();expect(result.candidates.every(candidate=>candidate.declaredPermissions.length===0)).toBe(true);
 });
 it("reads only approved application-role targets and emits opaque permission evidence without directory-scope expansion",async()=>{
  const c=config(),calls:string[]=[];const result=await collectProviderSnapshot(c,async()=>credential(c),transport({},calls));
  expect(calls).toHaveLength(3);expect(calls[2]).toContain(`/servicePrincipals/${principal}/appRoleAssignments`);
  expect(result.permissionInventory).toMatchObject({coverage:"complete_for_approved_targets",servicePrincipalIds:[principal],includeDelegatedGrants:false,installationRevision:2});
  expect(result.candidates[0]!.declaredPermissions).toEqual([`application:${resource}:${role}`]);expect(result.candidates[1]!.declaredPermissions).toEqual([]);
  expect(JSON.stringify(result)).not.toContain("synthetic-private-read-credential");expect(result.grantedScopes).not.toContain("Directory.Read.All");
 });
 it("reads separately approved delegated grants with exact client binding and discards user identifiers",async()=>{
  const c=config(true),result=await collectProviderSnapshot(c,async()=>credential(c),transport({delegated:{value:[{...delegatedGrant,consentType:"Principal",principalId:other}]}}));
  expect(result.status).toBe("observed");expect(result.candidates[0]!.declaredPermissions).toEqual([`application:${resource}:${role}`,`delegated:${resource}:Mail.Read`,`delegated:${resource}:User.Read`]);expect(JSON.stringify(result.candidates[0])).not.toContain(other);
 });
 it("rejects missing approval, stale revision, expired opt-in and extra credential scopes before HTTP",async()=>{
  for(const edit of [(c:ProviderConfig)=>{c.approvedScopes=c.approvedScopes.filter(s=>s!=="Directory.Read.All");},(c:ProviderConfig)=>{c.installationRevision=3;},(c:ProviderConfig)=>{c.permissionInventory!.approvedUntil=new Date(Date.now()-1).toISOString();}]){
   const c=config(true);edit(c);const http=vi.fn(transport());expect((await collectProviderSnapshot(c,async()=>credential(c),http)).status).toBe("permission_drift");expect(http).not.toHaveBeenCalled();
  }
  const c=config(),http=vi.fn(transport());expect((await collectProviderSnapshot(c,async()=>({...credential(c),grantedScopes:[...c.approvedScopes,"Directory.ReadWrite.All"]}),http)).status).toBe("permission_drift");expect(http).not.toHaveBeenCalled();
 });
 it("verifies the expected organization before any permission reads",async()=>{
  const c=config(true),calls:string[]=[];expect((await collectProviderSnapshot(c,async()=>credential(c),transport({organization:{value:[{id:other}]}},calls))).status).toBe("tenant_mismatch");expect(calls).toHaveLength(1);
 });
 it("rejects wrong-principal grants and malformed resource/scope metadata without publishing partial candidates",async()=>{
  for(const overrides of [{application:{value:[{...assignment,principalId:other}]}},{application:{value:[{...assignment,resourceId:"foreign/not-a-guid"}]}},{delegated:{value:[{...delegatedGrant,clientId:other}]}},{delegated:{value:[{...delegatedGrant,scope:"Mail.Read\nBearer private-value"}]}},{delegated:{value:[{...delegatedGrant,consentType:"AllPrincipals",principalId:other}]}}]){
   const c=config(true),result=await collectProviderSnapshot(c,async()=>credential(c),transport(overrides));expect(result).toMatchObject({status:"invalid_response",candidates:[],complete:false});expect(result.permissionInventory).toBeUndefined();
  }
 });
 it("bounds pagination to the same approved endpoint and rejects foreign, repeated, expanded and incomplete links",async()=>{
  const c=config(),path=`https://graph.microsoft.com/v1.0/servicePrincipals/${principal}/appRoleAssignments`;
  for(const next of ["https://attacker.invalid/collect",`https://graph.microsoft.com/v1.0/servicePrincipals/${other}/appRoleAssignments`,`${path}?$expand=resource`,`${path}?$skiptoken=page2`]){
   const calls:string[]=[];const result=await collectProviderSnapshot(c,async()=>credential(c),transport({application:{value:[assignment],"@odata.nextLink":next}},calls));expect(result.status).toBe("invalid_response");expect(result.candidates).toEqual([]);expect(calls.every(url=>url.startsWith("https://graph.microsoft.com/"))).toBe(true);
  }
  let page=0;const normal=transport();const result=await collectProviderSnapshot(c,async()=>credential(c),async(input,init)=>String(input).includes("appRoleAssignments")?Response.json(++page===1?{value:[assignment],"@odata.nextLink":`${path}?$skiptoken=page2`}:{value:[{...assignment,id:"second-assignment",appRoleId:other}]}):normal(input,init));
  expect(result.permissionInventory?.coverage).toBe("complete_for_approved_targets");expect(result.candidates[0]!.declaredPermissions).toHaveLength(2);
 });
 it("does not convert a delegated 403 or a partial service-principal inventory into empty/complete permission proof",async()=>{
  const c=config(true),normal=transport();const denied=await collectProviderSnapshot(c,async()=>credential(c),async(input,init)=>String(input).includes("oauth2PermissionGrants")?new Response(null,{status:403}):normal(input,init));
  expect(denied).toMatchObject({status:"provider_unavailable",candidates:[],complete:false});expect(denied.permissionInventory).toBeUndefined();
  c.permissionInventory!.servicePrincipalIds=[role];const missing=await collectProviderSnapshot(c,async()=>credential(c),normal);expect(missing).toMatchObject({status:"invalid_response",candidates:[]});
 });
 it("rejects oversized bodies and excessive permission collections",async()=>{
  const c=config(),normal=transport();const result=await collectProviderSnapshot(c,async()=>credential(c),async(input,init)=>String(input).includes("appRoleAssignments")?Response.json({padding:"x".repeat(262145)}):normal(input,init));expect(result.status).toBe("invalid_response");expect(result.candidates).toEqual([]);
  const excessive=await collectProviderSnapshot(c,async()=>credential(c),transport({application:{value:Array.from({length:101},(_,i)=>({...assignment,id:`assignment-${i}`}))}}));expect(excessive.status).toBe("invalid_response");
 });
 it("fails closed when the option or credential expires before the final provider response",async()=>{
  vi.useFakeTimers();const c=config(true),normal=transport();c.permissionInventory!.approvedUntil=new Date(Date.now()+1000).toISOString();const response=await collectProviderSnapshot(c,async()=>credential(c),async(input,init)=>{const result=await normal(input,init);if(String(input).includes("oauth2PermissionGrants"))vi.setSystemTime(Date.now()+2000);return result;});expect(response).toMatchObject({status:"permission_drift",candidates:[]});expect(response.permissionInventory).toBeUndefined();
 });
 it("bounds a permission transport that ignores abort without issuing later requests",async()=>{
  vi.useFakeTimers();const c=config(true),normal=transport(),calls:string[]=[];
  const pending=collectProviderSnapshot(c,async()=>credential(c),async(input,init)=>{calls.push(String(input));return String(input).includes("appRoleAssignments")?new Promise<Response>(()=>{}):normal(input,init);});
  await vi.advanceTimersByTimeAsync(8001);const result=await pending;expect(result).toMatchObject({status:"provider_unavailable",candidates:[],complete:false});expect(calls).toHaveLength(3);expect(result.permissionInventory).toBeUndefined();
 });
});
