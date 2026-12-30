import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {spawn,type ChildProcess} from "node:child_process";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps,type RpcClient} from "@/lib/workflows/runtime";

const OWNER="99500000-0000-4000-8000-000000000001";
let h:Awaited<ReturnType<typeof createDb>>,child:ChildProcess|undefined,workspace:string;
const client:RpcClient={rpc:async(name,args={})=>{
  if(!["claim_workflow_steps","complete_workflow_step_receipt"].includes(name))throw new Error("Unexpected recovery probe RPC");
  const names=Object.keys(args),values=Object.values(args).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v);
  const expression=`public.${name}(${names.map((key,index)=>`${key}=>$${index+1}`).join(",")})`;
  try{return{data:await h.service(async()=>name==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} result`,values)).result),error:null};}
  catch{return{data:null,error:{message:"Recovery probe RPC unavailable"}};}
}};

// A real independent OS process imports the actual TypeScript dispatcher. Its
// registered test handler pauses after a committed queue claim, before effects.
const workerSource=String.raw`
import {Client} from 'pg';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {runWorkflowSteps}=await import(pathToFileURL(resolve('lib/workflows/runtime.ts')).href);
process.once('message',async input=>{
 try{
  const url=new URL(input.databaseUrl);
  if(url.hostname!=='127.0.0.1'||!/^\/cg_test_[a-f0-9]{32}$/.test(url.pathname))throw new Error('Unexpected recovery database');
  const db=new Client({connectionString:url.href});await db.connect();await db.query('set role service_role');
  const rpc={rpc:async(name,args={})=>{
   if(name!=='claim_workflow_steps')throw new Error('Unexpected child probe RPC');
   const result=await db.query('select * from public.claim_workflow_steps($1)',[args.p_limit]);return{data:result.rows,error:null};
  }};
  await runWorkflowSteps(rpc,{'process_recovery_probe.pause':async(_db,ctx)=>{
   process.send?.({state:'handler_started',step:ctx.stepId,run:ctx.runId,lease:ctx.lease,attempt:ctx.attempt});
   return new Promise(()=>{});
  }},{limit:1,concurrency:1});
 }catch{process.send?.({state:'failed'});process.exitCode=1;}
});
`;

describe.skipIf(!process.env.CG_TEST_DATABASE_URL)("actual process termination and durable worker replacement",()=>{
  beforeAll(async()=>{
    h=await createDb();await h.db.query("insert into auth.users(id) values($1)",[OWNER]);
    workspace=(await h.as(OWNER,()=>h.one("select public.create_workspace('process-recovery','Synthetic process recovery') id"))).id;
    await h.db.exec("update public.workflow_steps set due_at=clock_timestamp()+interval '1 day';insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values('process_recovery_probe',1,'Synthetic process recovery','Actual owned process termination probe','Test fixture','{pause}','active')");
  },60_000);
  afterAll(async()=>{
    if(child&&child.exitCode===null&&child.signalCode===null){const exited=once(child,"exit");child.kill();await exited;}
    await h?.db.close();
  });
  it("retains a killed worker's claim, replaces its expired lease and rejects its delayed completion",async()=>{
    const run=(await h.one("insert into public.workflow_runs(workspace_id,definition_key,definition_version,subject_type,subject_id) values($1,'process_recovery_probe',1,'synthetic_probe',$2) returning id",[workspace,randomUUID()])).id;
    const step=(await h.one("insert into public.workflow_steps(workspace_id,run_id,step_key,due_at) values($1,$2,'pause',clock_timestamp()-interval '1 second') returning id",[workspace,run])).id;
    const database=(await h.one("select current_database() name")).name;
    expect(database).toMatch(/^cg_test_[a-f0-9]{32}$/);
    const target=new URL(process.env.CG_TEST_DATABASE_URL!);target.pathname="/"+database;
    expect(target.hostname).toBe("127.0.0.1");
    child=spawn(process.execPath,["--input-type=module","--eval",workerSource],{cwd:process.cwd(),windowsHide:true,stdio:["ignore","ignore","ignore","ipc"]});
    const started=new Promise<{state:string;step:string;run:string;lease:string;attempt:number}>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error("Owned recovery worker did not claim within its startup limit")),15_000);
      child!.once("message",message=>{clearTimeout(timer);resolve(message as never);});
      child!.once("error",()=>{clearTimeout(timer);reject(new Error("Owned recovery worker failed to start"));});
      child!.once("exit",()=>{clearTimeout(timer);reject(new Error("Owned recovery worker exited before claim"));});
    });
    child.send({databaseUrl:target.href});
    const first=await started;expect(first).toMatchObject({state:"handler_started",step,run,attempt:1});
    const exited=once(child,"exit");expect(child.kill()).toBe(true);await exited;
    expect(child.exitCode!==null||child.signalCode!==null).toBe(true);
    expect(await h.one("select status,attempts,output from public.workflow_steps where id=$1",[step])).toMatchObject({status:"leased",attempts:1,output:{}});
    // Time is accelerated explicitly; this proves actual process death plus
    // existing expired-lease recovery, not a two-minute production recovery SLA.
    await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[step]);
    let replacementCalls=0;
    expect(await runWorkflowSteps(client,{"process_recovery_probe.pause":async()=>{replacementCalls++;return{result:"done",output:{worker:"replacement"}};}},{limit:1,concurrency:1})).toMatchObject({claimed:1,completed:1,failed:0,unrecorded:0});
    expect(replacementCalls).toBe(1);
    const after=await h.one("select status,attempts,output from public.workflow_steps where id=$1",[step]);expect(after).toMatchObject({status:"done",attempts:2,output:{worker:"replacement"}});
    expect((await client.rpc("complete_workflow_step_receipt",{p_step:step,p_lease:first.lease,p_result:"done",p_output:{worker:"stale"},p_error:null})).data).toMatchObject({recorded:false,fenced:true});
    expect(await h.one("select status,attempts,output from public.workflow_steps where id=$1",[step])).toEqual(after);
    expect(await runWorkflowSteps(client,{"process_recovery_probe.pause":async()=>{replacementCalls++;return{result:"done"};}},{limit:1})).toMatchObject({claimed:0,completed:0});expect(replacementCalls).toBe(1);
  },30_000);
});
