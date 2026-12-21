import {describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {connectorManifest,scopedCredentialResolver,type ProviderConfig,type ProviderTransport} from "@/lib/connectors/contracts";
import {collectProviderSnapshot} from "@/lib/connectors/providers";
import {CONNECTOR_MANIFESTS,type ConnectorId} from "@/lib/connectors/catalogue";
const fixtures=JSON.parse(readFileSync(new URL("./fixtures/connector-providers.json",import.meta.url),"utf8"));
const config=(provider:ConnectorId):ProviderConfig=>({workspaceId:"00000000-0000-4000-8000-000000000001",connectionId:"00000000-0000-4000-8000-000000000002",credentialRef:"PROVIDER_READER",provider,expectedTenant:provider==="quickbooks"?"123456":"tenant-fixture",approvedUserIds:provider==="google_workspace"?["user-fixture"]:[],approvedScopes:[...connectorManifest(provider).requiredScopes]});
const credential=(c:ProviderConfig)=>({accessToken:"synthetic-connector-credential",expiresAt:new Date(Date.now()+60000).toISOString(),grantedScopes:[...c.approvedScopes]});
function fixtureTransport(provider:ConnectorId):ProviderTransport{
 return async(input,init)=>{
  const url=new URL(String(input));expect(init?.method).toBe("GET");expect(init?.redirect).toBe("error");expect(new Headers(init?.headers).get("authorization")).toBe("Bearer synthetic-connector-credential");expect(init?.signal).toBeDefined();
  const data=provider==="microsoft365"?(url.pathname.endsWith("organization")?fixtures.microsoft365.organization:fixtures.microsoft365.servicePrincipals)
   :provider==="google_workspace"?(url.pathname.endsWith("my_customer")?fixtures.google_workspace.customer:fixtures.google_workspace.tokens):fixtures[provider];
  return Response.json(data);
 };
}
describe("versioned connector contracts and bounded provider observations",()=>{
 it("publishes unique versioned capability and route bindings without claiming installed enforcement",()=>{
  expect(new Set(CONNECTOR_MANIFESTS.map(m=>m.id)).size).toBe(7);
  for(const entry of CONNECTOR_MANIFESTS){const m=connectorManifest(entry.id);expect(m.manifestDigest).toMatch(/^[a-f0-9]{64}$/);expect(m.routesDigest).toMatch(/^[a-f0-9]{64}$/);expect(m.verification).toBe("local_fixture_only");}
  expect(connectorManifest("quickbooks").capabilities).not.toContain("execution_contract3");
 });
 it("binds credential references to workspace and connection, with no guessed-reference fallback",async()=>{
  const c=config("microsoft365"),resolve=scopedCredentialResolver([{...c,credential:credential(c)}]),transport=vi.fn(fixtureTransport(c.provider));
  for(const foreign of [{...c,workspaceId:"foreign-workspace"},{...c,connectionId:"foreign-connection"},{...c,credentialRef:"GUESSED_REFERENCE"}])expect((await collectProviderSnapshot(foreign,resolve,transport)).status).toBe("credential_unavailable");
  expect(transport).not.toHaveBeenCalled();const copy=await resolve(c);copy!.grantedScopes.push("unapproved");expect((await resolve(c))!.grantedScopes).toEqual(c.approvedScopes);
 });
 for(const provider of ["microsoft365","google_workspace","quickbooks","salesforce"] as const)it(`performs only documented bounded ${provider} reads against synthetic transport`,async()=>{
  const c=config(provider),result=await collectProviderSnapshot(c,async()=>credential(c),fixtureTransport(provider));
  expect(result).toMatchObject({status:"observed",provider,providerTenant:c.expectedTenant,complete:true,mode:"monitor_only",providerRevocation:"unverified"});
  expect(result.candidates).toHaveLength(provider==="microsoft365"||provider==="google_workspace"?1:0);
  expect(JSON.stringify(result)).not.toContain("synthetic-connector-credential");expect(JSON.stringify(result)).not.toContain("discarded@example.invalid");
 });
 it("rejects scope expansion and expired credentials before provider access",async()=>{
  const c=config("microsoft365"),transport=vi.fn(fixtureTransport(c.provider));
  expect((await collectProviderSnapshot(c,async()=>({...credential(c),grantedScopes:[...c.approvedScopes,"Directory.ReadWrite.All"]}),transport)).status).toBe("permission_drift");
  expect((await collectProviderSnapshot(c,async()=>({...credential(c),expiresAt:new Date(Date.now()-1000).toISOString()}),transport)).status).toBe("credential_expired");expect(transport).not.toHaveBeenCalled();
 });
 it("rejects a provider tenant mismatch before enumerating workloads",async()=>{
  const c=config("microsoft365"),transport=vi.fn(async()=>Response.json({value:[{id:"foreign-tenant"}]}));expect((await collectProviderSnapshot(c,async()=>credential(c),transport)).status).toBe("tenant_mismatch");expect(transport).toHaveBeenCalledTimes(1);
 });
 it("discards partial candidates when a hostile pagination link attempts credential exfiltration",async()=>{
  const c=config("microsoft365"),calls:string[]=[];
  const result=await collectProviderSnapshot(c,async()=>credential(c),async(input)=>{const url=String(input);calls.push(url);return Response.json(url.includes("organization")?fixtures.microsoft365.organization:{...fixtures.microsoft365.servicePrincipals,"@odata.nextLink":"https://attacker.invalid/collect"});});
  expect(result).toMatchObject({status:"invalid_response",candidates:[],complete:false});expect(calls).toHaveLength(2);expect(calls.every(url=>url.startsWith("https://graph.microsoft.com/"))).toBe(true);
 });
 it("bounds valid pagination and reports incomplete inventory without declaring missing workloads",async()=>{
  const c=config("microsoft365");let pages=0;const result=await collectProviderSnapshot(c,async()=>credential(c),async(input)=>Response.json(String(input).includes("organization")?fixtures.microsoft365.organization:{value:[{id:`workload-${++pages}`,displayName:"Synthetic workload",accountEnabled:true}],"@odata.nextLink":`https://graph.microsoft.com/v1.0/servicePrincipals?$skiptoken=${pages}`}));
  expect(result.status).toBe("observed");expect(result.complete).toBe(false);expect(pages).toBe(5);expect(result.candidates).toHaveLength(5);
 });
 it("refuses duplicate candidates, cross-user token rows, oversized payloads and secret-shaped metadata",async()=>{
  const m=config("microsoft365"),g=config("google_workspace");
  const graph=async(data:unknown)=>collectProviderSnapshot(m,async()=>credential(m),async(input)=>Response.json(String(input).includes("organization")?fixtures.microsoft365.organization:data));
  expect((await graph({value:[...fixtures.microsoft365.servicePrincipals.value,...fixtures.microsoft365.servicePrincipals.value]})).status).toBe("invalid_response");
  expect((await graph({value:[{id:"workload",displayName:"Bearer deliberately-rejected-value"}]})).status).toBe("invalid_response");
  expect((await graph({padding:"x".repeat(262145)})).status).toBe("invalid_response");
  const result=await collectProviderSnapshot(g,async()=>credential(g),async(input)=>Response.json(String(input).includes("my_customer")?fixtures.google_workspace.customer:{items:[{...fixtures.google_workspace.tokens.items[0],userKey:"unapproved-user"}]}));expect(result.status).toBe("invalid_response");
 });
 it("returns a sanitized explicit failure when provider transport rejects",async()=>{
  const c=config("salesforce"),result=await collectProviderSnapshot(c,async()=>credential(c),async()=>{throw new Error("Bearer provider-private-value https://private.invalid");});expect(result.status).toBe("provider_unavailable");expect(JSON.stringify(result)).not.toContain("provider-private-value");
 });
});
