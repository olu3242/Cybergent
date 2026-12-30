/* eslint-disable @typescript-eslint/no-explicit-any */
// Actual loopback scheduler HTTP, gateway/worker handlers, migrated SQL and I-WAY
// SQLite. Auth/MFA, signing trust and mail-provider transport are controlled fixtures.
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import { agentProjectionSql } from "./agent-projection-fixture";
import {createServer,type Server} from "node:http";
import {randomUUID,createHash} from "node:crypto";
import {existsSync} from "node:fs";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {resolve,join,relative} from "node:path";
import {pathToFileURL} from "node:url";
import type {ReactNode} from "react";
import {generateKeyPair,exportJWK} from "jose";
import {createDb} from "../scripts/db-harness.mjs";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {passportPublicKeys,verifyPassport} from "@/lib/identity/passport";
import {verifyAudit} from "@/lib/audit/package";
import {createSupabaseRepo} from "@/lib/data/supabase-repo";
import type {SupabaseClient} from "@supabase/supabase-js";
import {renderActualPage,captureActualBrowser,closeActiveCaptureBrowsers,activeCaptureCount} from "./rc1-browser";
import SetupPage from "@/app/w/[workspace]/setup/page";
import IntegrationsPage from "@/app/w/[workspace]/integrations/page";
import WorkforcePage from "@/app/w/[workspace]/workforce/page";
import BillingPage from "@/app/w/[workspace]/billing/page";
import SupportPage from "@/app/w/[workspace]/support/page";
import SettingsPage from "@/app/w/[workspace]/settings/page";
import OverviewPage from "@/app/w/[workspace]/overview/page";
import AgentsPage from "@/app/w/[workspace]/agents/page";
import PoliciesPage from "@/app/w/[workspace]/policies/page";
import ApprovalsPage from "@/app/w/[workspace]/approvals/page";
import ActivityPage from "@/app/w/[workspace]/activity/page";
import IncidentsPage from "@/app/w/[workspace]/incidents/page";
import AutomationsPage from "@/app/w/[workspace]/automations/page";
import EvidencePage from "@/app/w/[workspace]/evidence/page";
import WorkspaceLayout from "@/app/w/[workspace]/layout";
import {AgentAssurance} from "@/components/workspace/agent-assurance";
import {runCoordinatedRecovery} from "./b21-b50-recovery-phase";
import {runCurrentConformance} from "./b21-b50-conformance-phase";
import {runVerifiedExternalInteraction} from "./b21-b50-external-phase";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {ReferenceLedger} from "../examples/reference-ledger";
import {connectorManifest} from "@/lib/connectors/contracts";

const state=vi.hoisted(()=>({admin:null as any,user:null as any,repo:null as any,roles:[] as string[],keys:"",mailUrl:"",interruptClaim:false,lostRows:[] as any[],holdRef:"",grant:null as any,admitUnavailable:false,nativePauseTargets:new Map<string,{connectionId:string;owner:any;captured:boolean}>(),restoreNativeBarriers:[] as (()=>void)[],capturedAdmission:null as any,pendingAdmissions:[] as Promise<any>[],capturedAdmissions:[] as any[],rpcErrors:[] as string[],workerErrors:[] as string[],asyncFailureCount:0,asyncFailures:[] as {kind:string;code:string}[],nativeReaders:[] as any[],handshakeJwks:new Map<string,any>(),dns:{} as Record<string,string[][]>,release:()=>{}}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.admin}));
vi.mock("@/lib/supabase/server",()=>({supabaseServer:async()=>state.user}));
vi.mock("@/lib/data",()=>({getRepo:async(slug:string)=>{if(slug!==state.repo?.workspace.slug)throw new Error("Fixture workspace scope mismatch");return state.repo;},getMyRoles:async(id:string)=>{if(id!==state.repo?.workspace.id)throw new Error("Fixture role scope mismatch");return state.roles;}}));
vi.mock("@/lib/env",async original=>({...await original<typeof import("@/lib/env")>(),env:{CG_HASH_PEPPER:"b21-b50-fixture-pepper",NEXT_PUBLIC_SITE_URL:"https://b21-b50.invalid",get CG_PASSPORT_SIGNING_KEYS(){return state.keys;}}}));
vi.mock("@/lib/onboarding/domain",async original=>{const actual=await original<typeof import("@/lib/onboarding/domain")>();return {...actual,matchingDomainProof:(name:string,hash:string)=>actual.matchingDomainProof(name,hash,async pinned=>state.dns[pinned]??[])};});
vi.mock("@/lib/identity/handshake",async original=>{const actual=await original<typeof import("@/lib/identity/handshake")>();return {...actual,fetchTrustedJwks:async(url:string)=>{const resolver=state.handshakeJwks.get(url);if(!resolver)throw new Error("Unpinned synthetic issuer unavailable");return resolver;}};});
vi.mock("@/lib/audit/onboarding-workflow",async original=>{const actual=await original<typeof import("@/lib/audit/onboarding-workflow")>();return {...actual,onboardingAudit:Object.fromEntries(Object.entries(actual.onboardingAudit).map(([key,handler])=>[key,async(...args:Parameters<typeof handler>)=>{try{return await handler(...args);}catch(error){state.workerErrors.push((error as Error).message);throw error;}}]))};});
vi.mock("@/lib/server/notification-delivery",async original=>{
 const actual=await original<typeof import("@/lib/server/notification-delivery")>();
 return {...actual,sendNotification:(config:any,delivery:any)=>actual.sendNotification(config,delivery,(_url,init)=>fetch(state.mailUrl+"/emails",init))};
});
import {POST as registerPost} from "@/app/api/v1/onboarding/route";
import {GET as onboardingGet,POST as onboardingPost} from "@/app/api/v1/workspaces/[slug]/onboarding/route";
import {POST as tickPost} from "@/app/api/internal/reliability/route";
import {POST as discoveryPost} from "@/app/api/v1/discovery/events/route";
import {POST as handshakePost} from "@/app/api/v1/handshake/route";
import {POST as lifecyclePost} from "@/app/api/v1/lifecycle/events/route";
import {POST as decisionPost} from "@/app/api/v1/decisions/route";
import {POST as resumePost} from "@/app/api/v1/requests/[ref]/resume/route";
import {POST as admitPost} from "@/app/api/v1/requests/[ref]/admit/route";
import {POST as outcomePost} from "@/app/api/v1/requests/[ref]/outcome/route";
import {POST as passportPost} from "@/app/api/v1/workspaces/[slug]/passports/[stableId]/export/route";
import {GET as auditShareGet} from "@/app/api/v1/audit-shares/[token]/route";

