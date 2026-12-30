// Actual migrated SQL and registered runtime completion. Synthetic queue probes
// isolate retry exhaustion, replacement and delayed-result boundaries.
import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps,type RpcClient} from "@/lib/workflows/runtime";

const OWNER="99600000-0000-4000-8000-000000000001";
let h:Awaited<ReturnType<typeof createDb>>,workspace:string;
const rpc:RpcClient["rpc"]=async(fn,args={})=>{
 const names=Object.keys(args),values=Object.values(args).map(value=>value!==null&&typeof value==="object"?JSON.stringify(value):value);
 const expression=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
 try{return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} result`,values)).result),error:null};}
 catch(error){return{data:null,error:{message:(error as Error).message}};}
};
const client:RpcClient={rpc};
async function seed(maxAttempts=2){
 const run=(await h.one("insert into public.workflow_runs(workspace_id,definition_key,definition_version,subject_type,subject_id) values($1,'completion_probe',1,'synthetic_probe',$2) returning id",[workspace,randomUUID()])).id;
 const step=(await h.one("insert into public.workflow_steps(workspace_id,run_id,step_key,due_at,max_attempts) values($1,$2,'task',clock_timestamp()-interval '1 second',$3) returning id",[workspace,run,maxAttempts])).id;
 return{run,step};
}
async function claim(){const result=await rpc("claim_workflow_steps",{p_limit:1});expect(result.error).toBeNull();return (result.data as {step_id:string;lease_token:string}[])[0]!;}
const complete=(step:string,lease:string,result:string)=>rpc("complete_workflow_step_receipt",{p_step:step,p_lease:lease,p_result:result,p_output:{synthetic:true},p_error:null});
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1)",[OWNER]);
 workspace=(await h.as(OWNER,()=>h.one("select public.create_workspace('completion-receipt','Synthetic completion receipts') id"))).id;
 await h.db.exec("insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values('completion_probe',1,'Synthetic completion probe','Test-only current-lease completion','Test fixture','{task}','active')");
},60000);
beforeEach(async()=>{
 // Fixture setup only: prevent unrelated workspace-created jobs from entering
 // this focused queue probe. No production workflow is modified by this test.
 await h.db.exec("update public.workflow_steps set status='done',lease=null,lease_until=null;update public.workflow_runs set status='completed' where status='running'");
});
afterAll(async()=>{await h?.db.close();});

describe("current-lease completion receipts reflect actual persisted SQL outcomes",()=>{
 it("restricts the invoker receipt RPC to service workers and preserves the boolean API",async()=>{
  const privileged=await h.one("select prosecdef from pg_proc where oid='public.complete_workflow_step_receipt(uuid,uuid,text,jsonb,text)'::regprocedure");expect(privileged.prosecdef).toBe(false);
  for(const actor of [OWNER,null])await expect(h.as(actor,()=>h.one("select public.complete_workflow_step_receipt(gen_random_uuid(),gen_random_uuid(),'done')"))).rejects.toThrow(/permission denied/);
  const seeded=await seed(),owned=await claim();expect(owned.step_id).toBe(seeded.step);
  const args={p_step:seeded.step,p_lease:owned.lease_token,p_result:"done",p_output:{legacy:true},p_error:null};
  expect((await rpc("complete_workflow_step",args)).data).toBe(true);expect((await rpc("complete_workflow_step",args)).data).toBe(false);
  expect((await complete(seeded.step,owned.lease_token,"done")).data).toEqual({version:1,step_id:seeded.step,recorded:false,fenced:true,state:"fenced"});
  expect((await h.one("select output from public.workflow_steps where id=$1",[seeded.step])).output).toEqual({legacy:true});
 });
 it("reports scheduled retry then exhausted dead letter through the actual runtime",async()=>{
  const seeded=await seed(2),registry={"completion_probe.task":async()=>{throw new Error("private synthetic provider failure");}};
  expect(await runWorkflowSteps(client,registry,{limit:1,concurrency:1})).toMatchObject({retried:1,failed:0,completed:0,unrecorded:0});
  expect(await h.one("select status,attempts,last_error from public.workflow_steps where id=$1",[seeded.step])).toMatchObject({status:"scheduled",attempts:1,last_error:"handler_failed"});
  await h.db.query("update public.workflow_steps set due_at=clock_timestamp()-interval '1 second' where id=$1",[seeded.step]);
  expect(await runWorkflowSteps(client,registry,{limit:1,concurrency:1})).toMatchObject({failed:1,retried:0,completed:0,unrecorded:0});
  expect(await h.one("select status,attempts,last_error from public.workflow_steps where id=$1",[seeded.step])).toMatchObject({status:"failed",attempts:2,last_error:"handler_failed"});
  expect((await h.one("select status from public.workflow_runs where id=$1",[seeded.run])).status).toBe("failed");
  expect((await h.one("select count(*)::int n from public.events where payload->>'run_id'=$1 and type='workflow.failed'",[seeded.run])).n).toBe(1);
 });
 it("reports exhaustion at a custom first-attempt limit without guessing a global maximum",async()=>{
  const seeded=await seed(1);
  expect(await runWorkflowSteps(client,{"completion_probe.task":async()=>({result:"retry"})},{limit:1})).toMatchObject({failed:1,retried:0});
  expect((await h.one("select status,attempts from public.workflow_steps where id=$1",[seeded.step]))).toEqual({status:"failed",attempts:1});
 });
 it("fences a delayed old-worker result after lease recovery and retains one replacement completion",async()=>{
  const seeded=await seed(),old=await claim();
  // Deliberate lease-time injection; this is replacement SQL proof, not an
  // assertion that a real operating-system process was terminated here.
  await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[seeded.step]);
  const replacement=await claim();expect(replacement.step_id).toBe(old.step_id);expect(replacement.lease_token).not.toBe(old.lease_token);
  expect((await complete(seeded.step,old.lease_token,"done")).data).toMatchObject({recorded:false,fenced:true,state:"fenced"});
  expect((await h.one("select status,lease from public.workflow_steps where id=$1",[seeded.step]))).toEqual({status:"leased",lease:replacement.lease_token});
  expect((await complete(seeded.step,replacement.lease_token,"done")).data).toMatchObject({version:1,step_id:seeded.step,recorded:true,fenced:false,state:"done",retry_scheduled:false,retry_exhausted:false});
  expect((await complete(seeded.step,replacement.lease_token,"done")).data).toMatchObject({recorded:false,fenced:true});
  expect((await h.one("select count(*)::int n from public.events where payload->>'run_id'=$1 and type='workflow.completed'",[seeded.run])).n).toBe(1);
 });
 it("rejects invalid results without consuming the current lease and fences explicitly cancelled work",async()=>{
  const seeded=await seed(),owned=await claim();expect((await complete(seeded.step,owned.lease_token,"invented")).error?.message).toMatch(/invalid step result/);
  expect((await h.one("select status,lease from public.workflow_steps where id=$1",[seeded.step]))).toEqual({status:"leased",lease:owned.lease_token});
  await h.db.query("update public.workflow_steps set status='cancelled',lease=null,lease_until=null,finished_at=clock_timestamp() where id=$1",[seeded.step]);
  await h.db.query("update public.workflow_runs set status='cancelled',finished_at=clock_timestamp() where id=$1",[seeded.run]);
  expect((await complete(seeded.step,owned.lease_token,"done")).data).toMatchObject({recorded:false,fenced:true});
  expect((await h.one("select status from public.workflow_steps where id=$1",[seeded.step])).status).toBe("cancelled");
 });
});
