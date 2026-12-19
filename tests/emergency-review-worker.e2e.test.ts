// Synthetic setup/human identities, actual approved RPCs and registered worker.
// Due-time injection avoids waiting24h; no real human/hosted acceptance is claimed.
import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps,WORKFLOWS,type RpcClient} from "@/lib/workflows";
const OWNER="99700000-0000-4000-8000-000000000001",APPROVER="99700000-0000-4000-8000-000000000002",SECURITY="99700000-0000-4000-8000-000000000003";
let h:Awaited<ReturnType<typeof createDb>>,workspace:string,agent:string;
const claimed:{step_id:string;lease_token:string;definition_key:string}[]=[];
const rpc:RpcClient["rpc"]=async(fn,args={})=>{
 const names=Object.keys(args),values=Object.values(args).map(value=>value!==null&&typeof value==="object"?JSON.stringify(value):value);
 const expression=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
 try{const data=await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} result`,values)).result);
  if(fn==="claim_workflow_steps")claimed.push(...data);return{data,error:null};}
 catch(error){return{data:null,error:{message:(error as Error).message}};}
};
async function emergency(){
 const binding=randomUUID().replaceAll("-","").repeat(2);
 const decision=await rpc("record_decision",{p_workspace:workspace,p:{agent_id:agent,agent_label:"Synthetic emergency worker subject",action:"invoice.export",resource:"invoices",sensitivity:"protected",binding_hash:binding,idempotency_key:randomUUID(),outcome:"review_required",enforcement:"enforced",checks:[],required_approvals:2,approver_roles:["approver","security_admin"],policy_version:1}});
 expect(decision.error).toBeNull();const request=(decision.data as {request:{id:string}}).request;
 const result=(await h.as(OWNER,()=>h.one("select public.request_emergency_authorization($1,$2,$3,$4,$5,$6::uuid[],$7) result",[workspace,request.id,binding,"Synthetic urgent restoration requires independent scoped review.","Normal reviewers were contacted through the approved escalation procedure.",[APPROVER,SECURITY],new Date(Date.now()+600000).toISOString()]),{aal2:true})).result;
 return{request,authorization:result,run:(await h.one("select id from public.workflow_runs where workspace_id=$1 and definition_key='emergency_review' and subject_id=$2",[workspace,result.emergency_id])).id};
}
const makeDue=(run:string)=>h.db.query("update public.workflow_steps set due_at=clock_timestamp()-interval '1 second' where run_id=$1",[run]);
const tick=()=>runWorkflowSteps({rpc},WORKFLOWS,{limit:50,concurrency:1});
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3)",[OWNER,APPROVER,SECURITY]);
 workspace=(await h.as(OWNER,()=>h.one("select public.create_workspace('emergency-worker','Synthetic emergency worker') id"))).id;
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'security_admin')",[workspace,APPROVER,SECURITY]);
 agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner) values($1,'SYNTHETIC-EMERGENCY-WORKER','Synthetic emergency worker subject','internal','Synthetic owner') returning id",[workspace])).id;
},60000);
beforeEach(async()=>{
 // Isolate this workflow from unrelated workspace-created setup/assessment jobs.
 await h.db.exec("update public.workflow_steps set status='done',lease=null,lease_until=null;update public.workflow_runs set status='completed' where status='running'");claimed.length=0;
});
afterAll(async()=>{await h?.db.close();});
describe("emergency_review.postreview executes through the existing registered worker",()=>{
 it("records an overdue missing review once without approving or executing the sensitive request",async()=>{
  const fixture=await emergency();await makeDue(fixture.run);expect(await tick()).toMatchObject({completed:1,failed:0,unrecorded:0});
  const step=await h.one("select status,output from public.workflow_steps where run_id=$1",[fixture.run]);expect(step).toMatchObject({status:"done",output:{review_required:true,emergency_id:fixture.authorization.emergency_id}});
  expect((await h.one("select reviewed_at from public.emergency_authorizations where id=$1",[fixture.authorization.emergency_id])).reviewed_at).toBeNull();
  expect((await h.one("select status from public.action_requests where id=$1",[fixture.request.id])).status).toBe("on_hold");
  expect((await h.one("select count(*)::int n from public.approval_votes where request_id=$1",[fixture.request.id])).n).toBe(0);
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[fixture.request.id])).n).toBe(0);
  const count=async()=>h.one("select (select count(*)::int from public.evidence where request_id=$1 and source='Workflow: emergency review') evidence,(select count(*)::int from public.notifications where workspace_id=$2 and dedupe_key=$3) notices",[fixture.request.id,workspace,'emergency-postreview:'+fixture.authorization.emergency_id]);
  expect(await count()).toEqual({evidence:1,notices:1});expect(await tick()).toMatchObject({claimed:0,completed:0});
  const old=claimed.find(row=>row.definition_key==="emergency_review")!;
  expect((await rpc("wf_emergency_postreview",{p_step:old.step_id,p_lease:old.lease_token})).data).toMatchObject({fenced:true});
  expect(await count()).toEqual({evidence:1,notices:1});
 });
 it("checkpoints an independently reviewed outcome without converting postreview into action approval",async()=>{
  const fixture=await emergency();
  const evidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values($1,'Synthetic post-incident human evidence','Controlled human-review fixture','verified',$2,$3::jsonb) returning id",[workspace,fixture.request.id,JSON.stringify({emergency_id:fixture.authorization.emergency_id,necessity_reviewed:true,normal_procedures_reviewed:true,outcome_reviewed:true})])).id;
  await expect(h.as(OWNER,()=>h.one("select public.complete_emergency_review($1,$2,$3)",[workspace,fixture.authorization.emergency_id,evidence]),{aal2:true})).rejects.toThrow(/independent/);
  expect((await h.as(SECURITY,()=>h.one("select public.complete_emergency_review($1,$2,$3) result",[workspace,fixture.authorization.emergency_id,evidence]),{aal2:true})).result).toMatchObject({reviewed:true});
  await makeDue(fixture.run);expect(await tick()).toMatchObject({completed:1,failed:0,unrecorded:0});
  const checkpoint=await h.one("select status,output from public.workflow_steps where run_id=$1",[fixture.run]);
  expect(checkpoint).toMatchObject({status:"done",output:{reviewed:true}});expect(String(checkpoint.output.evidence_id)).toBe(String(evidence));
  expect((await h.one("select status from public.workflow_runs where id=$1",[fixture.run])).status).toBe("completed");
  expect((await h.one("select status from public.action_requests where id=$1",[fixture.request.id])).status).toBe("on_hold");
  expect((await h.one("select count(*)::int n from public.notifications where dedupe_key=$1",['emergency-postreview:'+fixture.authorization.emergency_id])).n).toBe(0);
  expect(await tick()).toMatchObject({claimed:0});
  expect((await h.one("select count(*)::int n from public.events where type='workflow.completed' and payload->>'run_id'=$1",[fixture.run])).n).toBe(1);
 });
});