const iwayRoot=process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration"),available=existsSync(join(iwayRoot,"server/operations-cybergents.mjs"));
const external=(file:string)=>import(/* @vite-ignore */pathToFileURL(join(iwayRoot,file)).href);
const {fixture,password}=available?await external("tests/helpers/operations-fixture.mjs"):{};
const {makeOperationsApp}=available?await external("server/operations-app.mjs"):{};
const {createCybergentsConnector,installCybergents,lookupCybergentsReceipt}=available?await external("server/operations-cybergents.mjs"):{};
const OWNER="98900000-0000-4000-8000-000000000001",REVIEWER="98900000-0000-4000-8000-000000000002",SLUG="b21-b50-flagship";
const secret="synthetic-local-b21-b50-reliability-only",fenceSecret="synthetic-local-b21-b50-fencing-key-32-bytes",recoverySecret="synthetic-local-b21-b50-separate-recovery-key-32-bytes";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,connection:string,key:string,primary:any,secondary:any,local:any,cg:Server,iway:Server,mail:Server,cgUrl:string,iwayUrl:string;
let ledger:ReferenceLedger,ledgerConnection:string,ledgerKey:string,ledgerAgent:string,ledgerServer:Server,ledgerUrl:string,ledgerPath:string,ledgerIdentity:any;
let queue:Promise<unknown>=Promise.resolve(),pumping=false,pump:Promise<void>|null=null,pumpFailed=false,pumpFailure:unknown=null;
const ticks:any[]=[],gatewayReceipts:any[]=[],mailReceipts=new Map<string,any>(),cleanup:Array<()=>Promise<void>>=[];
const registrationReceipts:any[]=[];
const clocks:{initializationStartedAt?:string;onboardingStartedAt?:string;monitoringReadyAt?:string;protectionReadyAt?:string;auditCompletedAt?:string}={};
let captureCheckpoint:{directory:string;output:string;source:string;iwaySource:string;businessSha256:string;monitoringPage:{name:string;html:string;requiredText:string[]}}|null=null;
let monitoringPage:{name:string;html:string;requiredText:string[]}|null=null,scopedBrowserPages:{name:string;html:string;requiredText:string[]}[]|null=null;
const serialize=<T,>(work:()=>Promise<T>)=>{const next=queue.then(work);queue=next.then(()=>undefined,()=>undefined);return next;};
const one=(sql:string,args:unknown[]=[])=>serialize(()=>h.one(sql,args));
const query=(sql:string,args:unknown[]=[])=>serialize(()=>h.db.query(sql,args));
const userRpc=(fn:string,args:unknown[],actor=OWNER)=>serialize(async()=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:true})).r);
async function serviceRpc(fn:string,args:Record<string,unknown>={}){
 if(!/^[a-z_]+$/.test(fn)||Object.keys(args).some(k=>!/^p(?:_[a-z_]+)?$/.test(k)))throw new Error("Unexpected fixture RPC");
 const names=Object.keys(args),values=Object.values(args).map((v,i)=>Array.isArray(v)&&names[i]==="p_registered_handlers"?v:v!==null&&typeof v==="object"?JSON.stringify(v):v);
 try{
  const data=await serialize(()=>h.service(async()=>["claim_workflow_steps","claim_notifications"].includes(fn)?(await h.db.query(`select * from public.${fn}(${names.map((n,i)=>`${n}=>$${i+1}`).join(",")})`,values)).rows:(await h.one(`select public.${fn}(${names.map((n,i)=>`${n}=>$${i+1}`).join(",")}) r`,values)).r));
  if(fn==="claim_workflow_steps"&&state.interruptClaim&&Array.isArray(data)&&data.length){state.interruptClaim=false;state.lostRows=data;return {data:null,error:{message:"controlled claim response interrupted"}};}
  return {data,error:null};
 }catch(error){state.rpcErrors.push(fn+":"+(error as Error).message);return {data:null,error:{message:(error as Error).message,code:(error as {code?:string}).code}};}
}
// Real role/RLS SQL for the product's bounded PostgREST reader/Passport insert.
function client(actor=OWNER,service=false):any{
 const scoped=<T,>(work:()=>Promise<T>)=>serialize(()=>service?h.service(work):h.as(actor,work,{aal2:true}));
 return {auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async(fn:string,args:Record<string,unknown>={})=>{
  if(service)return serviceRpc(fn,args);const names=Object.keys(args);if(!/^[a-z_]+$/.test(fn)||names.some(n=>!/^p(?:_[a-z_]+)?$/.test(n)))throw new Error("Unexpected user RPC");
  try{const expression=`public.${fn}(${names.map((n,i)=>`${n}=>$${i+1}`).join(",")})`,values=Object.values(args).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v);return {data:await scoped(async()=>fn==="member_security"?(await h.db.query(`select to_jsonb(m) data from ${expression} m`,values)).rows.map(row=>row.data):(await h.one(`select ${expression} r`,values)).r),error:null};}catch(e){return {data:null,error:{message:(e as Error).message,code:(e as {code?:string}).code}};}
 },from:(table:string)=>{
  if(!/^[a-z_]+$/.test(table))throw new Error("Unexpected fixture table");let columns="*",limit=1000,count=false,requireCurrentExpiry=false;const filters:[string,unknown,boolean][]=[],inFilters:[string,string[]][]=[],nullFilters:string[]=[],sorts:string[]=[];
  const read=async()=>{try{return await scoped(async()=>{const clauses=[...filters.map(([k,,not],i)=>k==="agents.origin"?`exists(select 1 from public.agents a where a.id=b.agent_id and a.workspace_id=b.workspace_id and a.origin${not?"<>":"="}$${i+1})`:`b.${k}${not?"<>":"="}$${i+1}`),...inFilters.map(([k],i)=>`b.${k}=any($${filters.length+i+1}::uuid[])`),...nullFilters.map(k=>`b.${k} is null`),...(requireCurrentExpiry?["(b.expires_at is null or b.expires_at > current_timestamp)"]:[])],where=clauses.length?" where "+clauses.join(" and "):"",values=[...filters.map(([,v])=>v),...inFilters.map(([,v])=>v)],sort=sorts.length?" order by "+sorts.join(","):"";const data=(await h.db.query(`select to_jsonb(selected_row) data from (select ${columns} from public.${table} b${where}${sort} limit ${limit}) selected_row`,values)).rows.map(row=>row.data);return {data:JSON.parse(JSON.stringify(data)),count:count?(await h.one(`select count(*)::int n from public.${table} b${where}`,values)).n:undefined,error:null};});}catch(e){return {data:null,error:{message:(e as Error).message,code:(e as {code?:string}).code}};}};
  const b:any={select:(selected:string,opts?:{count?:string})=>{
   const agentProjection=table==="agents"?agentProjectionSql(selected,"b"):null;
   if(agentProjection)columns=agentProjection;
   else if(table==="workflow_runs"&&selected==="*, workflow_steps(step_key, status, due_at, attempts, output, lease_until, finished_at, last_error)")columns="b.*,(select coalesce(jsonb_agg(s),'[]') from public.workflow_steps s where s.run_id=b.id and s.workspace_id=b.workspace_id) workflow_steps";
   else if(table==="action_requests"&&selected.startsWith("*, approval_votes(decision, slot_role, decided_at, approver_id)")){
    if(!["*, approval_votes(decision, slot_role, decided_at, approver_id)","*, approval_votes(decision, slot_role, decided_at, approver_id), agents!inner(origin)"].includes(selected))throw new Error("Unexpected request projection");
    columns="b.*,(select coalesce(jsonb_agg(v),'[]') from public.approval_votes v where v.request_id=b.id and v.workspace_id=b.workspace_id) approval_votes";
   }
   else if(table==="policies"&&["version, status, name, policy_rules(*)","id, version, status, name, revision, published_at, retired_at, policy_rules(*)"].includes(selected))columns="b.*,(select coalesce(jsonb_agg(r),'[]') from public.policy_rules r where r.policy_id=b.id and r.workspace_id=b.workspace_id) policy_rules";
   else if(table==="incidents"&&selected==="*, incident_steps(step, evidence, status)")columns="b.*,(select coalesce(jsonb_agg(s),'[]') from public.incident_steps s where s.incident_id=b.id and s.workspace_id=b.workspace_id) incident_steps";
   else {if(selected!=="*"&&!/^[a-z_, ]+$/.test(selected))throw new Error("Unexpected select");columns=selected;}count=opts?.count==="exact";return b;
  },eq:(k:string,v:unknown)=>{if(!/^[a-z_]+$/.test(k)&&!(table==="action_requests"&&k==="agents.origin"))throw new Error("Unexpected column");filters.push([k,v,false]);return b;},neq:(k:string,v:unknown)=>{if(!/^[a-z_]+$/.test(k))throw new Error("Unexpected column");filters.push([k,v,true]);return b;},in:(k:string,values:string[])=>{if(table!=="action_requests"||k!=="id"||!Array.isArray(values)||values.length>50||values.some(value=>!/^[0-9a-f-]{36}$/i.test(value)))throw new Error("Unexpected bounded request-ID filter");inFilters.push([k,values]);return b;},order:(k:string,opts?:{ascending?:boolean})=>{if(!/^[a-z_]+$/.test(k))throw new Error("Unexpected order");sorts.push(`b.${k} ${opts?.ascending===false?"desc":"asc"}`);return b;},limit:(n:number)=>{if(!Number.isInteger(n)||n<1||n>1000)throw new Error("Unexpected limit");limit=n;return b;},
   or:(expression:string)=>{
    if(table!=="api_keys"||expression!=="expires_at.is.null,expires_at.gt.now")throw new Error("Unsupported fixture key expiration filter");
    requireCurrentExpiry=true;return b;
   },
   is:(k:string,value:unknown)=>{if(!/^[a-z_]+$/.test(k)||value!==null)throw new Error("Unexpected null filter");nullFilters.push(k);return b;},maybeSingle:async()=>{const r=await read();return {...r,data:r.data?.[0]??null};},then:(yes:any,no:any)=>read().then(yes,no),insert:async(row:Record<string,unknown>)=>{if(table!=="passport_exports")throw new Error("Fixture insert is restricted to the actual Passport route");const names=Object.keys(row);if(names.some(n=>!/^[a-z_]+$/.test(n)))throw new Error("Invalid insert");try{await scoped(()=>h.db.query(`insert into public.passport_exports(${names.join(",")}) values(${names.map((_,i)=>`$${i+1}`).join(",")})`,Object.values(row).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v)));return {data:null,error:null};}catch(e){return {data:null,error:{message:(e as Error).message}};}}};return b;
 }};
}
// Test-only scheduling fault after the ORIGINAL SDK has obtained/validated a
// genuine online admission. Network responses and their 8s timeout are untouched.
function installNativeExecutionBarrier(prototype:any){
 const original=prototype.enforce;
 prototype.enforce=function(this:any,proposal:any,idempotencyKey:string,execute:any){
  return original.call(this,proposal,idempotencyKey,async(attemptId:string,boundProposal:any,validUntil:string,authorization:any)=>{
   const target=state.nativePauseTargets.get(idempotencyKey);
   if(target&&target.connectionId===boundProposal.connectionId&&!target.captured&&(!target.owner||target.owner===this)){
    target.owner=this;target.captured=true;
    const capture={ref:authorization.ref,attemptId,admissionId:authorization.admissionId,epoch:authorization.epoch,bindingHash:authorization.bindingHash,validUntil,
     idempotencyKey,connectionId:boundProposal.connectionId,pausedAt:new Date().toISOString(),releasedAt:null as string|null,settledAt:null as string|null,
     boundary:"test-only pause before original native callback; real SDK admission and network timeout unchanged",release:()=>{}};
    state.capturedAdmission=capture;state.capturedAdmissions.push(capture);
    await new Promise<void>(done=>{capture.release=()=>{capture.releasedAt??=new Date().toISOString();done();};});
    try{return await execute(attemptId,boundProposal,validUntil,authorization);}finally{capture.settledAt=new Date().toISOString();}
   }
   return execute(attemptId,boundProposal,validUntil,authorization);
  });
 };
 state.restoreNativeBarriers.push(()=>{prototype.enforce=original;});
}
function pauseNativeExecution(idempotencyKey:string,connectionId:string){
 if(state.nativePauseTargets.has(idempotencyKey))throw new Error("Native pause keys cannot be reused");
 state.nativePauseTargets.set(idempotencyKey,{connectionId,owner:null,captured:false});state.capturedAdmission=null;
}

