import {beforeAll,afterAll,describe,it,expect} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {createGovernedFixture} from "./governance-fixture";
import {runWorkflowSteps} from "@/lib/workflows/runtime";
import {securityOperations} from "@/lib/workflows/security-operations";
import {bindingHash} from "@/lib/engine";
const OWNER="97000000-0000-4000-8000-000000000001",OTHER="97000000-0000-4000-8000-000000000002";
let h:Awaited<ReturnType<typeof createDb>>;
const user=async(fn:string,args:unknown[],mfa=true)=>(await h.as(OWNER,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
const service=async(fn:string,args:unknown[])=>(await h.service(()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args))).r;
async function drainAssessments(){
 for(let tick=0;tick<10;tick++){
  const result=await runWorkflowSteps({rpc:async(fn,args={})=>{const names=Object.keys(args),values=Object.values(args),expr=`public.${fn}(${names.map((name,i)=>`${name} => $${i+1}`).join(",")})`;return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}},securityOperations,{limit:100});
  if(result.retried||result.failed||result.unrecorded)throw new Error("Synthetic assessments failed");if(!result.claimed)return;
 }throw new Error("Synthetic assessments did not drain");
}
async function scenario(label:string){
 const ws=await user("create_workspace",["fence-"+label+"-"+randomUUID().slice(0,6),"Synthetic contract 3 fencing"]);
 await user("configure_consent_applicability",[ws,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic SQL contract verification; no real personal data or disclosure.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 const connection=(await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Synthetic fencing SQL boundary','api_gateway',true,true) returning id",[ws])).id;
 const key=(await h.one("insert into public.api_keys(workspace_id,connection_id,name,prefix,key_hash,scopes) values($1,$2,'Synthetic fencing SQL key',$3,'fixture',array['decisions:write','outcomes:write','discovery:write']) returning id",[ws,connection,randomUUID().replaceAll("-","").slice(0,8)])).id;
 const stable="SYNTHETIC-FENCE-"+randomUUID(),fingerprint="opaque-fence-"+randomUUID();
 const agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id) values($1,$2,$2,'internal','Synthetic owner',true,'synthetic-fence/v1',$3) returning id",[ws,stable,connection])).id;
 const credential=(await h.one("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt',$3,array['load.assign'],clock_timestamp()+interval '1 day') returning id",[ws,agent,fingerprint])).id;
 const delegation=(await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic operating owner',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day') returning id",[ws,agent])).id;
 const governed=await createGovernedFixture(h,ws,OWNER,agent,{action_limit:10});
 await service("ingest_discovery_event",[ws,connection,key,JSON.stringify({idempotency_key:"fence-source-"+randomUUID(),stable_id:stable,name:stable,origin:"internal",owner:"Synthetic owner",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]);await drainAssessments();
 const context=()=>service("gateway_context",[ws,connection,stable,fingerprint]);
 const record=async()=>{const body={action:"load.assign",resource:"loads",sensitivity:"protected" as const,destination:null,amount:null,recordCount:null,params:governed.params};const p={agent_id:agent,agent_label:stable,connection_id:connection,credential_fingerprint:fingerprint,authorization_delegation_id:delegation,action:body.action,resource:body.resource,sensitivity:body.sensitivity,destination:null,record_count:null,amount:null,params:body.params,binding_hash:await bindingHash(agent,body),idempotency_key:"fencing-sql-"+randomUUID(),outcome:"allowed",enforcement:"enforced",checks:[],reasons:[],required_approvals:0,approver_roles:[],policy_version:1};return(await service("record_gateway_decision",[ws,key,JSON.stringify(p)])).request;};
 const claim=async(r:Record<string,any>)=>service("claim_gateway_resume",[ws,r.ref,key,connection,r.binding_hash,fingerprint,delegation,JSON.stringify(await context())]); // eslint-disable-line @typescript-eslint/no-explicit-any
 const admit=async(r:Record<string,any>,grant:Record<string,any>,epoch=grant.epoch)=>service("admit_gateway_execution",[ws,r.ref,key,connection,r.binding_hash,grant.attemptId,fingerprint,delegation,JSON.stringify(await context()),epoch]); // eslint-disable-line @typescript-eslint/no-explicit-any
 return{ws,connection,key,stable,fingerprint,agent,credential,delegation,governed,context,record,claim,admit};
}
beforeAll(async()=>{h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2)",[OWNER,OTHER]);},60000);
afterAll(async()=>{await h?.db.close();});
describe("Contract 3 SQL final admission and acknowledged containment",()=>{
 it("caps the dispatch claim and final downstream admission at the gateway key expiration",async()=>{
  const s=await scenario("key-deadline"), request=await s.record();
  const first=await h.one("update public.api_keys set expires_at=clock_timestamp()+interval '24 seconds' where id=$1 returning expires_at",[s.key]);
  const claim=await s.claim(request);
  expect(claim.proceed).toBe(true);
  expect(Date.parse(claim.validUntil)).toBe(new Date(first.expires_at).getTime());
  const shorter=await h.one("update public.api_keys set expires_at=clock_timestamp()+interval '12 seconds' where id=$1 returning expires_at",[s.key]);
  const admitted=await s.admit(request,claim);
  expect(admitted.proceed).toBe(true);
  expect(Date.parse(admitted.validUntil)).toBe(new Date(shorter.expires_at).getTime());
 });
 it("consumes one final admission without a second claim or budget and refuses success before admission",async()=>{
  const s=await scenario("once"),r=await s.record(),grant=await s.claim(r);expect(grant).toMatchObject({proceed:true,epoch:"1",contract:3});
  await expect(service("report_gateway_resume_outcome",[s.ws,r.id,r.binding_hash,grant.attemptId,true,JSON.stringify({receipt_id:"synthetic-should-not-count"})])).rejects.toThrow(/Final admission is required/);
  const admission=await s.admit(r,grant);expect(admission).toMatchObject({status:"admission_granted",proceed:true,attemptId:grant.attemptId,epoch:"1"});expect(admission.admissionId).toMatch(/^[0-9a-f-]{36}$/);
  expect(await s.admit(r,grant)).toMatchObject({status:"admission_consumed",proceed:false});
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[r.id])).n).toBe(1);
  expect((await h.one("select count(*)::int n from public.assignment_budget_ledger where request_id=$1",[r.id])).n).toBe(1);
  expect(await service("report_gateway_resume_outcome",[s.ws,r.id,r.binding_hash,grant.attemptId,true,JSON.stringify({receipt_id:"synthetic-final-admission"})])).toMatchObject({status:"executed"});
 });
 it("refuses expired, malformed, wrong-epoch and revoked undispatched claims at final admission",async()=>{
  const s=await scenario("stale"),r=await s.record(),grant=await s.claim(r);
  for(const epoch of [null,"0","01","-1","9223372036854775808"]){await expect(s.admit(r,grant,epoch)).rejects.toThrow(/Invalid fencing epoch/);}
  expect(await s.admit(r,grant,"2")).toMatchObject({status:"binding_fenced",proceed:false});
  const expired=await scenario("expired"),expiredRequest=await expired.record(),expiredGrant=await expired.claim(expiredRequest);
  await h.db.query("update app.execution_attempts set valid_until=clock_timestamp()-interval '1 second' where id=$1",[expiredGrant.attemptId]);
  expect(await expired.admit(expiredRequest,expiredGrant)).toMatchObject({status:"claim_expired",proceed:false});
  await user("admin_revoke_credential",[s.ws,s.credential]);
  await expect(s.admit(r,grant)).rejects.toThrow(/Credential is no longer active/);
  expect((await h.one("select admission_id,admitted_at from app.execution_attempts where request_id=$1",[r.id])).admitted_at).toBeNull();
 });
 it("keeps containment pending until exact held epoch proof is recorded and preserves other bindings",async()=>{
  const affected=await scenario("affected"),other=await scenario("unrelated"),request=await affected.record(),grant=await affected.claim(request);
  await user("configure_security_response",[affected.ws,true,"critical",new Date(Date.now()+600000).toISOString()]);
  const incident=(await h.one("insert into public.incidents(workspace_id,title,severity,agent_id) values($1,'Synthetic critical fence case','critical',$2) returning id",[affected.ws,affected.agent])).id;
  const claimed=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(100)"))).rows;
  let leased=claimed.find(row=>row.definition_key==="incident_containment"&&row.workspace_id===affected.ws);expect(leased).toBeDefined();
  const prepared=await service("prepare_incident_fence",[leased!.step_id,leased!.lease_token]);expect(prepared).toMatchObject({pending:true,request:{contract:3,agentId:affected.stable,epoch:"2",action:"hold"}});
  expect((await h.one("select status,fencing_state,connector_ack_at from public.incidents where id=$1",[incident]))).toMatchObject({status:"open",fencing_state:"pending",connector_ack_at:null});
  expect(await service("wf_incident_contain",[leased!.step_id,leased!.lease_token])).toEqual(prepared);
  expect((await h.one("select status from public.workflow_steps where id=$1",[leased!.step_id])).status).toBe("leased");
  const priorLease=leased!.lease_token;
  await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[leased!.step_id]);
  const reclaimed=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(100)"))).rows;
  leased=reclaimed.find(row=>row.step_id===leased!.step_id);expect(leased).toBeDefined();expect(leased!.lease_token).not.toBe(priorLease);
  expect(await service("prepare_incident_fence",[leased!.step_id,priorLease])).toMatchObject({fenced:true});
  expect(await service("prepare_incident_fence",[leased!.step_id,leased!.lease_token])).toEqual(prepared);
  expect(await affected.admit(request,grant)).toMatchObject({proceed:false,status:"reconciliation_required"});
  const otherRequest=await other.record(),otherGrant=await other.claim(otherRequest);expect((await other.admit(otherRequest,otherGrant)).proceed).toBe(true);
  const ack={contract:3,requestId:prepared.request.requestId,nonce:prepared.request.nonce,connectionId:affected.connection,agentId:affected.stable,epoch:"2",held:true,status:"fenced",bindings:[{tenantId:randomUUID(),actorId:randomUUID(),epoch:"2",held:true,invalidatedGrants:1}],observedAt:new Date().toISOString()};
  for(const patch of [{epoch:"1"},{held:false},{nonce:randomUUID()},{bindings:[]},{bindings:[{...ack.bindings[0],epoch:"1"}]}]){
   await expect(service("record_incident_fence_ack",[leased!.step_id,leased!.lease_token,prepared.request.requestId,JSON.stringify({...ack,...patch})])).rejects.toThrow(/Acknowledgement|Binding|binding/);
  }
  await expect(h.as(OWNER,()=>h.one("select public.record_incident_fence_ack($1,$2,$3,$4::jsonb)",[leased!.step_id,leased!.lease_token,prepared.request.requestId,JSON.stringify(ack)]))).rejects.toThrow(/permission denied/);
  const acknowledged=await service("record_incident_fence_ack",[leased!.step_id,leased!.lease_token,prepared.request.requestId,JSON.stringify(ack)]);expect(acknowledged.connector_acknowledgement).toBe("verified");
  expect(await service("record_incident_fence_ack",[leased!.step_id,leased!.lease_token,prepared.request.requestId,JSON.stringify({...ack,observedAt:new Date().toISOString()})])).toMatchObject({completed:true,replay:true,status:"contained"});
  expect(await h.one("select status,fencing_state,provider_revoked_at from public.incidents where id=$1",[incident])).toMatchObject({status:"contained",fencing_state:"acknowledged",provider_revoked_at:null});
  await expect(h.db.query("update public.agents set enforcement_epoch=1 where id=$1",[affected.agent])).rejects.toThrow(/cannot be restored/);
  await expect(h.db.query("update public.agents set enforcement_hold=false,status='active' where id=$1",[affected.agent])).rejects.toThrow(/reviewed coordinated resumption/);
 });
 it("holds dispatch when the durable fence authority is unavailable while preserving existing unknown reconciliation",async()=>{
  const s=await scenario("source"),r=await s.record(),grant=await s.claim(r);
  await h.db.exec("alter table app.binding_fence_requests rename to unavailable_fence_requests");
  try{await expect(s.context()).rejects.toThrow(/Mandatory incident state source unavailable/);
   expect(await service("report_gateway_resume_outcome",[s.ws,r.id,r.binding_hash,grant.attemptId,false,"{}"])) .toMatchObject({status:"outcome_unknown"});
   expect((await h.one("select status from public.assignment_budget_ledger where request_id=$1",[r.id])).status).toBe("unknown");
  }finally{await h.db.exec("alter table app.unavailable_fence_requests rename to binding_fence_requests");}
  expect((await s.context()).agent.id).toBe(s.agent);
 });
 it("refuses rebinding across any unresolved attempt even after expiry and advances epochs only for safe binding changes",async()=>{
  const s=await scenario("rebind"),r=await s.record(),grant=await s.claim(r);
  await expect(h.db.query("update public.agents set runtime_binding='synthetic-fence/v2' where id=$1",[s.agent])).rejects.toThrow(/unresolved prior execution/);
  expect((await s.admit(r,grant)).proceed).toBe(true);
  await h.db.query("update app.execution_attempts set valid_until=clock_timestamp()-interval '1 second' where id=$1",[grant.attemptId]);
  await expect(h.db.query("update public.agents set runtime_binding='synthetic-fence/v2' where id=$1",[s.agent])).rejects.toThrow(/expiry alone is insufficient/);
  await service("report_gateway_resume_outcome",[s.ws,r.id,r.binding_hash,grant.attemptId,false,"{}"]);
  await expect(h.db.query("update public.agents set runtime_binding='synthetic-fence/v2' where id=$1",[s.agent])).rejects.toThrow(/unresolved prior execution/);
  await service("report_gateway_resume_outcome",[s.ws,r.id,r.binding_hash,grant.attemptId,true,JSON.stringify({receipt_id:"synthetic-prior-operation-reconciled"})]);
  await h.db.query("update public.agents set runtime_binding='synthetic-fence/v2' where id=$1",[s.agent]);
  expect((await h.one("select enforcement_epoch::text epoch from public.agents where id=$1",[s.agent])).epoch).toBe("2");
  const separate=await scenario("safe-move");await h.db.query("update public.agents set runtime_binding='synthetic-fence/v2' where id=$1",[separate.agent]);
  expect((await h.one("select enforcement_epoch::text epoch from public.agents where id=$1",[separate.agent])).epoch).toBe("2");
 });
 it("preserves decimal epochs above the JS safe-integer boundary and never wraps on overflow",async()=>{
  const s=await scenario("wire-epoch"),epoch="9007199254740993";
  await h.db.query("update public.agents set enforcement_epoch=$2::bigint where id=$1",[s.agent,epoch]);
  expect((await s.context()).agent.enforcement_epoch).toBe(epoch);
  const r=await s.record(),grant=await s.claim(r);expect(grant.epoch).toBe(epoch);expect((await s.admit(r,grant)).epoch).toBe(epoch);
  await h.db.query("update public.agents set enforcement_epoch=9223372036854775807 where id=$1",[s.agent]);
  await expect(h.db.query("update public.agents set status='suspended' where id=$1",[s.agent])).rejects.toThrow(/out of range/);
  expect((await s.context()).agent.enforcement_epoch).toBe("9223372036854775807");
 });
 // This case bootstraps the current migration chain into another cold isolated database.
 // Its allowance covers WASM bootstrap contention, not production grant/lease,
 // approval/MFA, expiry, or any other test's deadline.
 it("quarantines actual pre-upgrade unconfirmed attempts without deleting completed receipt history",async()=>{
  const workspace=randomUUID(),pending=randomUUID(),expired=randomUUID(),completed=randomUUID(),receipts=new Map<string,string>();
  const upgraded=await createDb({beforeMigration:async({db,file}:{db:typeof h.db;file:string})=>{
   if(file!=="20261215013319_rc1_coordinated_execution_fencing.sql")return;
   await db.query("insert into public.workspaces(id,slug,name) values($1,$2,'Synthetic legacy upgrade fixture')",[workspace,"legacy-"+randomUUID().slice(0,8)]);
   for(const agent of[pending,expired,completed]){
    await db.query("insert into public.agents(id,workspace_id,stable_id,name,origin,runtime_binding) values($1,$2,$3,$3,'internal','synthetic-legacy/v1')",[agent,workspace,"LEGACY-"+agent]);
    const request=randomUUID(),receipt=JSON.stringify({receipt_id:"opaque-preserved-legacy-"+agent});receipts.set(agent,receipt);
    await db.query("insert into public.action_requests(id,workspace_id,agent_id,agent_label,action,resource,sensitivity,binding_hash,idempotency_key,outcome,enforcement,status,checks,policy_version) values($1,$2,$3,'Synthetic legacy fixture','load.assign','loads','protected',repeat('a',64),$4,'allowed','enforced',$5,'[]',1)",[request,workspace,agent,"legacy-operation-"+agent,agent===completed?"executed":"decided"]);
    await db.query("insert into app.execution_attempts(request_id,valid_until,confirmed,receipt) values($1,clock_timestamp()+case when $2 then interval '-1 hour' else interval '1 minute' end,$3,$4::jsonb)",[request,agent===expired,agent===completed?true:null,agent===completed?receipt:null]);
   }
  }});
  try{
   for(const agent of[pending,expired])expect(await upgraded.one("select status,enforcement_hold,enforcement_epoch::text epoch from public.agents where id=$1",[agent])).toMatchObject({status:"suspended",enforcement_hold:true,epoch:"2"});
   expect(await upgraded.one("select status,enforcement_hold,enforcement_epoch::text epoch from public.agents where id=$1",[completed])).toMatchObject({status:"active",enforcement_hold:false,epoch:"1"});
   const preserved=await upgraded.one("select attempt.confirmed,attempt.receipt,attempt.protocol_version from app.execution_attempts attempt join public.action_requests request on request.id=attempt.request_id where request.agent_id=$1",[completed]);expect(preserved).toMatchObject({confirmed:true,protocol_version:2,receipt:JSON.parse(receipts.get(completed)!)});
   expect((await upgraded.one("select count(*)::int n from app.execution_attempts")).n).toBe(3);
   expect((await upgraded.one("select count(*)::int n from public.events where workspace_id=$1 and type='execution.legacy_quarantined'",[workspace])).n).toBe(2);
  }finally{await upgraded.db.close();}
 },60_000);
 it("queues trusted manual suspension fencing after final admission without automatic response opt-in or false contained success",async()=>{
  const s=await scenario("manual"),r=await s.record(),grant=await s.claim(r);expect((await s.admit(r,grant)).proceed).toBe(true);
  expect((await h.one("select count(*)::int n from public.security_response_policies where workspace_id=$1 and automatic_quarantine",[s.ws])).n).toBe(0);
  const input={name:"Synthetic explicit manual suspension",owner:"Synthetic owner",runtime_binding:"synthetic-fence/v1",connection_id:s.connection,status:"suspended"};
  await expect(h.as(OTHER,()=>h.one("select public.admin_save_agent($1,$2,$3::jsonb)",[s.ws,s.agent,JSON.stringify(input)]))).rejects.toThrow(/requires one/);
  const suspended=await user("admin_save_agent",[s.ws,s.agent,JSON.stringify(input)]);expect(suspended).toMatchObject({status:"suspended",enforcement_hold:true,downstream_fencing:"pending",automatic_resume:false});
  expect(String(suspended.enforcement_epoch)).toBe("2");
  expect(await h.one("select status,fencing_state,connector_ack_at from public.incidents where id=$1",[suspended.fence_incident_id])).toMatchObject({status:"open",fencing_state:"pending",connector_ack_at:null});
  expect((await h.one("select authorized_by from app.manual_fence_authorizations where incident_id=$1",[suspended.fence_incident_id])).authorized_by).toBe(OWNER);
  const claimed=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(100)"))).rows;
  const leased=claimed.find(row=>row.definition_key==="incident_containment"&&row.workspace_id===s.ws);expect(leased).toBeDefined();
  const prepared=await service("prepare_incident_fence",[leased!.step_id,leased!.lease_token]);expect(prepared).toMatchObject({pending:true,request:{agentId:s.stable,epoch:"2",action:"hold"}});
  expect((await h.one("select status from public.workflow_steps where id=$1",[leased!.step_id])).status).toBe("leased");
  expect((await h.one("select status from public.assignment_budget_ledger where request_id=$1",[r.id])).status).toBe("unknown");
  const noBinding=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,runtime_binding) values($1,$2,'Synthetic unbound suspension','internal','synthetic-unbound/v1') returning id",[s.ws,"UNBOUND-"+randomUUID()])).id;
  const unbound=await user("admin_save_agent",[s.ws,noBinding,JSON.stringify({name:"Synthetic unbound suspension",runtime_binding:"synthetic-unbound/v1",connection_id:null,status:"suspended"})]);expect(unbound).toMatchObject({status:"suspended",enforcement_hold:true,downstream_fencing:"pending"});
  const queued=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(100)"))).rows;
  const pending=queued.find(row=>row.definition_key==="incident_containment"&&row.workspace_id===s.ws);expect(pending).toBeDefined();
  await expect(service("prepare_incident_fence",[pending!.step_id,pending!.lease_token])).rejects.toThrow(/No downstream binding/);
  expect(await h.one("select status,fencing_state,connector_ack_at from public.incidents where id=$1",[unbound.fence_incident_id])).toMatchObject({status:"open",fencing_state:"pending",connector_ack_at:null});
  expect(await h.one("select status,enforcement_hold from public.agents where id=$1",[noBinding])).toMatchObject({status:"suspended",enforcement_hold:true});
 });
 it("reopens actual predecessor contained-without-ack history as pending proof without rewriting old evidence or reviving expired authority",async()=>{
  const workspace=randomUUID(),agent=randomUUID(),incident=randomUUID(),connection=randomUUID();let priorIncident:Record<string,unknown>|undefined;
  let oldEvidence:Array<Record<string,unknown>>=[];
  const upgraded=await createDb({beforeMigration:async({db,file}:{db:typeof h.db;file:string})=>{
   if(file!=="20261215013319_rc1_coordinated_execution_fencing.sql")return;
   await db.query("insert into auth.users(id) values($1)",[OWNER]);
   await db.query("insert into public.workspaces(id,slug,name) values($1,$2,'Synthetic predecessor containment fixture')",[workspace,"old-containment-"+randomUUID().slice(0,6)]);
   await db.query("insert into public.connections(id,workspace_id,name,kind,can_enforce) values($1,$2,'Synthetic predecessor boundary','api_gateway',true)",[connection,workspace]);
   await db.query("insert into public.agents(id,workspace_id,stable_id,name,origin,runtime_binding,connection_id) values($1,$2,$3,'Synthetic predecessor agent','internal','synthetic-predecessor/v1',$4)",[agent,workspace,"OLD-CONTAINMENT-"+agent,connection]);
   await db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','opaque-predecessor-credential',array['load.assign'],clock_timestamp()+interval '1 day')",[workspace,agent]);
   await db.query("insert into public.security_response_policies(workspace_id,automatic_quarantine,minimum_severity,enabled_until,authorized_by) values($1,true,'critical',clock_timestamp()+interval '1 hour',$2)",[workspace,OWNER]);
   await db.query("insert into public.incidents(id,workspace_id,title,severity,agent_id) values($1,$2,'Actual predecessor local containment','critical',$3)",[incident,workspace,agent]);
   const leased=(await db.query("select * from public.claim_workflow_steps(100)")).rows.find((row:Record<string,unknown>)=>row.definition_key==="incident_containment"&&row.workspace_id===workspace);expect(leased).toBeDefined();
   if(!leased)throw new Error("Predecessor containment lease was not claimed");
   await db.query("select public.wf_incident_contain($1,$2)",[leased.step_id,leased.lease_token]);
   priorIncident=(await db.query("select status,local_block_at,connector_ack_at,provider_revoked_at from public.incidents where id=$1",[incident])).rows[0];
   expect(priorIncident).toMatchObject({status:"contained",connector_ack_at:null,provider_revoked_at:null});expect(priorIncident!.local_block_at).toBeTruthy();
   oldEvidence=(await db.query("select id,subject,source,assurance,payload,content_hash,recorded_at from public.evidence where incident_id=$1 order by id",[incident])).rows;
   expect(oldEvidence.length).toBeGreaterThan(0);
   await db.query("update public.security_response_policies set enabled_until=clock_timestamp()-interval '1 second' where workspace_id=$1",[workspace]);
  }});
  try{
   const current=await upgraded.one("select status,fencing_state,local_block_at,connector_ack_at,provider_revoked_at from public.incidents where id=$1",[incident]);
   console.info("RC1_LEGACY_CONTAINMENT_UPGRADE",JSON.stringify({before:priorIncident,after:current}));
   expect(current).toMatchObject({status:"open",fencing_state:"pending",local_block_at:priorIncident!.local_block_at,connector_ack_at:null,provider_revoked_at:null});
   expect(await upgraded.one("select status,enforcement_hold,enforcement_epoch::text epoch from public.agents where id=$1",[agent])).toMatchObject({status:"suspended",enforcement_hold:true,epoch:"2"});
   expect((await upgraded.db.query("select id,subject,source,assurance,payload,content_hash,recorded_at from public.evidence where id=any($1::bigint[]) order by id",[oldEvidence.map(row=>row.id)])).rows).toEqual(oldEvidence);
   expect((await upgraded.one("select count(*)::int n from public.events where workspace_id=$1 and subject_id=$2 and type='incident.legacy_containment_unverified'",[workspace,incident])).n).toBe(1);
   expect((await upgraded.one("select count(*)::int n from app.binding_fence_requests where incident_id=$1",[incident])).n).toBe(0);
   const queued=(await upgraded.db.query("select * from public.claim_workflow_steps(100)")).rows.find((row:Record<string,unknown>)=>row.definition_key==="incident_containment"&&row.workspace_id===workspace);expect(queued).toBeDefined();
   if(!queued)throw new Error("Upgraded containment was not queued for review");
   const disposition=(await upgraded.one("select public.prepare_incident_fence($1,$2) r",[queued.step_id,queued.lease_token])).r;expect(disposition).toMatchObject({escalated:true,completed:true});
   expect((await upgraded.one("select status,fencing_state,connector_ack_at from public.incidents where id=$1",[incident]))).toMatchObject({status:"open",fencing_state:"pending",connector_ack_at:null});
   await expect(upgraded.db.query("update public.incidents set status='contained' where id=$1",[incident])).rejects.toThrow(/authenticated.*acknowledgement/i);
  }finally{await upgraded.db.close();}
 });
});
