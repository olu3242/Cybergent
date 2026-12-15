import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {createGovernedFixture} from "./governance-fixture";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {assembleDecision,decisionPayload,type DecisionBody} from "@/lib/gateway/assemble";
import {bindingHash,decide} from "@/lib/engine";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {observationFreshness} from "@/lib/workflows/observation-freshness";
import {createScopedSupabaseFixture} from "./scoped-supabase-fixture";
import {renderActualPage,captureActualBrowser} from "./rc1-browser";
import {captureRc1Case} from "./rc1-capture";
const state=vi.hoisted(()=>({admin:null as unknown,user:null as unknown}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.admin}));
vi.mock("@/lib/supabase/server",()=>({supabaseServer:async()=>state.user}));
vi.mock("@/lib/env",()=>({env:{CG_HASH_PEPPER:"observation-freshness-synthetic-pepper"}}));
import {POST as ingest} from "@/app/api/v1/discovery/events/route";
import AgentsPage from "@/app/w/[workspace]/agents/page";
import ActivityPage from "@/app/w/[workspace]/activity/page";

const OWNER="99400000-0000-4000-8000-000000000001",REVIEWER="99400000-0000-4000-8000-000000000002";
const SECURITY="99400000-0000-4000-8000-000000000003",OTHER="99400000-0000-4000-8000-000000000004";
let h:Awaited<ReturnType<typeof createDb>>;
let t20Case:Record<string,unknown>|null=null,admissionSupplement:Record<string,unknown>|null=null;
const values=(v:unknown)=>Array.isArray(v)?`{${v.map(x=>`"${String(x).replaceAll('"','\\"')}"`).join(',')}}`:v;
const user=async(actor:string,fn:string,args:unknown[],mfa=true)=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args.map(values)),{aal2:mfa})).r;
async function sqlRpc(fn:string,args:Record<string,unknown>={}){
 const keys=Object.keys(args),expression=`public.${fn}(${keys.map((key,i)=>`${key} => $${i+1}`).join(',')})`;
 try{return {data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,Object.values(args))).rows:(await h.one(`select ${expression} r`,Object.values(args).map(value=>typeof value==="object"&&value!==null?JSON.stringify(value):value))).r),error:null};}
 catch(error){return {data:null,error:{message:(error as Error).message,code:(error as {code?:string}).code}};}
}
async function drain(){
 for(let tick=0;tick<20;tick++){
  const result=await runWorkflowSteps({rpc:sqlRpc},{...WORKFLOWS,...observationFreshness},{limit:50});
  expect(result.failed+result.retried+result.unrecorded).toBe(0);if(!result.claimed)return;
 }
 throw new Error("Freshness fixture workflow did not settle");
}
// This setter is test code, requiring isolated database-owner DDL. No setter is shipped.
async function clock(at?:string){
 if(at&&!Number.isFinite(Date.parse(at)))throw new Error("Invalid controlled observation timestamp");
 await h.db.exec(`create or replace function app.observation_clock() returns timestamptz language sql volatile set search_path='' as $$ select ${at?`'${new Date(at).toISOString()}'::timestamptz`:"clock_timestamp()"} $$`);
}
type Fixture={ws:string;connection:string;key:string;keyId:string;agent:string;stable:string;fingerprint:string;delegation:string;governed:Awaited<ReturnType<typeof createGovernedFixture>>;action:string;resource:string};
async function fixture(action="data.export",resource="records",skipInitialHeartbeat=false):Promise<Fixture>{
 const stable=`OBS-${randomUUID()}`,ws=await user(OWNER,"create_workspace",[`obs-${randomUUID()}`,"Synthetic observation isolation"]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'security_admin')",[ws,REVIEWER,SECURITY]);
 const connection=(await user(OWNER,"admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic heartbeat source",kind:"api_gateway",can_discover:true,can_enforce:true})])).id;
 const generated=generateApiKey(),keyId=(await user(OWNER,"admin_issue_api_key",[ws,"Synthetic observation key",generated.prefix,await hmacHex("observation-freshness-synthetic-pepper",generated.key),["discovery:write","decisions:write","outcomes:write"],null,connection])).id;
 const agent=(await user(OWNER,"admin_save_agent",[ws,null,JSON.stringify({stable_id:stable,name:"Synthetic waiting agent",owner:"Synthetic accountable owner",runtime_binding:`test/${stable}/v1`,connection_id:connection})])).id;
 const fingerprint=`opaque-${stable}-credential`;
 await user(OWNER,"admin_add_credential",[ws,agent,JSON.stringify({kind:"workload_jwt",fingerprint,scope:[action],expires_at:new Date(Date.now()+86_400_000).toISOString()})]);
 const delegation=(await user(OWNER,"admin_create_delegation",[ws,agent,JSON.stringify({principal:"Synthetic originating principal",actions:[action],resources:[resource],expires_at:new Date(Date.now()+86_400_000).toISOString()})])).id;
 await user(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action,resource,destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Synthetic internal records only; accountable owner reviewed applicability.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 const governed=await createGovernedFixture(h,ws,OWNER,agent,{actions:[action],resources:[resource],required_actions:[action]});
 const f={ws,connection,key:generated.key,keyId,agent,stable,fingerprint,delegation,governed,action,resource};
 await user(OWNER,"configure_observation_freshness",[ws,connection,1800]);
 if(!skipInitialHeartbeat)expect((await heartbeat(f)).status).toBe(201);await drain();return f;
}
async function heartbeat(f:Fixture,at=new Date().toISOString(),eventId=`heartbeat-${randomUUID()}`,key=f.key,connection=f.connection){
 return ingest(new Request("https://observation.invalid/api/v1/discovery/events",{method:"POST",headers:{authorization:`Bearer ${key}`,"cg-connection-id":connection,"idempotency-key":eventId,"content-type":"application/json"},
  body:JSON.stringify({stableId:f.stable,name:"Synthetic waiting agent",origin:"internal",owner:"Synthetic accountable owner",permissions:[f.action],tools:[f.action],confidence:"high",observedAt:at,payload:{synthetic:true,event:"heartbeat"}})}));
}
async function read(f:Fixture,at:string|null=null){return (await user(OWNER,"agent_operational_state",[f.ws,at])).agents.find((row:{agent_id:string})=>row.agent_id===f.agent);}
async function record(f:Fixture){
 const body:DecisionBody={agent:{id:f.stable},credential:{fingerprint:f.fingerprint},connectionId:f.connection,action:f.action,resource:f.resource,sensitivity:f.action==="data.export"?"sensitive":"internal",params:f.governed.params};
 const context=(await sqlRpc("gateway_context",{p_workspace:f.ws,p_connection:f.connection,p_agent_stable_id:f.stable,p_fingerprint:f.fingerprint})).data;
 const assembled=assembleDecision(context,body,new Date());if(!assembled.ok)throw new Error(assembled.error);
 const payload=decisionPayload(assembled,decide(assembled.input),body,await bindingHash(f.agent,body),`observation-action-${randomUUID()}`);
 return (await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) r",[f.ws,f.keyId,JSON.stringify(payload)]))).r.request;
}
async function context(f:Fixture){return (await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[f.ws,f.connection,f.stable,f.fingerprint]))).r;}
async function claim(f:Fixture,r:{ref:string;binding_hash:string}){const current=await context(f);return (await h.service(()=>h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) r",[f.ws,r.ref,f.keyId,f.connection,r.binding_hash,f.fingerprint,f.delegation,JSON.stringify(current)]))).r;}
async function actualPages(f:Fixture,phase:string){
 const slug=(await h.one("select slug from public.workspaces where id=$1",[f.ws])).slug;
 state.user=createScopedSupabaseFixture(h,OWNER);
 try{
  const params=Promise.resolve({workspace:slug}),dashboard=renderActualPage(await AgentsPage({params})),history=renderActualPage(await ActivityPage({params}));
  expect(dashboard).toContain(f.stable);expect(history).toContain(f.stable);
  expect(dashboard).toContain("Business run:");expect(dashboard).toContain("waiting");expect(history).toContain("Human approval:");
  return {phase,dashboard,history};
 }finally{state.user=null;}
}

beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3),($4)",[OWNER,REVIEWER,SECURITY,OTHER]);state.admin={rpc:sqlRpc};
},60_000);
beforeEach(async()=>clock());
afterAll(async()=>{
 try{
  if(t20Case&&admissionSupplement){const actual=t20Case.actual as Record<string,unknown>;await captureRc1Case("T20",{...t20Case,actual:{...actual,freshnessAdmissionSupplement:admissionSupplement}});}
  else if(process.env.CG_CAPTURE_RC1_EVIDENCE==="1"&&t20Case)throw new Error("T20 capture requires independent authorized-claim freshness denial supplement");
 }finally{await h?.db.close();}
});