async function listen(server:Server){await new Promise<void>(done=>server.listen(0,"127.0.0.1",done));return `http://127.0.0.1:${(server.address() as {port:number}).port}`;}
const delay=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
async function until<T>(label:string,read:()=>Promise<T>,accept:(v:T)=>boolean,timeout=20_000):Promise<T>{const start=performance.now();let last:T;do{last=await read();if(accept(last))return last;await delay(25);}while(performance.now()-start<timeout);throw new Error(`Unattended ${label} did not complete; lastState=${JSON.stringify(last)?.slice(0,1200)}; workerErrors=${JSON.stringify(state.workerErrors)}; rpcErrors=${JSON.stringify(state.rpcErrors)}; latest scheduler=${JSON.stringify(ticks.at(-1))}`);}
async function tick(auth=true){const start=performance.now(),response=await fetch(cgUrl+"/api/internal/reliability",{method:"POST",headers:auth?{authorization:`Bearer ${secret}`}:{},body:"{}"});const body=await response.json();const result={recordedAt:new Date().toISOString(),status:response.status,latencyMs:performance.now()-start,body};ticks.push(result);return result;}
function asyncFailureCode(error:unknown){
 try{const candidate=(error as {code?:unknown;cause?:{code?:unknown}})?.cause?.code??(error as {code?:unknown})?.code;
  return typeof candidate==="string"&&/^[A-Z][A-Z0-9_]{0,47}$/.test(candidate)?candidate:"UNCLASSIFIED";
 }catch{return "UNCLASSIFIED";}
}
function retainAsyncFailure(kind:"scheduler_transport"|"pending_admission"|"cleanup",error:unknown){
 const code=asyncFailureCode(error);state.asyncFailureCount++;
 if(state.asyncFailures.length<16)state.asyncFailures.push({kind,code});
 return code;
}
function observePendingAdmission<T>(pending:Promise<T>){
 state.pendingAdmissions.push(pending);
 // Observe immediately without replacing the promise: its caller must still
 // await/rethrow the original rejection and no denied HTTP result is a rejection.
 void pending.catch(error=>{retainAsyncFailure("pending_admission",error);});
 return pending;
}
function start(stopAfterLostClaim=false){
 if(pumpFailed)throw new Error("Fixture scheduler previously failed; automatic restart is forbidden",{cause:pumpFailure});
 if(pumping)return;pumping=true;
 pump=(async()=>{while(pumping){await tick();if(stopAfterLostClaim&&state.lostRows.length){pumping=false;break;}await delay(25);}})();
 void pump.catch(error=>{pumpFailed=true;pumpFailure=error;pumping=false;
  const code=retainAsyncFailure("scheduler_transport",error);state.workerErrors.push("Fixture scheduler transport failed ("+code+")");});
}
async function stop(){
 pumping=false;const current=pump;
 try{await current;}finally{if(pump===current)pump=null;}
 if(pumpFailed)throw pumpFailure;
}
async function telemetry(agent:any,id:string,observedAt=new Date().toISOString(),permissions=["load.assign"]){const response=await fetch(cgUrl+"/api/v1/discovery/events",{method:"POST",headers:{authorization:`Bearer ${key}`,"cg-connection-id":connection,"idempotency-key":id,"content-type":"application/json"},body:JSON.stringify({stableId:agent.stable,name:agent.stable,origin:"internal",owner:"Synthetic dispatch",permissions,tools:["load.assign"],confidence:"high",observedAt,payload:{source:"synthetic isolated operational telemetry"}})});const body=await response.json();expect([200,201],JSON.stringify(body)).toContain(response.status);return body;}
async function configureAgent(stable:string,actor:string){const id=(await userRpc("admin_save_agent",[ws,null,JSON.stringify({stable_id:stable,name:stable,owner:"Synthetic dispatch",runtime_binding:"iway-local-server/v1",connection_id:connection})])).id;const fingerprint="synthetic-"+randomUUID();await userRpc("admin_add_credential",[ws,id,JSON.stringify({kind:"workload_jwt",fingerprint,scope:["load.assign"],expires_at:new Date(Date.now()+3_600_000).toISOString()})]);await userRpc("admin_create_delegation",[ws,id,JSON.stringify({principal:"Synthetic dispatch",actions:["load.assign"],resources:["loads"],expires_at:new Date(Date.now()+3_600_000).toISOString()})]);
 const deployment=await userRpc("register_governed_deployment",[ws,id,"sha256:"+createHash("sha256").update(await readFile(join(iwayRoot,"server/operations-cybergents.mjs"))).digest("hex"),"test","iway-local-server/v1"]),assignment=await userRpc("create_governance_assignment",[ws,id,deployment.id,JSON.stringify({objective:"Verify governed local service delivery",purpose:"Synthetic operational proof",accountable_owner:OWNER,actions:["load.assign"],resources:["loads"],destinations:["iway-dispatch"],allow_local:false,data_purposes:[],data_scope:[],required_actions:[],allow_delegation:false,max_depth:1,amount_limit:null,record_limit:1000,action_limit:100,expires_at:new Date(Date.now()+900_000).toISOString()})]);await userRpc("authorize_governance_assignment",[ws,assignment.id,assignment.revision]);const run=await userRpc("start_assignment_run",[ws,assignment.id,assignment.revision,"b21-b50-"+randomUUID()]);const governance={assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id};installCybergents(local.store,{tenantId:local.manager.tenantId,actorId:actor,connectionId:connection,agentId:stable,fingerprint,governance});return {id,stable,actor,fingerprint,governance};}
async function send(agent:any,load:any,idem=randomUUID()){const session=agent.actor===local.dispatcher.id?primary.session:secondary.session;return fetch(iwayUrl+"/api/ops/commands",{method:"POST",headers:{cookie:session.cookie,"x-csrf-token":session.csrf,origin:iwayUrl,"content-type":"application/json"},body:JSON.stringify({action:"load:assign",resourceId:load.id,expectedVersion:load.version,idempotencyKey:idem,payload:{driverId:agent.driverId??local.driver.id,vehicleId:agent.vehicleId??local.vehicle.id,reason:"Synthetic governed operational test"}})});}
function newLoadFor(agent:any){const load=local.command(local.manager,"load:create",null,{reference:"B21-B50-"+randomUUID().slice(0,8),customer:"Synthetic operational customer",dispatcherId:agent.actor,commodity:"Synthetic packaged goods",weightLb:1000,rateCents:250000,charges:[],factored:false,stops:[{type:"pickup",location:"Synthetic origin",at:"2026-11-02T14:00:00Z"},{type:"delivery",location:"Synthetic destination",at:"2026-11-03T16:00:00Z"}]});return local.command(local.store.principal(agent.actor),"load:validate",load);}
const storedRequest=(idem:string)=>one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,idem]);
async function approve(r:any){expect((await userRpc("cast_vote",[r.id,"approve",r.binding_hash,"approver"])).status).toBe("on_hold");expect((await userRpc("cast_vote",[r.id,"approve",r.binding_hash,"security_admin"],REVIEWER)).status).toBe("approved");}
async function session(username:string){const response=await fetch(iwayUrl+"/api/ops/login",{method:"POST",headers:{origin:iwayUrl,"content-type":"application/json"},body:JSON.stringify({username,password})});expect(response.status,await response.clone().text()).toBe(200);const cookie=response.headers.get("set-cookie")?.split(";")[0],body=await response.json();if(!cookie||typeof body.csrf!=="string")throw new Error("Actual local I-WAY session/CSRF missing");return {cookie,csrf:body.csrf};}

