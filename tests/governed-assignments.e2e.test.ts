import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {Client} from "pg";
import {createDb} from "../scripts/db-harness.mjs";
import {createGovernedFixture} from "./governance-fixture";
import {bindingHash} from "@/lib/engine";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
const OWNER="78000000-0000-4000-8000-000000000001",ACCOUNTABLE="78000000-0000-4000-8000-000000000002",OTHER="78000000-0000-4000-8000-000000000003";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,connection:string,key:string,seq=0;
const agents:string[]=[],delegations:string[]=[];
type Fixture=Awaited<ReturnType<typeof createGovernedFixture>>;
const rpc=async(user:string,fn:string,args:unknown[],mfa=true)=>(await h.as(user,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
async function drain(){for(let tick=0;tick<20;tick++){const result=await h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{const names=Object.keys(args),expr=`public.${fn}(${names.map((n,i)=>`${n} => $${i+1}`).join(",")})`,values=Object.values(args);return{data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r,error:null};}},WORKFLOWS,{limit:50}));expect(result.retried).toBe(0);if(!result.claimed)return;}throw new Error("fixture jobs did not drain");}
async function makePayload(index:number,fixture:Fixture,patch:Record<string,unknown>={}){const body={action:"load.assign",resource:"loads",sensitivity:"protected" as const,destination:null,amount:null as number|null,recordCount:null as number|null,params:fixture.params,...patch};
 return {agent_id:agents[index],agent_label:"Synthetic governed workload",connection_id:connection,credential_fingerprint:`sha256:governed-${index}`,authorization_delegation_id:delegations[index],
  action:body.action,resource:body.resource,sensitivity:body.sensitivity,destination:body.destination,amount:body.amount,record_count:body.recordCount,params:body.params,
  binding_hash:await bindingHash(agents[index]!,body),idempotency_key:`governed-operation-${++seq}`,outcome:"allowed",enforcement:"enforced",checks:[],reasons:[],required_approvals:0,approver_roles:[],policy_version:1};}
