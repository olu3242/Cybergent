// SQL security contract. Authentication, remediation-test evidence and downstream
// ACKs here are explicit fixtures; native applications are tested separately.
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps} from "@/lib/workflows/runtime";
import {securityOperations} from "@/lib/workflows/security-operations";
const OWNER="bb340000-0000-4000-8000-000000000001",SECURITY="bb340000-0000-4000-8000-000000000002",OTHER="bb340000-0000-4000-8000-000000000003";
let h:Awaited<ReturnType<typeof createDb>>;
const args=(values:unknown[])=>values.map(v=>Array.isArray(v)?`{${v.join(",")}}`:v);
const user=async(who:string,fn:string,values:unknown[],mfa=true)=>(await h.as(who,()=>h.one(`select public.${fn}(${values.map((_,i)=>`$${i+1}`).join(",")}) r`,args(values)),{aal2:mfa})).r;
const service=async(fn:string,values:unknown[])=>(await h.service(()=>h.one(`select public.${fn}(${values.map((_,i)=>`$${i+1}`).join(",")}) r`,args(values)))).r;
async function drain(){
 for(let n=0;n<12;n++){
  const tick=await runWorkflowSteps({rpc:async(fn,a={})=>{try{return{data:await h.service(async()=>{
   const names=Object.keys(a),sql=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
   return fn==="claim_workflow_steps"?(await h.db.query(`select * from ${sql}`,Object.values(a))).rows:(await h.one(`select ${sql} r`,Object.values(a))).r;
  }),error:null};}catch(error){throw error;}}},securityOperations,{limit:50,concurrency:1});
  if(tick.failed||tick.retried||tick.unrecorded)throw Error("Security fixture assessment failed");if(!tick.claimed)return;
 }throw Error("Assessment fixture exceeded bound");
}
async function scenario(){
 const ws=await user(OWNER,"create_workspace",["reviewed-"+randomUUID().slice(0,8),"Synthetic reviewed recovery"]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin'),($1,$3,'security_admin')",[ws,SECURITY,OWNER]);
 const connection=(await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce,can_confirm,mandatory_enforcement) values($1,'Synthetic native recovery binding','api_gateway',true,true,true,true) returning id",[ws])).id;
 const stable="SYNTHETIC-RECOVERY-"+randomUUID();
 const key=(await h.one("insert into public.api_keys(workspace_id,connection_id,name,prefix,key_hash,scopes) values($1,$2,'Fixture discovery key',$3,'fixture',array['discovery:write','decisions:write']) returning id",[ws,connection,randomUUID().slice(0,8)])).id;
 const agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,identity,owner,operator_verified,runtime_binding,connection_id) values($1,$2,$2,'internal','verified','Synthetic owner',true,'synthetic/recovery-v1',$3) returning id",[ws,stable,connection])).id;
 await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'signed_request',$3,array['ledger.credit'],clock_timestamp()+interval '1 day')",[ws,agent,"synthetic-old-"+randomUUID()]);
 const delegation=(await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic accountable owner',array['ledger.credit'],array['accounts'],clock_timestamp()+interval '1 day') returning id",[ws,agent])).id;
 const observe=()=>service("ingest_discovery_event",[ws,connection,key,JSON.stringify({idempotency_key:"recovery-source-"+randomUUID(),stable_id:stable,name:stable,origin:"internal",owner:"Synthetic owner",permissions:["ledger.credit"],tools:["ledger.credit"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]);
 await observe();await drain();
 await user(OWNER,"configure_security_response",[ws,true,"critical",new Date(Date.now()+600000).toISOString()]);
 const incident=(await h.one("insert into public.incidents(workspace_id,title,severity,agent_id) values($1,'Synthetic held recovery incident','critical',$2) returning id",[ws,agent])).id;
 const claims=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows;
 const step=claims.find(c=>c.definition_key==="incident_containment"&&c.workspace_id===ws)!;expect(step).toBeDefined();
 const {request}=await service("prepare_incident_fence",[step.step_id,step.lease_token]);
 await service("record_incident_fence_ack",[step.step_id,step.lease_token,request.requestId,JSON.stringify({contract:3,requestId:request.requestId,nonce:request.nonce,connectionId:connection,agentId:stable,epoch:request.epoch,held:true,status:"fenced",observedAt:new Date().toISOString(),bindings:[{tenantId:randomUUID(),actorId:randomUUID(),epoch:request.epoch,held:true,invalidatedGrants:0}]})]);
 const material=await user(OWNER,"prepare_agent_remediation",[ws,agent,delegation,"synthetic-new-"+randomUUID(),new Date(Date.now()+3600000).toISOString()]);
 await observe();await drain();
 const revision=String((await h.one("select security_revision from public.agents where id=$1",[agent])).security_revision);
 const evidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Synthetic remediation contract fixture','Explicit SQL fixture, not native business proof','verified',$2::jsonb) returning id",[ws,JSON.stringify({agent_id:agent,credential_id:material.credential_id,security_revision:revision,recovery_test_passed:true,fixture:true})])).id;
 const propose=()=>user(OWNER,"propose_agent_recovery",[ws,agent,material.credential_id,[evidence]]);
 return{ws,agent,connection,stable,incident,material,evidence,propose,delegation,observe,revision};
}
type RecoveryScenario=Awaited<ReturnType<typeof scenario>>;
type Binding={tenantId:string;actorId:string;generation:string;epoch:string;held:boolean};
type FixtureAck=Record<string,unknown>&{bindings:Binding[]};
async function reviewed(s:RecoveryScenario){
 const p=await s.propose();await user(OWNER,"review_agent_recovery",[s.ws,p.id,"owner",p.scope_hash]);await user(SECURITY,"review_agent_recovery",[s.ws,p.id,"security_admin",p.scope_hash]);
 const row=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows.find(x=>x.definition_key==="agent_recovery"&&x.workspace_id===s.ws)!;expect(row).toBeDefined();
 const context=await service("agent_recovery_context",[row.step_id,row.lease_token]);
 return{p,row,context};
}
async function reserved(s:RecoveryScenario,count=1){
 const current=await reviewed(s),bindings:Binding[]=Array.from({length:count},(_,i)=>({tenantId:s.ws,actorId:s.stable+(i?`-binding-${i}`:""),generation:randomUUID(),epoch:String(current.p.initial_epoch),held:true}));
 const inspection:FixtureAck={...current.context.request,observedAt:new Date().toISOString(),bindings};
 const ready=await service("prepare_agent_recovery_release",[current.row.step_id,current.row.lease_token,JSON.stringify(inspection)]);
 const ack:FixtureAck={...inspection,action:"release",requestId:ready.request.requestId,nonce:ready.request.nonce,observedAt:new Date().toISOString(),bindings:bindings.map(b=>({...b,epoch:ready.request.epoch,held:false}))};
 return{...current,inspection,ready,ack};
}
async function held(s:RecoveryScenario){
 expect(await h.one("select enforcement_hold,status from public.agents where id=$1",[s.agent])).toMatchObject({enforcement_hold:true,status:"suspended"});
 expect((await h.one("select status from public.incidents where id=$1",[s.incident])).status).not.toBe("closed");
 expect((await h.one("select count(*)::int n from app.recovery_apply_guards")).n).toBe(0);
}
async function cancelFixtureStep(row:Record<string,unknown>){
 // Isolated contract fixture cleanup never clears the agent/incident hold.
 await service("complete_workflow_step",[row.step_id,row.lease_token,"skipped",JSON.stringify({reason:"isolated_negative_fixture_complete"}),null]);
}
beforeAll(async()=>{
 h=await createDb();await h.db.exec(`insert into auth.users(id,email,email_confirmed_at) values('${OWNER}','synthetic-recovery-owner@example.invalid',clock_timestamp()),('${SECURITY}','synthetic-recovery-security@example.invalid',clock_timestamp()),('${OTHER}','synthetic-recovery-other@example.invalid',clock_timestamp());
 insert into auth.mfa_factors(user_id,status) values('${OWNER}','verified'),('${SECURITY}','verified'),('${OTHER}','verified');`);
},120000);
afterAll(async()=>{await h?.db.close();});
describe("B34 reviewed recovery SQL authority and monotonicity (fixture ACKs)",()=>{
 it("requires current exact independent MFA reviews and rejects direct hold clearing",async()=>{
  const s=await scenario(),p=await s.propose();
  await expect(user(OTHER,"review_agent_recovery",[s.ws,p.id,"owner",p.scope_hash])).rejects.toThrow(/requires one/);
  await expect(user(OWNER,"review_agent_recovery",[s.ws,p.id,"owner",p.scope_hash],false)).rejects.toThrow(/multifactor|MFA/);
  await expect(user(OWNER,"review_agent_recovery",[s.ws,p.id,"owner","b".repeat(64)])).rejects.toThrow(/exact/);
  await user(OWNER,"review_agent_recovery",[s.ws,p.id,"owner",p.scope_hash]);
  await expect(user(OWNER,"review_agent_recovery",[s.ws,p.id,"security_admin",p.scope_hash])).rejects.toThrow(/unique/);
  await expect(h.db.query("update public.agents set enforcement_hold=false where id=$1",[s.agent])).rejects.toThrow(/reviewed coordinated/);
  expect((await h.as(OTHER,()=>h.db.query("select * from public.agent_recovery_proposals where workspace_id=$1",[s.ws]))).rows).toHaveLength(0);
  await expect(h.service(()=>h.db.query("insert into app.recovery_apply_guards values(pg_backend_pid(),txid_current(),$1,$2,2)",[p.id,s.agent]))).rejects.toThrow(/permission denied/);
 });
 it("retains the hold through epoch reservation, rejects wrong/stale proof, then queues fresh assessment",async()=>{
  const s=await scenario(),p=await s.propose();
  await user(OWNER,"review_agent_recovery",[s.ws,p.id,"owner",p.scope_hash]);await user(SECURITY,"review_agent_recovery",[s.ws,p.id,"security_admin",p.scope_hash]);
  const row=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows.find(x=>x.definition_key==="agent_recovery"&&x.workspace_id===s.ws)!;
  expect(row).toBeDefined();const c=await service("agent_recovery_context",[row.step_id,row.lease_token]);
  const inspection={...c.request,observedAt:new Date().toISOString(),bindings:[{tenantId:s.ws,actorId:s.stable,generation:randomUUID(),epoch:"2",held:true}]};
  await expect(service("prepare_agent_recovery_release",[row.step_id,row.lease_token,JSON.stringify({...inspection,nonce:randomUUID()})])).rejects.toThrow(/acknowledgment/);
  const ready=await service("prepare_agent_recovery_release",[row.step_id,row.lease_token,JSON.stringify(inspection)]);
  expect(ready.request).toMatchObject({action:"release",epoch:"3",expectedEpoch:"2"});
  expect((await h.one("select enforcement_hold,status,enforcement_epoch::text from public.agents where id=$1",[s.agent]))).toMatchObject({enforcement_hold:true,status:"suspended",enforcement_epoch:"3"});
  const ack={...inspection,action:"release",requestId:ready.request.requestId,nonce:ready.request.nonce,observedAt:new Date().toISOString(),bindings:[{...inspection.bindings[0],epoch:"3",held:false}]};
  await expect(service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify({...ack,bindings:[{...ack.bindings[0],held:true}]})])).rejects.toThrow(/readback/);
  expect(await service("complete_agent_recovery",[row.step_id,randomUUID(),JSON.stringify(ack)])).toMatchObject({fenced:true});
  expect(await service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify(ack)])).toMatchObject({completed:true,admission:"pending_reassessment"});
  expect((await h.one("select enforcement_hold,status,posture_valid_until from public.agents where id=$1",[s.agent]))).toMatchObject({enforcement_hold:false,status:"active",posture_valid_until:null});
  expect((await h.one("select status from public.incidents where id=$1",[s.incident])).status).toBe("closed");
  expect((await h.one("select count(*)::int n from app.recovery_apply_guards")).n).toBe(0);await drain();
  expect((await h.one("select posture_classification from public.agents where id=$1",[s.agent])).posture_classification).toBe("low_observed_risk");
 });
 it("new containment or removed reviewer authority invalidates pending recovery",async()=>{
  const s=await scenario(),p=await s.propose();await user(OWNER,"review_agent_recovery",[s.ws,p.id,"owner",p.scope_hash]);await user(SECURITY,"review_agent_recovery",[s.ws,p.id,"security_admin",p.scope_hash]);
  const row=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows.find(x=>x.definition_key==="agent_recovery"&&x.workspace_id===s.ws)!;
  await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2",[s.ws,SECURITY]);
  await expect(service("agent_recovery_context",[row.step_id,row.lease_token])).rejects.toThrow(/authority/);
  await h.db.query("update public.agents set enforcement_epoch=enforcement_epoch+1 where id=$1",[s.agent]);
  expect((await h.one("select enforcement_hold from public.agents where id=$1",[s.agent])).enforcement_hold).toBe(true);
  await cancelFixtureStep(row);
 });
 it("refuses absent, reported, wrong-material and cross-tenant remediation evidence without creating recovery authority",async()=>{
  const s=await scenario(),foreign=await user(OTHER,"create_workspace",["foreign-remediation-"+randomUUID().slice(0,8),"Separate synthetic remediation evidence"]);
  const payload={agent_id:s.agent,credential_id:s.material.credential_id,security_revision:s.revision,recovery_test_passed:true,fixture:true};
  const insert=async(workspace:string,assurance:string,body:object)=>(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Synthetic invalid recovery proof','Explicit negative SQL fixture',$2::public.assurance,$3::jsonb) returning id",[workspace,assurance,JSON.stringify(body)])).id;
  const reported=await insert(s.ws,"reported",payload),crossTenant=await insert(foreign,"verified",payload),wrongCredential=await insert(s.ws,"verified",{...payload,credential_id:randomUUID()}),wrongRevision=await insert(s.ws,"verified",{...payload,security_revision:"0"});
  for(const evidence of [null,[],[reported],[crossTenant],[wrongCredential],[wrongRevision]])await expect(user(OWNER,"propose_agent_recovery",[s.ws,s.agent,s.material.credential_id,evidence])).rejects.toThrow(/Current remediation/);
  expect((await h.one("select count(*)::int n from public.agent_recovery_proposals where workspace_id=$1",[s.ws])).n).toBe(0);await held(s);
 });
 it("requires explicit fresh well-formed ACK timestamps at both inspection and release boundaries",async()=>{
  const s=await scenario(),{row,context,p}=await reviewed(s),inspection:FixtureAck={...context.request,observedAt:new Date().toISOString(),bindings:[{tenantId:s.ws,actorId:s.stable,generation:randomUUID(),epoch:String(p.initial_epoch),held:true}]};
  const omit=(value:Record<string,unknown>)=>Object.fromEntries(Object.entries(value).filter(([key])=>key!=="observedAt"));
  const invalid=(value:Record<string,unknown>)=>[omit(value),{...value,observedAt:null},{...value,observedAt:new Date(Date.now()-31000).toISOString()},{...value,observedAt:"not-a-time"}];
  for(const ack of invalid(inspection)){
   await expect(service("prepare_agent_recovery_release",[row.step_id,row.lease_token,JSON.stringify(ack)])).rejects.toThrow(/acknowledgment|timestamp|syntax/);
   expect(String((await h.one("select enforcement_epoch from public.agents where id=$1",[s.agent])).enforcement_epoch)).toBe(String(p.initial_epoch));await held(s);
  }
  const ready=await service("prepare_agent_recovery_release",[row.step_id,row.lease_token,JSON.stringify(inspection)]),release={...inspection,action:"release",requestId:ready.request.requestId,nonce:ready.request.nonce,observedAt:new Date().toISOString(),bindings:inspection.bindings.map(b=>({...b,epoch:ready.request.epoch,held:false}))};
  for(const ack of invalid(release)){await expect(service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify(ack)])).rejects.toThrow(/acknowledgment|timestamp|syntax/);await held(s);}
  await cancelFixtureStep(row);
 });
 it("requires exactly the inspected downstream identities and receiver generations before any hold can clear",async()=>{
  const s=await scenario(),{row,ack}=await reserved(s,2),before=(await h.one("select count(*)::int n from public.evidence where workspace_id=$1 and source='Authenticated reviewed recovery'",[s.ws])).n;
  const variants=[ack.bindings.slice(0,1),[...ack.bindings,{...ack.bindings[0],actorId:"uninspected-binding",generation:randomUUID()}],ack.bindings.map((b,i)=>({...b,generation:i===0?randomUUID():b.generation})),[ack.bindings[0],ack.bindings[0]]];
  for(const bindings of variants){await expect(service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify({...ack,bindings})])).rejects.toThrow(/binding|generation/);await held(s);}
  expect((await h.one("select count(*)::int n from public.evidence where workspace_id=$1 and source='Authenticated reviewed recovery'",[s.ws])).n).toBe(before);
  await cancelFixtureStep(row);
 });
 it("invalidates old reviews after another rotation and never reuses stale proof or a second active credential",async()=>{
  const s=await scenario(),{row,p}=await reviewed(s);
  const material=await user(OWNER,"prepare_agent_remediation",[s.ws,s.agent,s.delegation,"synthetic-replacement-"+randomUUID(),new Date(Date.now()+3600000).toISOString()]);
  expect((await h.one("select revoked_at from public.agent_credentials where id=$1",[s.material.credential_id])).revoked_at).not.toBeNull();
  const active=(await h.db.query("select id from public.agent_credentials where workspace_id=$1 and agent_id=$2 and revoked_at is null and expires_at>clock_timestamp()",[s.ws,s.agent])).rows;expect(active).toHaveLength(1);expect(active[0]!.id).toBe(material.credential_id);
  expect((await h.db.query("select id from public.delegations where workspace_id=$1 and agent_id=$2 and revoked_at is null",[s.ws,s.agent])).rows).toEqual([{id:material.delegation_id}]);
  await expect(service("agent_recovery_context",[row.step_id,row.lease_token])).rejects.toThrow(/authority|remediation|epoch/);await held(s);await cancelFixtureStep(row);
  await s.observe();await drain();
  await expect(user(OWNER,"propose_agent_recovery",[s.ws,s.agent,material.credential_id,[s.evidence]])).rejects.toThrow(/Current remediation/);
  // Even new current-material proof cannot legitimize an unselected active key.
  await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'signed_request',$3,array['ledger.credit'],clock_timestamp()+interval '1 day')",[s.ws,s.agent,"synthetic-unselected-"+randomUUID()]);
  await s.observe();await drain();const revision=String((await h.one("select security_revision from public.agents where id=$1",[s.agent])).security_revision);
  const evidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Synthetic negative two-key proof','Explicit SQL fixture, not native proof','verified',$2::jsonb) returning id",[s.ws,JSON.stringify({agent_id:s.agent,credential_id:material.credential_id,security_revision:revision,recovery_test_passed:true,fixture:true})])).id;
  await expect(user(OWNER,"propose_agent_recovery",[s.ws,s.agent,material.credential_id,[evidence]])).rejects.toThrow(/Current remediation/);
  expect((await h.one("select state from public.agent_recovery_proposals where id=$1",[p.id])).state).not.toBe("reinstated");await held(s);
 });
 it("does not resurrect a root delegation revoked before containment while rotating held material",async()=>{
  const s=await scenario();
  // Historical revocation time is explicit isolated fixture setup, not a public
  // clock override or a modification the application permits a caller to make.
  await h.db.query("update public.delegations set revoked_at=(select max(local_block_at)-interval '1 second' from public.incidents where workspace_id=$1 and agent_id=$2) where id=$3",[s.ws,s.agent,s.delegation]);
  await expect(user(OWNER,"prepare_agent_remediation",[s.ws,s.agent,s.delegation,"synthetic-invalid-prior-"+randomUUID(),new Date(Date.now()+3600000).toISOString()])).rejects.toThrow(/effective at containment/);
  expect((await h.one("select revoked_at from public.agent_credentials where id=$1",[s.material.credential_id])).revoked_at).toBeNull();await held(s);
 });
 it("retains holds for superseded epochs, revoked then restored reviewer authority and expired worker leases independently",async()=>{
  for(const failure of ["epoch","reviewer","mfa","account","lease"] as const){
   const s=await scenario(),{row,ack}=await reserved(s);
   if(failure==="epoch")await h.db.query("update public.agents set enforcement_epoch=enforcement_epoch+1 where id=$1",[s.agent]);
   if(failure==="reviewer")await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2",[s.ws,SECURITY]);
   if(failure==="mfa")await h.db.query("delete from auth.mfa_factors where user_id=$1",[SECURITY]);
   if(failure==="account")await h.db.query("update auth.users set email_confirmed_at=null where id=$1",[SECURITY]);
   if(failure==="lease")await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[row.step_id]);
   if(failure==="lease")expect(await service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify(ack)])).toMatchObject({fenced:true});
   else await expect(service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify(ack)])).rejects.toThrow(/authority|remediation|epoch/);
   await held(s);
   // Restoring access enrolls current authority but must not resurrect the old
   // reviewed proposal or authorize its already-dispatched release.
   if(failure==="reviewer")await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",[s.ws,SECURITY]);
   if(failure==="mfa")await h.db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified')",[SECURITY]);
   if(failure==="account")await h.db.query("update auth.users set email_confirmed_at=clock_timestamp() where id=$1",[SECURITY]);
   if(["reviewer","mfa","account"].includes(failure)){
    await expect(service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify(ack)])).rejects.toThrow(/authority|remediation|epoch/);
    expect(new Date((await h.one("select expires_at from public.agent_recovery_proposals where id=(select subject_id from public.workflow_runs where id=$1)",[row.run_id])).expires_at).getTime()).toBeLessThanOrEqual(Date.now());await held(s);
   }
   if(failure==="lease"){
    const replacement=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows.find(x=>x.step_id===row.step_id)!;expect(replacement).toBeDefined();expect(replacement.lease_token).not.toBe(row.lease_token);
    expect(await service("complete_agent_recovery",[row.step_id,row.lease_token,JSON.stringify(ack)])).toMatchObject({fenced:true});await cancelFixtureStep(replacement);
   }else await cancelFixtureStep(row);
  }
 });
});
