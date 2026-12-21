import { afterAll,beforeAll,describe,expect,it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { runWorkflowSteps,WORKFLOWS } from "@/lib/workflows";
import {createGovernedFixture} from "./governance-fixture";
const OWNER="68000000-0000-4000-8000-000000000001",APPR="68000000-0000-4000-8000-000000000002",SEC="68000000-0000-4000-8000-000000000003",EXTRA="68000000-0000-4000-8000-000000000004",DELEGATE="68000000-0000-4000-8000-000000000005";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,agent:string,connection:string,key:string,seq=0;
let assignmentParams:Record<string,unknown>={};
const binding="68".repeat(32),fingerprint="sha256:layered-synthetic-credential";
const rpc=async(user:string,fn:string,args:unknown[],mfa=true)=>(await h.as(user,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) as r`,args.map(value=>Array.isArray(value)?`{${value.map(v=>`"${String(v).replaceAll('"','\\"')}"`).join(',')}}`:value)),{aal2:mfa})).r;
async function tick(){return h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{
 const names=Object.keys(args),expr=`public.${fn}(${names.map((n,i)=>`${n} => $${i+1}`).join(",")})`,values=Object.values(args);
 return {data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} as r`,values)).r,error:null};
}},WORKFLOWS,{limit:50}));}
async function drain(){for(let i=0;i<12;i++){const summary=await tick();expect(summary.retried).toBe(0);if(!summary.claimed)return;}throw new Error("assessment fixture queue did not settle");}
async function hold(outcome="review_required"){
 const delegation=(await h.one("select id from public.delegations where workspace_id=$1 and agent_id=$2 and revoked_at is null order by created_at desc,id limit 1",[ws,agent])).id;
 const payload={agent_id:agent,agent_label:"Synthetic layered approval agent",connection_id:connection,action:"load.assign",resource:"loads",sensitivity:"protected",binding_hash:binding,
  credential_fingerprint:fingerprint,authorization_delegation_id:delegation,
  params:assignmentParams,
  idempotency_key:`layered-request-${++seq}`,outcome,enforcement:"enforced",checks:[],reasons:[],required_approvals:outcome==="review_required"?2:0,
  approver_roles:outcome==="review_required"?["approver","security_admin"]:[],policy_version:1};
 return (await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(payload)]))).r.request;
}
async function grant(request:{ref:string},presentedFingerprint=fingerprint){
 const context=(await h.service(()=>h.one("select public.gateway_context($1,$2,'SYNTHETIC-LAYERED',$3) as c",[ws,connection,presentedFingerprint]))).c;
 const delegation=(await h.one("select id from public.delegations where workspace_id=$1 and agent_id=$2 and revoked_at is null order by created_at desc,id limit 1",[ws,agent])).id;
 return (await h.service(()=>h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as r",[ws,request.ref,key,connection,binding,presentedFingerprint,delegation,JSON.stringify(context)]))).r;
}
beforeAll(async()=>{
 h=await createDb();await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${APPR}'),('${SEC}'),('${EXTRA}'),('${DELEGATE}')`);
 ws=(await rpc(OWNER,"create_workspace",["layered-synthetic","Synthetic layered approvals"])).toString();
 await rpc(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic internal assignment fixture; no real personal data or third-party disclosure is used.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$2,'security_admin'),($1,$3,'security_admin'),($1,$4,'approver'),($1,$5,'analyst')",[ws,APPR,SEC,EXTRA,DELEGATE]);
 connection=(await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Synthetic approval gateway','api_gateway',true,true) returning id",[ws])).id;
 agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id,last_observed_at) values($1,'SYNTHETIC-LAYERED','Synthetic layered agent','internal','Synthetic owner',true,'synthetic-workload',$2,clock_timestamp()) returning id",[ws,connection])).id;
 await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'synthetic',$3,array['load.assign'],clock_timestamp()+interval '1 day')",[ws,agent,fingerprint]);
 await h.db.query("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic principal',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day')",[ws,agent]);
 key=(await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Synthetic layered gateway','layered01','fixture-only',array['decisions:write','outcomes:write','discovery:write']) returning id",[ws])).id;
 await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,connection,key,JSON.stringify({idempotency_key:"layered-authenticated-telemetry",stable_id:"SYNTHETIC-LAYERED",name:"Synthetic layered agent",origin:"internal",owner:"Synthetic owner",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));
 assignmentParams=(await createGovernedFixture(h,ws,OWNER,agent)).params;
 await drain();
},60000);
afterAll(async()=>{await h?.db.close();});
describe("W04 layered and emergency authorization through the existing vote and execution engines",()=>{
 it("supports policy-authored multi-person quorum beyond two without reducing other rule validation",async()=>{
  const draft=await rpc(OWNER,"admin_create_policy_draft",[ws]);
  const rules=[{name:"Three-person review",condition:"Protected assignments",priority:10,match:{actions:["load.assign"]},response:"review",required_approvals:3,approver_roles:["approver","security_admin","owner"]}];
  expect((await rpc(OWNER,"admin_save_policy_draft",[ws,draft.id,draft.revision,"Layered policy",JSON.stringify(rules)])).rules[0].required_approvals).toBe(3);
  await rpc(OWNER,"admin_discard_policy_draft",[ws,draft.id]);
 });
 it("enforces named sequential three-person review and issues only one actual fresh execution claim",async()=>{
  const request=await hold();
  await expect(rpc(OWNER,"strengthen_request_approvals",[ws,request.id,["approver"],[],"parallel"])).rejects.toThrow(/cannot reduce/);
  await rpc(OWNER,"strengthen_request_approvals",[ws,request.id,["approver","security_admin","owner"],[APPR,SEC,OWNER],"sequential"]);
  await expect(rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin"])).rejects.toThrow(/earlier sequential/);
  await expect(rpc(EXTRA,"cast_vote",[request.id,"approve",binding,"approver"])).rejects.toThrow(/named reviewer/);
  await rpc(APPR,"cast_vote",[request.id,"approve",binding,"approver"]);
  await rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin"]);
  expect((await rpc(OWNER,"cast_vote",[request.id,"approve",binding,"owner"])).status).toBe("approved");
  expect((await h.one("select app.approvals_current($1) as current",[request.id])).current).toBe(true);
  expect(await grant(request)).toMatchObject({proceed:true,status:"dispatch_granted"});
  expect(await grant(request)).toMatchObject({proceed:false,status:"dispatch_claimed"});
 });
 it("withdrawal invalidates a pending grant while preserving vote and withdrawal evidence",async()=>{
  const request=await hold();await rpc(APPR,"cast_vote",[request.id,"approve",binding,"approver"]);await rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin"]);
  const vote=(await h.one("select id from public.approval_votes where request_id=$1 and approver_id=$2",[request.id,APPR])).id;
  expect((await rpc(APPR,"withdraw_approval",[ws,vote,"Material security concern discovered"])).status).toBe("voided");
  expect((await h.one("select app.approvals_current($1) as current",[request.id])).current).toBe(false);
  expect((await grant(request)).proceed).toBe(false);
  expect((await h.one("select count(*)::int n from public.approval_votes where request_id=$1",[request.id])).n).toBe(2);
 });
 it("delegated approval is exact-action scoped, cannot duplicate the originating reviewer, and revocation invalidates it",async()=>{
  const request=await hold(),delegation=await rpc(APPR,"delegate_approval_authority",[ws,DELEGATE,"approver","load.assign",request.id,new Date(Date.now()+600000).toISOString()]);
  await rpc(DELEGATE,"cast_vote",[request.id,"approve",binding,"approver"]);
  await expect(rpc(APPR,"cast_vote",[request.id,"approve",binding,"security_admin"])).rejects.toThrow(/duplicate key/);
  await rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin"]);
  await rpc(APPR,"revoke_approval_authority",[ws,delegation.id]);
  expect((await h.one("select status from public.action_requests where id=$1",[request.id])).status).toBe("voided");
  expect((await grant(request)).proceed).toBe(false);
 });
 it("expired delegated authority is rejected by the final execution boundary despite an approved request",async()=>{
  const request=await hold(),delegation=await rpc(APPR,"delegate_approval_authority",[ws,DELEGATE,"approver","load.assign",request.id,new Date(Date.now()+600000).toISOString()]);
  await rpc(DELEGATE,"cast_vote",[request.id,"approve",binding,"approver"]);await rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin"]);
  await h.db.query("update public.approval_authority_delegations set expires_at=clock_timestamp()-interval '1 second' where id=$1",[delegation.id]);
  await expect(grant(request)).rejects.toThrow(/approvals no longer current/);
 });
 it("a different originating principal cannot borrow an earlier exact-transaction approval",async()=>{
  const request=await hold();await rpc(APPR,"cast_vote",[request.id,"approve",binding,"approver"]);await rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin"]);
  await h.db.query("update public.delegations set revoked_at=clock_timestamp() where workspace_id=$1 and agent_id=$2 and revoked_at is null",[ws,agent]);
  await h.db.query("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Different synthetic principal',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day')",[ws,agent]);await drain();
  await expect(grant(request)).rejects.toThrow(/originating credential or delegated authority changed/);
  await expect(h.db.query("update public.action_requests set authorization_snapshot='{}' where id=$1",[request.id])).rejects.toThrow(/source is immutable/);
 });
 it("material restriction changes and credential replacement require a fresh request even when transaction parameters match",async()=>{
  const restricted=await hold();await rpc(APPR,"cast_vote",[restricted.id,"approve",binding,"approver"]);await rpc(SEC,"cast_vote",[restricted.id,"approve",binding,"security_admin"]);
  await h.db.query("update public.delegations set financial_limit=100000 where workspace_id=$1 and agent_id=$2 and revoked_at is null",[ws,agent]);await drain();
  await expect(grant(restricted)).rejects.toThrow(/originating credential or delegated authority changed/);
  await h.db.query("update public.delegations set financial_limit=null where workspace_id=$1 and agent_id=$2 and revoked_at is null",[ws,agent]);await drain();
  await expect(grant(restricted)).rejects.toThrow(/originating credential or delegated authority changed/);
  const replacement=await hold();await rpc(APPR,"cast_vote",[replacement.id,"approve",binding,"approver"]);await rpc(SEC,"cast_vote",[replacement.id,"approve",binding,"security_admin"]);
  await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'synthetic','sha256:replacement-layered',array['load.assign'],clock_timestamp()+interval '1 day')",[ws,agent]);await drain();
  await expect(grant(replacement,'sha256:replacement-layered')).rejects.toThrow(/originating credential or delegated authority changed/);
 });
 it("emergency review cannot override denial and requires documented necessity, independent reviewers, exact scope and fresh MFA",async()=>{
  const denied=await hold("blocked"),request=await hold(),until=new Date(Date.now()+600000).toISOString();
  const necessity="Synthetic urgent service restoration is necessary to prevent documented operational harm.";
  const exhaustion="Normal reviewers were contacted through the documented escalation path and could not respond in time.";
  await expect(rpc(OWNER,"request_emergency_authorization",[ws,denied.id,binding,necessity,exhaustion,[APPR,SEC],until])).rejects.toThrow(/cannot override/);
  await expect(rpc(OWNER,"request_emergency_authorization",[ws,request.id,binding,necessity,exhaustion,[OWNER,SEC],until])).rejects.toThrow(/independent/);
  await expect(rpc(OWNER,"request_emergency_authorization",[ws,request.id,"ff".repeat(32),necessity,exhaustion,[APPR,SEC],until])).rejects.toThrow(/exact transaction/);
  const emergency=await rpc(OWNER,"request_emergency_authorization",[ws,request.id,binding,necessity,exhaustion,[APPR,SEC],until]);
  await expect(rpc(APPR,"cast_vote",[request.id,"approve",binding,"approver"],false)).rejects.toThrow(/attest|multifactor/);
  await expect(rpc(APPR,"cast_vote",[request.id,"approve",binding,"approver"])).rejects.toThrow(/attest/);
  await rpc(APPR,"cast_vote",[request.id,"approve",binding,"approver","I independently validate necessity and documented exhaustion of normal procedures."]);
  expect((await rpc(SEC,"cast_vote",[request.id,"approve",binding,"security_admin","I independently validate necessity, restricted scope and exhaustion of normal procedures."])).status).toBe("approved");
  expect((await h.one("select count(*)::int n from public.notifications where dedupe_key like $1",[`emergency:${emergency.emergency_id}:%`])).n).toBe(2);
  const reviewEvidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values($1,'Synthetic independent postreview','Controlled review fixture','verified',$2,$3::jsonb) returning id",[ws,request.id,JSON.stringify({emergency_id:emergency.emergency_id,necessity_reviewed:true,normal_procedures_reviewed:true,outcome_reviewed:true})])).id;
  await expect(rpc(OWNER,"complete_emergency_review",[ws,emergency.emergency_id,reviewEvidence])).rejects.toThrow(/independent post-incident/);
  expect((await rpc(SEC,"complete_emergency_review",[ws,emergency.emergency_id,reviewEvidence])).reviewed).toBe(true);
  await h.db.query("update public.agents set status='suspended' where id=$1",[agent]);
  expect(await grant(request)).toMatchObject({proceed:false,status:"assignment_unavailable"});
 });
});