async function record(index:number,fixture:Fixture,patch:Record<string,unknown>={}){const p=await makePayload(index,fixture,patch);return(await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) r",[ws,key,JSON.stringify(p)]))).r.request;}
async function claim(request:{id:string;ref:string;binding_hash:string},index=0,client?:Client){const context=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[ws,connection,`GOVERNED-${index}`,`sha256:governed-${index}`]))).r;
 const args=[ws,request.ref,key,connection,request.binding_hash,`sha256:governed-${index}`,delegations[index],JSON.stringify(context)];
 return client?(await client.query("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) r",args)).rows[0].r:(await h.service(()=>h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) r",args))).r;}
async function admit(request:{ref:string;binding_hash:string},grant:{attemptId:string;epoch:string},index=0){
 const context=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[ws,connection,`GOVERNED-${index}`,`sha256:governed-${index}`]))).r;
 const result=(await h.service(()=>h.one("select public.admit_gateway_execution($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) r",[ws,request.ref,key,connection,request.binding_hash,grant.attemptId,`sha256:governed-${index}`,delegations[index],JSON.stringify(context),grant.epoch]))).r;
 expect(result.status).toBe("admission_granted");return result;
}
beforeAll(async()=>{h=await createDb();await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${ACCOUNTABLE}'),('${OTHER}')`);ws=await rpc(OWNER,"create_workspace",["governed-assignments","Synthetic governance assignments"]);await rpc(OTHER,"create_workspace",["other-governance","Other synthetic tenant"]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver')",[ws,ACCOUNTABLE]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",[ws,ACCOUNTABLE]);
 await rpc(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic internal business records only; no real personal data or third-party disclosure in this fixture.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 connection=(await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Governed synthetic boundary','api_gateway',true,true) returning id",[ws])).id;
 key=(await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Governed synthetic key','governed01','fixture',array['decisions:write','outcomes:write','discovery:write']) returning id",[ws])).id;
 for(let index=0;index<2;index++){
  const agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id) values($1,$2,$2,'internal','Synthetic accountable operator',true,$3,$4) returning id",[ws,`GOVERNED-${index}`,`synthetic-governed/v${index}`,connection])).id;agents.push(agent);
  await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'synthetic',$3,array['load.assign'],clock_timestamp()+interval '1 day')",[ws,agent,`sha256:governed-${index}`]);
  delegations.push((await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic operating principal',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day') returning id",[ws,agent])).id);
  await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,connection,key,JSON.stringify({idempotency_key:`governed-telemetry-${index}`,stable_id:`GOVERNED-${index}`,name:`GOVERNED-${index}`,origin:"internal",owner:"Synthetic accountable operator",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));
 }await drain();
},60000);afterAll(async()=>{await h?.db.close();});
describe("R02/R06 governed assignments, immutable revisions and ancestor hard budgets",()=>{
 it("requires the named accountable owner's fresh authorization and isolates assignment data",async()=>{
  const fixture=await createGovernedFixture(h,ws,OWNER,agents[0]!);const scope={...fixture.scope,accountable_owner:ACCOUNTABLE};
  const assignment=await rpc(OWNER,"create_governance_assignment",[ws,agents[0],fixture.deployment.id,JSON.stringify(scope)]);
  await expect(rpc(OWNER,"authorize_governance_assignment",[ws,assignment.id,1])).rejects.toThrow(/named accountable owner/);
  await expect(rpc(ACCOUNTABLE,"authorize_governance_assignment",[ws,assignment.id,1],false)).rejects.toThrow(/multifactor/);
  expect((await rpc(ACCOUNTABLE,"authorize_governance_assignment",[ws,assignment.id,1])).status).toBe("authorized");
  expect((await h.as(OTHER,()=>h.db.query("select * from public.assignment_revisions where workspace_id=$1",[ws]))).rows).toHaveLength(0);
  await expect(h.db.query("update public.assignment_revisions set scope='{}' where assignment_id=$1",[assignment.id])).rejects.toThrow(/append-only/);
 });
 it("material revision invalidates old actions and preserves spending across stable assignment revisions",async()=>{
  const fixture=await createGovernedFixture(h,ws,OWNER,agents[0]!,{action_limit:1});const committed=await record(0,fixture),pending=await record(0,fixture);
  expect((await claim(committed)).proceed).toBe(true);
  const scope={...fixture.scope,objective:"Revised synthetic task objective under the same hard budget"};await rpc(OWNER,"revise_governance_assignment",[ws,fixture.assignment.id,1,JSON.stringify(scope)]);
  expect(await claim(pending)).toMatchObject({proceed:false,status:"assignment_unavailable"});
  expect(await claim(committed)).toMatchObject({proceed:false,status:"dispatch_claimed"});
  await rpc(OWNER,"authorize_governance_assignment",[ws,fixture.assignment.id,2]);const run=await rpc(OWNER,"start_assignment_run",[ws,fixture.assignment.id,2,`revision-two-${++seq}`]);
  const next={...fixture,params:{...fixture.params,assignmentRevision:2,assignmentRunId:run.id}},request=await record(0,next);
  await expect(claim(request)).rejects.toThrow(/hard cumulative budget exceeded/);
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[request.id])).n).toBe(0);
  await expect(h.db.query("update public.governance_assignments set current_revision=1 where id=$1",[fixture.assignment.id])).rejects.toThrow(/cannot be restored/);
 });
 it("children cannot expand scope, destination, lifetime, delegation depth or hard limits, and cannot create cycles",async()=>{
  const parent=await createGovernedFixture(h,ws,OWNER,agents[0]!,{allow_delegation:true,amount_limit:1000,record_limit:10,action_limit:4});
  const childScope={...parent.scope,parent_assignment_id:parent.assignment.id,parent_revision:1,allow_delegation:false,max_depth:7,amount_limit:600,record_limit:6,action_limit:2};
  await expect(createGovernedFixture(h,ws,OWNER,agents[1]!,{...childScope,actions:["load.delete"]})).rejects.toThrow(/cannot expand parent/);
  await expect(createGovernedFixture(h,ws,OWNER,agents[1]!,{...childScope,destinations:["unapproved-recipient"]})).rejects.toThrow(/cannot expand parent/);
  await expect(createGovernedFixture(h,ws,OWNER,agents[1]!,{...childScope,amount_limit:2000})).rejects.toThrow(/cannot expand parent/);
  const child=await createGovernedFixture(h,ws,OWNER,agents[1]!,childScope);
  await expect(rpc(OWNER,"revise_governance_assignment",[ws,parent.assignment.id,1,JSON.stringify({...childScope,parent_assignment_id:child.assignment.id,max_depth:6})])).rejects.toThrow(/cycle/);
 });
 it("consumes cumulative financial and record budgets across siblings and every ancestor atomically",async()=>{
  const parent=await createGovernedFixture(h,ws,OWNER,agents[0]!,{allow_delegation:true,amount_limit:1000,record_limit:10,action_limit:5});
  const common={...parent.scope,parent_assignment_id:parent.assignment.id,parent_revision:1,allow_delegation:false,max_depth:7,amount_limit:800,record_limit:8,action_limit:3};
  const a=await createGovernedFixture(h,ws,OWNER,agents[0]!,common),b=await createGovernedFixture(h,ws,OWNER,agents[1]!,common);
  const first=await record(0,a,{amount:600,recordCount:6});expect((await claim(first)).proceed).toBe(true);
  const second=await record(1,b,{amount:500,recordCount:5});await expect(claim(second,1)).rejects.toThrow(/hard cumulative budget exceeded/);
  expect((await h.one("select count(*)::int n from public.assignment_budget_ledger where request_id=$1",[first.id])).n).toBe(2);
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[second.id])).n).toBe(0);
 });
 it("unknown/in-flight outcomes retain budget until independent final no-effect proof and cannot close a run",async()=>{
  const fixture=await createGovernedFixture(h,ws,OWNER,agents[0]!,{action_limit:1}),first=await record(0,fixture),attempt=await claim(first);
  await h.service(()=>h.one("select public.report_gateway_resume_outcome($1,$2,$3,$4,false,'{}')",[ws,first.id,first.binding_hash,attempt.attemptId]));
  await expect(rpc(OWNER,"set_assignment_run_status",[ws,fixture.run.id,"completed","Synthetic review of task completion"])).rejects.toThrow(/reconcile/);
  const nextRun=await rpc(OWNER,"start_assignment_run",[ws,fixture.assignment.id,1,`uncertain-budget-next-${++seq}`]);
  const second=await record(0,{...fixture,params:{...fixture.params,assignmentRunId:nextRun.id}});await expect(claim(second)).rejects.toThrow(/hard cumulative budget exceeded/);
  const noEffect=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values($1,'Controlled final no-effect reconciliation fixture','Independent system-of-record reconciliation','verified',$2,$3::jsonb) returning id",[ws,first.id,JSON.stringify({outcome:"not_executed",logical_operation_id:first.id,synthetic:true})])).id;
  await expect(rpc(OWNER,"reconcile_assignment_reservation",[ws,first.id,noEffect])).rejects.toThrow(/permission denied/);
  await expect(h.service(()=>h.one("select public.reconcile_assignment_reservation($1,$2,$3)",[ws,first.id,noEffect]))).rejects.toThrow(/live execution capability/);
  const verifierConnection=(await h.one("insert into public.connections(workspace_id,name,kind,can_confirm) values($1,'Controlled independent terminal operation fixture','api_gateway',true) returning id",[ws])).id;
  const verifierKey=(await h.one("insert into public.api_keys(workspace_id,connection_id,name,prefix,key_hash,scopes) values($1,$2,'Dedicated finality fixture','finality01','fixture',array['outcomes:write']) returning id",[ws,verifierConnection])).id;
  const verifier=await rpc(OWNER,"configure_independent_outcome_verifier",[ws,verifierConnection,verifierKey,"Controlled finality fixture","Controlled provider contract: terminal tombstone permanently fences this exact operation before reporting terminal_no_effect."]);
  await expect(rpc(OWNER,"review_independent_outcome_verifier",[ws,verifier.id,true])).rejects.toThrow(/independent human/);
  await rpc(ACCOUNTABLE,"review_independent_outcome_verifier",[ws,verifier.id,true]);
  const sendProof=(patch:Record<string,unknown>={})=>h.service(async()=>{
   const now=(await h.one("select clock_timestamp()::text stamp")).stamp;
   const proof={key:verifierKey,verifier:verifier.id,request:first.id,attempt:attempt.attemptId,binding:first.binding_hash,operation:first.id,state:"terminal_no_effect",reference:"controlled-provider:durable-terminal-tombstone:"+first.id,observed:now,finalized:now,event:`finality-fixture-${++seq}`,...patch};
   return(await h.one("select public.record_independent_no_effect($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) r",[ws,proof.key,proof.verifier,proof.request,proof.attempt,proof.binding,proof.operation,proof.state,proof.reference,proof.observed,proof.finalized,proof.event])).r;
  });
  await expect(sendProof()).rejects.toThrow(/live execution capability/);
  // Controlled clock fixture: the original dispatch is unresolved and its grant has expired.
  await h.db.query("update app.execution_attempts set valid_until=clock_timestamp()-interval '1 second' where id=$1",[attempt.attemptId]);
  await expect(h.service(()=>h.one("select public.reconcile_assignment_reservation($1,$2,$3)",[ws,first.id,noEffect]))).rejects.toThrow(/attempt-bound terminal no-effect/);
  await expect(sendProof({state:"absent"})).rejects.toThrow(/absence is insufficient/);
  await expect(sendProof({attempt:crypto.randomUUID()})).rejects.toThrow(/independent verifier/);
  await expect(sendProof({binding:"0".repeat(64)})).rejects.toThrow(/attempt\/binding/);
  await expect(sendProof({operation:crypto.randomUUID()})).rejects.toThrow(/attempt\/binding/);
  await expect(sendProof({observed:"2020-01-01T00:00:00Z",finalized:"2020-01-01T00:00:00Z"})).rejects.toThrow(/post-expiry/);
  await expect(sendProof({key})).rejects.toThrow(/independent verifier/);
  await expect(sendProof({reference:"Bearer reusable-credential"})).rejects.toThrow(/known reusable credentials/);
  await expect(sendProof({event:"Bearer reusable-credential"})).rejects.toThrow(/known reusable credentials/);
  expect((await h.one("select status from public.assignment_budget_ledger where request_id=$1",[first.id])).status).toBe("unknown");
  // The controlled independently authenticated source asserts a durable terminal operation tombstone,
  // not a point-in-time absence. No live production provider finality is claimed by this fixture.
  expect(await sendProof()).toMatchObject({released:true,replay:false});
  expect((await h.one("select status from public.assignment_budget_ledger where request_id=$1",[first.id])).status).toBe("released");
  const secondGrant=await claim(second);expect(secondGrant.proceed).toBe(true);await admit(second,secondGrant);
  await h.service(()=>h.one("select public.report_gateway_resume_outcome($1,$2,$3,$4,true,$5::jsonb)",[ws,second.id,second.binding_hash,secondGrant.attemptId,JSON.stringify({receipt_id:"controlled-reported-receipt:"+second.id})]));
  await h.db.query("update app.execution_attempts set valid_until=clock_timestamp()-interval '1 second' where id=$1",[secondGrant.attemptId]);
  const accountedBefore=(await h.db.query("select * from public.assignment_budget_ledger where request_id=$1 order by id",[second.id])).rows;
  const originalRuntime=await h.one("select confirmed,receipt from app.execution_attempts where id=$1",[secondGrant.attemptId]);
  expect(await sendProof({request:second.id,attempt:secondGrant.attemptId,binding:second.binding_hash,operation:second.id})).toMatchObject({released:false,conflict:true,status:"outcome_unknown"});
  expect((await h.db.query("select * from public.assignment_budget_ledger where request_id=$1 order by id",[second.id])).rows).toEqual(accountedBefore);
  expect(accountedBefore.every(row=>row.status==="accounted")).toBe(true);
  expect(await h.one("select confirmed,receipt from app.execution_attempts where id=$1",[secondGrant.attemptId])).toEqual(originalRuntime);
  expect((await h.one("select status,outcome_assurance from public.action_requests where id=$1",[second.id]))).toEqual({status:"outcome_unknown",outcome_assurance:"unknown"});
  expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and subject_id=$2 and type='outcome.conflict'",[ws,second.id])).n).toBe(1);
  expect((await h.service(()=>h.one("select public.report_gateway_resume_outcome($1,$2,$3,$4,true,$5::jsonb) r",[ws,second.id,second.binding_hash,secondGrant.attemptId,JSON.stringify(originalRuntime.receipt)]))).r).toMatchObject({status:"outcome_unknown",replay:true});
  const conflictedRun=(await h.one("select assignment_run_id from public.action_requests where id=$1",[second.id])).assignment_run_id;
  expect((await h.one("select status from public.assignment_runs where id=$1",[conflictedRun])).status).toBe("reconciling");
  await expect(rpc(OWNER,"set_assignment_run_status",[ws,conflictedRun,"completed","Actual contradictory finality remains unresolved"])).rejects.toThrow(/reconcile/);
 });
 it("bounds issued grants by ancestor deadlines and preserves parent lifecycle generations",async()=>{
  const parent=await createGovernedFixture(h,ws,OWNER,agents[0]!,{allow_delegation:true,expires_at:new Date(Date.now()+20000).toISOString()});
  const child=await createGovernedFixture(h,ws,OWNER,agents[1]!,{...parent.scope,parent_assignment_id:parent.assignment.id,parent_revision:1,allow_delegation:false,max_depth:7});
  const pending=await record(1,child);
  await h.db.query("update public.agents set status='suspended' where id=$1",[agents[0]]);
  await h.db.query("update public.agents set status='active' where id=$1",[agents[0]]);await drain();
  await expect(claim(pending,1)).rejects.toThrow(/originating credential or delegated authority changed/);
  const current=await record(1,child),grant=await claim(current,1);expect(grant.proceed).toBe(true);
  expect(Date.parse(grant.validUntil)).toBeLessThanOrEqual(Date.parse(parent.scope.expires_at));
 });
 it("rejects known reusable credentials before direct RPC persistence and append-only audit",async()=>{
  const fixture=await createGovernedFixture(h,ws,OWNER,agents[0]!);
  const count=async()=>(await h.one("select (select count(*) from public.assignment_revisions where workspace_id=$1)::int revisions,(select count(*) from public.governed_deployments where workspace_id=$1)::int deployments,(select count(*) from public.events where workspace_id=$1)::int events",[ws]));
  const before=await count();
  for(const patch of [{objective:"Synthetic task Bearer reusable-credential"},{purpose:"-----BEGIN PRIVATE KEY-----"},{data_subjects:["eyJabc.eyJdef.signature"]}]){
   await expect(rpc(OWNER,"create_governance_assignment",[ws,agents[0],fixture.deployment.id,JSON.stringify({...fixture.scope,...patch})])).rejects.toThrow(/known reusable credentials/);
   await expect(rpc(OWNER,"revise_governance_assignment",[ws,fixture.assignment.id,1,JSON.stringify({...fixture.scope,...patch})])).rejects.toThrow(/known reusable credentials/);
  }
  await expect(rpc(OWNER,"register_governed_deployment",[ws,agents[0],"cg_live_abcd1234_abcdefghijkl","test","synthetic-governed/v0"])).rejects.toThrow(/known reusable credentials/);
  await expect(rpc(OWNER,"set_assignment_status",[ws,fixture.assignment.id,"suspended","Bearer reusable-credential"])).rejects.toThrow(/known reusable credentials/);
  await expect(rpc(OWNER,"set_assignment_run_status",[ws,fixture.run.id,"completed","Bearer reusable-credential"])).rejects.toThrow(/known reusable credentials/);
  await expect(rpc(OWNER,"revoke_governed_deployment",[ws,fixture.deployment.id,"Bearer reusable-credential"])).rejects.toThrow(/known reusable credentials/);
  await expect(rpc(OWNER,"start_assignment_run",[ws,fixture.assignment.id,1,"Bearer reusable-credential"])).rejects.toThrow(/known reusable credentials/);
  await expect(rpc(OWNER,"configure_independent_outcome_verifier",[ws,connection,key,"Bearer reusable-credential","Documented terminal-operation finality contract fixture"])).rejects.toThrow(/known reusable credentials/);
  expect(await count()).toEqual(before);
 });
 it.skipIf(!process.env.CG_TEST_DATABASE_URL)("admits only the parent action budget across eight independent PostgreSQL claims",async()=>{
  const parent=await createGovernedFixture(h,ws,OWNER,agents[0]!,{allow_delegation:true,action_limit:3});
  const children:Fixture[]=[];for(let index=0;index<2;index++)children.push(await createGovernedFixture(h,ws,OWNER,agents[index]!,{...parent.scope,parent_assignment_id:parent.assignment.id,parent_revision:1,allow_delegation:false,max_depth:7,action_limit:3}));
  const requests:{id:string;ref:string;binding_hash:string}[]=[];for(let i=0;i<8;i++)requests.push(await record(i%2,children[i%2]!));
  const contexts:Record<string,unknown>[]=[];for(let i=0;i<2;i++)contexts.push((await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[ws,connection,`GOVERNED-${i}`,`sha256:governed-${i}`]))).r);
  const target=new URL(process.env.CG_TEST_DATABASE_URL!);target.pathname="/"+(await h.one("select current_database() name")).name;const clients:Client[]=[];
  try{for(let i=0;i<8;i++){const client=new Client({connectionString:target.href});await client.connect();await client.query("set role service_role");clients.push(client);}
   const results=await Promise.allSettled(clients.map((client,i)=>client.query("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) r",[ws,requests[i]!.ref,key,connection,requests[i]!.binding_hash,`sha256:governed-${i%2}`,delegations[i%2],JSON.stringify(contexts[i%2])])));
   expect(results.filter(r=>r.status==='fulfilled'&&r.value.rows[0].r.proceed)).toHaveLength(3);expect(results.filter(r=>r.status==='rejected')).toHaveLength(5);
   expect((await h.one("select count(*)::int n from public.assignment_budget_ledger where ancestor_assignment_id=$1 and status<>'released'",[parent.assignment.id])).n).toBe(3);
  }finally{await Promise.all(clients.map(client=>client.end()));}
 },60000);
 it("revocation and missing assignment prevent new protected execution without bypassing business records",async()=>{
  const fixture=await createGovernedFixture(h,ws,OWNER,agents[0]!),pending=await record(0,fixture);await rpc(OWNER,"set_assignment_status",[ws,fixture.assignment.id,"suspended","Synthetic containment review"]);
  expect(await claim(pending)).toMatchObject({proceed:false,status:"assignment_unavailable"});
  const missing=await record(0,{...fixture,params:{} as Fixture['params']});expect(missing.outcome).toBe("blocked");
 });
});
