import {describe,expect,it,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {atomicStepResult,runWorkflowSteps,sqlStep,type RpcClient,type StepHandler} from "@/lib/workflows/runtime";
const claims=(count:number)=>Array.from({length:count},()=>({step_id:randomUUID(),lease_token:String(randomUUID()),run_id:randomUUID(),workspace_id:randomUUID(),definition_key:"worker_probe",step_key:"task",attempt:1}));
const completion=(args:Record<string,unknown>,state=args.p_result==="retry"?"scheduled":args.p_result)=>({data:{version:1,step_id:args.p_step,recorded:true,fenced:false,state,retry_scheduled:state==="scheduled",retry_exhausted:args.p_result==="retry"&&state==="failed"},error:null});
const client=(rows:ReturnType<typeof claims>,save:(args:Record<string,unknown>)=>Promise<{data:unknown;error:{message:string}|null}>=async(args)=>completion(args))=>({rpc:vi.fn(async(name:string,args:Record<string,unknown>={})=>name==="claim_workflow_steps"?{data:rows,error:null}:save(args))});
describe("bounded existing workflow runtime",()=>{
 it("bounds parallel handlers and retains invocation correlation without granting authority",async()=>{
  let active=0,maximum=0;const worker=randomUUID(),seen:string[]=[];
  const handler:StepHandler=async(_db,ctx)=>{active++;maximum=Math.max(maximum,active);seen.push(ctx.workerId!);await new Promise(done=>setTimeout(done,4));active--;return{result:"done"};};
  const result=await runWorkflowSteps(client(claims(5)),{"worker_probe.task":handler},{limit:5,concurrency:2,workerId:worker});
  expect(maximum).toBe(2);expect(seen).toEqual(Array(5).fill(worker));expect(result).toMatchObject({claimed:5,completed:5,unrecorded:0});expect(result).not.toHaveProperty("deferred");
 });
 it("redacts provider and handler exceptions before durable retry recording",async()=>{
  const db=client(claims(1)),secret="Bearer synthetic-reusable-provider-value";
  const result=await runWorkflowSteps(db,{"worker_probe.task":async()=>{throw new Error(secret);}});
  expect(result).toMatchObject({retried:1,completed:0});
  const saved=db.rpc.mock.calls.find(([name])=>name==="complete_workflow_step_receipt")![1];expect(saved?.p_error).toBe("handler_failed");expect(JSON.stringify(saved)).not.toContain(secret);
 });
 it("continues independent jobs after a result-store transport rejection",async()=>{
  let saves=0;const db=client(claims(2),async(args)=>{if(++saves===1)throw new Error("private connection credentials");return completion(args);});
  expect(await runWorkflowSteps(db,{"worker_probe.task":async()=>({result:"done"})})).toMatchObject({claimed:2,completed:1,unrecorded:1});
 });
 it("rejects missing or invalid atomic acknowledgments instead of claiming completion",async()=>{
  for(const bad of [null,[],{},false,{completed:false},{unrelated:"reported success"}])expect(()=>atomicStepResult(bad)).toThrow(/Invalid atomic/);
  expect(atomicStepResult({completed:true})).toMatchObject({completed:true,fenced:false});expect(atomicStepResult({rescheduled:true})).toMatchObject({completed:true});
  const rows=claims(1);const db:RpcClient={rpc:async(name,args={})=>name==="claim_workflow_steps"?{data:rows,error:null}:name==="atomic_probe"?{data:null,error:null}:completion(args)};
  expect(await runWorkflowSteps(db,{"worker_probe.task":sqlStep("atomic_probe")})).toMatchObject({completed:0,retried:1});
 });
 it("stops dispatch after its cooperative budget while awaiting already-started work",async()=>{
  let started=0,finished=0;const handler:StepHandler=async()=>{started++;await Promise.resolve();finished++;return{result:"done"};};
  const clock=vi.spyOn(performance,"now").mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(2);
  try{
   const result=await runWorkflowSteps(client(claims(3)),{"worker_probe.task":handler},{limit:3,concurrency:1,budgetMs:1});
   expect(started).toBe(1);expect(finished).toBe(1);expect(result).toMatchObject({claimed:3,completed:1,deferred:2});
  }finally{clock.mockRestore();}
 });
 it("refuses malformed claims and hides queue transport errors",async()=>{
  const bad=claims(1);bad[0]!.lease_token="not-a-lease";const handler=vi.fn<StepHandler>();
  await expect(runWorkflowSteps(client(bad),{"worker_probe.task":handler})).rejects.toThrow(/invalid claim/);expect(handler).not.toHaveBeenCalled();
  await expect(runWorkflowSteps({rpc:async()=>{throw new Error("secret database URL");}},{})).rejects.toThrow("Workflow queue is temporarily unavailable");
 });
 it("records invalid handler responses as retries and missing handlers as retained failure",async()=>{
  expect(await runWorkflowSteps(client(claims(1)),{"worker_probe.task":async()=>null as never})).toMatchObject({retried:1,completed:0});
  const db=client(claims(1));expect(await runWorkflowSteps(db,{})).toMatchObject({failed:1,completed:0});expect(db.rpc.mock.calls[1]?.[1]).toMatchObject({p_error:"no_handler"});
 });
 it("fails closed before dispatch when a scheduled invocation cannot persist its current-lease receipt",async()=>{
  const handler=vi.fn<StepHandler>(),rows=claims(1),db={rpc:vi.fn(async(name:string)=>name==="claim_workflow_steps"?{data:rows,error:null}:{data:null,error:{message:"private journal transport failure"}})};
  await expect(runWorkflowSteps(db,{"worker_probe.task":handler},{tickId:randomUUID(),workerId:randomUUID()})).rejects.toThrow("Workflow claim attribution is temporarily unavailable");
  expect(handler).not.toHaveBeenCalled();expect(db.rpc.mock.calls.map(([name])=>name)).toEqual(["claim_workflow_steps","record_workflow_claims"]);
 });
 it("reports retry exhaustion from persisted state rather than guessing from the attempt number",async()=>{
  const exhausted=client(claims(1),async(args)=>completion(args,"failed"));
  expect(await runWorkflowSteps(exhausted,{"worker_probe.task":async()=>({result:"retry"})})).toMatchObject({failed:1,retried:0,completed:0});
  const later=claims(1);later[0]!.attempt=5;
  expect(await runWorkflowSteps(client(later),{"worker_probe.task":async()=>({result:"retry"})})).toMatchObject({retried:1,failed:0});
 });
 it("retains missing, mismatched and contradictory completion receipts as unrecorded",async()=>{
  for(const make of [()=>true,()=>null,()=>({}), (args:Record<string,unknown>)=>({...completion(args).data,version:2}),
   (args:Record<string,unknown>)=>({...completion(args).data,step_id:randomUUID()}),
   (args:Record<string,unknown>)=>({...completion(args).data,state:"scheduled",retry_scheduled:true}),
   (args:Record<string,unknown>)=>({...completion(args).data,retry_exhausted:true})]){
   const result=await runWorkflowSteps(client(claims(1),async(args)=>({data:make(args),error:null})),{"worker_probe.task":async()=>({result:"done"})});
   expect(result).toMatchObject({completed:0,retried:0,failed:0,fenced:0,unrecorded:1});
  }
 });
 it("counts an explicit matching expired-lease receipt as fenced without reporting completion",async()=>{
  const db=client(claims(1),async(args)=>({data:{version:1,step_id:args.p_step,recorded:false,fenced:true,state:"fenced"},error:null}));
  expect(await runWorkflowSteps(db,{"worker_probe.task":async()=>({result:"done"})})).toMatchObject({fenced:1,completed:0,unrecorded:0});
 });
});
