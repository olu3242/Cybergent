import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {connectorManifest,type ProviderConfig,type ProviderTransport} from "@/lib/connectors/contracts";
import {connectorSyncHandler} from "@/lib/connectors/workflow";

const INSTALLER="07200000-0000-4000-8000-000000000001",OWNER="07200000-0000-4000-8000-000000000002",FOREIGN="07200000-0000-4000-8000-000000000003",PRINCIPAL="07200000-0000-4000-8000-000000000004",RESOURCE="07200000-0000-4000-8000-000000000005",ROLE="07200000-0000-4000-8000-000000000006";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,conn:string,agent:string;
const scopes=[...connectorManifest("microsoft365").requiredScopes,"Directory.Read.All"],until=()=>new Date(Date.now()+3600000).toISOString();
const permissionUntil=()=>new Date(Date.now()+1800000).toISOString();
async function user(fn:string,args:unknown[],actor=OWNER,mfa=true){return(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;}
async function rpc(fn:string,params:Record<string,unknown>={}){
 const names=Object.keys(params),values=Object.values(params).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v),expr=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
 try{return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}catch(e){return{data:null,error:{message:(e as Error).message}};}
}
const service={rpc};
async function installation(){return h.one("select * from public.connector_installations where connection_id=$1",[conn]);}
async function configure(){return user("configure_connector_installation",[ws,conn,"microsoft365","SYNTHETIC_M365_READ",ws,scopes,until(),300,[]],INSTALLER);}
function source():{transport:ProviderTransport;calls:string[]}{
 const calls:string[]=[];return {calls,transport:async(input,init)=>{
  const u=new URL(String(input));calls.push(u.pathname);expect(init?.method).toBe("GET");
  return Response.json(u.pathname.endsWith("organization")?{value:[{id:ws}]}:u.pathname.endsWith("servicePrincipals")?{value:[{id:PRINCIPAL,displayName:"Synthetic permission workload",accountEnabled:true}]}:u.pathname.endsWith("appRoleAssignments")?{value:[{id:"fixture-assignment",principalId:PRINCIPAL,principalType:"ServicePrincipal",resourceId:RESOURCE,appRoleId:ROLE}]}:{value:[{id:"fixture-delegation",clientId:PRINCIPAL,resourceId:RESOURCE,consentType:"AllPrincipals",principalId:null,scope:"Mail.Read"}]});
 }};
}
async function claim(){
 const claimed=await rpc("claim_workflow_steps",{p_limit:100});expect(claimed.error).toBeNull();
 let row;
 for(const candidate of claimed.data.filter((r:{definition_key:string;workspace_id:string})=>r.definition_key==="connector_sync"&&r.workspace_id===ws)){
  const run=await h.one("select context->>'revision' revision from public.workflow_runs where id=$1",[candidate.run_id]);
  if(run.revision===String((await installation()).revision))row=candidate;
  else expect((await rpc("connector_sync_context",{p_step:candidate.step_id,p_lease:candidate.lease_token})).data).toMatchObject({completed:true,skipped:true});
 }
 expect(row).toBeDefined();
 return {stepId:row.step_id,lease:row.lease_token,runId:row.run_id,workspaceId:ws,definitionKey:"connector_sync",stepKey:"sync",attempt:row.attempt};
}
function handler(transport:ProviderTransport){return connectorSyncHandler(async(binding)=>{
 expect(binding).toEqual({workspaceId:ws,connectionId:conn,credentialRef:"SYNTHETIC_M365_READ"});return {accessToken:"synthetic-m365-private-value",expiresAt:until(),grantedScopes:scopes};
},transport);}
async function observe(){const fixture=source();await handler(fixture.transport)(service,await claim());return fixture.calls;}
async function approve(delegated=true){const i=await installation();return user("configure_microsoft365_permission_inventory",[ws,conn,i.revision,[PRINCIPAL],delegated,permissionUntil()]);}
async function prepare(){await configure();await observe();return installation();}

beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'installer@example.invalid',clock_timestamp()),($2,'owner@example.invalid',clock_timestamp()),($3,'foreign@example.invalid',clock_timestamp())",[INSTALLER,OWNER,FOREIGN]);
 await h.db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified'),($2,'verified'),($3,'verified')",[INSTALLER,OWNER,FOREIGN]);
 ws=await user("create_workspace",["m365-permissions-fixture","Synthetic Microsoft permission fixture"]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'integration_admin')",[ws,INSTALLER]);
 conn=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic Microsoft source",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 agent=(await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"M365-CANDIDATE",name:"Synthetic mapped workload",owner:"Synthetic operations",runtime_binding:"synthetic-m365/v1",connection_id:conn})])).id;
},60000);
afterAll(async()=>h?.db.close());
describe("B55 current owner permission discovery through existing PostgreSQL connector lease; no live Graph",()=>{
 it("defaults off and requires exact current observed targets, owner authority, MFA and explicitly approved directory scope",async()=>{
  await configure();const i=await installation();expect(i.permission_inventory).toBeNull();
  await expect(user("configure_microsoft365_permission_inventory",[ws,conn,i.revision,[PRINCIPAL],true,permissionUntil()])).rejects.toThrow(/observed service principals/);
  expect(await observe()).toHaveLength(2);
  for(const [actor,mfa] of [[INSTALLER,true],[FOREIGN,true],[OWNER,false]] as const)await expect(user("configure_microsoft365_permission_inventory",[ws,conn,i.revision,[PRINCIPAL],true,permissionUntil()],actor,mfa)).rejects.toThrow(/requires one|multifactor/);
  await expect(user("configure_microsoft365_permission_inventory",[ws,conn,Number(i.revision)+1,[PRINCIPAL],true,permissionUntil()])).rejects.toThrow(/revision/);
  await h.db.query("update public.connector_installations set approved_scopes=$2 where connection_id=$1",[conn,[...connectorManifest("microsoft365").requiredScopes]]);
  await expect(approve()).rejects.toThrow(/directory scope/);
  await h.db.query("update public.connector_installations set approved_scopes=$2 where connection_id=$1",[conn,scopes]);
 });
 it("persists exact optional read receipts and permission drift without creating identities or granting business authority",async()=>{
  await user("link_connector_candidate",[ws,conn,PRINCIPAL,agent]);const count=(await h.one("select count(*)::int n from public.agents where workspace_id=$1",[ws])).n;
  const configured=await approve();expect(configured).toMatchObject({authorized_by:INSTALLER,permission_authorized_by:OWNER});expect(configured.permission_inventory.approvedUntil).toMatch(/Z$/);
  const calls=await observe();expect(calls).toHaveLength(4);
  const receipt=await h.one("select snapshot from public.connector_sync_receipts where connection_id=$1 order by recorded_at desc limit 1",[conn]);expect(receipt.snapshot.permissionInventory).toMatchObject({coverage:"complete_for_approved_targets",servicePrincipalIds:[PRINCIPAL],includeDelegatedGrants:true});expect(receipt.snapshot.providerRevocation).toBe("unverified");
  expect((await h.one("select declared_permissions from public.connector_candidates where connection_id=$1 and external_id=$2",[conn,PRINCIPAL])).declared_permissions).toEqual([`application:${RESOURCE}:${ROLE}`,`delegated:${RESOURCE}:Mail.Read`]);
  expect((await h.one("select count(*)::int n from public.agents where workspace_id=$1",[ws])).n).toBe(count);expect((await h.one("select evidence from public.security_findings where agent_id=$1 and kind='provider_permission_drift'",[agent])).evidence.current).toContain(`delegated:${RESOURCE}:Mail.Read`);
  expect((await user("connector_lifecycle_state",[ws])).can_configure_microsoft_permissions).toBe(true);expect((await user("connector_lifecycle_state",[ws],INSTALLER)).can_configure_microsoft_permissions).toBe(false);
  await expect(h.as(INSTALLER,()=>h.db.query("update public.connector_installations set permission_inventory=null where connection_id=$1",[conn]))).rejects.toThrow(/permission denied/);
 });
 it("fences claimed permission reads on reconfiguration and rejects forged stale optional receipts",async()=>{
  await prepare();await approve();const ctx=await claim(),fixture=source();const oldPolicy=(await installation()).permission_inventory;
  await configure();expect((await installation()).permission_inventory).toBeNull();expect(await handler(fixture.transport)(service,ctx)).toMatchObject({completed:true,output:{skipped:true}});expect(fixture.calls).toHaveLength(0);
  const current=await claim(),c:ProviderConfig={workspaceId:ws,connectionId:conn,provider:"microsoft365",expectedTenant:ws,credentialRef:"SYNTHETIC_M365_READ",approvedScopes:scopes,approvedUserIds:[]};
  const forged={status:"observed",observedAt:new Date().toISOString(),provider:c.provider,providerTenant:ws,grantedScopes:scopes,candidates:[],complete:true,mode:"monitor_only",providerRevocation:"unverified",permissionInventory:{coverage:"complete_for_approved_targets",servicePrincipalIds:[PRINCIPAL],includeDelegatedGrants:true,installationRevision:oldPolicy.installationRevision}};
  expect((await rpc("complete_connector_sync",{p_step:current.stepId,p_lease:current.lease,p_result:forged})).error?.message).toMatch(/Current exact permission inventory receipt/);
  await configure();await observe();
 });
 it("permanently invalidates a distinct permission owner after role removal/regrant, MFA removal/re-enrollment and account change",async()=>{
  for(const change of ["role","factor","account"]){
   await prepare();await approve();const before=Number((await installation()).revision);
   if(change==="role"){await h.db.query("update public.memberships set role='analyst' where workspace_id=$1 and user_id=$2",[ws,OWNER]);await h.db.query("update public.memberships set role='owner' where workspace_id=$1 and user_id=$2",[ws,OWNER]);}
   if(change==="factor"){await h.db.query("delete from auth.mfa_factors where user_id=$1",[OWNER]);await h.db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified')",[OWNER]);}
   if(change==="account"){await h.db.query("update auth.users set email='changed@example.invalid' where id=$1",[OWNER]);await h.db.query("update auth.users set email='owner@example.invalid' where id=$1",[OWNER]);}
   const after=await installation();expect(Number(after.revision)).toBeGreaterThan(before);expect(after.permission_inventory).toBeNull();expect(after.authorized_by).toBe(INSTALLER);
   await user("request_connector_sync",[ws,conn]);expect(await observe()).toHaveLength(2);
  }
 });
 it("refuses an observation when optional approval expires before atomic receipt completion and fences restored revisions",async()=>{
  await prepare();await approve();const ctx=await claim(),before=(await h.one("select count(*)::int n from public.connector_sync_receipts where connection_id=$1",[conn])).n;
  const delayed={rpc:async(fn:string,params:Record<string,unknown>)=>{
   if(fn==="complete_connector_sync")await h.db.query("update public.connector_installations set permission_inventory=jsonb_set(permission_inventory,'{approvedUntil}',to_jsonb('2000-01-01T00:00:00.000Z'::text)) where connection_id=$1",[conn]);
   return rpc(fn,params);
  }};
  await expect(handler(source().transport)(delayed,ctx)).rejects.toThrow(/observation unavailable/);
  expect((await h.one("select count(*)::int n from public.connector_sync_receipts where connection_id=$1",[conn])).n).toBe(before);
  await prepare();await approve();await h.db.query("update public.connector_installations set revision=revision+1,enabled=false,last_status='restore_reauthorization_required' where connection_id=$1",[conn]);
  expect((await installation()).permission_inventory).toBeNull();expect((await user("request_connector_sync",[ws,conn])).queued).toBe(false);
 });
});