async function startControlPlaneServer(){
 cg=createServer(async(req,res)=>{const routeStarted=performance.now();try{let raw="";for await(const c of req)raw+=c;const url=new URL(req.url!,cgUrl),request=new Request(url,{method:req.method??"POST",headers:req.headers as Record<string,string>,...(req.method==="GET"?{}:{body:raw||"{}"})}),parts=url.pathname.split("/");let response:Response;
  if(req.method==="GET"&&parts[3]==="audit-shares"){response=await auditShareGet(request,{params:Promise.resolve({token:parts[4]!})});}
  else if(url.pathname==="/api/v1/onboarding")response=await registerPost(request);else if(url.pathname===`/api/v1/workspaces/${SLUG}/onboarding`)response=req.method==="GET"?await onboardingGet(request,{params:Promise.resolve({slug:SLUG})}):await onboardingPost(request,{params:Promise.resolve({slug:SLUG})});else if(url.pathname==="/api/internal/reliability")response=await tickPost(request);else if(url.pathname==="/api/v1/handshake")response=await handshakePost(request);else if(url.pathname==="/api/v1/discovery/events")response=await discoveryPost(request);else if(url.pathname==="/api/v1/lifecycle/events")response=await lifecyclePost(request);else if(url.pathname==="/api/v1/decisions")response=await decisionPost(request);else if(parts[5]==="resume"){response=await resumePost(request,{params:Promise.resolve({ref:parts[4]!})});const grant=response.ok?await response.clone().json():null;if(grant?.proceed&&parts[4]===state.holdRef){state.grant=grant;await new Promise<void>(done=>{state.release=done;});}}
  else if(parts[5]==="passports"&&parts[7]==="export")response=await passportPost(request,{params:Promise.resolve({slug:parts[4]!,stableId:parts[6]!})});else if(parts[5]==="admit"){response=state.admitUnavailable?Response.json({error:"Deliberate synthetic final-admission outage"},{status:503}):await admitPost(request,{params:Promise.resolve({ref:parts[4]!})});}else if(parts[5]==="outcome")response=await outcomePost(request,{params:Promise.resolve({ref:parts[4]!})});else response=new Response("{}",{status:404});
  if(url.pathname==="/api/v1/decisions"||["resume","admit","outcome"].includes(parts[5]!))gatewayReceipts.push({path:url.pathname,status:response.status,body:await response.clone().json(),durationMs:performance.now()-routeStarted,includesDeliberateClaimBarrier:parts[5]==="resume"&&parts[4]===state.holdRef,recordedAt:new Date().toISOString()});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());
 }catch{res.writeHead(500,{"content-type":"application/json"});res.end('{"error":"Controlled local route failed"}');}});cgUrl=await listen(cg);
}

beforeAll(async()=>{
 if(!available)return;clocks.initializationStartedAt=new Date().toISOString();vi.stubEnv("CG_RELIABILITY_SECRET",secret);vi.stubEnv("RESEND_API_KEY","synthetic-loopback-mail-provider");vi.stubEnv("CG_NOTIFICATION_FROM","noreply@example.test");h=await createDb();await query("insert into auth.users(id,email,email_confirmed_at) values($1,'owner@example.test',now()),($2,'reviewer@example.test',now())",[OWNER,REVIEWER]);state.admin=client(OWNER,true);state.user=client();await startControlPlaneServer();clocks.onboardingStartedAt=new Date().toISOString();
 const registration={registrationKey:randomUUID(),slug:SLUG,name:"Synthetic SMB service fixture"};
 const register=async(body:Record<string,unknown>)=>{const response=await fetch(cgUrl+"/api/v1/onboarding",{method:"POST",headers:{origin:cgUrl,"content-type":"application/json"},body:JSON.stringify(body)});return{status:response.status,body:await response.json()};};
 const registered=await register(registration);expect(registered.status,JSON.stringify(registered.body)).toBe(201);ws=registered.body.workspace_id;
 const replayed=await register(registration);expect(replayed).toMatchObject({status:200,body:{workspace_id:ws,replay:true}});
 const conflict=await register({...registration,name:"Changed exact registration"});expect(conflict.status).toBeGreaterThanOrEqual(400);expect(conflict.status).toBeLessThan(500);expect((await one("select count(*)::int n from public.workspaces")).n).toBe(1);
 registrationReceipts.push({kind:"initial",...registered},{kind:"duplicate",...replayed},{kind:"conflicting replay denied",...conflict});await query("insert into auth.mfa_factors(user_id,status) values($1,'verified'),($2,'verified')",[OWNER,REVIEWER]);await query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'security_admin')",[ws,OWNER,REVIEWER]);
 await userRpc("configure_consent_applicability",[ws,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Synthetic internal sandbox dispatch; no real personal disclosure",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);connection=(await userRpc("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic shared I-WAY boundary",kind:"api_gateway",can_discover:true,can_verify:true,can_enforce:true,can_confirm:true})])).id;
 const generated=generateApiKey();key=generated.key;await userRpc("admin_issue_api_key",[ws,"Synthetic three OS source",generated.prefix,await hmacHex("b21-b50-fixture-pepper",key),["decisions:write","outcomes:write","discovery:write"],null,connection]);
 const keys=await generateKeyPair("ES256",{extractable:true});state.keys=JSON.stringify({activeKid:"b21-b50-fixture",keys:[{...await exportJWK(keys.privateKey),kid:"b21-b50-fixture",alg:"ES256"}]});state.admin=client(OWNER,true);state.user=client();
 mail=createServer(async(req,res)=>{let raw="";for await(const c of req)raw+=c;const id=String(req.headers["idempotency-key"]??"");if(!id.startsWith("cybergents/notification/")){res.writeHead(400);res.end("{}");return;}if(!mailReceipts.has(id))mailReceipts.set(id,{id:"loopback-"+randomUUID(),deliveryId:id.split("/").at(-1),body:JSON.parse(raw),receivedAt:new Date().toISOString()});res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({id:mailReceipts.get(id).id}));});state.mailUrl=await listen(mail);

 local=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)},{dispatcherPermissions:["load:view","load:dispatch","load:validate"]});const secondActor=local.command(local.manager,"user:create",null,{username:"second@example.test",name:"Synthetic separate operator",role:"dispatcher",permissions:["load:view","load:dispatch","load:validate"],password});primary=await configureAgent("B21-B50-AFFECTED",local.dispatcher.id);secondary=await configureAgent("B21-B50-UNAFFECTED",secondActor.id);const separateDriver=local.command(local.manager,"user:create",null,{username:"separate-driver@example.test",name:"Synthetic separate driver",role:"driver",password});let driverRecord=local.store.get("driver",separateDriver.id,local.manager.tenantId);driverRecord=local.command(local.manager,"driver:update",driverRecord,{expiresOn:"2099-12-31",reason:"Synthetic compliance evidence"});local.command(local.manager,"driver:approve",driverRecord,{approved:true,reason:"Synthetic carrier approval"});let separateVehicle=local.command(local.manager,"vehicle:create",null,{name:"Synthetic separate truck",capacityLb:45000});separateVehicle=local.command(local.manager,"vehicle:approve",separateVehicle,{approved:true,reason:"Synthetic carrier approval"});secondary.driverId=separateDriver.id;secondary.vehicleId=separateVehicle.id;
 const {CybergentsAdapter:IwayAdapter}=await external("server/vendor/cybergents/cybergents-adapter.mjs");installNativeExecutionBarrier(CybergentsAdapter.prototype);installNativeExecutionBarrier(IwayAdapter.prototype);
 const connector=createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key,discoveryKey:key});iway=makeOperationsApp({store:local.store,operations:local.ops,cybergents:connector,fencingControl:{[connection]:{keyId:"b21-b50-control",secret:fenceSecret}},recoveryControl:{[connection]:{keyId:"b21-iway-recovery",secret:recoverySecret,workspaceId:ws}}});iwayUrl=await listen(iway);vi.stubEnv("CG_FENCING_CONNECTORS",JSON.stringify({[connection]:{endpoint:iwayUrl+"/api/ops/security/fence",keyId:"b21-b50-control",secret:fenceSecret}}));primary.session=await session(local.dispatcher.username);secondary.session=await session(secondActor.username);
 const draft=await userRpc("admin_create_policy_draft",[ws]);await userRpc("admin_save_policy_draft",[ws,draft.id,draft.revision,"Governed synthetic operations",JSON.stringify([{name:"Independent protected dispatch",condition:"Protected dispatch requires independent exact approvals",priority:1,match:{actions:["load.assign"]},response:"review",required_approvals:2,approver_roles:["approver","security_admin"],escalation:{remindBeforeMinutes:15,backupRole:"owner",escalateBeforeMinutes:5}}])]);await userRpc("admin_publish_policy",[ws,draft.id,1]);await userRpc("configure_security_advisory",[ws,true,new Date(Date.now()+3_600_000).toISOString()]);await userRpc("configure_observation_freshness",[ws,connection,1800]);
},60_000);
afterAll(async()=>{
 pumping=false;const cleanupFailures:{resource:string;code:string}[]=[];
 const attempt=async(resource:string,work:()=>unknown|Promise<unknown>)=>{try{await work();}catch(error){
  const code=retainAsyncFailure("cleanup",error);if(cleanupFailures.length<16)cleanupFailures.push({resource,code});
 }};
 try{
  await attempt("capture_browsers",()=>closeActiveCaptureBrowsers());
  await attempt("response_barrier",()=>state.release());
  for(const capture of state.capturedAdmissions)await attempt("native_barrier",()=>capture.release());
  await Promise.allSettled(state.pendingAdmissions);
  await attempt("scheduler_stop",()=>stop());
  for(const [name,server] of [["iway",iway],["control_plane",cg],["mail",mail],["ledger",ledgerServer]] as const)
   if(server)await attempt(name,()=>new Promise<void>((done,reject)=>{server.closeAllConnections();server.close(error=>error?reject(error):done());}));
  for(const reader of state.nativeReaders)if(reader.isOpen!==false)await attempt("native_reader",()=>reader.close());
  await attempt("ledger_store",()=>ledger?.close());
  for(const fn of cleanup)await attempt("fixture_cleanup",fn);
  await attempt("sql_harness",()=>h?.db.close());
 }finally{
  for(const restore of state.restoreNativeBarriers.reverse())await attempt("native_prototype",restore);
  await attempt("environment",()=>vi.unstubAllEnvs());
 }
 expect(cleanupFailures,"Every owned cleanup was attempted; retained failures are not ignored").toEqual([]);
 expect(state.asyncFailureCount,JSON.stringify(state.asyncFailures)).toBe(0);
});

