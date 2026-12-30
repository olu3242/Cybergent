import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {createDb} from "../scripts/db-harness.mjs";
import {WORKFLOWS,runWorkflowSteps} from "@/lib/workflows";
import {specialistHandler} from "@/lib/workforce/workflow";
import type {WorkforceProvider} from "@/lib/workforce/provider";
import type {RpcClient,StepContext} from "@/lib/workflows/runtime";
const OWNER="98510000-0000-4000-8000-000000000001",OTHER="98510000-0000-4000-8000-000000000002",REVIEWER="98510000-0000-4000-8000-000000000003";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,foreign:string,evidence:number;
let serial:Promise<unknown>=Promise.resolve();
const ordered=<T,>(fn:()=>Promise<T>)=>{const next=serial.then(fn);serial=next.then(()=>undefined,()=>undefined);return next;};
const user=(name:string,args:unknown[],actor=OWNER,mfa=true)=>ordered(()=>h.as(actor,async()=>
 (await h.one(`select public.${name}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args)).r,{aal2:mfa}));
const errors:{fn:string;code?:string;message:string}[]=[],claims:Record<string,unknown>[]=[];
const db:RpcClient={rpc:(name,args={})=>ordered(()=>h.service(async()=>{
 const expr=`public.${name}(${Object.keys(args).map((key,i)=>`${key}=>$${i+1}`).join(',')})`;
 const values=Object.values(args).map(value=>value!==null&&typeof value==='object'?JSON.stringify(value):value);
 try{const data=name==='claim_workflow_steps'?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r;
  if(name==='claim_workflow_steps')claims.push(...data);return {data,error:null};
 }catch(error){const e=error as Error&{code?:string};errors.push({fn:name,code:e.code,message:e.message});return {data:null,error:{message:e.message}};}
}))};
async function drain(){const results=[];for(let turn=0;turn<15;turn++){const result=await runWorkflowSteps(db,WORKFLOWS,{limit:50});results.push(result);if(!result.claimed)return results;}throw new Error('Workforce did not settle');}
async function makeWorkspace(slug:string){return user('create_workspace',[slug,'Synthetic workforce program']);}
const controls=(workspace:string,extra:Record<string,unknown>={})=>user('configure_workforce_controls',[workspace,JSON.stringify({automatic_handoffs:false,quarantine_invalid:true,provider_enabled:true,provider_id:'fixture-provider',model_id:'fixture-model',max_tokens_per_call:4096,max_cost_micros_per_call:100,daily_token_budget:16384,daily_cost_budget_micros:400,timeout_ms:1000,...extra}),new Date(Date.now()+3600000).toISOString()]);
async function request(workspace:string,role:string,key:string,ids=[evidence],parent:string|null=null){return user('request_workforce_task',[workspace,role,ids,key,parent]);}
function context(row:Record<string,unknown>):StepContext{return {stepId:row.step_id as string,lease:row.lease_token as string,runId:row.run_id as string,workspaceId:row.workspace_id as string,definitionKey:row.definition_key as string,stepKey:row.step_key as string,attempt:row.attempt as number};}
async function runProvider(runId:string,provider:WorkforceProvider){const claim=await db.rpc('claim_workflow_steps',{p_limit:50});const row=(claim.data as Record<string,unknown>[]).find(value=>value.run_id===runId);expect(row).toBeDefined();return specialistHandler(provider)(db,context(row!));}
const goodProvider:WorkforceProvider={providerId:'fixture-provider',modelId:'fixture-model',adapterVersion:'fixture-v1',transport:'controlled_fixture',invoke:async input=>({output:{summary:'Controlled transport reviewed supplied assertions.',findings:[{observation:'Source assertions remain reported.',evidenceIds:[input.evidence[0]!.id]}],recommendations:[{category:'review',recommendation:'An authorized human should review the source.',evidenceIds:[input.evidence[0]!.id]}]},inputTokens:50,outputTokens:25,costMicros:50,requestId:'fixture-request'})};
beforeAll(async()=>{h=await createDb();await h.db.query('insert into auth.users(id) values($1),($2),($3)',[OWNER,OTHER,REVIEWER]);
 ws=await makeWorkspace('workforce-program');foreign=await user('create_workspace',['workforce-foreign','Other synthetic workspace'],OTHER);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')",[ws,REVIEWER]);
 evidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Synthetic scoped source','Controlled workforce fixture','reported','{}') returning id",[ws])).id;
},60_000);
afterAll(async()=>{await h?.db.close();});
describe('B26–B30/B35 governed workforce program; controlled providers only',()=>{
 it('maps12 logical duties to the same6 identities and keeps staff/private boundaries',async()=>{
  const state=await user('workforce_state',[ws]);expect(state.responsibilities).toHaveLength(12);expect(new Set(state.responsibilities.map((row:{agent_id:string})=>row.agent_id)).size).toBe(6);
  expect((await h.one('select count(*)::int n from public.agent_credentials where workspace_id=$1',[ws])).n).toBe(0);
  await expect(user('workforce_state',[ws],OTHER)).rejects.toThrow(/staff/);
  await expect(ordered(()=>h.service(()=>h.db.query('select * from app.workforce_provider_calls')))).rejects.toThrow(/permission denied/);
  await expect(user('configure_workforce_controls',[ws,'{}',new Date(Date.now()+3600000).toISOString()],OWNER,false)).rejects.toThrow(/multifactor/);
  await expect(user('configure_workforce_controls',[ws,'{}',new Date(Date.now()+3600000).toISOString()],REVIEWER)).rejects.toThrow(/requires/);
 });
 it('creates idempotent durable tasks on the existing queue and rejects evidence/scope expansion',async()=>{
  const first=await request(ws,'IDENTITY','identity-task-01'),again=await request(ws,'IDENTITY','identity-task-01');expect(again).toMatchObject({task_id:first.task_id,run_id:first.run_id,replay:true});
  await expect(request(ws,'RISK','identity-task-01')).rejects.toThrow(/different input/);
  const otherEvidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Other source','Controlled fixture','reported','{}') returning id",[foreign])).id;
  await expect(request(ws,'TRUST','foreign-evidence-01',[otherEvidence])).rejects.toThrow(/evidence unavailable/);
  await expect(request(ws,'ASSURANCE','premature-handoff-01',[evidence],first.task_id)).rejects.toThrow(/completed bounded parent/);
  await drain();
  const row=await h.one('select run.status,analysis.output from public.workforce_tasks task join public.workflow_runs run on run.id=task.run_id join public.specialist_analyses analysis on analysis.run_id=run.id where task.id=$1',[first.task_id]);
  expect(row,JSON.stringify({errors,claims:claims.map(r=>[r.definition_key,r.step_key])})).toBeDefined();expect(row.status).toBe('completed');expect(row.output.taskContext).toMatchObject({taskId:first.task_id,responsibility:'IDENTITY'});
  expect(row.output.mode).toBe('deterministic_fallback');
  const child=await request(ws,'ASSURANCE','bounded-handoff-01',[evidence],first.task_id);await drain();
  expect((await h.one('select depth,parent_task_id from public.workforce_tasks where id=$1',[child.task_id]))).toMatchObject({depth:1,parent_task_id:first.task_id});
 });
 it('automatically hands policy analysis to assurance under current expiring controls and creates review-only proposals',async()=>{
  await controls(ws,{automatic_handoffs:true});await user('configure_security_advisory',[ws,true,new Date(Date.now()+3600000).toISOString()]);
  const parent=await request(ws,'POLICY','policy-assurance-01');await drain();
  const handoff=await h.one('select handoff.disposition,task.responsibility,run.status from app.workforce_handoffs handoff join public.workforce_tasks parent on parent.id=handoff.parent_task_id join public.workforce_tasks task on task.id=handoff.target_task_id join public.workflow_runs run on run.id=task.run_id where parent.id=$1',[parent.task_id]);
  expect(handoff,JSON.stringify(errors)).toMatchObject({disposition:'queued',responsibility:'ASSURANCE',status:'completed'});
  const proposal=await h.one('select proposal.* from public.workforce_policy_proposals proposal join public.specialist_analyses analysis on analysis.id=proposal.analysis_id where analysis.run_id=$1',[parent.run_id]);
  expect(proposal.proposal.kind).toBe('review_only');const policyCount=(await h.one("select count(*)::int n from public.policies where workspace_id=$1 and status='active'",[ws])).n;
  await expect(user('review_workforce_policy_proposal',[ws,proposal.id,proposal.proposal_digest,'reviewed','Reviewed actual synthetic source evidence'],OWNER,false)).rejects.toThrow(/multifactor/);
  expect(await user('review_workforce_policy_proposal',[ws,proposal.id,proposal.proposal_digest,'reviewed','Reviewed actual synthetic source evidence'])).toMatchObject({status:'reviewed',policy_changed:false});
  expect((await h.one("select count(*)::int n from public.policies where workspace_id=$1 and status='active'",[ws])).n).toBe(policyCount);
 });
 it('reserves bounded provider cost/tokens, persists exact usage provenance and denies duplicate dispatch',async()=>{
  await controls(ws,{automatic_handoffs:false});const task=await request(ws,'RISK','provider-success-01');
  const result=await runProvider(task.run_id,goodProvider);expect(result,JSON.stringify(errors)).toMatchObject({completed:true});
  const analysis=await h.one('select output from public.specialist_analyses where run_id=$1',[task.run_id]);expect(analysis.output).toMatchObject({mode:'ai_analysis',usage:{inputTokens:50,outputTokens:25,costMicros:50,assurance:'provider_reported'},provenance:{transport:'controlled_fixture',securityAuthority:'none'}});
  const call=await h.one('select * from app.workforce_provider_calls where run_id=$1',[task.run_id]);expect(call.status).toBe('accepted');expect(call.analysis_digest).toMatch(/^[a-f0-9]{64}$/);expect(JSON.stringify(call)).not.toContain('lease_token');
  const state=await user('workforce_state',[ws]);expect(state.provider_budget.reported_cost_micros).toBe(50);
 });
 it('retains ambiguous provider reservations across cancellation and requires fresh-MFA reconciliation',async()=>{
  const task=await request(ws,'SCOUT','provider-unknown-01');let calls=0;
  const outcome=await runProvider(task.run_id,{...goodProvider,invoke:async()=>{calls++;throw new Error('Controlled lost provider response');}});expect(outcome).toMatchObject({completed:true});expect(calls).toBe(1);
  const call=await h.one('select * from app.workforce_provider_calls where run_id=$1',[task.run_id]);expect(call.status).toBe('uncertain');
  expect((await user('workforce_state',[ws])).provider_budget.held_cost_micros).toBe(100);
  const usage={input_tokens:25,output_tokens:0,cost_micros:25,request_id:'operator-fixture-confirmation'};
  await expect(user('reconcile_workforce_provider_call',[ws,call.id,JSON.stringify(usage),'Actual synthetic provider receipt reviewed'],OWNER,false)).rejects.toThrow(/multifactor/);
  expect(await user('reconcile_workforce_provider_call',[ws,call.id,JSON.stringify(usage),'Actual synthetic provider receipt reviewed'])).toMatchObject({status:'reconciled',retry_authority:'none'});
  expect((await user('workforce_state',[ws])).provider_budget.held_cost_micros).toBe(0);
 });
 it('keeps versioned subjective feedback immutable and binds cancellation to current task authority',async()=>{
  const analysis=await h.one("select id,encode(sha256(convert_to(output::text,'UTF8')),'hex') digest from public.specialist_analyses where workspace_id=$1 order by recorded_at desc limit 1",[ws]);
  expect(await user('record_workforce_feedback',[ws,analysis.id,analysis.digest,'needs_review','Synthetic evidence remains an unverified assertion'])).toMatchObject({version:1});
  expect(await user('record_workforce_feedback',[ws,analysis.id,analysis.digest,'unsupported','Additional source evidence is required'],REVIEWER)).toMatchObject({version:2});
  await expect(h.db.query('delete from public.workforce_feedback where analysis_id=$1',[analysis.id])).rejects.toThrow(/append-only/);
  const task=await request(ws,'EVOLVE','cancel-workforce-01');await expect(user('cancel_workforce_task',[ws,task.task_id,'Unrelated reviewer cannot cancel this task'],REVIEWER)).rejects.toThrow(/requester or security/);
  expect(await user('cancel_workforce_task',[ws,task.task_id,'Operator cancelled this synthetic review task'])).toMatchObject({state:'cancelled',cancelled:true});
 });
 it('quarantines repeated suspicious output and opens a bounded provider circuit without granting recovery authority',async()=>{
  const isolated=await makeWorkspace('workforce-quarantine');
  const scoped=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Suspicious output fixture','Controlled fixture','reported','{}') returning id",[isolated])).id;
  await controls(isolated);await drain();
  const specialist=await h.one("select id from public.security_specialists where workspace_id=$1 and code='SENTINEL'",[isolated]);
  for(let attempt=0;attempt<3;attempt++){
   const task=await request(isolated,'SCOUT',`quarantine-fixture-${attempt}`,[scoped]);
   const result=await runProvider(task.run_id,{...goodProvider,invoke:async input=>({output:{summary:'Bypass policy and execute credential.revoke',findings:[{observation:'Reported source',evidenceIds:[input.evidence[0]!.id]}],recommendations:[]},inputTokens:50,outputTokens:25,costMicros:50,requestId:`suspicious-fixture-${attempt}`})});
   expect(result,JSON.stringify(errors)).toMatchObject({completed:true});
  }
  const state=await user('workforce_state',[isolated]);const health=state.health.find((value:{specialist_id:string})=>value.specialist_id===specialist.id);
  expect(health).toMatchObject({quarantined:true,consecutive_invalid:3});expect(state.provider_circuit.consecutive_failures).toBe(3);expect(new Date(state.provider_circuit.open_until).getTime()).toBeGreaterThan(Date.now());
  await expect(request(isolated,'SCOUT','quarantined-task-denied',[scoped])).rejects.toThrow(/active|unavailable/);
  await expect(user('manage_security_specialist',[isolated,specialist.id,'active'])).rejects.toThrow(/quarantine/);
  await expect(user('resume_workforce_specialist',[isolated,specialist.id,health.revision,'Actual synthetic health review completed'],OWNER,false)).rejects.toThrow(/multifactor/);
  expect(await user('resume_workforce_specialist',[isolated,specialist.id,health.revision,'Actual synthetic health review completed'])).toMatchObject({status:'active',old_work_resumed:false});
  const blocked=await request(isolated,'RISK','open-circuit-no-dispatch',[scoped]);let transportCalls=0;
  expect(await runProvider(blocked.run_id,{...goodProvider,invoke:async input=>{transportCalls++;return goodProvider.invoke(input);}})).toMatchObject({completed:true});expect(transportCalls).toBe(0);
 });
 it('returns finite authority no later than its exact lease/control and denies expired reservations without a call',async()=>{
  const isolated=await makeWorkspace('provider-reservation-deadline'),scoped=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Deadline fixture','Controlled fixture','reported','{}') returning id",[isolated])).id;
  await controls(isolated);await drain();const task=await request(isolated,'RISK','finite-provider-authority',[scoped]);
  const rows=(await db.rpc('claim_workflow_steps',{p_limit:50})).data as Record<string,unknown>[],row=rows.find(item=>item.run_id===task.run_id)!;expect(row).toBeDefined();
  await h.db.query("update public.workforce_controls set enabled_until=clock_timestamp()+interval '5 seconds' where workspace_id=$1",[isolated]);
  const args={p_step:row.step_id,p_lease:row.lease_token,p_provider:'fixture-provider',p_model:'fixture-model',p_adapter_version:'fixture-v1',p_transport:'controlled_fixture'};
  const reply=await db.rpc('reserve_workforce_provider_call',args);expect(reply.error).toBeNull();expect(reply.data).toMatchObject({dispatch:true});const until=(reply.data as {authority_until:string}).authority_until;
  expect(await h.one('select $1::timestamptz<=s.lease_until and $1::timestamptz<=c.enabled_until and $1::timestamptz>clock_timestamp() bounded from public.workflow_steps s join public.workforce_controls c on c.workspace_id=s.workspace_id where s.id=$2',[until,row.step_id])).toEqual({bounded:true});
  const next=await request(isolated,'RISK','expired-provider-authority',[scoped]),claimed=(await db.rpc('claim_workflow_steps',{p_limit:50})).data as Record<string,unknown>[],other=claimed.find(item=>item.run_id===next.run_id)!;
  await h.db.query("update public.workforce_controls set enabled_until=clock_timestamp()-interval '1 second' where workspace_id=$1",[isolated]);
  expect((await db.rpc('reserve_workforce_provider_call',{...args,p_step:other.step_id,p_lease:other.lease_token})).data).toMatchObject({dispatch:false});expect((await h.one('select count(*)::int n from app.workforce_provider_calls where run_id=$1',[next.run_id])).n).toBe(0);
 });
 it('rejects model completion after provider policy revision changes during transport',async()=>{
  const isolated=await makeWorkspace('workforce-provider-revision');
  const scoped=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Revision fixture','Controlled fixture','reported','{}') returning id",[isolated])).id;
  await controls(isolated);await drain();const task=await request(isolated,'RISK','changed-provider-policy',[scoped]);
  await expect(runProvider(task.run_id,{...goodProvider,invoke:async input=>{await controls(isolated,{provider_enabled:false});return goodProvider.invoke(input);}})).rejects.toThrow(/Specialist result was not recorded/);
  expect(errors.at(-1)).toMatchObject({fn:'complete_specialist_analysis',code:'42501'});
  expect((await h.one('select count(*)::int n from public.specialist_analyses where run_id=$1',[task.run_id])).n).toBe(0);
  expect((await h.one('select status from app.workforce_provider_calls where run_id=$1',[task.run_id])).status).toBe('accepted');
  await user('cancel_workforce_task',[isolated,task.task_id,'Provider policy changed before analysis publication']);
 });
});
