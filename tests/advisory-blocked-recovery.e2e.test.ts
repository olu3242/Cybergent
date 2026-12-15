// Synthetic SQL/registered-handler recovery proof, not human or original-case acceptance.
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {WORKFLOWS,type RpcClient} from "@/lib/workflows";
const OWNER="99520000-0000-4000-8000-000000000001";
let h:Awaited<ReturnType<typeof createDb>>;
type Scenario={workspace:string;agent:string};
type Lease={step_id:string;lease_token:string;run_id:string;workspace_id:string;definition_key:string;step_key:string;attempt:number};
const user=async(fn:string,args:unknown[])=>(await h.as(OWNER,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args),{aal2:true})).r;
const client:RpcClient={rpc:async(fn,args={})=>{
 const expression=`public.${fn}(${Object.keys(args).map((key,i)=>`${key}=>$${i+1}`).join(',')})`;
 const values=Object.values(args).map(value=>value!==null&&typeof value==='object'?JSON.stringify(value):value);
 try{return{data:await h.service(async()=>(await h.one(`select ${expression} r`,values)).r),error:null};}catch(error){return{data:null,error:{message:(error as Error).message}};}
}};
const claim=async()=>(await h.service(()=>h.db.query<Lease>('select * from public.claim_workflow_steps(50)'))).rows;
async function scenario(slug:string):Promise<Scenario>{
 const workspace=await user('create_workspace',[slug,'Synthetic blocked advisory recovery']);
 const agent=(await user('admin_save_agent',[workspace,null,JSON.stringify({stable_id:'SOURCE-'+slug,name:'Synthetic recovery source',owner:'Synthetic owner',runtime_binding:'recovery-source/v1'})])).id;
 await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) select $1,$2,stable_id,'stale_credential','critical','{\"synthetic\":true}' from public.agents where id=$2",[workspace,agent]);
 return{workspace,agent};
}
async function assess(s:Scenario){
 await user('request_security_assessment',[s.workspace,s.agent]);
 const target=(await h.one("select step.id from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id join public.agents agent on agent.id=$1 and agent.workspace_id=run.workspace_id where run.definition_key='security_assessment' and run.context->>'agent_id'=agent.id::text and run.context->>'revision'=agent.security_revision::text",[s.agent])).id;
 const rows=await claim(),lease=rows.find(row=>row.step_id===target);expect(lease).toBeDefined();
 expect((await client.rpc('wf_security_assess',{p_step:lease!.step_id,p_lease:lease!.lease_token})).error).toBeNull();return rows;
}
async function analyze(rows:Lease[],s:Scenario){
 const jobs=rows.filter(row=>row.workspace_id===s.workspace&&row.definition_key==='specialist_analysis');
 for(const job of jobs){const result=await WORKFLOWS['specialist_analysis.analyze']!(client,{stepId:job.step_id,lease:job.lease_token,runId:job.run_id,workspaceId:job.workspace_id,definitionKey:job.definition_key,stepKey:job.step_key,attempt:job.attempt});expect(result).toMatchObject({completed:true,fenced:false});}
 return jobs.length;
}
const optIn=(s:Scenario)=>user('configure_security_advisory',[s.workspace,true,new Date(Date.now()+3_600_000).toISOString()]);
const count=async(s:Scenario,condition:string)=>Number((await h.one(`select count(*)::int n from app.security_advisory_dispatches where workspace_id=$1 and ${condition}`,[s.workspace])).n);
beforeAll(async()=>{h=await createDb();await h.db.query('insert into auth.users(id) values($1)',[OWNER]);},60_000);
afterAll(async()=>{await h?.db.close();});
describe('same-policy recovery of never-queued advisory dispatches',()=>{
 it('queues a previously disabled specialist exactly once after authorized reactivation without renewing policy',async()=>{
  const s=await scenario('advisory-specialist-recovery'),policy=await optIn(s);
  const specialist=(await h.one("select id from public.security_specialists where workspace_id=$1 and code='TRACE'",[s.workspace])).id;
  await user('manage_security_specialist',[s.workspace,specialist,'paused']);await assess(s);
  expect(await analyze(await claim(),s)).toBe(5);
  const original=(await h.db.query("select id,type,payload from public.events where workspace_id=$1 and type='security.advisory.specialist_disabled' order by id",[s.workspace])).rows;
  expect(original).toHaveLength(1);expect(await count(s,"disposition='specialist_disabled' and run_id is null")).toBe(1);
  await user('manage_security_specialist',[s.workspace,specialist,'active']);await assess(s);
  expect(await analyze(await claim(),s)).toBe(1);await assess(s);expect(await analyze(await claim(),s)).toBe(0);
  expect((await h.one('select count(*)::int n from public.specialist_analyses where workspace_id=$1',[s.workspace])).n).toBe(6);
  expect((await h.db.query("select id,type,payload from public.events where workspace_id=$1 and type='security.advisory.specialist_disabled' order by id",[s.workspace])).rows).toEqual(original);
  expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='security.advisory.queued' and payload->>'previous_disposition'='specialist_disabled'",[s.workspace])).n).toBe(1);
  expect(String((await h.one('select revision from public.security_advisory_policies where workspace_id=$1',[s.workspace])).revision)).toBe(String(policy.revision));
 });
 it('uses only recovered active capacity and stops additional recovery once the same policy expires',async()=>{
  const s=await scenario('advisory-active-recovery');await assess(s);
  const evidence=(await h.one("select id from public.evidence where workspace_id=$1 and source='Deterministic assessment v1' order by id desc limit 1",[s.workspace])).id;
  for(let job=0;job<10;job++)await user('request_specialist_analysis',[s.workspace,'SENTINEL',`{${evidence}}`]);
  const policy=await optIn(s),leased=await assess(s),manual=leased.filter(row=>row.workspace_id===s.workspace&&row.definition_key==='specialist_analysis');expect(manual).toHaveLength(10);
  expect(await count(s,"disposition='quota_blocked' and run_id is null")).toBe(6);
  const blocked=(await h.db.query("select id,payload from public.events where workspace_id=$1 and type='security.advisory.quota_blocked' order by id",[s.workspace])).rows;
  // Deliver two already-issued real leases to the actual registered handler;
  // this releases capacity through successful analysis, not fixture terminal state.
  expect(await analyze(manual.slice(0,2),s)).toBe(2);await assess(s);
  expect(await count(s,"disposition='queued'")).toBe(2);expect(await count(s,"disposition='quota_blocked' and run_id is null")).toBe(4);
  expect((await h.one("select count(*)::int n from public.workflow_runs where workspace_id=$1 and definition_key='specialist_analysis' and status='running'",[s.workspace])).n).toBe(10);
  expect(await analyze(await claim(),s)).toBe(2);
  // Explicit isolated deadline fault injection; no authorization clock override,
  // automatic policy renewal, or measured elapsed wait is claimed.
  await h.db.query("update public.security_advisory_policies set enabled_until=clock_timestamp()-interval '1 second' where workspace_id=$1",[s.workspace]);await assess(s);
  expect(await count(s,"disposition='queued'")).toBe(2);expect(await count(s,"disposition='quota_blocked' and run_id is null")).toBe(4);
  expect((await h.db.query("select id,payload from public.events where workspace_id=$1 and type='security.advisory.quota_blocked' order by id",[s.workspace])).rows).toEqual(blocked);
  expect(String((await h.one('select revision from public.security_advisory_policies where workspace_id=$1',[s.workspace])).revision)).toBe(String(policy.revision));
 });
 it('recovers only available daily slots after synthetic historical quota usage ages out',async()=>{
  const s=await scenario('advisory-daily-recovery');await assess(s);
  // These synthetic historical workflow rows are quota fixtures only, never
  // represented as real analysis executions or acceptance evidence.
  await h.db.query("insert into public.workflow_runs(workspace_id,definition_key,definition_version,subject_type,subject_id,status,finished_at) select $1,'specialist_analysis',1,'synthetic_daily_quota_fixture',gen_random_uuid(),'completed',clock_timestamp() from generate_series(1,99)",[s.workspace]);
  const policy=await optIn(s);await assess(s);expect(await count(s,"disposition='queued'")).toBe(1);expect(await count(s,"disposition='quota_blocked' and run_id is null")).toBe(5);
  expect(await analyze(await claim(),s)).toBe(1);await assess(s);expect(await count(s,"disposition='queued'")).toBe(1);
  await h.db.query("update public.workflow_runs set started_at=clock_timestamp()-interval '2 days' where workspace_id=$1 and subject_type='synthetic_daily_quota_fixture'",[s.workspace]);
  await assess(s);expect(await count(s,"disposition='queued'")).toBe(6);expect(await analyze(await claim(),s)).toBe(5);
  await assess(s);expect(await analyze(await claim(),s)).toBe(0);
  expect((await h.one('select count(*)::int n from public.specialist_analyses where workspace_id=$1',[s.workspace])).n).toBe(6);
  expect(String((await h.one('select revision from public.security_advisory_policies where workspace_id=$1',[s.workspace])).revision)).toBe(String(policy.revision));
 });
});
