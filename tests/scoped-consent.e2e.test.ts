import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {bindingHash} from "@/lib/engine";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {createGovernedFixture} from "./governance-fixture";
const OWNER="73000000-0000-4000-8000-000000000001",SUBJECT="73000000-0000-4000-8000-000000000002",REP="73000000-0000-4000-8000-000000000003",SEC="73000000-0000-4000-8000-000000000004",OTHER="73000000-0000-4000-8000-000000000005";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,agent:string,connection:string,key:string,delegationId:string,subject:string,policy:string,seq=0,currentConsent:string,firstRequest:{id:string;ref:string;binding_hash:string;outcome:string};
const rpc=async(user:string,fn:string,args:unknown[],mfa=true)=>(await h.as(user,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) as r`,args),{aal2:mfa})).r;
let assignmentParams:Record<string,unknown>={};
const params=()=>({...assignmentParams,dataPurpose:"deliver-load",dataSubjects:[subject],dataScope:["location"]});
async function record(extra:Record<string,unknown>={}){const p={agent_id:agent,agent_label:"Synthetic subject-data exporter",connection_id:connection,action:"data.export",resource:"records",sensitivity:"sensitive",destination:"approved-carrier",params:params(),idempotency_key:`consent-request-${++seq}`,outcome:"allowed",enforcement:"enforced",checks:[],reasons:[],required_approvals:0,approver_roles:[],policy_version:1,...extra};
 Object.assign(p,{credential_fingerprint:"sha256:consent-fixture",authorization_delegation_id:delegationId});
 const hash=await bindingHash(agent,{action:p.action,resource:p.resource,sensitivity:p.sensitivity as "sensitive",destination:p.destination,params:p.params});return (await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) r",[ws,key,JSON.stringify({...p,binding_hash:hash})]))).r.request;}
async function grant(request:{ref:string;binding_hash:string}){const ctx=(await h.service(()=>h.one("select public.gateway_context($1,$2,'SCOPED-CONSENT','sha256:consent-fixture') r",[ws,connection]))).r;
 const delegation=(await h.one("select id from public.delegations where agent_id=$1",[agent])).id;return(await h.service(()=>h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,'sha256:consent-fixture',$6,$7::jsonb) r",[ws,request.ref,key,connection,request.binding_hash,delegation,JSON.stringify(ctx)]))).r;}
async function tick(){return h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{const names=Object.keys(args),expr=`public.${fn}(${names.map((n,i)=>`${n} => $${i+1}`).join(",")})`,values=Object.values(args);return{data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r,error:null};}},WORKFLOWS,{limit:50}));}
async function drain(){for(let i=0;i<12;i++){const summary=await tick();expect(summary.retried).toBe(0);if(!summary.claimed)return;}throw new Error("assessment fixture queue did not settle");}
async function evaluate(p:Record<string,unknown>=params(),destination="approved-carrier"){return(await h.one("select app.evaluate_scoped_consent($1,'data.export','records',$2,'sensitive',$3::jsonb) r",[ws,destination,JSON.stringify(p)])).r;}
async function consent(decision="grant",id=`consent-event-${++seq}`,expires=new Date(Date.now()+3600000).toISOString(),actor=SUBJECT){return rpc(actor,"record_scoped_consent",[ws,policy,subject,"approved-carrier","deliver-load",["location"],decision,expires,id]);}
beforeAll(async()=>{h=await createDb();await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${SUBJECT}'),('${REP}'),('${SEC}'),('${OTHER}')`);
 ws=await rpc(OWNER,"create_workspace",["scoped-consent","Synthetic scoped consent"]);await rpc(OTHER,"create_workspace",["other-consent","Other synthetic tenant"]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'external_contact'),($1,$3,'analyst'),($1,$4,'security_admin')",[ws,SUBJECT,REP,SEC]);
 subject=(await rpc(SUBJECT,"register_self_consent_subject",[ws])).subject_ref;
 connection=(await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Synthetic disclosure gateway','api_gateway',true,true) returning id",[ws])).id;
 agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id,last_observed_at) values($1,'SCOPED-CONSENT','Synthetic disclosure workload','internal','Synthetic owner',true,'synthetic-runtime',$2,clock_timestamp()) returning id",[ws,connection])).id;
 await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'synthetic','sha256:consent-fixture',array['data.export'],clock_timestamp()+interval '1 day')",[ws,agent]);
 delegationId=(await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic principal',array['data.export'],array['records'],clock_timestamp()+interval '1 day') returning id",[ws,agent])).id;
 assignmentParams=(await createGovernedFixture(h,ws,OWNER,agent,{actions:["data.export"],resources:["records"],destinations:["approved-carrier"],data_purposes:["deliver-load"],data_scope:["location","contact"],data_subjects:[subject]})).params;
 key=(await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Consent fixture','consent01','fixture',array['decisions:write','outcomes:write','discovery:write']) returning id",[ws])).id;
 await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,connection,key,JSON.stringify({idempotency_key:"consent-authenticated-telemetry",stable_id:"SCOPED-CONSENT",name:"Synthetic disclosure workload",origin:"internal",owner:"Synthetic owner",permissions:["data.export"],tools:["data.export"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));await drain();
},60000);afterAll(async()=>{await h?.db.close();});
describe("R03 explicit applicability and purpose/recipient/data/subject-bound consent",()=>{
 it("blocks unknown protected/sensitive applicability without inferring legal basis",async()=>{
  const blocked=await record();expect(blocked.outcome).toBe("blocked");expect(blocked.reasons.join(" ")).toMatch(/applicability is not configured/);
  const publicEvaluation=(await h.one("select app.evaluate_scoped_consent($1,'catalog.read','catalog',null,'public','{}') r",[ws])).r;expect(publicEvaluation.allowed).toBe(true);
 });
 it("registers only the authenticated account under fresh MFA and records owner-reviewed required purpose/data policy",async()=>{
  await expect(rpc(SUBJECT,"register_self_consent_subject",[ws],false)).rejects.toThrow(/multifactor/);
  subject=(await rpc(SUBJECT,"register_self_consent_subject",[ws])).subject_ref;expect(subject).toBe(`user:${SUBJECT}`);
  policy=(await rpc(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action:"data.export",resource:"records",destination_scope:"any",destination:null,applicability:"required",basis:"Controlled synthetic personal-data disclosure requires explicit account-subject consent for the selected purpose and recipient.",accountable_owner:OWNER,purposes:["deliver-load"],data_scope:["location","contact"],enabled:true})])).id;
  await expect(consent("grant",`unauthorized-${++seq}`,new Date(Date.now()+3600000).toISOString(),OWNER)).rejects.toThrow(/subject or independently verified/);
  expect((await evaluate()).allowed).toBe(false);
 });
 it("a valid subject decision enables only its exact purpose, recipient and data scope at final admission",async()=>{
  currentConsent=(await consent()).id;await drain();firstRequest=await record();expect(firstRequest.outcome).toBe("allowed");
  expect((await grant(firstRequest)).proceed).toBe(true);
  expect((await evaluate({...params(),dataPurpose:"marketing"})).allowed).toBe(false);
  expect((await evaluate(params(),"unapproved-carrier")).allowed).toBe(false);
  expect((await evaluate({...params(),dataScope:["contact"]})).allowed).toBe(false);
  expect((await evaluate({...params(),dataSubjects:["unregistered-subject"]})).allowed).toBe(false);
  const originalHash=await bindingHash(agent,{action:"data.export",resource:"records",sensitivity:"sensitive",destination:"approved-carrier",params:params()});
  expect(await bindingHash(agent,{action:"data.export",resource:"records",sensitivity:"sensitive",destination:"approved-carrier",params:{...params(),dataPurpose:"marketing"}})).not.toBe(originalHash);
 });
 it("withdrawal prevents new execution and preserves already-claimed operations for reconciliation",async()=>{
  const pending=await record();expect(pending.outcome).toBe("allowed");
  await rpc(SUBJECT,"withdraw_scoped_consent",[ws,currentConsent]);
  expect((await h.one("select status from public.action_requests where id=$1",[pending.id])).status).toBe("voided");
  expect((await grant(pending)).proceed).toBe(false);expect(await grant(firstRequest)).toMatchObject({proceed:false,status:"reconciliation_required"});
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id in($1,$2)",[pending.id,firstRequest.id])).n).toBe(1);
 });
 it("expiration between decision and dispatch fails closed without fabricating an execution receipt",async()=>{
  const nextRun=await rpc(OWNER,"start_assignment_run",[ws,assignmentParams.assignmentId,assignmentParams.assignmentRevision,`independent-consent-expiry-run-${++seq}`]);
  assignmentParams={...assignmentParams,assignmentRunId:nextRun.id};
  currentConsent=(await consent()).id;const pending=await record();expect(pending.outcome).toBe("allowed");
  await h.db.query("update public.scoped_consent_records set expires_at=clock_timestamp()-interval '1 second' where id=$1",[currentConsent]);
  expect(await grant(pending)).toMatchObject({proceed:false,status:"consent_required"});
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[pending.id])).n).toBe(0);
 });
 it("decline supersedes earlier scope and idempotency cannot change a recorded subject decision",async()=>{
  const until=new Date(Date.now()+3600000).toISOString(),id=`consent-decline-${++seq}`,first=await consent("decline",id,until),replay=await consent("decline",id,until);
  expect(replay.replay).toBe(true);expect(replay.id).toBe(first.id);expect((await evaluate()).allowed).toBe(false);
  await expect(consent("grant",id,until)).rejects.toThrow(/conflicting consent/);
 });
 it("representatives need independent explicit subject authority and revocation invalidates their consent",async()=>{
  const organization=(await h.one("insert into public.organizations(workspace_id,name) values($1,'Synthetic subject representative') returning id",[ws])).id;
  const expires=new Date(Date.now()+600000).toISOString(),evidence=(await h.one("insert into public.organization_evidence(workspace_id,organization_id,kind,source,reference,assurance,reviewed_at,expires_at,payload,submitted_by,reviewed_by) values($1,$2,'representative_authority','Controlled independent review fixture','Synthetic subject authority','verified',clock_timestamp(),$3,$4::jsonb,$5,$6) returning id",[ws,organization,expires,JSON.stringify({subject_ref:subject,representative_user_id:REP,consent_authority:true}),OWNER,SEC])).id;
  await expect(consent("grant",`representative-too-long-${++seq}`,new Date(Date.now()+86400000).toISOString(),REP)).rejects.toThrow(/consent expiry/);
  const granted=await consent("grant",`representative-grant-${++seq}`,new Date(Date.now()+300000).toISOString(),REP);expect(granted.id).toBeTruthy();expect((await evaluate()).allowed).toBe(true);
  await h.db.query("update public.organization_evidence set revoked_at=clock_timestamp() where id=$1",[evidence]);expect((await evaluate()).allowed).toBe(false);
 });
 it("isolates subject records and rejects cross-tenant withdrawal",async()=>{
  expect((await h.as(OTHER,()=>h.db.query("select * from public.scoped_consent_records where workspace_id=$1",[ws]))).rows).toHaveLength(0);
  await expect(rpc(OTHER,"withdraw_scoped_consent",[ws,currentConsent])).rejects.toThrow(/permission denied/);
 });
});
