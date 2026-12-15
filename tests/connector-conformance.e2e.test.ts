import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {connectorManifest} from "@/lib/connectors/contracts";
import {connectorConformanceHandler} from "@/lib/connectors/conformance";
import type {StepContext} from "@/lib/workflows/runtime";
const OWNER="83500000-0000-4000-8000-000000000001",OTHER="83500000-0000-4000-8000-000000000002",ADMIN="83500000-0000-4000-8000-000000000003";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,conn:string,monitor:string;
async function user(fn:string,args:unknown[],actor=OWNER,mfa=true){return(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;}
async function rpc(fn:string,params:Record<string,unknown>={}){
 const names=Object.keys(params),values=Object.values(params).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v),expr=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
 try{return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}catch(e){return{data:null,error:{message:(e as Error).message}};}
}
const service={rpc};
async function request(actor=OWNER){return user("request_connector_conformance",[ws,conn,"controlled_local"],actor);}
async function claim(requestId:string):Promise<StepContext>{
 const target=(await h.one("select run_id from app.connector_conformance_requests where id=$1",[requestId])).run_id;
 const claims=(await rpc("claim_workflow_steps",{p_limit:50})).data,row=claims.find((r:{run_id:string})=>r.run_id===target);expect(row).toBeDefined();
 expect((await h.one("select subject_id from public.workflow_runs where id=$1",[row.run_id])).subject_id).toBe(requestId);
 for(const other of claims.filter((r:{step_id:string})=>r.step_id!==row.step_id))await rpc("complete_workflow_step",{p_step:other.step_id,p_lease:other.lease_token,p_result:"skipped",p_output:{reason:"unrelated_fixture_work"},p_error:null});
 return{stepId:row.step_id,lease:row.lease_token,runId:row.run_id,workspaceId:ws,definitionKey:"connector_conformance",stepKey:"verify",attempt:row.attempt};
}
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3)",[OWNER,OTHER,ADMIN]);
 ws=await user("create_workspace",["conformance-negative","Synthetic conformance guard"]);await user("create_workspace",["conformance-other","Separate synthetic conformance"],OTHER);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'integration_admin')",[ws,ADMIN]);
 conn=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic reference boundary",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"CONFORMANCE-AGENT",name:"Synthetic conformance subject",owner:"Synthetic owner",runtime_binding:"synthetic-proof/v1",connection_id:conn})]);
 const draft=await user("admin_create_policy_draft",[ws]);await user("admin_save_policy_draft",[ws,draft.id,draft.revision,"Synthetic scoped policy",JSON.stringify([{name:"Synthetic scoped policy",condition:"Synthetic reference boundary",priority:1,match:{actions:["ledger.credit"]},response:"allow",required_approvals:0,approver_roles:[]}])]);await user("admin_publish_policy",[ws,draft.id,1]);
 const m=connectorManifest("reference_ledger");await user("configure_connector_installation",[ws,conn,m.id,"REFERENCE_GATEWAY","reference-fixture",`{${m.requiredScopes.join(",")}}`,new Date(Date.now()+3600000).toISOString(),300,"{}"]);
 monitor=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic monitor",kind:"inventory",can_discover:true,can_enforce:false})])).id;
},60000);
afterAll(async()=>{await h?.db.close();});
describe("conformance requests remain bounded current authority on the existing queue",()=>{
 it("rejects unauthorized owners, stale MFA, unprotected connectors and client proof recording",async()=>{
  await expect(request(OTHER)).rejects.toThrow(/requires one/);await expect(user("request_connector_conformance",[ws,conn,"controlled_local"],OWNER,false)).rejects.toThrow(/multifactor/);
  await expect(user("request_connector_conformance",[ws,monitor,"controlled_local"])).rejects.toThrow(/protected installation/);
  await expect(h.as(OWNER,()=>h.one("select public.complete_connector_conformance(gen_random_uuid(),gen_random_uuid(),'{\"status\":\"verified\"}')"))).rejects.toThrow(/permission denied/);
  await expect(h.as(OWNER,()=>h.db.query("select * from app.connector_conformance_requests"))).rejects.toThrow(/permission denied/);
 });
 it("queues one bounded authorization and persists unavailable verifier as retry without qualification",async()=>{
  const queued=await request();expect(queued).toMatchObject({qualified:false,formal_acceptance:"not_granted"});await expect(request()).rejects.toThrow(/already pending/);
  const ctx=await claim(queued.request_id),outcome=await connectorConformanceHandler()(service,ctx);expect(outcome).toMatchObject({completed:true,retryScheduled:true,output:{status:"verifier_unavailable"}});
  expect((await h.one("select count(*)::int n from public.connector_conformance_receipts")).n).toBe(0);expect((await user("connector_conformance_state",[ws,conn])).qualified).toBe(false);
  await h.db.query("update app.connector_conformance_requests set authority_until=clock_timestamp()-interval '1 second' where id=$1",[queued.request_id]);
 });
 it("rechecks requester membership before dispatch and never contacts a revoked owner's configured verifier",async()=>{
  const queued=await request(ADMIN),ctx=await claim(queued.request_id);await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2",[ws,ADMIN]);
  let contacted=false;const outcome=await connectorConformanceHandler(async()=>{contacted=true;return null;})(service,ctx);expect(contacted).toBe(false);expect(outcome).toMatchObject({completed:true,output:{skipped:true}});
 });
 it("rechecks current binding and authority expiration again at completion",async()=>{
  const queued=await request(),ctx=await claim(queued.request_id);const current=await rpc("connector_conformance_context",{p_step:ctx.stepId,p_lease:ctx.lease});expect(current.data.request.nonce).toMatch(/^[a-f0-9-]{36}$/);
  await h.db.query("update app.connector_conformance_requests set authority_until=clock_timestamp()-interval '1 second' where id=$1",[queued.request_id]);
  const finished=await rpc("complete_connector_conformance",{p_step:ctx.stepId,p_lease:ctx.lease,p_result:{status:"verifier_unavailable"}});expect(finished.data).toMatchObject({completed:true,skipped:true});expect((await h.one("select count(*)::int n from public.connector_conformance_receipts")).n).toBe(0);
 });
 it("refuses forged nonce and failed business predicates even at the trusted SQL boundary",async()=>{
  const queued=await request(),ctx=await claim(queued.request_id),body=(await rpc("connector_conformance_context",{p_step:ctx.stepId,p_lease:ctx.lease})).data.request;
  const proof={...body,nonce:"00000000-0000-4000-8000-000000000001",verifierRef:"synthetic-negative-verifier",observedAt:new Date().toISOString(),validUntil:new Date(Date.now()+60000).toISOString(),checks:{authorized_once:false,unauthorized_no_effect:false,replay_once:false,cross_tenant_denied:false,mandatory_route_gate:false,fencing_ack:false,restore_stale_denied:false,receipt_digest:"d".repeat(64),business_state_digest:"e".repeat(64)}};
  const result=await rpc("complete_connector_conformance",{p_step:ctx.stepId,p_lease:ctx.lease,p_result:{status:"verified",proof,proofDigest:"a".repeat(64)}});expect(result.error?.message).toMatch(/nonce or scope mismatch/);
  proof.nonce=body.nonce;expect((await rpc("complete_connector_conformance",{p_step:ctx.stepId,p_lease:ctx.lease,p_result:{status:"verified",proof,proofDigest:"a".repeat(64)}})).error?.message).toMatch(/predicate did not pass/);
  expect((await h.one("select count(*)::int n from public.connector_conformance_receipts")).n).toBe(0);
 });
 it("binds security material without treating an unchanged assessment counter as a new installation",async()=>{
  // Scope construction only: this negative-fixture suite never manufactures a
  // passing business proof. The full HTTP journey tests actual qualified receipts.
  const agent=await h.one("select id,posture_classification from public.agents where workspace_id=$1 and connection_id=$2",[ws,conn]);
  const initial=(await user("connector_conformance_state",[ws,conn])).binding_id;expect(initial).toMatch(/^[a-f0-9]{64}$/);
  await h.one("select app.queue_security_assessment($1,$2)",[ws,agent.id]);
  expect((await user("connector_conformance_state",[ws,conn])).binding_id).toBe(initial);
  await h.db.query("update public.agents set posture_classification='high_risk' where id=$1",[agent.id]);
  expect((await user("connector_conformance_state",[ws,conn])).binding_id).not.toBe(initial);
  await h.db.query("update public.agents set posture_classification=$1 where id=$2",[agent.posture_classification,agent.id]);
  expect((await user("connector_conformance_state",[ws,conn])).binding_id).toBe(initial);
  await user("admin_add_credential",[ws,agent.id,JSON.stringify({kind:"signed_request",fingerprint:"synthetic-conformance-material",scope:["ledger.credit"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
  expect((await user("connector_conformance_state",[ws,conn])).binding_id).not.toBe(initial);
  expect((await user("connector_conformance_state",[ws,conn])).qualified).toBe(false);
 });
});