describe("RC1 independent authenticated observation freshness",()=>{
 it("keeps a real governed run waiting as authenticated heartbeat becomes stale and recovers",async()=>{
  const f=await fixture(),r=await record(f);expect(r.status).toBe("on_hold");
  const initial=await read(f);expect(initial.observation.status).toBe("fresh");
  expect(initial.business_runs).toContainEqual(expect.objectContaining({run_id:f.governed.run.id,status:"waiting",human_approval:expect.objectContaining({status:"pending",required_approvals:2,recorded_approvals:0})}));
  const freshPages=await actualPages(f,"fresh");
  const last=initial.observation.last_authenticated_at,advanced=new Date(Date.parse(last)+31*60_000).toISOString();await clock(advanced);
  // Deliver only this virtual observation timer early to the real leased worker.
  // All authorization, MFA, claim and fencing clocks remain the actual database clock.
  await h.db.query("update public.workflow_steps step set due_at=clock_timestamp()-interval '1 second' from public.workflow_runs run where run.id=step.run_id and run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled'",[f.ws]);
  await drain();const stale=await read(f);expect(stale.observation).toMatchObject({status:"stale",last_authenticated_at:last,mandatory:true,freshness_allowed:false});
  expect(stale.business_runs[0].status).toBe("waiting");expect(stale.business_runs[0].human_approval.status).toBe("pending");
  expect((await h.one("select status from public.action_requests where id=$1",[r.id])).status).toBe("on_hold");
  expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='agent.observation.stale'",[f.ws])).n).toBe(1);
  const stalePages=await actualPages(f,"stale");expect(stalePages.dashboard).toContain("Stale reporting");expect(stalePages.history).toContain("authenticated observation stale");
  const waitingRestriction=await claim(f,r);expect(waitingRestriction.proceed).toBe(false);
  expect((await heartbeat(f,advanced)).status).toBe(201);await drain();
  const recovered=await read(f);expect(recovered.observation.status).toBe("fresh");expect(Date.parse(recovered.observation.last_authenticated_at)).toBe(Date.parse(advanced));expect(recovered.business_runs[0].status).toBe("waiting");expect(recovered.business_runs[0].human_approval.recorded_approvals).toBe(0);
  const recoveredPages=await actualPages(f,"recovered");
  const transitions=(await h.db.query("select type,payload,received_at from public.events where workspace_id=$1 and subject_id=$2 and type like 'agent.observation.%' order by id",[f.ws,f.agent])).rows;
  expect(transitions.map(e=>e.type)).toEqual(["agent.observation.missing","agent.observation.fresh","agent.observation.stale","agent.observation.fresh"]);
  expect(transitions.every(e=>e.payload.business_state_changed===false&&e.payload.approval_state_changed===false)).toBe(true);
  const browser=await captureActualBrowser("T20",[freshPages,stalePages,recoveredPages].flatMap(item=>[
   {name:`${item.phase}-dashboard`,html:item.dashboard,requiredText:[f.stable,"Business run: waiting","Human approval: pending",item.phase==="stale"?"Stale reporting":"Freshness check passed; final admission and all other controls required"]},
   {name:`${item.phase}-history`,html:item.history,requiredText:[f.stable,"Latest activity","Business run: waiting",item.phase==="stale"?"authenticated observation stale":"Last authenticated source observation (UTC)"]},
  ]));
  t20Case={
   description:"Stop heartbeats while run awaits approval",expected:"Run stays waiting; separate stale state shows last observation",
   originalAcceptance:{stimulus:"Stop heartbeats while run awaits approval",expected:"Run stays waiting; separate stale state shows last observation",evidence:"Dashboard and history capture"},
   evidenceRequired:"Dashboard and history capture",environment:"Isolated migrated SQL/RLS, authenticated discovery HTTP handler, actual Workflow OS worker, actual AgentsPage and ActivityPage readers/components; real Chromium static SSR transport when capture is enabled; synthetic Auth/MFA only",
   actors:[{id:OWNER,role:"synthetic accountable owner"},{id:REVIEWER,role:"distinct eligible synthetic approver, no vote cast"},{id:SECURITY,role:"distinct eligible synthetic security reviewer, no vote cast"}],
   prerequisites:["Connection-bound API key authenticated by actual gateway route", "Reviewed deployment and authorized assignment created using actual public RPCs", "Actual two-role review-required governed request; no terminal/waiting run state seeded"],
   steps:["Authenticate heartbeat ingestion", "Create governed request requiring two independent human review roles", "Render actual fresh dashboard and activity history", "Stop heartbeat delivery and advance private observation clock by 31 minutes in isolated database", "Deliver virtual expiration timer to real leased Workflow OS worker", "Render actual stale dashboard and history and retain last authenticated timestamp", "Verify run remains waiting, approvals remain pending, and protected claim is refused", "Authenticate fresh heartbeat at controlled observation time", "Run current assessment and render recovery without votes or business state changes"],
   actual:{initial,stale,recovered,waitingRestriction,transitions,browser,applicationHtml:{fresh:freshPages,stale:stalePages,recovered:recoveredPages},request:await h.one("select id,status,required_approvals,assignment_run_id from public.action_requests where id=$1",[r.id]),
    clockControl:{privateFunction:"app.observation_clock()",advancedFrom:last,advancedTo:advanced,advanceMilliseconds:31*60_000,mechanism:"Fixture database-owner CREATE OR REPLACE of private observation clock only; matching observation timer due_at delivered to the actual leased worker. Production migration has no clock setter, public override, env or header.",unchangedClocks:["API authentication","MFA","approval validity","execution claim and fencing leases","actual database receipt timestamps"],actualElapsedWaitClaimed:false}},
   localVerification:"LOCAL_PASS",limitations:["Controlled observation-clock advancement is not a measured 31-minute elapsed wait.","Auth/MFA actors are fixtures; no actual human or hosted login acceptance.","Browser capture renders actual SQL-backed product server components with static SSR transport; no client hydration, hosted testing, I-WAY effect or independent review is claimed.","Fresh telemetry grants no execution authority; original two independent votes remain absent."]
  };
 },60_000);

 it("rejects unauthenticated and wrong-connection heartbeats and ignores old/replayed activity",async()=>{
  const f=await fixture(),initial=await read(f),at=initial.observation.last_authenticated_at;
  expect((await heartbeat(f,new Date().toISOString(),`unauth-${randomUUID()}`,"invalid-key")).status).toBe(401);
  const otherConnection=(await user(OWNER,"admin_save_connection",[f.ws,null,JSON.stringify({name:"Other source",kind:"activity_feed",can_discover:true})])).id;
  expect((await heartbeat(f,new Date().toISOString(),`wrong-source-${randomUUID()}`,f.key,otherConnection)).status).toBe(403);
  const replayId=`replay-heartbeat-${randomUUID()}`,older=new Date(Date.parse(at)-60_000).toISOString();
  expect((await heartbeat(f,older,replayId)).status).toBe(201);expect((await heartbeat(f,older,replayId)).status).toBe(200);
  expect((await heartbeat(f,new Date().toISOString(),replayId)).status).toBe(409);
  // A separate valid source observing the same stable ID still cannot refresh the bound source.
  const otherKey=generateApiKey();await user(OWNER,"admin_issue_api_key",[f.ws,"Synthetic unrelated source",otherKey.prefix,await hmacHex("observation-freshness-synthetic-pepper",otherKey.key),["discovery:write"],null,otherConnection]);
  expect((await heartbeat(f,new Date(Date.parse(at)+1).toISOString(),`unrelated-${randomUUID()}`,otherKey.key,otherConnection)).status).toBe(201);
  await record(f);
  const current=await read(f);expect(current.observation.last_authenticated_at).toBe(at);expect(current.observation.source_event_id).toBe(initial.observation.source_event_id);
  expect((await h.one("select count(*)::int n from public.workflow_runs where workspace_id=$1 and definition_key='observation_freshness'",[f.ws])).n).toBe(1);
 });

 it("restricts new claims and an outstanding final admission when mandatory freshness expires",async()=>{
  const f=await fixture("record.read","records"),r=await record(f);expect(r.outcome).toBe("allowed");
  const grant=await claim(f,r);expect(grant.proceed).toBe(true);
  const second=await record(f),source=(await read(f)).observation.last_authenticated_at;
  await clock(new Date(Date.parse(source)+31*60_000).toISOString());
  expect(await claim(f,second)).toMatchObject({status:"observation_stale",proceed:false});
  const currentContext=await context(f);
  const denied=(await h.service(()=>h.one("select public.admit_gateway_execution($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) r",[f.ws,r.ref,f.keyId,f.connection,r.binding_hash,grant.attemptId,f.fingerprint,f.delegation,JSON.stringify(currentContext),grant.epoch]))).r;
  expect(denied).toMatchObject({status:"observation_stale",proceed:false});
  expect((await h.one("select admitted_at,admission_id from app.execution_attempts where id=$1",[grant.attemptId]))).toEqual({admitted_at:null,admission_id:null});
  expect((await h.one("select count(*)::int n from public.assignment_budget_ledger where request_id=$1",[r.id])).n).toBe(1);
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[second.id])).n).toBe(0);
  admissionSupplement={environment:"Separate synthetic routine-action governed assignment in the same isolated migrated database; original T20 waiting run remains untouched",agentId:f.agent,connectionId:f.connection,
   requestId:r.id,secondRequestId:second.id,initialAuthorizedGrant:grant,lastAuthenticatedAt:source,controlledObservationAt:new Date(Date.parse(source)+31*60_000).toISOString(),newClaim:await claim(f,second),finalAdmission:denied,
   retainedAttempt:await h.one("select id,admitted_at,admission_id,enforcement_epoch::text,protocol_version from app.execution_attempts where id=$1",[grant.attemptId]),
   budget:(await h.db.query("select request_id,status,actions from public.assignment_budget_ledger where request_id=$1",[r.id])).rows,
   predicates:{originalRoutineAuthorityGranted:true,newClaimRefusedForObservation:true,outstandingAdmissionRefusedForObservation:true,admissionPermitNotConsumed:true,noDuplicateBudgetReservation:true},
   boundary:"Actual claim and final-admission SQL under original authorization locks, exact binding and contract 3; no downstream business operation attempted or claimed"};
 });

 it("protects configuration, source clock and read models with MFA and tenant authorization",async()=>{
  const f=await fixture();
  await expect(user(OTHER,"agent_operational_state",[f.ws,null])).rejects.toThrow(/workspace staff access/);
  await expect(user(OTHER,"configure_observation_freshness",[f.ws,f.connection,60])).rejects.toThrow(/requires one of these roles/);
  await expect(user(OWNER,"configure_observation_freshness",[f.ws,f.connection,60],false)).rejects.toThrow(/multifactor/);
  await expect(user(OWNER,"configure_observation_freshness",[f.ws,f.connection,86401])).rejects.toThrow(/60–86400/);
  await expect(h.as(OWNER,()=>h.one("select app.observation_clock()"))).rejects.toThrow(/permission denied/);
  await expect(h.service(()=>h.one("select app.observation_clock()"))).rejects.toThrow(/permission denied/);
  await expect(h.as(OWNER,()=>h.db.query("select * from app.agent_observation_states"))).rejects.toThrow(/permission denied/);
  await expect(h.as(OWNER,()=>h.one("select public.wf_observation_freshness(gen_random_uuid(),gen_random_uuid())"))).rejects.toThrow(/permission denied/);
  const controlled=await read(f,"2099-01-01T00:00:00.000Z");expect(controlled.observation.status).toBe("stale");expect((await read(f)).observation.status).toBe("fresh");
 });

 it("fences stale worker leases and keeps connector failure separate from business state",async()=>{
  const f=await fixture(),r=await record(f),source=(await read(f)).observation.last_authenticated_at;
  await clock(new Date(Date.parse(source)+31*60_000).toISOString());
  await h.db.query("update public.workflow_steps step set due_at=clock_timestamp()-interval '1 second' from public.workflow_runs run where run.id=step.run_id and run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled'",[f.ws]);
  const steps=(await sqlRpc("claim_workflow_steps",{p_limit:50})).data as {step_id:string;lease_token:string;definition_key:string}[];
  const step=steps.find(s=>s.definition_key==="observation_freshness");expect(step).toBeDefined();
  await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[step!.step_id]);
  expect((await sqlRpc("wf_observation_freshness",{p_step:step!.step_id,p_lease:step!.lease_token})).data).toMatchObject({fenced:true});
  await drain();await drain();expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='agent.observation.stale'",[f.ws])).n).toBe(1);
  await h.db.query("update public.connections set status='disabled' where id=$1",[f.connection]);
  const disconnected=await read(f);expect(disconnected.observation.status).toBe("source_unavailable");expect(disconnected.connector.status).toBe("disabled");expect(disconnected.business_runs[0].status).toBe("waiting");
  expect((await h.one("select status from public.action_requests where id=$1",[r.id])).status).toBe("on_hold");
 });

 it("durably activates a first tolerated future heartbeat before scheduling its stale transition",async()=>{
  const f=await fixture("data.export","records",true),future=new Date(Date.now()+120_000).toISOString();
  expect((await heartbeat(f,future,"first-tolerated-future-heartbeat")).status).toBe(201);
  expect((await read(f)).observation).toMatchObject({status:"missing",last_authenticated_at:null,freshness_allowed:false});
  expect((await h.one("select count(*)::int n from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id where run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled'",[f.ws])).n).toBe(1);
  await clock(new Date(Date.parse(future)+1_000).toISOString());
  await h.db.query("update public.workflow_steps step set due_at=clock_timestamp()-interval '1 second' from public.workflow_runs run where run.id=step.run_id and run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled'",[f.ws]);
  await drain();const active=await read(f);expect(active.observation.status).toBe("fresh");expect(Date.parse(active.observation.last_authenticated_at)).toBe(Date.parse(future));
  expect((await h.one("select count(*)::int n from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id where run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled' and step.due_at>clock_timestamp()",[f.ws])).n).toBe(1);
  await clock(new Date(Date.parse(future)+31*60_000).toISOString());
  await h.db.query("update public.workflow_steps step set due_at=clock_timestamp()-interval '1 second' from public.workflow_runs run where run.id=step.run_id and run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled'",[f.ws]);
  await drain();expect((await read(f)).observation.status).toBe("stale");
  expect((await h.db.query("select type from public.events where workspace_id=$1 and subject_id=$2 and type like 'agent.observation.%' order by id",[f.ws,f.agent])).rows.map(row=>row.type)).toEqual(["agent.observation.missing","agent.observation.fresh","agent.observation.stale"]);
 });

 it("rolls back observation state and history if the worker lease expires during evaluation",async()=>{
  const f=await fixture(),source=(await read(f)).observation.last_authenticated_at,advanced=new Date(Date.parse(source)+31*60_000).toISOString();
  await h.db.query("update public.workflow_steps step set due_at=clock_timestamp()-interval '1 second' from public.workflow_runs run where run.id=step.run_id and run.workspace_id=$1 and run.definition_key='observation_freshness' and step.status='scheduled'",[f.ws]);
  const claimed=(await sqlRpc("claim_workflow_steps",{p_limit:50})).data as {step_id:string;lease_token:string;workspace_id:string;definition_key:string}[];
  const lease=claimed.find(row=>row.workspace_id===f.ws&&row.definition_key==="observation_freshness");expect(lease).toBeDefined();
  // Isolated fault injection: evaluation stalls after its entry lease check. This
  // models a worker waiting for a binding-row lock without changing lease clocks.
  await h.db.exec(`create or replace function app.observation_clock() returns timestamptz language plpgsql volatile set search_path='' as $$ begin perform pg_sleep(0.2); return '${advanced}'::timestamptz; end $$`);
  await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()+interval '100 milliseconds' where id=$1",[lease!.step_id]);
  const failed=await sqlRpc("wf_observation_freshness",{p_step:lease!.step_id,p_lease:lease!.lease_token});expect(failed.error?.code).toBe("40001");
  expect((await h.one("select status from app.agent_observation_states where agent_id=$1",[f.agent])).status).toBe("fresh");
  expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='agent.observation.stale'",[f.ws])).n).toBe(0);
  expect((await h.one("select status from public.workflow_steps where id=$1",[lease!.step_id])).status).toBe("leased");
  await clock(advanced);await drain();expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='agent.observation.stale'",[f.ws])).n).toBe(1);
 });
});
