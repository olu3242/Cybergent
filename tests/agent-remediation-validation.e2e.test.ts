// Controlled-local SQL/service-boundary fixtures. Auth/MFA, identity attestation,
// and authenticated ACK delivery are synthetic. Real RPCs establish containment,
// rotated material, telemetry, assessment, request and lease; no native business
// transport is constructed, and this is not hosted/downstream certification.
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps} from "@/lib/workflows/runtime";
import {securityOperations} from "@/lib/workflows/security-operations";

const OWNER="b2700000-0000-4000-8000-000000000001",SECURITY="b2700000-0000-4000-8000-000000000002";
let h:Awaited<ReturnType<typeof createDb>>;
type Claim={step_id:string;lease_token:string;definition_key:string;workspace_id:string;run_id:string};
type ValidationRequest={protocol:1;kind:"recovery";action:"inspect";requestId:string;nonce:string;workspaceId:string;connectionId:string;agentId:string;proposalHash:string};
type ValidationContext={request:ValidationRequest;authorized_until:string};
type Ack=ValidationRequest&{observedAt:string;bindings:{tenantId:string;actorId:string;generation:string;epoch:string;held:boolean}[]};
const user=async<T=Record<string,unknown>>(actor:string,fn:string,args:unknown[]):Promise<T>=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:true})).r;
const service=async<T=Record<string,unknown>>(fn:string,args:unknown[]):Promise<T>=>(await h.service(()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args))).r;
const claims=async()=>(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows as Claim[];

async function assess(){
 for(let turn=0;turn<10;turn++){
  const result=await runWorkflowSteps({rpc:async(fn,params={})=>{
   const values=Object.values(params),sql=`public.${fn}(${Object.keys(params).map((key,i)=>`${key}=>$${i+1}`).join(",")})`;
   return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${sql}`,values)).rows:(await h.one(`select ${sql} r`,values)).r),error:null};
  }},securityOperations,{limit:50,concurrency:1});
  expect(result.failed+result.retried+result.unrecorded).toBe(0);
  if(!result.claimed)return;
 }
 throw new Error("Controlled SQL assessment fixture did not settle");
}
async function fixture(){
 const workspace=await user<string>(OWNER,"create_workspace",["held-validation-"+randomUUID().slice(0,8),"Synthetic held readiness validation"]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",[workspace,SECURITY]);
 const connection=(await user<{id:string}>(OWNER,"admin_save_connection",[workspace,null,JSON.stringify({name:"Synthetic held readback boundary",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 const stable="HELD-VALIDATION-"+randomUUID();
 const agent=(await user<{id:string}>(OWNER,"admin_save_agent",[workspace,null,JSON.stringify({stable_id:stable,name:"Synthetic held agent",owner:"Synthetic accountable operator",runtime_binding:"held-validation-fixture/v1",connection_id:connection})])).id;
 // Isolated human identity attestation only. This does not claim independent
 // verification of a real workload, organization, provider or customer journey.
 await h.db.query("update public.agents set identity='verified' where id=$1",[agent]);
 await h.db.query("insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,payload) values($1,'fixture.identity_attestation','user',$2,'agent',$3,'Synthetic identity attestation for isolated held-validation SQL predicates','{\"synthetic\":true,\"hosted\":\"BLOCKED\"}')",[workspace,OWNER,agent]);
 await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'signed_request',$3,array['ledger.credit'],clock_timestamp()+interval '1 day')",[workspace,agent,"synthetic-old-"+randomUUID()]);
 const delegation=(await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic accountable operator',array['ledger.credit'],array['accounts'],clock_timestamp()+interval '1 day') returning id",[workspace,agent])).id;
 const key=(await h.one("insert into public.api_keys(workspace_id,connection_id,name,prefix,key_hash,scopes) values($1,$2,'Synthetic telemetry',$3,'fixture',array['discovery:write','decisions:write']) returning id",[workspace,connection,randomUUID().slice(0,8)])).id;
 const observe=()=>service("ingest_discovery_event",[workspace,connection,key,JSON.stringify({idempotency_key:"held-validation-source-"+randomUUID(),stable_id:stable,name:stable,origin:"internal",owner:"Synthetic accountable operator",permissions:["ledger.credit"],tools:["ledger.credit"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]);
 await observe();await assess();
 await user(OWNER,"configure_security_response",[workspace,true,"critical",new Date(Date.now()+600_000).toISOString()]);
 const incident=(await h.one("insert into public.incidents(workspace_id,title,severity,agent_id) values($1,'Synthetic acknowledged held incident','critical',$2) returning id",[workspace,agent])).id;
 const containment=(await claims()).find(row=>row.definition_key==="incident_containment"&&row.workspace_id===workspace)!;expect(containment).toBeDefined();
 const {request}=await service<{request:{requestId:string;nonce:string;epoch:string}}>("prepare_incident_fence",[containment.step_id,containment.lease_token]);
 await service("record_incident_fence_ack",[containment.step_id,containment.lease_token,request.requestId,JSON.stringify({contract:3,requestId:request.requestId,nonce:request.nonce,connectionId:connection,agentId:stable,epoch:request.epoch,held:true,status:"fenced",observedAt:new Date().toISOString(),bindings:[{tenantId:workspace,actorId:stable,epoch:request.epoch,held:true,invalidatedGrants:0}]})]);
 const material=await user<{credential_id:string}>(OWNER,"prepare_agent_remediation",[workspace,agent,delegation,"synthetic-rotated-"+randomUUID(),new Date(Date.now()+3_600_000).toISOString()]);
 await observe();await assess();
 const validation=await user<{validation_id:string;run_id:string}>(SECURITY,"request_agent_remediation_validation",[workspace,agent,material.credential_id]);
 const step=(await claims()).find(row=>row.definition_key==="agent_remediation_validation"&&row.run_id===validation.run_id)!;expect(step).toBeDefined();
 const context=await service<ValidationContext>("agent_remediation_validation_context",[step.step_id,step.lease_token]);
 expect(context.request).toMatchObject({protocol:1,kind:"recovery",action:"inspect",workspaceId:workspace,connectionId:connection,agentId:stable,requestId:validation.validation_id});
 expect(Date.parse(context.authorized_until)).toBeGreaterThan(Date.now());
 const epoch=(await h.one("select enforcement_epoch::text value from public.agents where id=$1",[agent])).value as string;
 const generation=randomUUID();
 const ack=():Ack=>({...context.request,observedAt:new Date().toISOString(),bindings:[{tenantId:workspace,actorId:stable,generation,epoch,held:true}]});
 return{workspace,agent,connection,stable,incident,credential:material.credential_id,validation,step,context,epoch,ack};
}
type Fixture=Awaited<ReturnType<typeof fixture>>;
async function noRelease(s:Fixture){
 expect(await h.one("select status,enforcement_hold,enforcement_epoch::text epoch from public.agents where workspace_id=$1 and id=$2",[s.workspace,s.agent])).toEqual({status:"suspended",enforcement_hold:true,epoch:s.epoch});
 expect((await h.one("select status from public.incidents where id=$1",[s.incident])).status).not.toBe("closed");
 for(const table of ["agent_recovery_proposals","assignment_runs","action_requests"])expect((await h.one(`select count(*)::int n from public.${table} where workspace_id=$1`,[s.workspace])).n).toBe(0);
 expect((await h.one("select count(*)::int n from app.execution_attempts attempt join public.action_requests request on request.id=attempt.request_id where request.workspace_id=$1",[s.workspace])).n).toBe(0);
 expect((await h.one("select count(*)::int n from app.recovery_apply_guards where agent_id=$1",[s.agent])).n).toBe(0);
}
async function noReadinessEvidence(s:Fixture){
 expect((await h.one("select evidence_id from app.agent_remediation_validations where id=$1",[s.validation.validation_id])).evidence_id).toBeNull();
 expect((await h.one("select count(*)::int n from public.evidence where workspace_id=$1 and source='Authenticated held remediation readiness'",[s.workspace])).n).toBe(0);
 expect((await h.one("select status,output from public.workflow_steps where id=$1",[s.step.step_id]))).toMatchObject({status:"leased",output:{}});
 await noRelease(s);
}
async function cancel(s:Fixture){
 // Test-only terminal cleanup prevents another fixture's assessment worker from
 // encountering this intentionally denied lease. No held agent is released.
 await service("complete_workflow_step",[s.step.step_id,s.step.lease_token,"skipped",JSON.stringify({reason:"isolated_validation_negative_complete"}),null]);
}
beforeAll(async()=>{
 h=await createDb();
 await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'held-owner@example.invalid',clock_timestamp()),($2,'held-security@example.invalid',clock_timestamp())",[OWNER,SECURITY]);
 await h.db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified'),($2,'verified')",[OWNER,SECURITY]);
},120_000);
afterAll(async()=>{await h?.db.close();});

describe("held remediation validation completion; current context and trusted-service ACK fixtures",()=>{
 it("records exactly one current held-readiness evidence item for a valid ACK without releasing execution",async()=>{
  const s=await fixture();await noReadinessEvidence(s);
  const result=await service<{completed:boolean;evidence_id:number;execution:string}>("complete_agent_remediation_validation",[s.step.step_id,s.step.lease_token,JSON.stringify(s.ack())]);
  expect(result).toMatchObject({completed:true,execution:"held"});expect(result.evidence_id).toBeTruthy();
  const evidence=await h.one("select id,payload from public.evidence where workspace_id=$1 and source='Authenticated held remediation readiness'",[s.workspace]);
  expect(evidence.payload).toMatchObject({validation_id:s.validation.validation_id,agent_id:s.agent,credential_id:s.credential,recovery_test_passed:true,authenticated_readback:{agentId:s.stable,bindings:[{held:true}]}});
  expect(String(evidence.id)).toBe(String(result.evidence_id));
  expect(String((await h.one("select evidence_id from app.agent_remediation_validations where id=$1",[s.validation.validation_id])).evidence_id)).toBe(String(result.evidence_id));
  expect((await h.one("select status from public.workflow_steps where id=$1",[s.step.step_id])).status).toBe("done");
  expect(await service("complete_agent_remediation_validation",[s.step.step_id,s.step.lease_token,JSON.stringify(s.ack())])).toEqual({fenced:true});
  expect((await h.one("select count(*)::int n from public.evidence where workspace_id=$1 and source='Authenticated held remediation readiness'",[s.workspace])).n).toBe(1);
  await noRelease(s);
 });
 it("rejects otherwise valid scope, nonce and agent ACK substitutions after a successful current-context lookup",async()=>{
  const s=await fixture();
  try{
   for(const key of ["requestId","nonce","workspaceId","connectionId","agentId","proposalHash"] as const){
    const ack={...s.ack(),[key]:key==="proposalHash"?"0".repeat(64):randomUUID()};
    await expect(service("complete_agent_remediation_validation",[s.step.step_id,s.step.lease_token,JSON.stringify(ack)])).rejects.toThrow(/Exact scoped recovery acknowledgment required/);
    await noReadinessEvidence(s);
   }
  }finally{await cancel(s);}
 });
 it("rejects an exact fresh ACK whose receiver reports held=false without recording readiness or recovery",async()=>{
  const s=await fixture(),ack=s.ack();ack.bindings=ack.bindings.map(binding=>({...binding,held:false}));
  try{
   await expect(service("complete_agent_remediation_validation",[s.step.step_id,s.step.lease_token,JSON.stringify(ack)])).rejects.toThrow(/Actual held receiver readback required/);
   await noReadinessEvidence(s);
  }finally{await cancel(s);}
 });
 it("rechecks current authorizer role and finite authority after context lookup, even if membership is restored",async()=>{
  for(const lost of ["membership","expiry"] as const){
   const s=await fixture();
   try{
    if(lost==="membership")await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2 and role='security_admin'",[s.workspace,SECURITY]);
    else await h.db.query("update app.agent_remediation_validations set authorized_until=clock_timestamp()-interval '1 second' where id=$1",[s.validation.validation_id]);
    await expect(service("complete_agent_remediation_validation",[s.step.step_id,s.step.lease_token,JSON.stringify(s.ack())])).rejects.toThrow(/Current read-only held remediation authority and readiness unavailable/);
    await noReadinessEvidence(s);
    if(lost==="membership"){
     await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",[s.workspace,SECURITY]);
     await expect(service("complete_agent_remediation_validation",[s.step.step_id,s.step.lease_token,JSON.stringify(s.ack())])).rejects.toThrow(/Current read-only held remediation authority and readiness unavailable/);
     await noReadinessEvidence(s);
    }
   }finally{await cancel(s);}
  }
 });
});
