import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {WORKFLOWS} from "@/lib/workflows";
const state=vi.hoisted(()=>({admin:null as unknown,fail:""}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.admin}));
import {POST} from "@/app/api/internal/reliability/route";
const OWNER="99500000-0000-4000-8000-000000000001",OTHER="99500000-0000-4000-8000-000000000002";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,other:string;
async function rpc(fn:string,args:Record<string,unknown>={}){
 if(fn===state.fail)throw new Error("Bearer provider-secret in rejected transport");
 const names=Object.keys(args),values=Object.values(args).map(value=>Array.isArray(value)&&value.every(item=>typeof item==='string')?`{${value.join(',')}}`:value!==null&&typeof value==='object'?JSON.stringify(value):value);
 const expr=`public.${fn}(${names.map((name,i)=>`${name}=>$${i+1}`).join(',')})`;
 try{return{data:await h.service(async()=>fn==='claim_workflow_steps'?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}
 catch(error){return{data:null,error:{message:(error as Error).message}};}
}
const read=async(actor=OWNER,workspace=ws)=>(await h.as(actor,()=>h.one("select public.automation_runtime_state($1) r",[workspace]))).r;
const begin=async()=>(await rpc('begin_reliability_tick',{p_worker:randomUUID(),p_registered_handlers:Object.keys(WORKFLOWS),p_notification_configured:false})).data;
const good=()=>({status:'succeeded',stages:{expiry:'ok',pruning:'ok',assessments:'ok',workflows:'ok',notifications:'disabled'},expired:0,pruned:0,assessmentsScheduled:0,
 workflows:{claimed:0,completed:0,retried:0,failed:0,fenced:0,unrecorded:0,deferred:0},notifications:{mode:'disabled',claimed:0,accepted:0,retryRequested:0,unsaved:0}});
const tick=(authorization='Bearer synthetic-runtime-tick-secret')=>POST(new Request('http://127.0.0.1/api/internal/reliability',{method:'POST',headers:{authorization}}));
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2)",[OWNER,OTHER]);
 ws=(await h.as(OWNER,()=>h.one("select public.create_workspace('runtime-observed','Synthetic runtime observer') id"))).id;
 other=(await h.as(OTHER,()=>h.one("select public.create_workspace('runtime-foreign','Separate synthetic runtime') id"))).id;
 state.admin={rpc};vi.stubEnv('CG_RELIABILITY_SECRET','synthetic-runtime-tick-secret');vi.stubEnv('RESEND_API_KEY','');vi.stubEnv('CG_NOTIFICATION_FROM','');
},60_000);
afterAll(async()=>{vi.unstubAllEnvs();await h?.db.close();});
describe('existing scheduler durable operational receipts',()=>{
 it('isolates tenant queue health and keeps worker identities/private ledgers inaccessible',async()=>{
  expect((await read()).scheduler.status).toBe('unobserved');
  const own=await h.one("select count(*)::int n from public.workflow_steps where workspace_id=$1",[ws]);
  const view=await read();expect(view.runtime.queue_depth).toBe(own.n);expect(view.scheduler).not.toHaveProperty('global_queue_depth');
  await expect(read(OTHER,ws)).rejects.toThrow(/workspace staff/);
  await expect(h.as(OWNER,()=>h.one("select public.begin_reliability_tick(gen_random_uuid(),array['security_assessment.assess'],false)"))).rejects.toThrow(/permission denied/);
  await expect(h.as(OWNER,()=>h.db.query('select * from app.reliability_ticks'))).rejects.toThrow(/permission denied/);
  await expect(h.service(()=>h.db.query('select * from app.reliability_ticks'))).rejects.toThrow(/permission denied/);
  expect((await read(OTHER,other)).runtime.queue_depth).toBeGreaterThan(0);
 });
 it('persists sanitized terminal tick receipts once and refuses secret/error payload fields',async()=>{
  const started=await begin();const invalid=await rpc('finish_reliability_tick',{p_tick:started.tick_id,p_summary:{...good(),error:'private-provider-key'}});expect(invalid.error).not.toBeNull();
  const impossible=good();impossible.stages.workflows='unavailable';expect((await rpc('finish_reliability_tick',{p_tick:started.tick_id,p_summary:impossible})).error).not.toBeNull();
  const final=await rpc('finish_reliability_tick',{p_tick:started.tick_id,p_summary:good()});expect(final.data).toMatchObject({recorded:true,status:'succeeded'});
  const repeat=await rpc('finish_reliability_tick',{p_tick:started.tick_id,p_summary:{...good(),status:'failed'}});expect(repeat.data.status).toBe('succeeded');
  await expect(h.db.query("update app.reliability_ticks set status='failed' where id=$1",[started.tick_id])).rejects.toThrow(/append-only/);
  const view=await read();expect(view.scheduler.status).toBe('healthy');expect(view.definitions.find((d:{key:string})=>d.key==='security_assessment').registered_handler).toBe(true);
  expect(JSON.stringify(view)).not.toContain(started.worker_id);expect(JSON.stringify(view)).not.toContain('private-provider-key');
 });
 it('records old unfinished ticks as interrupted without claiming completed work',async()=>{
  const old=await begin();await h.db.query("update app.reliability_ticks set started_at=clock_timestamp()-interval '4 minutes' where id=$1",[old.tick_id]);
  await begin();const receipt=await h.one('select status,summary from app.reliability_ticks where id=$1',[old.tick_id]);expect(receipt).toMatchObject({status:'interrupted',summary:{reason:'worker_interrupted'}});
 });
 it('persists successful scheduled checkpoints separately from terminal completions',async()=>{
  const started=await begin();
  const summary={...good(),workflows:{...good().workflows,claimed:1,rescheduled:1}};
  const invalid={...summary,workflows:{...summary.workflows,rescheduled:-1}};
  expect((await rpc('finish_reliability_tick',{p_tick:started.tick_id,p_summary:invalid})).error).not.toBeNull();
  const saved=await rpc('finish_reliability_tick',{p_tick:started.tick_id,p_summary:summary});
  expect(saved.data).toMatchObject({recorded:true,status:'succeeded'});
  const row=await h.one('select summary from app.reliability_ticks where id=$1',[started.tick_id]);
  expect(row.summary.workflows).toMatchObject({claimed:1,rescheduled:1,completed:0,retried:0});
 });
 it('attributes only current existing leases to an authenticated invocation without creating authority',async()=>{
  const started=await begin(),claimed=(await rpc('claim_workflow_steps',{p_limit:1})).data[0];expect(claimed).toBeDefined();
  const args={p_tick:started.tick_id,p_claims:[{step_id:claimed.step_id,lease_token:claimed.lease_token}]};
  const persisted=await rpc('record_workflow_claims',args);expect(persisted.error).toBeNull();expect(persisted.data).toMatchObject({recorded:true,claims:1,worker_id:started.worker_id});
  expect((await rpc('record_workflow_claims',args)).data.recorded).toBe(true);
  const records=(await h.db.query('select worker_id,workspace_id,step_id,lease_hash from app.reliability_tick_steps where tick_id=$1',[started.tick_id])).rows;
  expect(records).toHaveLength(1);expect(records[0]).toMatchObject({worker_id:started.worker_id,workspace_id:claimed.workspace_id,step_id:claimed.step_id,lease_hash:expect.stringMatching(/^[a-f0-9]{64}$/)});
  expect(JSON.stringify(records)).not.toContain(claimed.lease_token);
  await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[claimed.step_id]);
  expect((await rpc('record_workflow_claims',args)).error).not.toBeNull();
  await expect(h.as(OWNER,()=>h.one("select public.record_workflow_claims($1,'[]'::jsonb)",[started.tick_id]))).rejects.toThrow(/permission denied/);
 });
 it('authenticates actual route invocations before writes and persists SQL-backed success receipts',async()=>{
  const before=(await h.one('select count(*)::int n from app.reliability_ticks')).n;
  expect((await tick('')).status).toBe(401);expect((await tick('Bearer wrong')).status).toBe(401);expect((await h.one('select count(*)::int n from app.reliability_ticks')).n).toBe(before);
  const response=await tick(),body=await response.json();expect(response.status,JSON.stringify(body)).toBe(200);expect(body.tick.status).toBe('succeeded');
  expect((await h.one('select status from app.reliability_ticks where id=$1',[body.tick.tick_id])).status).toBe('succeeded');
  expect((await h.one('select count(*)::int n from app.reliability_tick_steps where tick_id=$1',[body.tick.tick_id])).n).toBeGreaterThan(0);
  expect((await read()).scheduler.last_success_at).not.toBeNull();
 });
 it('reports dependency transport failure as a durable degraded tick and a non-success HTTP response',async()=>{
  state.fail='schedule_security_assessments';try{
   const response=await tick(),body=await response.json();expect(response.status).toBe(503);expect(body.tick.status).toBe('degraded');
   const receipt=await h.one('select summary from app.reliability_ticks where id=$1',[body.tick.tick_id]);expect(receipt.summary.stages.assessments).toBe('unavailable');expect(JSON.stringify(body)).not.toContain('provider-secret');expect(JSON.stringify(receipt)).not.toContain('provider-secret');
  }finally{state.fail='';}
 });
});
