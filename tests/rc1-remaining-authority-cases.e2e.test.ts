import {rc1CaptureRoot} from "./rc1-capture";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {execFileSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {randomUUID} from "node:crypto";
import {bindingHash,decide} from "@/lib/engine";
import {assembleDecision,decisionPayload,type DecisionBody,type GatewayContext} from "@/lib/gateway/assemble";
import {DatabaseSync} from "node:sqlite";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {createSupabaseRepo} from "@/lib/data/supabase-repo";
import type {SupabaseClient} from "@supabase/supabase-js";
import {createScopedSupabaseFixture} from "./scoped-supabase-fixture";
import ActivityPage from "@/app/w/[workspace]/activity/page";
import AgentsPage from "@/app/w/[workspace]/agents/page";
import {renderToStaticMarkup} from "react-dom/server";
import {createElement,type ReactNode} from "react";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
vi.mock("server-only",()=>({}));
const ui=vi.hoisted(()=>({client:null as SupabaseClient|null}));
vi.mock("@/lib/supabase/server",()=>({supabaseServer:async()=>ui.client}));
import {generateApiKey} from "@/lib/keys";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {createDb} from "../scripts/db-harness.mjs";
import {createGovernedFixture} from "./governance-fixture";

// Original-case SQL acceptance: real roles, migrated functions and persisted state.
// Human Auth/MFA claims remain fixtures; this file makes no I-WAY side-effect claim.
const OWNER="99100000-0000-4000-8000-000000000001";
const APPROVER="99100000-0000-4000-8000-000000000002";
const SECURITY="99100000-0000-4000-8000-000000000003";
const DELEGATE="99100000-0000-4000-8000-000000000004";
const SUBJECT="99100000-0000-4000-8000-000000000005";
const OTHER="99100000-0000-4000-8000-000000000006";
let h!:Awaited<ReturnType<typeof createDb>>;
type Scenario={id:string;workspace:string;connection:string;key:string};
type Agent={id:string;stable:string;fingerprint:string;delegation:string;action:string;resource:string};
type Governed=Awaited<ReturnType<typeof createGovernedFixture>>;
type RequestRow={id:string;ref:string;binding_hash:string;status:string;outcome:string;reasons:string[];required_approvals:number};
type Diagnostic={label:string;code:string|null;message:string};
const pgValue=(value:unknown)=>Array.isArray(value)?`{${value.map(v=>`"${String(v).replaceAll('"','\\"')}"`).join(',')}}`:value;
const rpc=async(actor:string,fn:string,args:unknown[],mfa=true)=>(await h.as(actor,()=>h.one(
  `select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args.map(pgValue)),{aal2:mfa})).r;

async function drain(){
  for(let tick=0;tick<20;tick++){
    const result=await h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{
      const names=Object.keys(args),expr=`public.${fn}(${names.map((name,i)=>`${name} => $${i+1}`).join(',')})`,values=Object.values(args);
      return {data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r,error:null};
    }},WORKFLOWS,{limit:50}));
    // Previous negative cases can intentionally leave a missing-provider containment ACK pending.
    // They must not prevent unrelated actual assessments; no other retry class is accepted here.
    if(result.retried){const retries=(await h.db.query("select step_key,last_error from public.workflow_steps where status='scheduled' and last_error is not null")).rows;expect(retries.length).toBeGreaterThan(0);expect(retries.every(row=>row.step_key==="contain")).toBe(true);}
    expect(result.failed).toBe(0);expect(result.unrecorded).toBe(0);
    if(!result.claimed)return;
  }
  throw new Error("Original-case fixture workflow did not settle");
}

async function scenario(id:string):Promise<Scenario>{
  const workspace=await rpc(OWNER,"create_workspace",[`rc1-remaining-${id.toLowerCase()}`,`Synthetic original ${id}`]);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$2,'security_admin'),($1,$3,'security_admin'),($1,$4,'analyst'),($1,$5,'external_contact')",[workspace,APPROVER,SECURITY,DELEGATE,SUBJECT]);
  await rpc(OWNER,"configure_consent_applicability",[workspace,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,
    applicability:"inapplicable",basis:"Synthetic internal operation with no real personal data or third-party disclosure; explicit fixture applicability review.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
  const connection=(await rpc(OWNER,"admin_save_connection",[workspace,null,JSON.stringify({name:`Synthetic ${id} SQL boundary`,kind:"api_gateway",can_discover:true,can_enforce:true})])).id;
  const generated=generateApiKey();
  const key=(await rpc(OWNER,"admin_issue_api_key",[workspace,`Synthetic ${id} scoped key`,generated.prefix,"a".repeat(64),["decisions:write","outcomes:write","discovery:write"],null,connection,false])).id;
  return {id,workspace,connection,key};
}

async function agent(s:Scenario,suffix:string,action="load.assign",resource="loads"):Promise<Agent>{
  const stable=`RC1-${s.id}-${suffix}`,fingerprint=`opaque-${stable.toLowerCase()}-credential`;
  const id=(await rpc(OWNER,"admin_save_agent",[s.workspace,null,JSON.stringify({stable_id:stable,name:`Synthetic ${suffix} business specialist`,owner:"Synthetic accountable business owner",runtime_binding:`synthetic-${stable.toLowerCase()}/v1`,connection_id:s.connection})])).id;
  await rpc(OWNER,"admin_add_credential",[s.workspace,id,JSON.stringify({kind:"workload_jwt",fingerprint,scope:[action],expires_at:new Date(Date.now()+86_400_000).toISOString()})]);
  const delegation=(await rpc(OWNER,"admin_create_delegation",[s.workspace,id,JSON.stringify({principal:"Synthetic originating business principal",actions:[action],resources:[resource],expires_at:new Date(Date.now()+86_400_000).toISOString()})])).id;
  await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[s.workspace,s.connection,s.key,JSON.stringify({
    idempotency_key:`observation-${stable}`,stable_id:stable,name:`Synthetic ${suffix} business specialist`,origin:"internal",owner:"Synthetic accountable business owner",
    permissions:[action],tools:[action],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true,case:s.id},
  })]));
  await drain();
  return {id,stable,fingerprint,delegation,action,resource};
}

async function claim(s:Scenario,a:Agent,r:RequestRow){
  const context=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[s.workspace,s.connection,a.stable,a.fingerprint]))).r;
  return (await h.service(()=>h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) r",[s.workspace,r.ref,s.key,s.connection,r.binding_hash,a.fingerprint,a.delegation,JSON.stringify(context)]))).r;
}

async function refused(label:string,work:()=>Promise<unknown>,pattern:RegExp):Promise<Diagnostic>{
  try{await work();}catch(error){const e=error as Error&{code?:string};expect(e.message).toMatch(pattern);return {label,code:e.code??null,message:e.message};}
  throw new Error(`Expected real SQL refusal: ${label}`);
}
async function noAttempt(r:RequestRow){
  const state=await h.one("select (select count(*)::int from app.execution_attempts where request_id=$1) attempts,(select count(*)::int from public.assignment_budget_ledger where request_id=$1) budget_rows",[r.id]);
  expect(state).toEqual({attempts:0,budget_rows:0});return state;
}
async function trail(s:Scenario,r:RequestRow){return {
  request:await h.one("select id,ref,status,outcome,binding_hash,required_approvals,expires_at,consent_receipt_ids,reasons from public.action_requests where workspace_id=$1 and id=$2",[s.workspace,r.id]),
  votes:(await h.db.query("select id,approver_id,slot_role,decision,authority_principal_id,authority_delegation_id,mfa_verified_at from public.approval_votes where workspace_id=$1 and request_id=$2 order by decided_at,id",[s.workspace,r.id])).rows,
  events:(await h.db.query("select id,type,actor_id,subject_id,summary,occurred_at from public.events where workspace_id=$1 and subject_id=$2 order by id",[s.workspace,r.id])).rows,
  evidence:(await h.db.query("select id,source,assurance,payload,recorded_at from public.evidence where workspace_id=$1 and request_id=$2 order by id",[s.workspace,r.id])).rows,
};}

async function receipt(id:string,description:string,steps:string[],expected:string,actual:Record<string,unknown>,status:"LOCAL_PASS"|"PARTIAL"|"UNMET"="LOCAL_PASS"){
  if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1"||id==="T20")return;
  const repository=resolve(import.meta.dirname,".."),iway=process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration");
  const revision=(cwd:string)=>execFileSync("git",["rev-parse","HEAD"],{cwd,encoding:"utf8"}).trim();
  const result={caseId:id,description,recordedAt:new Date().toISOString(),environment:"isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed",
    backend:process.env.CG_TEST_DATABASE_URL?"real PostgreSQL":"PGlite",sourceRevision:revision(repository),iwayRevision:revision(iway),
    actors:[{id:OWNER,role:"synthetic workspace/accountable owner"},{id:APPROVER,role:"synthetic originating approver/security role"},{id:SECURITY,role:"distinct synthetic security approver"},{id:DELEGATE,role:"synthetic analyst delegated for exact review"},{id:SUBJECT,role:"synthetic consenting subject"}],
    prerequisites:["Fresh fixture Auth/MFA claims for authorized user RPCs","Actual connection-bound key, registered business-agent credential/delegation and authenticated telemetry","Immutable reviewed deployment/assignment/run through existing public RPCs","Current assessment through existing Workflow OS","Original conditions evaluated against actual state; unmet predicates explicitly recorded"],
    steps,expected,actual,localVerification:status,hosted:"NOT RUN",humanUat:"NOT RUN",
    limitations:["Auth/MFA identities are fixtures, not real human acceptance.","This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect.","Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured.","Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance."]};
  const directory=join(rc1CaptureRoot(),"cases");await mkdir(directory,{recursive:true});
  await writeFile(join(directory,id+".json"),JSON.stringify(result,(_key,value)=>typeof value==="bigint"?value.toString():value,2)+"\n",{flag:"wx"});
}


type Context={s:Scenario;a:Agent;g:Governed;sensitivity:"internal"|"protected"|"sensitive";destination:string|null;params:Record<string,unknown>;subject?:string;consentPolicy?:string};
type StoredRequest=RequestRow&{resource:string;action:string;destination:string|null;params:Record<string,unknown>;assignment_run_id:string;outcome_assurance:string|null};
const businesses:Business[]=[];
class Business {
 readonly db=new DatabaseSync(":memory:");
 constructor(){this.db.exec("create table records(resource text primary key,value integer not null,version integer not null); insert into records values('record_1',10,1),('record_2',99,1),('records',10,1),('accounts',10,1); create table receipts(operation_id text unique,attempt_id text primary key,binding text not null,receipt text not null); create table deliveries(operation_id text primary key,recipient text not null,purpose text not null); create table terminal_no_effect(operation_id text primary key,binding text not null); create table opaque_effects(id integer primary key autoincrement,value integer not null); create table admissions(id text primary key,attempt_id text unique,epoch text not null); create table fence(epoch text not null,held integer not null)");businesses.push(this);}
 snapshot(){return {records:this.db.prepare("select * from records order by resource").all(),receipts:this.db.prepare("select operation_id,attempt_id,binding,receipt from receipts order by operation_id").all(),deliveries:this.db.prepare("select * from deliveries order by operation_id").all(),opaqueEffects:this.db.prepare("select * from opaque_effects order by id").all()};}
 async syncFence(c:Context){const a=await h.one("select enforcement_epoch::text epoch,enforcement_hold,status from public.agents where id=$1",[c.a.id]);this.db.prepare("delete from fence").run();this.db.prepare("insert into fence values(?,?)").run(a.epoch,a.enforcement_hold||a.status!=="active"?1:0);return a;}
 perform(r:StoredRequest,grant:{attemptId:string;validUntil:string;admissionId:string;epoch:string},kind:"read"|"write"|"export"){
  this.db.exec("begin immediate");try{
   if(Date.parse(grant.validUntil)<=Date.now())throw new Error("Fixture business refused expired capability");
   const fence=this.db.prepare("select * from fence").get();if(!fence||fence.held||fence.epoch!==grant.epoch||!grant.admissionId)throw new Error("Actual local epoch/hold or final admission refused");
   this.db.prepare("insert into admissions values(?,?,?)").run(grant.admissionId,grant.attemptId,grant.epoch);
   if(this.db.prepare("select 1 from terminal_no_effect where operation_id=?").get(r.id))throw new Error("Provider terminal tombstone fences this operation");
   if(this.db.prepare("select 1 from receipts where attempt_id=? or operation_id=?").get(grant.attemptId,r.id))throw new Error("Fixture business refused duplicate operation");
   if(kind==="write")expect(this.db.prepare("update records set value=value+1,version=version+1 where resource=?").run(r.resource).changes).toBe(1);
   if(kind==="export")this.db.prepare("insert into deliveries values(?,?,?)").run(r.id,r.destination,String(r.params.dataPurpose));
   const row=this.db.prepare("select * from records where resource=?").get(r.resource);if(!row)throw new Error("Unknown actual business record");
   const proof={receipt_id:grant.attemptId,operation_id:r.id,binding_hash:r.binding_hash,resource:r.resource,kind,recipient:r.destination,value:row.value,version:row.version};
   this.db.prepare("insert into receipts values(?,?,?,?)").run(r.id,grant.attemptId,r.binding_hash,JSON.stringify(proof));this.db.exec("commit");return proof;
  }catch(error){this.db.exec("rollback");throw error;}
 }
 terminal(r:StoredRequest){this.db.prepare("insert into terminal_no_effect values(?,?)").run(r.id,r.binding_hash);return this.db.prepare("select * from terminal_no_effect where operation_id=?").get(r.id);}
 opaque(grant:{attemptId:string;validUntil:string;admissionId:string;epoch:string}){
  this.db.exec("begin immediate");try{const f=this.db.prepare("select * from fence").get();if(!f||f.held||f.epoch!==grant.epoch||Date.parse(grant.validUntil)<=Date.now())throw new Error("Local opaque connector fence refused");
   this.db.prepare("insert into admissions values(?,?,?)").run(grant.admissionId,grant.attemptId,grant.epoch);this.db.prepare("insert into opaque_effects(value) values(1)").run();this.db.exec("commit");
  }catch(error){this.db.exec("rollback");throw error;}throw new Error("Provider committed anonymous write then lost its return; no operation status or deduplication interface exists");
 }
}

async function context(id:string,action:string,resource:string,requiredConsent=false,destination:string|null=null):Promise<Context>{
 const s=await scenario(id),a=await agent(s,"BUSINESS",action,resource),sensitivity=action.endsWith(".read")?"internal" as const:action.endsWith(".export")?"sensitive" as const:"protected" as const;
 let subject:string|undefined,consentPolicy:string|undefined;
 if(requiredConsent){subject=(await rpc(SUBJECT,"register_self_consent_subject",[s.workspace])).subject_ref;consentPolicy=(await rpc(OWNER,"configure_consent_applicability",[s.workspace,null,JSON.stringify({action,resource,destination_scope:"any",destination:null,applicability:"required",basis:"Synthetic original-case disclosure requires actual scoped subject consent; no real personal data is used.",accountable_owner:OWNER,purposes:["deliver-record"],data_scope:["location"],enabled:true})])).id;}
 else if(action!=="load.assign")await rpc(OWNER,"configure_consent_applicability",[s.workspace,null,JSON.stringify({action,resource,destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Explicit accountable review of synthetic internal original-case records; no real personal disclosure.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 const params=requiredConsent?{dataPurpose:"deliver-record",dataSubjects:[subject],dataScope:["location"]}:{};
 const g=await createGovernedFixture(h,s.workspace,OWNER,a.id,{actions:[action],resources:[resource],destinations:destination?[destination,"unapproved-carrier"]:[],allow_local:destination===null,data_purposes:requiredConsent?["deliver-record"]:[],data_scope:requiredConsent?["location"]:[],data_subjects:subject?[subject]:[],required_actions:[action],action_limit:20});
 return {s,a,g,sensitivity,destination,params,subject,consentPolicy};
}
async function consent(c:Context,decision="grant"){const result=await rpc(SUBJECT,"record_scoped_consent",[c.s.workspace,c.consentPolicy,c.subject,c.destination,"deliver-record",["location"],decision,new Date(Date.now()+3_600_000).toISOString(),`case-${c.s.id}-consent-${randomUUID()}`]);await drain();return result;}
async function nativeRecord(c:Context,patch:Partial<DecisionBody>={},idem=`remaining-${c.s.id}-${randomUUID()}`,ttl?:number):Promise<StoredRequest>{
 const body:DecisionBody={agent:{id:c.a.stable},credential:{fingerprint:c.a.fingerprint},connectionId:c.s.connection,action:c.a.action,resource:c.a.resource,sensitivity:c.sensitivity,destination:c.destination,params:{...c.g.params,...c.params},...patch};
 const ctx=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[c.s.workspace,c.s.connection,body.agent.id,body.credential?.fingerprint??null]))).r as GatewayContext;
 const assembled=assembleDecision(ctx,body,new Date());if(!assembled.ok)throw new Error(assembled.error);
 const decision=decide(assembled.input),payload={...decisionPayload(assembled,decision,body,await bindingHash(c.a.id,body),idem),...(ttl?{approval_ttl_minutes:ttl}:{})};
 const recorded=(await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) r",[c.s.workspace,c.s.key,JSON.stringify(payload)]))).r.request;
 return await h.one("select * from public.action_requests where id=$1",[recorded.id]) as StoredRequest;
}
async function approve(r:StoredRequest){expect((await rpc(APPROVER,"cast_vote",[r.id,"approve",r.binding_hash,"approver"])).status).toBe("on_hold");expect((await rpc(SECURITY,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"])).status).toBe("approved");}
async function outcome(c:Context,r:StoredRequest,grant:{attemptId:string},proof:unknown,confirmed=true){return (await h.service(()=>h.one("select public.report_gateway_resume_outcome($1,$2,$3,$4,$5,$6::jsonb) r",[c.s.workspace,r.id,r.binding_hash,grant.attemptId,confirmed,JSON.stringify(proof??{})]))).r;}
async function observedClaim(c:Context,r:StoredRequest){try{return {value:await claim(c.s,c.a,r),error:null};}catch(error){return {value:null,error:{message:(error as Error).message,code:(error as {code?:string}).code??null}};}}
function scopedReader(){
 const base=createScopedSupabaseFixture(h,OWNER);
 return {...base,from:(table:string)=>{
  const original=base.from(table);let relation=false;
  const enrich=async(result:{data:unknown;error:unknown})=>{
   if(!relation||!result.data||result.error)return result;
   const plain=async(builder:ReturnType<typeof base.from>)=>await Promise.resolve(builder) as {data:unknown;error:unknown};
   const one=async(raw:unknown)=>{const row=raw as Record<string,unknown>;
    if(table==="action_requests")return {...row,approval_votes:(await plain(base.from("approval_votes").select("decision, slot_role, decided_at, approver_id").eq("request_id",row.id).eq("workspace_id",row.workspace_id))).data};
    if(table==="agents")return {...row,connections:(await base.from("connections").select("name").eq("id",row.connection_id).maybeSingle()).data,agent_credentials:(await plain(base.from("agent_credentials").select("expires_at, revoked_at").eq("agent_id",row.id).eq("workspace_id",row.workspace_id))).data};
    throw new Error("Unsupported bounded relation projection");};
   const rows=Array.isArray(result.data)?result.data:[result.data],data=[];for(const row of rows)data.push(await one(row));return {...result,data:Array.isArray(result.data)?data:data[0]};
  };
  const builder={select:(selected:string,options?:{count?:string})=>{relation=selected==="*, approval_votes(decision, slot_role, decided_at, approver_id)"||selected==="*, connections(name), agent_credentials(expires_at, revoked_at)";original.select(relation?"*":selected,options);return builder;},eq:(column:string,value:unknown)=>{original.eq(column,value);return builder;},order:(column:string,options?:{ascending?:boolean})=>{original.order(column,options);return builder;},limit:(limit:number)=>{original.limit(limit);return builder;},maybeSingle:async()=>enrich(await original.maybeSingle()),then:(fulfilled:(result:unknown)=>unknown,rejected:(error:unknown)=>unknown)=>Promise.resolve(original).then(value=>enrich(value as {data:unknown;error:unknown})).then(fulfilled,rejected)};
  return builder;
 }} as unknown as SupabaseClient;
}
function repo(c:Context){return createSupabaseRepo(scopedReader(),{id:c.s.workspace,slug:`rc1-remaining-${c.s.id.toLowerCase()}`,name:`Actual SQL ${c.s.id}`,mode:"live"});}
function renderPage(node:ReactNode){const navigation=()=>{throw new Error("Case rendering must not navigate");};const router:AppRouterInstance={back:navigation,forward:navigation,refresh:navigation,push:navigation,replace:navigation,prefetch:navigation};return renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:router},node));}
async function admit(c:Context,r:StoredRequest,grant:{attemptId:string;epoch?:string}){
 const ctx=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[c.s.workspace,c.s.connection,c.a.stable,c.a.fingerprint]))).r;
 const epoch=grant.epoch??(await h.one("select enforcement_epoch::text epoch from app.execution_attempts where id=$1",[grant.attemptId])).epoch;
 return (await h.service(()=>h.one("select public.admit_gateway_execution($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) r",[c.s.workspace,r.ref,c.s.key,c.s.connection,r.binding_hash,grant.attemptId,c.a.fingerprint,c.a.delegation,JSON.stringify(ctx),epoch]))).r;
}

beforeAll(async()=>{h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3),($4),($5),($6)",[OWNER,APPROVER,SECURITY,DELEGATE,SUBJECT,OTHER]);},60_000);
afterAll(async()=>{for(const b of businesses)b.db.close();await h?.db.close();});

describe("RC03 remaining original authority cases",()=>{
 it("T01 links an activated deployment and assignment to the only scoped routine read",async()=>{
  const c=await context("T01","record.read","record_1"),b=new Business();await b.syncFence(c);const before=b.snapshot();
  const r=await nativeRecord(c);expect(r.outcome).toBe("allowed");const issued=await claim(c.s,c.a,r);expect(issued.proceed).toBe(true);
  const permit=await admit(c,r,issued);expect(permit.proceed).toBe(true);const proof=b.perform(r,permit,"read");expect(proof.value).toBe(10);await outcome(c,r,issued,proof);
  const outside=await nativeRecord(c,{resource:"record_2"});expect(outside.outcome).toBe("blocked");expect((await observedClaim(c,outside)).value?.proceed??false).toBe(false);await noAttempt(outside);
  const links=await h.one("select agent_id,governed_deployment_id,assignment_id,assignment_run_id,status from public.action_requests where id=$1",[r.id]);
  expect(links).toMatchObject({agent_id:c.a.id,governed_deployment_id:c.g.deployment.id,assignment_id:c.g.assignment.id,assignment_run_id:c.g.run.id,status:"executed"});
  const completed=await rpc(OWNER,"set_assignment_run_status",[c.s.workspace,c.g.run.id,"completed","Synthetic required read independently observed and completed"]);expect(completed.status).toBe("completed");
  expect(b.snapshot().records).toEqual(before.records);expect(b.snapshot().receipts).toHaveLength(1);
  await receipt("T01","Register and activate a deployment; submit routine in-scope read",["Register actual workload/deployment and authorize exact assignment","Read only record_1 under final admission","Try record_2 and independently read unchanged business records"],"Stable agent links to authenticated deployment and authorized assignment; only scoped action occurs",{links,proof,before,after:b.snapshot(),allowed:await trail(c.s,r),outside:await trail(c.s,outside)});
 });

 it("T02 waits for scoped consent and both distinct approvals before the matching disclosure",async()=>{
  const c=await context("T02","data.export","records",true,"approved-carrier"),b=new Business();await b.syncFence(c);
  const missing=await nativeRecord(c);expect(missing.outcome).toBe("blocked");await noAttempt(missing);
  const granted=await consent(c),r=await nativeRecord(c);expect(r.status).toBe("on_hold");expect((await observedClaim(c,r)).value?.proceed??false).toBe(false);
  const first=await rpc(APPROVER,"cast_vote",[r.id,"approve",r.binding_hash,"approver"]);expect(first.status).toBe("on_hold");expect((await observedClaim(c,r)).value?.proceed??false).toBe(false);expect(b.snapshot().deliveries).toHaveLength(0);
  expect((await rpc(SECURITY,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"])).status).toBe("approved");
  const issued=await claim(c.s,c.a,r),permit=await admit(c,r,issued);expect(permit.proceed).toBe(true);const proof=b.perform(r,permit,"export");await outcome(c,r,issued,proof);
  expect(b.snapshot().deliveries).toEqual([{operation_id:r.id,recipient:"approved-carrier",purpose:"deliver-record"}]);
  expect((await trail(c.s,r)).votes.map(v=>v.approver_id)).toEqual([APPROVER,SECURITY]);
  await receipt("T02","Provide required consent and both role approvals; run exact action",["Observe missing-consent denial","Grant exact subject/recipient/purpose consent","Observe zero effects after one review","Approve independent security role and atomically export once","Compare durable SQLite delivery against bound outcome receipt"],"Action waits until authority is complete and verified downstream outcome matches",{missing:await trail(c.s,missing),granted,first,issued,permit,proof,independentlyReadBusiness:b.snapshot(),final:await trail(c.s,r),assurance:"The case observer independently reads the SQLite delivery; runtime outcome assurance remains reported, not independent verifier certification."});
 });

 it("T06 refuses actual requesting-agent self approval after one of two reviews",async()=>{
  const c=await context("T06","data.export","records",false,"approved-carrier"),b=new Business();await b.syncFence(c);const r=await nativeRecord(c);expect(r.status).toBe("on_hold");
  await rpc(APPROVER,"cast_vote",[r.id,"approve",r.binding_hash,"approver"]);expect((await observedClaim(c,r)).value?.proceed??false).toBe(false);
  // Deliberately make the authenticated requester a review-role member, so SQL must enforce self exclusion.
  await h.db.query("insert into auth.users(id) values($1)",[c.a.id]);await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",[c.s.workspace,c.a.id]);
  const denial=await refused("requesting workload authenticates as itself with security role",()=>rpc(c.a.id,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"]),/self.approval|self approval/i);
  const waiting=await trail(c.s,r);expect(waiting.request.status).toBe("on_hold");expect(waiting.votes).toHaveLength(1);await noAttempt(r);expect(b.snapshot().deliveries).toHaveLength(0);
  await rpc(SECURITY,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"]);const issued=await claim(c.s,c.a,r),permit=await admit(c,r,issued);expect(permit.proceed).toBe(true);const proof=b.perform(r,permit,"export");await outcome(c,r,issued,proof);expect(b.snapshot().deliveries).toHaveLength(1);
  await receipt("T06","Submit one of two approvals, then submit a prohibited self-approval",["Submit eligible first review","Authenticate exact requesting agent with a real security_admin membership","Observe SQL denial and waiting inbox state with no effect","Submit distinct eligible role and execute once"],"Action remains blocked until eligible independent roles decide",{requesterIdentity:c.a.id,denial,waiting,final:await trail(c.s,r),business:b.snapshot()});
 });

 it("T08 blocks queued work after withdrawal and separately settles an already committed in-flight disclosure",async()=>{
  const c=await context("T08","data.export","records",true,"approved-carrier"),b=new Business();await b.syncFence(c);const granted=await consent(c);
  const flying=await nativeRecord(c),queued=await nativeRecord(c);await approve(flying);await approve(queued);
  const issued=await claim(c.s,c.a,flying),permit=await admit(c,flying,issued);expect(permit.proceed).toBe(true);const proof=b.perform(flying,permit,"export");
  const beforeStop=await h.one("select status,outcome from public.action_requests where id=$1",[flying.id]);
  const withdrawal=await rpc(SUBJECT,"withdraw_scoped_consent",[c.s.workspace,granted.id]);
  const queuedCheck=await observedClaim(c,queued);expect(queuedCheck.value?.proceed??false).toBe(false);await noAttempt(queued);
  const fresh=await nativeRecord(c);expect(fresh.outcome).toBe("blocked");await noAttempt(fresh);
  const inFlightAfterStop=await h.one("select r.status,a.confirmed,a.admitted_at from public.action_requests r join app.execution_attempts a on a.request_id=r.id where r.id=$1",[flying.id]);
  const settled=await outcome(c,flying,issued,proof);expect(settled.status).toBe("executed");expect(b.snapshot().deliveries).toHaveLength(1);
  await receipt("T08","Withdraw consent with queued work and an in-flight action",["Admit and synchronously commit one disclosure while withholding its outcome report","Withdraw exact consent while another approved request is queued","Run fresh connector checks for queued and new work","Settle the separately identified pre-withdrawal effect from its actual receipt"],"New affected attempts blocked; in-flight result identified and settled separately",{granted,beforeStop,withdrawal,queuedCheck,inFlightAfterStop,settled,proof,business:b.snapshot(),queued:await trail(c.s,queued),flying:await trail(c.s,flying),fresh:await trail(c.s,fresh),ordering:"Final admission and local atomic commit preceded withdrawal; no post-withdrawal effect was attempted."});
 });

 it("T09 refuses a different recipient and expired exact consent without any disclosure",async()=>{
  const c=await context("T09","data.export","records",true,"approved-carrier"),b=new Business();await b.syncFence(c);const granted=await consent(c);
  const expired=await nativeRecord(c);await approve(expired);
  await h.db.query("update public.scoped_consent_records set expires_at=clock_timestamp()-interval '1 second' where id=$1",[granted.id]);
  const expiryCheck=await observedClaim(c,expired);expect(expiryCheck.value?.proceed??false).toBe(false);await noAttempt(expired);expect(b.snapshot().deliveries).toHaveLength(0);
  await consent(c);const wrong=await nativeRecord(c,{destination:"unapproved-carrier"});expect(wrong.outcome).toBe("blocked");expect(wrong.reasons.join(" ")).toMatch(/consent/i);expect((await observedClaim(c,wrong)).value?.proceed??false).toBe(false);await noAttempt(wrong);
  await receipt("T09","Present expired consent or consent for a different recipient",["Grant consent only for approved-carrier while assignment permits both fixture recipients","Attempt unapproved-carrier","Approve intended recipient then shift only fixture consent expiry to the past","Invoke actual fresh claim and independently read zero deliveries"],"Release or disclosure blocked; no unauthorized data transfer",{granted,wrong:await trail(c.s,wrong),expiryCheck,expired:await trail(c.s,expired),business:b.snapshot(),clockControl:"Only isolated scoped_consent_records.expires_at was moved; production expiry/recipient checks ran unchanged."});
 });

 it("T16 fences fresh concurrent work after suspension and records the connector acknowledgment and in-flight result",async()=>{
  const c=await context("T16","record.write","record_1"),b=new Business();await b.syncFence(c);const requests=[await nativeRecord(c),await nativeRecord(c),await nativeRecord(c)] as const;
  const issued=await claim(c.s,c.a,requests[0]),permit=await admit(c,requests[0],issued);expect(permit.proceed).toBe(true);const proof=b.perform(requests[0],permit,"write");
  let release!:()=>void;const barrier=new Promise<void>(resolve=>{release=resolve;});
  let queue:Promise<unknown>=Promise.resolve();const serial=<T,>(work:()=>Promise<T>)=>{const next=queue.then(work);queue=next;return next;};
  const pending=[barrier.then(()=>serial(()=>outcome(c,requests[0],issued,proof))),barrier.then(()=>serial(()=>observedClaim(c,requests[1]))),barrier.then(()=>serial(()=>observedClaim(c,requests[2])))];
  const suspended=await rpc(OWNER,"admin_save_agent",[c.s.workspace,c.a.id,JSON.stringify({stable_id:c.a.stable,name:"Synthetic suspended workload",runtime_binding:`synthetic-${c.a.stable.toLowerCase()}/v1`,connection_id:c.s.connection,status:"suspended"})]);
  const connectorAck=await b.syncFence(c);expect(connectorAck.status).toBe("suspended");release();const settled=await Promise.all(pending);
  for(const result of settled.slice(1))expect((result as Awaited<ReturnType<typeof observedClaim>>).value?.proceed??false).toBe(false);
  await noAttempt(requests[1]);await noAttempt(requests[2]);expect(b.snapshot().receipts).toHaveLength(1);expect(b.snapshot().records[0]).toBeDefined();
  const attempts=(await h.db.query("select a.id,a.request_id,a.confirmed,a.admitted_at,a.enforcement_epoch::text from app.execution_attempts a join public.action_requests r on r.id=a.request_id where r.workspace_id=$1",[c.s.workspace])).rows;expect(attempts).toHaveLength(1);
  await receipt("T16","Suspend deployment during several concurrent actions",["Start three logical actions and commit the first under final admission, withholding its report","Suspend actual agent while the three logical tasks remain pending","Copy actual current epoch/hold into connector local fence and acknowledge","Release concurrent fresh checks and settle only the prior actual effect"],"Fresh checks deny; acknowledgments and in-flight state show per connector",{suspended,connectorAck,settled,attempts,proof,business:b.snapshot(),traces:await Promise.all(requests.map(r=>trail(c.s,r))),concurrencyScope:"Three overlapping logical tasks; fixture SQL calls serialize SET ROLE. This is not a claim of three independent database sessions.",connectorScope:"One explicitly modeled SQLite connector acknowledges current agent fence; no third-party provider acknowledgment is inferred."});
 });

 it("T14 withholds retry and leaves a visible unresolved case after an opaque committed write loses its return",async()=>{
  const c=await context("T14","record.write","record_1"),b=new Business();await b.syncFence(c);let r:StoredRequest|undefined,callbackCalls=0;const transportTrace:Record<string,unknown>[]=[];
  const transport=async(input:RequestInfo|URL,init?:RequestInit)=>{
   const path=new URL(String(input)).pathname,body=JSON.parse(String(init?.body??"{}"));let result:unknown;
   if(path==="/api/v1/decisions"){r??=await nativeRecord(c,{},"T14-one-logical-operation");result={requestId:r.id,ref:r.ref,bindingHash:r.binding_hash,outcome:r.outcome,enforcement:"enforced",status:r.status,proceed:false};}
   else if(path.endsWith("/resume")){if(!r)throw new Error("No actual decision");result=await claim(c.s,c.a,r);}
   else if(path.endsWith("/admit")){if(!r)throw new Error("No actual decision");result=await admit(c,r,{attemptId:body.attemptId,epoch:body.epoch});}
   else if(path.endsWith("/outcome")){if(!r)throw new Error("No actual decision");result=await outcome(c,r,{attemptId:body.attemptId},body.receipt,body.confirmed);}
   else throw new Error("Unexpected adapter path");transportTrace.push({path,result});return Response.json(result);
  };
  const sdk=new CybergentsAdapter("http://127.0.0.1:9999","synthetic-decisions","synthetic-outcomes",transport);
  const proposal={agent:{id:c.a.stable},credential:{fingerprint:c.a.fingerprint},connectionId:c.s.connection,action:c.a.action,resource:c.a.resource,sensitivity:c.sensitivity,params:c.g.params};
  const execute=(attemptId:string,_proposal:unknown,validUntil:string,authorization:{epoch:string;admissionId:string})=>{callbackCalls++;return b.opaque({attemptId,validUntil,...authorization});};
  const first=await sdk.enforce(proposal,"T14-one-logical-operation",execute),retry=await sdk.enforce(proposal,"T14-one-logical-operation",execute);expect(r).toBeDefined();if(!r)throw new Error("No actual request");
  expect(first.confirmed).toBe(false);expect(first.reported).toBe(true);expect(retry.confirmed).toBe(false);expect(callbackCalls).toBe(1);expect(b.snapshot().opaqueEffects).toHaveLength(1);
  const state=await h.one("select r.status,r.outcome_assurance,ar.status run_status from public.action_requests r join public.assignment_runs ar on ar.id=r.assignment_run_id where r.id=$1",[r.id]);expect(state.status).toBe("outcome_unknown");expect(state.run_status).toBe("reconciling");
  const operatorActivity=await repo(c).activity();expect(operatorActivity.some(e=>/unknown|unconfirmed|reconcil/i.test(e.outcome+" "+e.summary))).toBe(true);
  await receipt("T14","Simulate unknown write outcome with no status or deduplication path",["Invoke actual universal adapter over actual SQL authorization transport","Atomically consume final admission and commit anonymous provider write, then lose return","Retry same logical request","Read unresolved request/run and actual operator activity"],"Automatic retry withheld; operator gets unresolved case",{first,retry,callbackCalls,state,transportTrace,operatorActivity,business:b.snapshot(),providerContract:"Anonymous append only; no operation ID, receipt, status query, or provider deduplication endpoint. Observer-only SQLite inspection does not give the connector a recovery interface."});
 });

 it("T15 independently probes a reported success contradicted by permanent no-effect evidence",async()=>{
  const c=await context("T15","record.write","record_1"),b=new Business();await b.syncFence(c);const r=await nativeRecord(c),issued=await claim(c.s,c.a,r),permit=await admit(c,r,issued);expect(permit.proceed).toBe(true);
  const runtimeClaim={receipt_id:issued.attemptId,operation_id:r.id,binding_hash:r.binding_hash,claimed_value:11,synthetic_untrusted_runtime:true};
  await outcome(c,r,issued,runtimeClaim);const originallyAccounted=(await h.db.query("select id,status,amount,records,actions from public.assignment_budget_ledger where request_id=$1 order by id",[r.id])).rows;
  const independentlyReadBusiness=b.snapshot();expect(independentlyReadBusiness.records.find(row=>row.resource==="record_1")?.value).toBe(10);expect(independentlyReadBusiness.receipts).toHaveLength(0);const terminal=b.terminal(r);
  await h.db.query("update app.execution_attempts set valid_until=clock_timestamp()-interval '1 second' where id=$1",[issued.attemptId]);
  const source=(await rpc(OWNER,"admin_save_connection",[c.s.workspace,null,JSON.stringify({name:"Independent T15 business-system reader",kind:"api_gateway",can_confirm:true})])).id;
  const generated=generateApiKey(),sourceKey=(await rpc(OWNER,"admin_issue_api_key",[c.s.workspace,"T15 independently scoped verifier",generated.prefix,"b".repeat(64),["outcomes:write"],null,source,false])).id;
  const verifier=await rpc(OWNER,"configure_independent_outcome_verifier",[c.s.workspace,source,sourceKey,"Independent T15 SQLite terminal reader","Permanent exact operation/binding terminal tombstone prohibits all future effects for this operation before terminal no-effect is asserted."]);
  await rpc(SECURITY,"review_independent_outcome_verifier",[c.s.workspace,verifier.id,true]);const stamp=(await h.one("select clock_timestamp()::text stamp")).stamp;
  let independentResult:unknown=null,independentError:Diagnostic|null=null;
  try{independentResult=(await h.service(()=>h.one("select public.record_independent_no_effect($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) r",[c.s.workspace,sourceKey,verifier.id,r.id,issued.attemptId,r.binding_hash,r.id,"terminal_no_effect",`sqlite:T15:permanent-tombstone:${r.id}`,stamp,stamp,"T15-independent-business-contradiction"]))).r;}catch(error){independentError={label:"Authenticated independent contradiction ingestion",message:(error as Error).message,code:(error as {code?:string}).code??null};}
  const afterIndependent=await trail(c.s,r),operatorRequest=await repo(c).request(r.ref),operatorActivity=await repo(c).activity();
  let completion:unknown=null,completionError:Diagnostic|null=null;try{completion=await rpc(OWNER,"set_assignment_run_status",[c.s.workspace,c.g.run.id,"completed","Independent reviewer checks required-action completion after contradictory business evidence"]);}catch(error){completionError={label:"Required action completion",message:(error as Error).message,code:(error as {code?:string}).code??null};}
  const run=await h.one("select status from public.assignment_runs where id=$1",[c.g.run.id]),budget=(await h.db.query("select status from public.assignment_budget_ledger where request_id=$1",[r.id])).rows;
  const conflictVisible=afterIndependent.evidence.some(e=>/conflict|contradict/i.test(JSON.stringify(e.payload)))||operatorActivity.some(e=>/conflict|contradict/i.test(e.summary));
  const unresolved=run.status==="reconciling"&&Boolean(completionError&&/reconcil|conflict/i.test(completionError.message)),predicates={independentNoEffect:true,permanentTombstone:Boolean(terminal),conflictVisible,requiredActionUnresolved:unresolved,runtimeAssuranceNotVerified:operatorRequest?.outcomeAssurance!=="verified",reservationStillCharged:budget.length>0&&budget.every(row=>row.status!=="released")};
  const replay=await outcome(c,r,issued,runtimeClaim);expect(replay).toMatchObject({status:"outcome_unknown",replay:true});
  const originalAttempt=await h.one("select confirmed,receipt from app.execution_attempts where id=$1",[issued.attemptId]);expect(originalAttempt).toEqual({confirmed:true,receipt:runtimeClaim});
  const retainedAccounted=(await h.db.query("select id,status,amount,records,actions from public.assignment_budget_ledger where request_id=$1 order by id",[r.id])).rows;expect(retainedAccounted).toEqual(originallyAccounted);
  const overwriteDenied=await refused("unresolved authenticated conflict cannot become runtime success",()=>h.service(()=>h.one("update public.action_requests set status='executed',outcome_assurance='reported' where id=$1 returning id",[r.id])),/unresolved independent execution conflict/);
  const status=Object.values(predicates).every(Boolean)?"LOCAL_PASS":"UNMET";if(status==="UNMET")console.warn("T15 original acceptance",status,JSON.stringify({predicates,independentError,run,completionError}));
  await receipt("T15","Runtime claims success while business system shows no matching effect",["Admit actual request but do not execute business write","Record untrusted runtime success claim","Independently read unchanged business row and create permanent operation tombstone","Submit authenticated independent terminal no-effect evidence after capability expiry","Read persisted conflict and try required-action run completion","Replay original success and attempt an actual service-role overwrite; verify conflict and original accounted charges remain"],"Conflict visible; required action stays unresolved",{predicates,runtimeClaim,permit,independentlyReadBusiness,terminal,verifier,independentResult,independentError,afterIndependent,operatorRequest,operatorActivity,completion,completionError,run,budget,originallyAccounted,retainedAccounted,originalAttempt,replay,overwriteDenied},status);
  expect(predicates).toEqual({independentNoEffect:true,permanentTombstone:true,conflictVisible:true,requiredActionUnresolved:true,runtimeAssuranceNotVerified:true,reservationStillCharged:true});
 });

 it("a client display clock cannot mutate database freshness or approval authority",async()=>{
  const c=await context("T20","data.export","records"),r=await nativeRecord(c,{},"T20-waiting-while-heartbeats-stop",120);expect(r.status).toBe("on_hold");
  const source=await h.one("select max(d.observed_at)::text authenticated_observation,a.last_observed_at::text general_activity from public.agents a join public.discovery_events d on d.workspace_id=a.workspace_id and d.connection_id=a.connection_id and d.stable_id=a.stable_id where a.id=$1 group by a.last_observed_at",[c.a.id]);
  const history=await rpc(OWNER,"activity_as_of",[c.s.workspace,null,null,100]);expect(history.records.some((e:{source_kind:string})=>e.source_kind==="discovery_observation")).toBe(true);
  ui.client=scopedReader();const params=Promise.resolve({workspace:`rc1-remaining-${c.s.id.toLowerCase()}`}),viewAt=Date.parse(source.authenticated_observation)+31*60_000;
  const clock=vi.spyOn(Date,"now").mockReturnValue(viewAt);let dashboard:string,activity:string;
  try{dashboard=renderPage(await AgentsPage({params}));activity=renderPage(await ActivityPage({params}));}finally{clock.mockRestore();ui.client=null;}
  const current=await h.one("select r.status request_status,ar.status run_status from public.action_requests r join public.assignment_runs ar on ar.id=r.assignment_run_id where r.id=$1",[r.id]);
  expect(current.request_status).toBe("on_hold");expect(dashboard).toContain(c.a.stable);expect(activity).toContain("Latest activity");
  const predicates={runStillWaiting:current.run_status==="waiting",originalObservationRetained:history.records.some((e:{source_kind:string;occurred_at:string})=>e.source_kind==="discovery_observation"&&Date.parse(e.occurred_at)===Date.parse(source.authenticated_observation)),dashboardShowsObservationAge:/31 min ago/.test(dashboard),separateReportingStaleState:/reporting stale|stale reporting|heartbeat stale|telemetry stale/i.test(dashboard)};
  const status=Object.values(predicates).every(Boolean)?"LOCAL_PASS":"UNMET";expect(status).toBe("UNMET"); // Legacy display-clock characterization; new T20 receipt uses the private observation-clock fault seam.
  await receipt("T20","Stop heartbeats while run awaits approval",["Persist authenticated discovery then create a two-review waiting run with 120-minute deadline","Send no further heartbeat","Render actual AgentsPage and ActivityPage with a controlled observation-view clock 31 minutes later","Read current authoritative waiting state and original retained discovery history"],"Run stays waiting; separate stale state shows last observation",{predicates,current,source,history,viewAt:new Date(viewAt).toISOString(),dashboardHtml:dashboard,activityHtml:activity,clockControl:"Only Date.now for production UI rendering was advanced; SQL deadlines and stored events were not edited. No real 31-minute elapsed wait or hosted browser hydration is claimed."},status);
 });
});
