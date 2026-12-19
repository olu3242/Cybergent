import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {connectorManifest,scopedCredentialResolver,type ProviderConfig} from "@/lib/connectors/contracts";
import {connectorSyncHandler} from "@/lib/connectors/workflow";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
const runtime=vi.hoisted(()=>({admin:null as unknown}));
vi.mock("server-only",()=>({}));vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>runtime.admin}));
import {POST as tick} from "@/app/api/internal/reliability/route";
const OWNER="83400000-0000-4000-8000-000000000001",OTHER="83400000-0000-4000-8000-000000000002",ANALYST="83400000-0000-4000-8000-000000000003";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,other:string,conn:string,agent:string;
const scopes=[...connectorManifest("google_workspace").requiredScopes],until=()=>new Date(Date.now()+3600000).toISOString();
async function user(fn:string,args:unknown[],actor=OWNER,mfa=true){return(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;}
function args(){return [ws,conn,"google_workspace","GOOGLE_READER","tenant-fixture",`{${scopes.join(",")}}`,until(),300,"{user-fixture}"];}
async function rpc(fn:string,params:Record<string,unknown>={}){
 const names=Object.keys(params),values=Object.values(params).map(v=>Array.isArray(v)&&v.every(item=>typeof item==="string")?`{${v.join(",")}}`:v!==null&&typeof v==="object"?JSON.stringify(v):v),expr=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
 try{return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}catch(e){return{data:null,error:{message:(e as Error).message}};}
}
const service={rpc};
function handler(permissions=["read-fixture"],extra=false){
 const config:ProviderConfig={workspaceId:ws,connectionId:conn,provider:"google_workspace",expectedTenant:"tenant-fixture",credentialRef:"GOOGLE_READER",approvedScopes:scopes,approvedUserIds:["user-fixture"]};
 return connectorSyncHandler(scopedCredentialResolver([{...config,credential:{accessToken:"synthetic-credential",expiresAt:until(),grantedScopes:scopes}}]),async(input,init)=>{
  expect(init?.method).toBe("GET");return Response.json(String(input).includes("my_customer")?{id:"tenant-fixture"}:{items:[{userKey:"user-fixture",clientId:"client-fixture",displayText:"Synthetic grant",scopes:permissions},...(extra?[{userKey:"user-fixture",clientId:"fresh-client-fixture",displayText:"Unrelated fresh synthetic grant",scopes:["read-fixture"]}]:[])]});
 });
}
async function observe(permissions=["read-fixture"],extra=false){
 const summary=await runWorkflowSteps(service,{...WORKFLOWS,"connector_sync.sync":handler(permissions,extra)},{limit:50,concurrency:1});expect(summary.retried+summary.failed+summary.unrecorded).toBe(0);return summary;
}
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3)",[OWNER,OTHER,ANALYST]);
 ws=await user("create_workspace",["connector-fixture","Synthetic connector fixture"]);other=await user("create_workspace",["connector-foreign","Separate connector fixture"],OTHER);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')",[ws,ANALYST]);
 conn=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic provider dependency",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 agent=(await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"CONNECTOR-AGENT",name:"Synthetic mapped agent",owner:"Synthetic operations",runtime_binding:"synthetic-connector/v1",connection_id:conn})])).id;
 runtime.admin=service;vi.stubEnv("CG_RELIABILITY_SECRET","synthetic-connector-tick");vi.stubEnv("RESEND_API_KEY","");vi.stubEnv("CG_NOTIFICATION_FROM","");
},60000);
afterAll(async()=>{vi.unstubAllEnvs();await h?.db.close();});
describe("connector source lifecycle, scoped queue and operational evidence",()=>{
 it("matches TypeScript and database manifest digests and refuses catalogue tampering",async()=>{
  for(const id of ["microsoft365","google_workspace","quickbooks","salesforce","iway","reference_ledger","agent_runtime"] as const){const actual=await user("connector_manifest",[id]),expected=connectorManifest(id);expect(actual.manifest_digest).toBe(expected.manifestDigest);expect(actual.routes_digest).toBe(expected.routesDigest);}
  await expect(h.db.query("update public.connector_manifests set version=2 where manifest_id='iway'")).rejects.toThrow(/append-only/);
 });
 it("requires owned active connections, authorized roles and fresh MFA without granting enforcement",async()=>{
  await expect(user("configure_connector_installation",args(),OTHER)).rejects.toThrow(/requires one/);
  await expect(user("configure_connector_installation",args(),ANALYST)).rejects.toThrow(/requires one/);
  await expect(user("configure_connector_installation",args(),OWNER,false)).rejects.toThrow(/multifactor/);
  const configured=await user("configure_connector_installation",args());expect(configured).toMatchObject({enabled:true,manifest_id:"google_workspace",revision:1});
  expect((await h.one("select can_enforce,mandatory_enforcement from public.connections where id=$1",[conn])).can_enforce).toBe(true);
  expect((await user("connector_lifecycle_state",[ws])).installations[0].enforcement_verified).toBe(false);
  await expect(h.as(OTHER,()=>h.db.query("select * from public.connector_installations where workspace_id=$1",[ws]))).resolves.toMatchObject({rows:[]});
  await expect(user("connector_lifecycle_state",[ws],OTHER)).rejects.toThrow(/staff/);
 });
 it("runs actual bounded adapter reads through a current durable queue lease without manufacturing identities",async()=>{
  expect((await user("request_connector_sync",[ws,conn])).queued).toBe(false);const before=(await h.one("select count(*)::int n from public.agents where workspace_id=$1",[ws])).n;
  await observe();const candidate=await h.one("select * from public.connector_candidates where connection_id=$1",[conn]);expect(candidate).toMatchObject({external_id:"user-fixture:client-fixture",kind:"application_grant",linked_agent_id:null,presence:"observed"});
  expect((await h.one("select count(*)::int n from public.agents where workspace_id=$1",[ws])).n).toBe(before);
  expect((await h.one("select snapshot from public.connector_sync_receipts where connection_id=$1",[conn])).snapshot).toMatchObject({status:"observed",mode:"monitor_only",providerRevocation:"unverified"});
  await expect(h.db.query("delete from public.connector_sync_receipts where connection_id=$1",[conn])).rejects.toThrow(/append-only/);
 });
 it("records candidate linking as investigation only and detects scope drift without overwriting unrelated findings",async()=>{
  await expect(user("link_connector_candidate",[other,conn,"user-fixture:client-fixture",agent],OTHER)).rejects.toThrow(/same-source/);
  await user("link_connector_candidate",[ws,conn,"user-fixture:client-fixture",agent]);
  await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,'CONNECTOR-AGENT','excessive_permissions','high','{\"source\":\"independent-telemetry\"}')",[ws,agent]);
  const previous=(await h.one("select security_revision from public.agents where id=$1",[agent])).security_revision;
  await user("configure_connector_installation",args());await observe(["read-fixture","write-fixture"]);
  expect((await h.one("select severity,evidence from public.security_findings where agent_id=$1 and kind='provider_permission_drift'",[agent])).evidence.current).toContain("write-fixture");
  expect((await h.one("select evidence from public.security_findings where agent_id=$1 and kind='excessive_permissions'",[agent])).evidence.source).toBe("independent-telemetry");
  expect(BigInt((await h.one("select security_revision from public.agents where id=$1",[agent])).security_revision)).toBeGreaterThan(BigInt(previous));
 });
 it("expires unseen mapped workload evidence individually while retaining unrelated fresh workloads",async()=>{
  const fresh=(await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"FRESH-CONNECTOR-AGENT",name:"Synthetic unrelated agent",owner:"Synthetic operations",runtime_binding:"synthetic-fresh/v1",connection_id:conn})])).id;
  await user("configure_connector_installation",args());await observe(["read-fixture","write-fixture"],true);await user("link_connector_candidate",[ws,conn,"user-fixture:fresh-client-fixture",fresh]);
  await h.db.query("update public.connector_candidates set last_seen_at=clock_timestamp()-interval '1 day' where connection_id=$1 and external_id='user-fixture:client-fixture'",[conn]);
  expect((await rpc("schedule_security_assessments",{p_limit:50})).error).toBeNull();
  expect((await h.one("select evidence from public.security_findings where agent_id=$1 and kind='provider_source_unavailable'",[agent])).evidence.reason).toBe("mapped_workload_stale");
  expect((await h.one("select count(*)::int n from public.security_findings where agent_id=$1 and kind='provider_source_unavailable' and status in('open','reviewing')",[fresh])).n).toBe(0);
  await user("configure_connector_installation",args());await observe(["read-fixture","write-fixture"],true);
  expect((await h.one("select status from public.security_findings where agent_id=$1 and kind='provider_source_unavailable'",[agent])).status).toBe("resolved");
  expect((await h.one("select status from public.security_findings where agent_id=$1 and kind='provider_permission_drift'",[agent])).status).toBe("open");
 });
 it("fences in-flight observation after safe pause and retains mandatory enforcement",async()=>{
  await h.db.query("update public.connections set mandatory_enforcement=true where id=$1",[conn]);await user("configure_connector_installation",args());
  let claims=(await rpc("claim_workflow_steps",{p_limit:50})).data;const row=claims.find((r:{definition_key:string})=>r.definition_key==="connector_sync");expect(row).toBeDefined();
  const before=(await h.one("select count(*)::int n from public.connector_sync_receipts where connection_id=$1",[conn])).n;
  await user("pause_connector_installation",[ws,conn]);
  const completed=await handler()(service,{stepId:row.step_id,lease:row.lease_token,runId:row.run_id,workspaceId:ws,definitionKey:"connector_sync",stepKey:"sync",attempt:row.attempt});expect(completed).toMatchObject({completed:true,output:{skipped:true}});
  expect((await h.one("select count(*)::int n from public.connector_sync_receipts where connection_id=$1",[conn])).n).toBe(before);
  expect((await user("request_connector_sync",[ws,conn])).queued).toBe(false);expect((await h.one("select can_enforce,mandatory_enforcement from public.connections where id=$1",[conn]))).toMatchObject({can_enforce:true,mandatory_enforcement:true});
  expect((await h.one("select status from public.security_findings where agent_id=$1 and kind='provider_source_unavailable'",[agent])).status).toBe("open");
  // Unrelated claims are returned to the existing bounded retry mechanism.
  for(const claim of claims.filter((r:{step_id:string})=>r.step_id!==row.step_id))await rpc("complete_workflow_step",{p_step:claim.step_id,p_lease:claim.lease_token,p_result:"retry",p_output:{},p_error:"synthetic_test_interruption"});
  claims=[];
 });
 it("persistently restricts stale or expired mapped sources and never reactivates after disconnect",async()=>{
  await user("configure_connector_installation",args());await observe();
  await h.db.query("update public.connector_installations set enabled_until=clock_timestamp()-interval '1 second' where connection_id=$1",[conn]);
  expect((await rpc("schedule_security_assessments",{p_limit:50})).error).toBeNull();
  expect((await h.one("select evidence from public.security_findings where agent_id=$1 and kind='provider_source_unavailable'",[agent])).evidence.reason).toBe("authorization_expired");
  await user("admin_installation_action",[ws,conn,"disconnect",null]);await user("admin_installation_action",[ws,conn,"reconnect",null]);
  expect((await h.one("select enabled,last_status from public.connector_installations where connection_id=$1",[conn]))).toMatchObject({enabled:false,last_status:"reauthorization_required"});expect((await user("request_connector_sync",[ws,conn])).queued).toBe(false);
 });
 it("returns actual authenticated scheduler HTTP 503 with atomic persisted dependency failures, retries and exhaustion",async()=>{
  await user("configure_connector_installation",args());
  const request=()=>new Request("http://127.0.0.1/api/internal/reliability",{method:"POST",headers:{authorization:"Bearer synthetic-connector-tick"}});
  expect((await tick(new Request("http://127.0.0.1/api/internal/reliability",{method:"POST"}))).status).toBe(401);
  let response=await tick(request()),body=await response.json();
  // Other tenant-fair queued assessments may precede this new connector run.
  for(let attempt=0;attempt<12&&!body.workflows.retried;attempt++){response=await tick(request());body=await response.json();}
  expect(response.status,JSON.stringify(body)).toBe(503);expect(body.workflows.retried).toBeGreaterThanOrEqual(1);
  const receipt=await h.one("select snapshot from public.connector_sync_receipts where connection_id=$1 order by recorded_at desc limit 1",[conn]);expect(receipt.snapshot.status).toBe("credential_unavailable");
  const step=await h.one("select s.id,s.last_error from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id where r.definition_key='connector_sync' and r.status='running' order by r.started_at desc limit 1");expect(step.last_error).toBe("connector_dependency_unavailable");
  await h.db.query("update public.workflow_steps set due_at=clock_timestamp()-interval '1 second',attempts=max_attempts-1 where id=$1",[step.id]);
  response=await tick(request());body=await response.json();
  for(let attempt=0;attempt<12&&!body.workflows.failed;attempt++){response=await tick(request());body=await response.json();}
  expect(response.status).toBe(503);expect(body.workflows.failed).toBeGreaterThanOrEqual(1);
  expect((await h.one("select status from public.workflow_steps where id=$1",[step.id])).status).toBe("failed");
  const journal=await h.one("select status,summary from app.reliability_ticks where id=$1",[body.tick.tick_id]);expect(journal.status).toBe("degraded");expect(journal.summary.workflows.failed).toBeGreaterThanOrEqual(1);
  expect(JSON.stringify(journal)).not.toContain("synthetic-credential");expect(JSON.stringify(body)).not.toContain("GOOGLE_READER");
 });
});
