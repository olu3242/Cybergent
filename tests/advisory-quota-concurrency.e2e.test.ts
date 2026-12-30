// PostgreSQL lock-order regression: real assessment/advisory functions while a
// separate session holds the workspace→agent read locks used by admission.
// Synthetic fixture roles and quota saturation are not human/case acceptance.
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {Client} from "pg";
import {createDb} from "../scripts/db-harness.mjs";
const OWNER="99510000-0000-4000-8000-000000000001";
let h:Awaited<ReturnType<typeof createDb>>;
beforeAll(async()=>{h=await createDb();await h.db.query("insert into auth.users(id) values($1)",[OWNER]);},60_000);
afterAll(async()=>{await h?.db.close();});
describe('shared advisory quotas and admission lock ordering',()=>{
 it.skipIf(!process.env.CG_TEST_DATABASE_URL)('finishes assessment and admission-order reads concurrently, preserving joint 10/100 quotas',async()=>{
  const user=async(fn:string,args:unknown[])=>(await h.as(OWNER,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args),{aal2:true})).r;
  const workspace=(await user('create_workspace',['quota-lock-order','Synthetic quota lock ordering']));
  const agent=(await user('admin_save_agent',[workspace,null,JSON.stringify({stable_id:'QUOTA-LOCK-SOURCE',name:'Synthetic quota source',runtime_binding:'quota-test/v1',owner:'Synthetic accountable owner'})])).id;
  await user('configure_security_advisory',[workspace,true,new Date(Date.now()+3_600_000).toISOString()]);
  await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,'QUOTA-LOCK-SOURCE','stale_credential','critical','{\"synthetic\":true}')",[workspace,agent]);
  const current=(await h.one("select step.id from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id join public.agents agent on agent.workspace_id=run.workspace_id and agent.id=(run.context->>'agent_id')::uuid where agent.id=$1 and run.definition_key='security_assessment' and run.context->>'revision'=agent.security_revision::text",[agent])).id;
  const leases=(await h.service(()=>h.db.query('select * from public.claim_workflow_steps(50)'))).rows;
  const lease=leases.find(row=>row.step_id===current);expect(lease).toBeDefined();
  const target=new URL(process.env.CG_TEST_DATABASE_URL!);target.pathname='/'+(await h.one('select current_database() name')).name;
  const admission=new Client({connectionString:target.href}),assessment=new Client({connectionString:target.href});
  await admission.connect();await assessment.connect();
  try{
   await admission.query("set statement_timeout='5s';set role service_role;begin");await assessment.query("set statement_timeout='5s';set role service_role");
   // This is admission's existing first row lock, not a new testing bypass of
   // protected execution. No business mutation is attempted by this regression.
   await admission.query('select id from public.workspaces where id=$1 for share',[workspace]);
   const pid=(await assessment.query('select pg_backend_pid() pid')).rows[0].pid;let finished=false;
   const assessed=assessment.query('select public.wf_security_assess($1,$2) r',[lease!.step_id,lease!.lease_token]).finally(()=>{finished=true;});
   // Observe the old inversion deterministically: the assessment either finishes
   // with the fixed lock or waits on the workspace row before the competing read.
   for(let turn=0;turn<100&&!finished;turn++){
    const blocked=(await h.one("select exists(select 1 from pg_stat_activity where pid=$1 and wait_event_type='Lock') blocked",[pid])).blocked;
    if(blocked)break;await new Promise(done=>setTimeout(done,10));
   }
   const admittedRead=admission.query('select id from public.agents where workspace_id=$1 and id=$2 for share',[workspace,agent]);
   const results=await Promise.allSettled([assessed,admittedRead]);
   expect(results.map(result=>result.status),JSON.stringify(results.filter(result=>result.status==='rejected').map(result=>(result as PromiseRejectedResult).reason?.code))).toEqual(['fulfilled','fulfilled']);
   expect((results[0] as PromiseFulfilledResult<{rows:{r:{completed:boolean}}[]}>).value.rows[0]!.r.completed).toBe(true);
  }finally{await admission.query('rollback').catch(()=>{});await Promise.all([admission.end(),assessment.end()]);}
  expect((await h.one("select count(*)::int n from public.workflow_runs where workspace_id=$1 and definition_key='specialist_analysis' and status='running'",[workspace])).n).toBe(6);
  const evidence=(await h.one("select id from public.evidence where workspace_id=$1 and source='Deterministic assessment v1' order by id desc limit 1",[workspace])).id;
  for(let count=0;count<4;count++)await user('request_specialist_analysis',[workspace,'SENTINEL',`{${evidence}}`]);
  await expect(user('request_specialist_analysis',[workspace,'SENTINEL',`{${evidence}}`])).rejects.toThrow(/quota reached/);
  expect((await h.one("select count(*)::int n from public.workflow_runs where workspace_id=$1 and definition_key='specialist_analysis' and status='running'",[workspace])).n).toBe(10);
  // Synthetic historical run rows exercise the separate daily guard; they are
  // never exported as executed analyses or original acceptance-case evidence.
  await h.db.query("update public.workflow_runs set status='completed',finished_at=clock_timestamp() where workspace_id=$1 and definition_key='specialist_analysis'",[workspace]);
  await h.db.query("insert into public.workflow_runs(workspace_id,definition_key,definition_version,subject_type,subject_id,status,finished_at) select $1,'specialist_analysis',1,'synthetic_quota_fixture',gen_random_uuid(),'completed',clock_timestamp() from generate_series(1,90)",[workspace]);
  await expect(user('request_specialist_analysis',[workspace,'SENTINEL',`{${evidence}}`])).rejects.toThrow(/quota reached/);
 },20_000);
});