async function setupLedger(){
 ledgerConnection=(await userRpc("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic independent ledger boundary",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 const generated=generateApiKey();ledgerKey=generated.key;await userRpc("admin_issue_api_key",[ws,"Synthetic independent source",generated.prefix,await hmacHex("b21-b50-fixture-pepper",ledgerKey),["decisions:write","outcomes:write","discovery:write"],null,ledgerConnection]);
 ledgerAgent=(await userRpc("admin_save_agent",[ws,null,JSON.stringify({stable_id:"B21-B50-LEDGER",name:"Synthetic accounting workload",owner:"Synthetic accounts",runtime_binding:"reference-ledger/v1",connection_id:ledgerConnection})])).id;
 await userRpc("admin_add_credential",[ws,ledgerAgent,JSON.stringify({kind:"workload_jwt",fingerprint:"synthetic-b21-ledger",scope:["ledger.credit"],expires_at:new Date(Date.now()+3_600_000).toISOString()})]);
 await userRpc("admin_create_delegation",[ws,ledgerAgent,JSON.stringify({principal:"Synthetic accounts owner",actions:["ledger.credit"],resources:["accounts"],expires_at:new Date(Date.now()+3_600_000).toISOString()})]);
 await userRpc("configure_consent_applicability",[ws,null,JSON.stringify({action:"ledger.credit",resource:"accounts",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Synthetic internal ledger only; no actual customer or personal disclosure",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 const deployment=await userRpc("register_governed_deployment",[ws,ledgerAgent,"sha256:"+createHash("sha256").update(await readFile(join(import.meta.dirname,"../examples/reference-ledger.ts"))).digest("hex"),"test","reference-ledger/v1"]);
 const assignment=await userRpc("create_governance_assignment",[ws,ledgerAgent,deployment.id,JSON.stringify({objective:"Verify the independent business boundary",purpose:"Synthetic local ledger proof",accountable_owner:OWNER,actions:["ledger.credit"],resources:["accounts"],destinations:["reference-ledger"],allow_local:false,data_purposes:[],data_scope:[],required_actions:[],allow_delegation:false,max_depth:1,amount_limit:1000000,record_limit:1000,action_limit:100,expires_at:new Date(Date.now()+900000).toISOString()})]);
 await userRpc("authorize_governance_assignment",[ws,assignment.id,assignment.revision]);const run=await userRpc("start_assignment_run",[ws,assignment.id,assignment.revision,"b21-ledger-"+randomUUID()]);
 ledgerPath=join(local.root,"reference-ledger.sqlite");ledgerIdentity={tenantId:ws,connectionId:ledgerConnection,agentId:"B21-B50-LEDGER",fingerprint:"synthetic-b21-ledger",governance:{assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id}};
 ledger=new ReferenceLedger(ledgerPath,new CybergentsAdapter(cgUrl,ledgerKey,ledgerKey),ledgerIdentity,{keyId:"b21-ledger-control",secret:fenceSecret},{keyId:"b21-ledger-recovery",secret:recoverySecret,workspaceId:ws});ledger.seed("synthetic-account");
 ledgerServer=createServer(async(req,res)=>{let raw="";for await(const chunk of req)raw+=chunk;const request=new Request(new URL(req.url!,ledgerUrl),{method:req.method,headers:req.headers as Record<string,string>,body:raw});const result=req.url==="/api/ops/security/recovery"?await ledger.recover(request):await ledger.fence(request);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());});ledgerUrl=await listen(ledgerServer);
 vi.stubEnv("CG_RECOVERY_CONNECTORS",JSON.stringify({[ws]:{[connection]:{endpoint:iwayUrl+"/api/ops/security/recovery",keyId:"b21-iway-recovery",secret:recoverySecret},[ledgerConnection]:{endpoint:ledgerUrl+"/api/ops/security/recovery",keyId:"b21-ledger-recovery",secret:recoverySecret}}}));
 vi.stubEnv("CG_FENCING_CONNECTORS",JSON.stringify({[connection]:{endpoint:iwayUrl+"/api/ops/security/fence",keyId:"b21-b50-control",secret:fenceSecret},[ledgerConnection]:{endpoint:ledgerUrl+"/api/ops/security/fence",keyId:"b21-ledger-control",secret:fenceSecret}}));
 for(const [id,manifest,tenant,reference] of [[connection,"iway",local.manager.tenantId,"IWAY_GATEWAY"],[ledgerConnection,"reference_ledger",ws,"LEDGER_GATEWAY"]] as const){const m=connectorManifest(manifest);await userRpc("configure_connector_installation",[ws,id,manifest,reference,tenant,`{${m.requiredScopes.join(",")}}`,new Date(Date.now()+3_600_000).toISOString(),300]);}
 const response=await fetch(cgUrl+"/api/v1/discovery/events",{method:"POST",headers:{authorization:`Bearer ${ledgerKey}`,"cg-connection-id":ledgerConnection,"idempotency-key":"b21-ledger-observation","content-type":"application/json"},body:JSON.stringify({stableId:"B21-B50-LEDGER",name:"Synthetic accounts",origin:"internal",owner:"Synthetic accounts",permissions:["ledger.credit"],tools:["ledger.credit"],confidence:"high",observedAt:new Date().toISOString(),payload:{source:"synthetic independent SQLite ledger"}})});expect(response.status,await response.clone().text()).toBe(201);
}
async function onboardingChange(body:Record<string,unknown>,actor=OWNER){state.user=client(actor);try{const response=await fetch(`${cgUrl}/api/v1/workspaces/${SLUG}/onboarding`,{method:"POST",headers:{origin:cgUrl,"content-type":"application/json"},body:JSON.stringify(body)});const result=await response.json();expect(response.status,JSON.stringify(result)).toBe(200);return result;}finally{state.user=client();}}
export let b21B50Fixture:any=null;

async function workspacePages(extended=false){
 state.repo=createSupabaseRepo(client() as SupabaseClient,{id:ws,slug:SLUG,name:"Synthetic SMB service fixture",mode:"live"});state.roles=(await query("select role from public.memberships where workspace_id=$1 and user_id=$2",[ws,OWNER])).rows.map(row=>row.role);
 const params=Promise.resolve({workspace:SLUG}),items:{name:string;html:string;requiredText:string[]}[]=[];
 const paint=async(node:ReactNode,name:string)=>renderActualPage(await WorkspaceLayout({params,children:node}),`/w/${SLUG}/${({onboarding:"setup",registry:"agents",audit:"evidence"} as Record<string,string>)[name]??name}`);
 for(const [name,page,requiredText] of [["onboarding",SetupPage,["Resumable organization setup",extended?"Protection verified locally":"Monitoring ready"]],["integrations",IntegrationsPage,["Integrations and coverage","Synthetic shared I-WAY boundary"]],["workforce",WorkforcePage,["Security workforce","persistent identities"]],["billing",BillingPage,["Billing and entitlements","Versioned unpriced configurations"]],["support",SupportPage,["Support","support"]],["settings",SettingsPage,["Workspace settings","Installation diagnostics"]]] as const){const html=await paint(await page({params}),name);for(const text of requiredText)expect(html).toContain(text);items.push({name,html,requiredText:[...requiredText]});}
 for(const name of ["passports","posture"] as const){const html=await paint(await AgentAssurance({workspace:SLUG,kind:name}),name);expect(html).toContain(primary.stable);items.push({name,html,requiredText:[primary.stable,"Registered workloads"]});}
 if(extended){
  for(const [name,page,requiredText] of [["overview",OverviewPage,["Security overview","Coverage"]],["registry",AgentsPage,["Agent registry",primary.stable]],["policies",PoliciesPage,["Policies and guardrails","Governed synthetic operations"]],["approvals",ApprovalsPage,["Approval inbox","Completed, expired, and automatic decisions"]],["activity",ActivityPage,["Activity timeline","Latest activity"]],["incidents",IncidentsPage,["Incidents and containment","Four facts are tracked separately"]],["automations",AutomationsPage,["Automations","Runtime and scheduler"]],["audit",EvidencePage,["Audit and evidence","Evidence register"]]] as const){const html=await paint(await page({params}),name);for(const text of requiredText)expect(html).toContain(text);items.push({name,html,requiredText:[...requiredText]});}
  const invalidActivity=await paint(await ActivityPage({params,searchParams:Promise.resolve({occurredBefore:"not-a-timestamp"})}),"activity");expect(invalidActivity).toContain("Enter valid ISO 8601 cutoff timestamps");items.push({name:"activity-invalid-cutoff",html:invalidActivity,requiredText:["Enter valid ISO 8601 cutoff timestamps"]});
 }
 return items;
}

async function reassessAfterFinalAudit(){
 const finalAudit=await one("select id,created_at,payload_hash from public.audit_reports where workspace_id=$1 and id=$2",[ws,b21B50Fixture.conformance.activated.initial_audit.report_id]);
 const before=await one("select a.security_revision::text revision,a.posture_classification classification,a.posture_assessed_at,a.posture_valid_until,(select s.confidence from public.security_assessments s where s.workspace_id=a.workspace_id and s.agent_id=a.id order by s.assessed_at desc limit 1) confidence from public.agents a where a.workspace_id=$1 and a.id=$2",[ws,primary.id]);
 const originalProofs=[];for(const id of [connection,ledgerConnection]){const proof=await userRpc("connector_conformance_state",[ws,id]);expect(proof.qualified).toBe(true);originalProofs.push({connectionId:id,proof});}
 expect(await userRpc("request_security_assessment",[ws,primary.id])).toMatchObject({status:"queued"});
 const requested=await one("select security_revision::text revision from public.agents where workspace_id=$1 and id=$2",[ws,primary.id]);expect(BigInt(requested.revision)).toBeGreaterThan(BigInt(before.revision));
 // The still-running authenticated loopback HTTP timer is the only dispatcher.
 // No direct drain, future-due delivery or authorization/observation clock changes.
 const assessment=await until("post-audit current reassessment through HTTP scheduler",()=>one("select s.id assessment_id,s.security_revision::text revision,s.policy_version,s.classification,s.confidence,s.assessed_at,s.expires_at,r.id run_id,r.status run_status,a.posture_valid_until from public.security_assessments s join public.agents a on a.id=s.agent_id and a.workspace_id=s.workspace_id join app.posture_jobs j on j.workspace_id=s.workspace_id and j.agent_id=s.agent_id and j.revision=s.security_revision join public.workflow_runs r on r.workspace_id=j.workspace_id and r.subject_id=j.id and r.definition_key='security_assessment' where s.workspace_id=$1 and s.agent_id=$2 and s.security_revision=$3::bigint and s.assessed_at>$4::timestamptz and a.posture_assessed_revision=a.security_revision and a.posture_valid_until>clock_timestamp() and r.status='completed' order by s.assessed_at desc limit 1",[ws,primary.id,requested.revision,finalAudit.created_at]),value=>Boolean(value?.assessment_id));
 expect(assessment.classification).toBe(before.classification);expect(assessment.confidence).toBe(before.confidence);
 const dispatch=(await query("select receipt.tick_id,receipt.step_id,receipt.observed_at from app.reliability_tick_steps receipt join public.workflow_steps step on step.id=receipt.step_id and step.workspace_id=receipt.workspace_id where receipt.workspace_id=$1 and step.run_id=$2 order by receipt.observed_at",[ws,assessment.run_id])).rows;expect(dispatch.length).toBeGreaterThan(0);
 const retainedProofs=[];for(const original of originalProofs){const proof=await userRpc("connector_conformance_state",[ws,original.connectionId]);expect(proof).toMatchObject({qualified:true,binding_id:original.proof.binding_id,receipt_id:original.proof.receipt_id});retainedProofs.push({connectionId:original.connectionId,proof});}
 const current=await until("unchanged protection readiness after reassessment",()=>userRpc("onboarding_state",[ws]),value=>value.current.state==="protection_verified_locally"&&value.current.protection_ready===true);
 const nextScheduled=(await query("select r.id run_id,r.definition_key,r.subject_type,r.subject_ref,s.id step_id,s.step_key,s.due_at,s.attempts,s.status from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id and r.workspace_id=s.workspace_id where s.workspace_id=$1 and r.status='running' and s.status='scheduled' and s.due_at>clock_timestamp() order by s.due_at,s.id limit 20",[ws])).rows;expect(nextScheduled.some(row=>["observation_freshness","domain_control_check"].includes(row.definition_key))).toBe(true);
 b21B50Fixture.phases.push({phase:"final signed audit, fresh reassessment and recorded next unattended cycle",finalAudit,before,requestedRevision:requested.revision,assessment,httpSchedulerDispatch:dispatch,currentProtection:current.current.state,retainedConformance:retainedProofs,nextScheduled,nextAssessmentEligibility:assessment.posture_valid_until,scope:"An unchanged reassessment advances the current assessment revision without widening authority or replacing current conformance proof. Future scheduled rows and normal posture expiry eligibility are recorded; future execution is not claimed. No manual drain or clock override."});
}

// This runs only inside the disposable SQL harness. A single statement keeps the
// footprint and counters on the same snapshot and never exports row payloads.
async function readTenantSnapshot(workspaceId:string){
 const footprint=["agents","events","evidence","workflow_runs","workflow_steps"].map(table=>
  `select '${table}' as name,count(*) as rows,coalesce(sum(octet_length(to_jsonb(t)::text)),0) as bytes
   from public.${table} t where workspace_id=$1`).join(" union all ");
 const snapshot=await one(`
  select jsonb_build_object(
   'workspaceId',w.id,'createdAt',w.created_at,'observedAt',statement_timestamp(),
   'decisions',(select count(*) from public.service_usage where workspace_id=w.id and metric='decision'),
   'protectedActions',(select count(*) from public.service_usage where workspace_id=w.id and metric='protected_action'),
   'configuredConnections',(select count(*) from public.connections where workspace_id=w.id),
   'connectorSyncReceipts',(select count(*) from public.connector_sync_receipts where workspace_id=w.id),
   'stepClaims',(select count(*) from app.reliability_tick_steps where workspace_id=w.id),
   'ticksWithClaims',(select count(distinct tick_id) from app.reliability_tick_steps where workspace_id=w.id),
   'acceptedNotices',(select count(*) from app.notification_deliveries d join public.notifications n on n.id=d.notification_id
      where n.workspace_id=w.id and d.status='delivered' and d.provider_id is not null),
   'supportCases',(select count(*) from public.customer_support_cases where workspace_id=w.id)
  ) || (select jsonb_build_object(
   'fixtureCallRecords',count(*) filter(where transport='controlled_fixture'),
   'providerCallRecords',count(*) filter(where transport='provider_transport'),
   'unsettledCalls',count(*) filter(where status in ('reserved','uncertain')),
   'heldCostMicros',coalesce(sum(max_cost_micros) filter(where status in ('reserved','uncertain')),0),
   'reportedTokens',coalesce(sum((usage->>'input_tokens')::bigint+(usage->>'output_tokens')::bigint),0),
   'reportedCostMicros',coalesce(sum((usage->>'cost_micros')::bigint),0)
  ) from app.workforce_provider_calls where workspace_id=w.id) as usage,
  (select jsonb_agg(jsonb_build_object('table',name,'rows',rows,'logicalJsonBytes',bytes) order by name) from (${footprint}) t) as tables
  from public.workspaces w where w.id=$1`,[workspaceId]);
 const tenantUsage=snapshot.usage;
 return {tenantUsage,tenantFootprint:{workspaceId,observedAt:tenantUsage.observedAt,tables:snapshot.tables,
  scope:"Five workspace tables measured as logical JSON. Shared pages, indexes, TOAST, Auth and cloud billing are excluded."}};
}

describe.skipIf(!available)("B50 synthetic SMB onboarding and two-application governed service",()=>{
 it("runs scoped onboarding, signed initial audit, business mutations and acknowledged containment through actual HTTP scheduler ticks",async()=>{
  const phases:any[]=[],startedAt=new Date().toISOString(),started=performance.now();await setupLedger();
  const saved=await onboardingChange({operation:"save_profile",revision:1,profile:{organization_name:"Synthetic SMB service fixture",domain:"synthetic-smb.example",objectives:["Govern synthetic dispatch and accounting"],security_requirements:["Independent exact approvals and acknowledged containment"],applications:[{connection_id:connection,classification:"critical",assets:["Synthetic loads"],actions:["load.assign"],resources:["loads"]},{connection_id:ledgerConnection,classification:"important",assets:["Synthetic ledger"],actions:["ledger.credit"],resources:["accounts"]}],terms_version:"service-evaluation-v1",terms_accepted:true}});expect(saved.revision).toBe(2);
  const challenge=await onboardingChange({operation:"issue_domain_challenge"});state.dns[challenge.record_name]=[[challenge.record_value]];
  expect((await tick(false)).status).toBe(401);start();await telemetry(primary,"b21-initial-primary");await telemetry(secondary,"b21-initial-secondary");
  await until("all current posture assessments",()=>one("select count(*)::int n from public.agents where workspace_id=$1 and posture_assessed_revision=security_revision and posture_classification='low_observed_risk'",[ws]),v=>v.n===3);
  const setup=await until("automatic organization baseline",()=>userRpc("onboarding_state",[ws]),v=>v.current.monitoring_ready===true);expect(setup.current.protection_ready).toBe(false);
  const proposal=await onboardingChange({operation:"propose_activation",target:"monitoring"});await onboardingChange({operation:"approve_activation",proposalId:proposal.id,bindingHash:proposal.binding_hash,slot:"owner"});await onboardingChange({operation:"approve_activation",proposalId:proposal.id,bindingHash:proposal.binding_hash,slot:"security_admin"},REVIEWER);
  const activated=await until("automatic initial signed audit",()=>userRpc("onboarding_state",[ws]),v=>v.current.state==="monitoring_ready"&&v.initial_audit?.status==="stored");
  clocks.monitoringReadyAt=new Date().toISOString();
  const initial=await one("select id,payload,payload_hash,signature,kid,expires_at from public.audit_reports where workspace_id=$1 and id=$2",[ws,activated.initial_audit.report_id]);const trusted=passportPublicKeys(JSON.parse(state.keys));await verifyAudit({payload:initial.payload,payloadHash:initial.payload_hash,signature:initial.signature},{issuer:"https://b21-b50.invalid",keys:trusted.keys});expect(initial.payload).toMatchObject({redacted:true,origin:{kind:"onboarding_activation",proposal_hash:proposal.binding_hash}});expect(initial.payload).not.toHaveProperty("workspace");
  phases.push({phase:"confirmed registration, pinned domain fixture, automatic baseline and independently reviewed monitoring activation",workspace:ws,activation:activated.current.activation_id,initialAudit:{id:initial.id,payloadHash:initial.payload_hash,signatureVerified:true},dnsTransport:"Pinned synthetic resolver fixture; actual challenge digest and current lease checked. No public domain or legal identity proof asserted."});
  const pages=await workspacePages();
  monitoringPage={...pages[0]!,name:"onboarding-monitoring"};
  const passportResponse=await fetch(`${cgUrl}/api/v1/workspaces/${SLUG}/passports/${primary.stable}/export`,{method:"POST",headers:{origin:cgUrl,"content-type":"application/json"},body:"{}"});const passport=await passportResponse.json();expect(passportResponse.status,JSON.stringify(passport)).toBe(201);await verifyPassport(passport.signature,{issuer:"https://b21-b50.invalid",keys:trusted.keys});
  const routine={accountId:"synthetic-account",amountCents:12500,expectedVersion:1,idempotencyKey:randomUUID()},ledgerResult=await ledger.credit(routine);expect(ledgerResult.confirmed,JSON.stringify(ledgerResult)).toBe(true);expect(ledger.account(routine.accountId)).toMatchObject({balance_cents:12500,version:2});expect((await ledger.credit(routine)).confirmed).toBe(true);expect(ledger.account(routine.accountId)?.version).toBe(2);
  const load=local.command(local.dispatcher,"load:validate",local.createLoad()),idem=randomUUID(),before=local.store.get("load",load.id,local.manager.tenantId);expect((await send(primary,load,idem)).status).toBe(403);const held=await storedRequest(idem);expect(held.status).toBe("on_hold");expect(local.store.get("load",load.id,local.manager.tenantId)).toEqual(before);await approve(held);const assigned=await send(primary,load,idem);expect(assigned.status,await assigned.clone().text()).toBe(200);expect((await send(primary,load,idem)).status).toBe(200);const receipt=lookupCybergentsReceipt(local.store,local.manager.tenantId,primary.actor,idem);expect(receipt).toBeTruthy();expect(local.store.get("load",load.id,local.manager.tenantId)).toMatchObject({status:"assigned",version:load.version+1});expect(local.store.list("assignment",local.manager.tenantId)).toHaveLength(1);
  const unknown=await fetch(cgUrl+"/api/v1/decisions",{method:"POST",headers:{authorization:`Bearer ${key}`,"content-type":"application/json","idempotency-key":"b21-unknown-external"},body:JSON.stringify({agent:{id:"UNSEEN-EXTERNAL"},connectionId:connection,action:"load.assign",resource:"loads",sensitivity:"protected",destination:"iway-dispatch"})});const denied=await unknown.json();expect(denied).toMatchObject({proceed:false,outcome:"blocked"});expect(local.store.list("assignment",local.manager.tenantId)).toHaveLength(1);
  phases.push({phase:"two actual business boundaries",passport:{id:passport.id,payloadHash:passport.payloadHash},routineLedger:{receipt:ledgerResult.receipt,state:ledger.account(routine.accountId)},sensitiveIway:{request:held.id,receipt,state:local.store.get("load",load.id,local.manager.tenantId)},unknownExternal:{status:unknown.status,decision:denied}});
  await runVerifiedExternalInteraction({ws,cgUrl,userRpc,one,query,state,phases});
  await userRpc("configure_security_response",[ws,true,"high",new Date(Date.now()+3_600_000).toISOString()]);const blockedLoad=newLoadFor(primary),blockedBefore=local.store.get("load",blockedLoad.id,local.manager.tenantId);await telemetry(primary,"b21-material-threat",new Date().toISOString(),["*"]);
  const incident=await until("authenticated downstream containment acknowledgement",()=>one("select id,ref,fencing_state,connector_ack_at,fencing_epoch::text from public.incidents where workspace_id=$1 and agent_id=$2 order by opened_at desc limit 1",[ws,primary.id]),v=>v?.fencing_state==="acknowledged");expect((await send(primary,blockedLoad)).status).toBe(403);expect(local.store.get("load",blockedLoad.id,local.manager.tenantId)).toEqual(blockedBefore);
  const unaffected=await ledger.credit({accountId:"synthetic-account",amountCents:2500,expectedVersion:2,idempotencyKey:randomUUID()});expect(unaffected.confirmed,JSON.stringify(unaffected)).toBe(true);expect(ledger.account("synthetic-account")).toMatchObject({balance_cents:15000,version:3});
  phases.push({phase:"automatic threat assessment and acknowledged downstream fencing",incident,affectedBefore:blockedBefore,affectedAfter:local.store.get("load",blockedLoad.id,local.manager.tenantId),independentLedgerAfter:ledger.account("synthetic-account")});
  // Root can append coordinated recovery/conformance here using these actual stores.
  b21B50Fixture={h,ws,connection,ledgerConnection,ledgerAgent,primary,secondary,local,ledger,cgUrl,iwayUrl,ledgerUrl,userRpc,one,query,until,tick,start,stop,phases,trusted,OWNER,REVIEWER,telemetry,send,newLoadFor,approve,installCybergents,lookupCybergentsReceipt,recoverySecret,fenceSecret,iwayRoot,ledgerPath,ledgerIdentity,gatewayReceipts,client,serviceRpc,listen,session,key,ledgerKey,state,onboardingChange,pauseNativeExecution,observePendingAdmission};
  primary.driverId=secondary.driverId;primary.vehicleId=secondary.vehicleId;
  b21B50Fixture.recovery=await runCoordinatedRecovery(b21B50Fixture);
  b21B50Fixture.conformance=await runCurrentConformance(b21B50Fixture);
  clocks.protectionReadyAt=new Date().toISOString();
  await reassessAfterFinalAudit();
  const protectedSetup=renderActualPage(await SetupPage({params:Promise.resolve({workspace:SLUG})}));expect(protectedSetup).toContain("Protection verified locally");pages.push({name:"locally-verified-setup",html:protectedSetup,requiredText:["Protection verified locally","T32 remains unaccepted"]});
  await until("notification acceptance",async()=>mailReceipts.size,v=>v>0);await stop();
  expect(state.asyncFailureCount,JSON.stringify(state.asyncFailures)).toBe(0);
  const snapshot=await readTenantSnapshot(ws);
  expect(snapshot.tenantUsage).toMatchObject({workspaceId:ws,providerCallRecords:0});
  expect(snapshot.tenantUsage.decisions).toBeGreaterThan(0);
  expect(snapshot.tenantUsage.stepClaims).toBeGreaterThan(0);
  expect(snapshot.tenantUsage.configuredConnections).toBeGreaterThanOrEqual(2);
  expect(snapshot.tenantUsage.acceptedNotices).toBeGreaterThan(0);
  expect(snapshot.tenantFootprint.tables).toHaveLength(5);
  if(process.env.CG_CAPTURE_B21_B50==="1"){
   const root=resolve(import.meta.dirname,".."),source=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim(),iwaySource=execFileSync("git",["rev-parse","HEAD"],{cwd:iwayRoot,encoding:"utf8"}).trim();
   if(process.env.CG_EXPECTED_SOURCE&&source!==process.env.CG_EXPECTED_SOURCE)throw new Error("Actual checkout differs from requested browser source");
   let sourceDirty=true;try{sourceDirty=execFileSync("git",["status","--porcelain","--untracked-files=normal","--","app","components","lib","tests","scripts","supabase","sdk",".github","middleware.ts","instrumentation.ts","vitest.config.mts",".env.example",".gitattributes","vercel.json","package.json","package-lock.json","public","styles","types","brand/colors.json","tsconfig.json","next.config.ts","next.config.mjs","next.config.js","tailwind.config.ts","postcss.config.mjs","postcss.config.js","eslint.config.mjs","eslint.config.js"],{cwd:root,encoding:"utf8"}).trim()!=="";}catch{/* Unknown source state stays dirty. */}
   if(sourceDirty&&process.env.CG_REQUIRE_CLEAN_SOURCE==="1")throw new Error("Frozen source required for authoritative browser evidence");
   const output=process.env.CG_B21_B50_EVIDENCE_ROOT??`docs/rc1/b51-b75/evidence/${source}/run-${process.env.GITHUB_RUN_ID??"01"}-${process.env.GITHUB_RUN_ATTEMPT??"1"}`,directory=resolve(root,output);
   if(!new RegExp(`^docs/rc1/(?:b21-b50|b51-b75)/evidence/${source}/run-[a-zA-Z0-9-]+$`).test(relative(root,directory).replaceAll("\\","/")))throw new Error("Fresh source-bound versioned evidence directory required");
   await mkdir(directory,{recursive:true});
   const latestAudit=await one("select created_at from public.audit_reports where workspace_id=$1 and id=$2",[ws,b21B50Fixture.conformance.activated.initial_audit.report_id]);clocks.auditCompletedAt=new Date(latestAudit.created_at).toISOString();
   const stepTimings=(await query("select s.id step_id,s.status,s.due_at,s.finished_at,c.last_claim_at,extract(epoch from(c.last_claim_at-s.due_at))*1000 queue_lag_ms,case when s.finished_at>=c.last_claim_at then extract(epoch from(s.finished_at-c.last_claim_at))*1000 end observed_execution_ms from public.workflow_steps s join lateral(select max(observed_at) last_claim_at from app.reliability_tick_steps where workspace_id=s.workspace_id and step_id=s.id)c on c.last_claim_at is not null where s.workspace_id=$1 order by s.due_at limit 500",[ws])).rows;
   const containmentTimings=(await query("select id,local_block_at,connector_ack_at,case when connector_ack_at>=local_block_at then extract(epoch from(connector_ack_at-local_block_at))*1000 end ack_latency_ms from public.incidents where workspace_id=$1 order by opened_at limit 100",[ws])).rows;
   const deliveries=(await query("select d.id,n.created_at queued_at from app.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.workspace_id=$1",[ws])).rows;
   const notificationTimings=[...mailReceipts.values()].map(value=>{const row=deliveries.find(row=>row.id===value.deliveryId);return{deliveryId:value.deliveryId,queuedAt:row?.queued_at??null,acceptedAt:value.receivedAt,queueToProviderAcceptanceMs:row?Date.parse(value.receivedAt)-new Date(row.queued_at).getTime():null,transport:"loopback provider fixture; external delivery unverified"};});
   const completedAt=new Date().toISOString(),measurements={...clocks,startedAt,completedAt,durationMs:performance.now()-started,stepTimings,containmentTimings,notificationTimings,...snapshot,finalQueue:await userRpc("automation_runtime_state",[ws]),scope:"Actual controlled-local observations. Step execution is elapsed time from last recorded lease claim to finish. Fixture setup and reviewer delay are not customer onboarding economics or production SLOs."};
   const dto={recordedAt:completedAt,sourceRevision:source,sourceDirty,iwayRevision:iwaySource,backend:process.env.CG_TEST_DATABASE_URL?"PostgreSQL":"PGlite",businessStatus:"LOCAL_PASS",registration:{transport:"actual loopback HTTP registration route, synthetic confirmed Auth fixture",receipts:registrationReceipts},phases,ticks,gatewayReceipts,initialAudit:initial,publicJwks:trusted,measurements,browser:{status:"PENDING",complete:false},mail:{transport:"actual loopback HTTP provider fixture",receipts:[...mailReceipts.values()]},limitations:["Synthetic confirmed Auth/MFA and pinned TXT resolver fixtures; no hosted or public domain identity verification.","Actual loopback HTTP scheduler is the only worker dispatcher; no manual drain.","Genuine SDK-validated admissions pause only at test-only native execution callbacks for same-store probes; HTTP and lease limits are unchanged.","Actual local I-WAY and independent ReferenceLedger SQLite states and immutable business receipts.","Business checkpoint is persisted before optional browser capture. Browser proof requires a separate successful browser-result.json; this checkpoint alone does not establish browser success.","Actual SQL/RLS-backed SSR views use fixture Auth, without client hydration or actual human login.","No customer UAT, paid activation, live AI provider or external independent acceptance."],t32:"UNACCEPTED",hosted:"BLOCKED",production:"NO-GO"};
   const bytes=JSON.stringify(dto,(_key,value)=>typeof value==="bigint"?value.toString():value,2)+"\n";
   await writeFile(join(directory,"synthetic-smb-service.json"),bytes,{flag:"wx"});
   captureCheckpoint={directory,output,source,iwaySource,businessSha256:createHash("sha256").update(bytes).digest("hex"),monitoringPage:{...pages[0]!,name:"onboarding-monitoring"}};
  }
 },120_000);
 it("renders sixteen actual scoped workspace surfaces and a saved monitoring/error checkpoint after governed recovery",async()=>{
  if(!monitoringPage||!b21B50Fixture?.conformance?.activated)throw new Error("Completed business lifecycle required before scoped surface assertions");
  scopedBrowserPages=[monitoringPage,...await workspacePages(true)];expect(scopedBrowserPages).toHaveLength(18);
 },60_000);
 // Browser work is a distinct optional case. Its failure cannot erase or relabel
 // the already completed business checkpoint; normal full suites keep their limit.
 if(process.env.CG_CAPTURE_B21_B50==="1")it("captures current scoped desktop/mobile workspace surfaces with bounded isolated browser contexts",async()=>{
  if(!captureCheckpoint||!scopedBrowserPages)throw new Error("Completed real business and scoped SSR checkpoints required before browser assurance");
  const checkpoint=captureCheckpoint,browser=await captureActualBrowser("B52",scopedBrowserPages,{outputRoot:checkpoint.output,enabled:true});
  expect(browser).toHaveLength(18);
  await writeFile(join(checkpoint.directory,"browser-result.json"),JSON.stringify({status:"LOCAL_PASS",complete:true,recordedAt:new Date().toISOString(),sourceRevision:checkpoint.source,iwayRevision:checkpoint.iwaySource,businessArtifact:"synthetic-smb-service.json",businessArtifactSha256:checkpoint.businessSha256,browser,limitations:["Actual workspace layout/navigation and scoped SQL/RLS-backed SSR content; fixture Auth/MFA, no client hydration or actual human login.","Sixteen workspace surfaces plus monitoring checkpoint and an actual invalid-cutoff error state. Public hydrated pages are checked separately.","Desktop/mobile axe checks and fonts/overflow do not establish human UAT, T32 acceptance or hosted protection."],t32:"UNACCEPTED",hosted:"BLOCKED",production:"NO-GO"},null,2)+"\n",{flag:"wx"});
 },600_000);
 if(process.env.CG_CAPTURE_B21_B50==="1")it("cancels an owned browser launch, retains its failed diagnostic and confirms process/server cleanup",async()=>{
  if(!captureCheckpoint)throw new Error("Source-bound capture checkpoint required");
  const caseId="B51-cancellation-probe",observed=captureActualBrowser(caseId,[{name:"cancelled-launch",html:"<h1>Explicit resource-cleanup fault fixture</h1>",requiredText:["This deliberate assertion must never be reached"]}],{outputRoot:captureCheckpoint.output,enabled:true}).then(()=>null,error=>error);
  const started=performance.now();while(activeCaptureCount()===0){if(performance.now()-started>5000)throw new Error("Owned capture did not register for cancellation");await delay(5);}
  await closeActiveCaptureBrowsers();const error=await observed;expect(error).toBeInstanceOf(Error);expect(error.message).toMatch(/cancelled/);
  const directory=join(captureCheckpoint.directory,"browser",caseId),cleanup=JSON.parse(await readFile(join(directory,"capture-cleanup.json"),"utf8")),failure=JSON.parse(await readFile(join(directory,"capture-failure.json"),"utf8"));
  expect(cleanup).toMatchObject({browserExitObserved:true,httpServerListening:false,allViewChecksFinished:false,cleanupPassed:true});expect(failure).toMatchObject({status:"FAILED",completedPackage:false});expect(activeCaptureCount()).toBe(0);
  await writeFile(join(directory,"expected-cancellation-result.json"),JSON.stringify({sourceRevision:captureCheckpoint.source,iwayRevision:captureCheckpoint.iwaySource,expectedFailure:true,scope:"Intentional capture-start cancellation; this is process resource isolation proof, not product UI or business authorization evidence",assertionsPassed:true,cleanup,failure},null,2)+"\n",{flag:"wx"});
 },60_000);
});
