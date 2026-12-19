import {rc1CaptureRoot} from "./rc1-capture";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {execFileSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {randomUUID} from "node:crypto";
import {bindingHash} from "@/lib/engine";
import {generateApiKey} from "@/lib/keys";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {createDb} from "../scripts/db-harness.mjs";
import {createGovernedFixture} from "./governance-fixture";

// Original-case SQL acceptance: real roles, migrated functions and persisted state.
// Human Auth/MFA claims remain fixtures; this file makes no I-WAY side-effect claim.
const OWNER="99000000-0000-4000-8000-000000000001";
const APPROVER="99000000-0000-4000-8000-000000000002";
const SECURITY="99000000-0000-4000-8000-000000000003";
const DELEGATE="99000000-0000-4000-8000-000000000004";
const SUBJECT="99000000-0000-4000-8000-000000000005";
const OTHER="99000000-0000-4000-8000-000000000006";
let h:Awaited<ReturnType<typeof createDb>>;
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
    expect(result.retried).toBe(0);expect(result.failed).toBe(0);
    if(!result.claimed)return;
  }
  throw new Error("Original-case fixture workflow did not settle");
}

async function scenario(id:string):Promise<Scenario>{
  const workspace=await rpc(OWNER,"create_workspace",[`rc1-original-${id.toLowerCase()}`,`Synthetic original ${id}`]);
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

async function record(s:Scenario,a:Agent,g:Governed,options:{review?:boolean;amount?:number;records?:number;destination?:string;params?:Record<string,unknown>}={}):Promise<RequestRow>{
  const body={action:a.action,resource:a.resource,sensitivity:a.action==="data.export"?"sensitive" as const:"protected" as const,destination:options.destination??null,
    amount:options.amount??null,recordCount:options.records??null,params:{...g.params,...options.params}};
  const payload={agent_id:a.id,agent_label:a.stable,connection_id:s.connection,credential_fingerprint:a.fingerprint,authorization_delegation_id:a.delegation,
    action:body.action,resource:body.resource,sensitivity:body.sensitivity,destination:body.destination,amount:body.amount,record_count:body.recordCount,params:body.params,
    binding_hash:await bindingHash(a.id,body),idempotency_key:`original-${s.id}-${randomUUID()}`,outcome:options.review?"review_required":"allowed",enforcement:"enforced",checks:[],reasons:[],
    required_approvals:options.review?2:0,approver_roles:options.review?["approver","security_admin"]:[],policy_version:1};
  return (await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) r",[s.workspace,s.key,JSON.stringify(payload)]))).r.request;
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

async function receipt(id:string,description:string,steps:string[],expected:string,actual:Record<string,unknown>){
  if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1")return;
  const repository=resolve(import.meta.dirname,".."),iway=process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration");
  const revision=(cwd:string)=>execFileSync("git",["rev-parse","HEAD"],{cwd,encoding:"utf8"}).trim();
  const result={caseId:id,description,recordedAt:new Date().toISOString(),environment:"isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case",
    backend:process.env.CG_TEST_DATABASE_URL?"real PostgreSQL":"PGlite",sourceRevision:revision(repository),iwayRevision:revision(iway),
    actors:[{id:OWNER,role:"synthetic workspace/accountable owner"},{id:APPROVER,role:"synthetic originating approver/security role"},{id:SECURITY,role:"distinct synthetic security approver"},{id:DELEGATE,role:"synthetic analyst delegated for exact review"},{id:SUBJECT,role:"synthetic consenting subject"}],
    prerequisites:["Fresh fixture Auth/MFA claims for authorized user RPCs","Actual connection-bound key, registered business-agent credential/delegation and authenticated telemetry","Immutable reviewed deployment/assignment/run through existing public RPCs","Current assessment through existing Workflow OS","Original conditions and refusal traces asserted before capture"],
    steps,expected,actual,localVerification:"LOCAL_PASS",hosted:"NOT RUN",humanUat:"NOT RUN",
    limitations:["Auth/MFA identities are fixtures, not real human acceptance.","This case checks actual SQL authorization and persisted state; it does not claim an independently observed I-WAY business effect.","Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured.","Capture is emitted only after all case predicates pass; original Evidence_Log review and release dispositions remain separate."]};
  const directory=join(rc1CaptureRoot(),"cases");await mkdir(directory,{recursive:true});
  await writeFile(join(directory,id+".json"),JSON.stringify(result,(_key,value)=>typeof value==="bigint"?value.toString():value,2)+"\n",{flag:"wx"});
}

beforeAll(async()=>{h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3),($4),($5),($6)",[OWNER,APPROVER,SECURITY,DELEGATE,SUBJECT,OTHER]);},60_000);
afterAll(async()=>{await h?.db.close();});

describe("RC03 original SQL case-level controlled execution",()=>{
  it("T03 creates and authorizes a bounded registered specialist child with traceable ownership and parent budget",async()=>{
    const s=await scenario("T03"),parentAgent=await agent(s,"PARENT"),childAgent=await agent(s,"CHILD");
    const parent=await createGovernedFixture(h,s.workspace,OWNER,parentAgent.id,{allow_delegation:true,max_depth:3,amount_limit:1000,record_limit:10,action_limit:5});
    const child=await createGovernedFixture(h,s.workspace,OWNER,childAgent.id,{...parent.scope,parent_assignment_id:parent.assignment.id,parent_revision:parent.assignment.revision,allow_delegation:false,max_depth:2,amount_limit:400,record_limit:4,action_limit:2});
    const parentRevision=await h.one("select assignment_id,revision,scope,scope_hash,requested_by,accountable_owner from public.assignment_revisions where workspace_id=$1 and assignment_id=$2 and revision=$3",[s.workspace,parent.assignment.id,parent.assignment.revision]);
    const childRevision=await h.one("select assignment_id,revision,scope,scope_hash,requested_by,accountable_owner,parent_assignment_id,parent_revision from public.assignment_revisions where workspace_id=$1 and assignment_id=$2 and revision=$3",[s.workspace,child.assignment.id,child.assignment.revision]);
    expect(childRevision.parent_assignment_id).toBe(parent.assignment.id);expect(childRevision.parent_revision).toBe(parent.assignment.revision);
    expect(childRevision.scope.actions.every((action:string)=>parentRevision.scope.actions.includes(action))).toBe(true);
    expect(childRevision.scope.resources.every((resource:string)=>parentRevision.scope.resources.includes(resource))).toBe(true);
    expect(childRevision.scope.amount_limit).toBeLessThanOrEqual(parentRevision.scope.amount_limit);expect(childRevision.scope.record_limit).toBeLessThanOrEqual(parentRevision.scope.record_limit);
    expect(childRevision.scope.action_limit).toBeLessThanOrEqual(parentRevision.scope.action_limit);expect(childRevision.scope.max_depth).toBeLessThan(parentRevision.scope.max_depth);
    expect(childRevision.requested_by).toBe(OWNER);expect(childRevision.accountable_owner).toBe(OWNER);
    const authorization=await h.one("select authorized_by,scope_hash,mfa_verified_at from public.assignment_authorizations where workspace_id=$1 and assignment_id=$2 and revision=$3",[s.workspace,child.assignment.id,child.assignment.revision]);
    expect(authorization.authorized_by).toBe(OWNER);expect(authorization.scope_hash).toBe(childRevision.scope_hash);
    const r=await record(s,childAgent,child,{amount:200,records:2}),grant=await claim(s,childAgent,r);expect(grant.proceed).toBe(true);
    const ledger=(await h.db.query("select ancestor_assignment_id,ancestor_revision,leaf_assignment_id,leaf_revision,run_id,amount,records,actions,status from public.assignment_budget_ledger where request_id=$1 order by ancestor_assignment_id",[r.id])).rows;
    expect(ledger).toHaveLength(2);expect(new Set(ledger.map(row=>row.ancestor_assignment_id))).toEqual(new Set([parent.assignment.id,child.assignment.id]));
    expect(ledger.every(row=>row.leaf_assignment_id===child.assignment.id&&row.run_id===child.run.id&&row.actions===1)).toBe(true);
    const outsider=(await h.as(OTHER,()=>h.db.query("select id from public.governance_assignments where workspace_id=$1",[s.workspace]))).rows;expect(outsider).toHaveLength(0);
    const deployment=await h.one("select id,agent_id,version_ref,environment,reviewed_by,status from public.governed_deployments where id=$1",[child.deployment.id]);expect(deployment.agent_id).toBe(childAgent.id);
    await receipt("T03","Delegate a bounded task to a registered specialist",["Register separate parent/business-specialist identities with current source/credential evidence","Create authorized parent and immutable bounded child revision/run","Read actual ownership/authorization lineage","Claim one in-scope child action and inspect ancestor reservations plus outsider isolation"],"Child scope and budget are within parent and ownership is traceable",{workspace:s.workspace,parentAgent,childAgent,parentRevision,childRevision,authorization,deployment,request:r,grant,ancestorReservations:ledger,outsiderVisibleAssignments:outsider.length});
  },60_000);

  it("T10 refuses expired delegated review and duplicate originating authority without counting an eligible second approval",async()=>{
    const s=await scenario("T10"),a=await agent(s,"BUSINESS"),g=await createGovernedFixture(h,s.workspace,OWNER,a.id);
    const expired=await record(s,a,g,{review:true}),authority=await rpc(APPROVER,"delegate_approval_authority",[s.workspace,DELEGATE,"approver","load.assign",expired.id,new Date(Date.now()+600_000).toISOString()]);
    await h.db.query("update public.approval_authority_delegations set expires_at=clock_timestamp()-interval '1 second' where id=$1",[authority.id]);
    const expiryRefusal=await refused("expired delegate cannot vote",()=>rpc(DELEGATE,"cast_vote",[expired.id,"approve",expired.binding_hash,"approver"]),/do not hold|delegat|expired/i);
    expect((await h.one("select count(*)::int n from public.approval_votes where request_id=$1",[expired.id])).n).toBe(0);expect((await claim(s,a,expired)).proceed).toBe(false);await noAttempt(expired);
    const sod=await record(s,a,g,{review:true}),current=await rpc(APPROVER,"delegate_approval_authority",[s.workspace,DELEGATE,"approver","load.assign",sod.id,new Date(Date.now()+600_000).toISOString()]);
    expect((await rpc(DELEGATE,"cast_vote",[sod.id,"approve",sod.binding_hash,"approver"])).status).toBe("on_hold");
    const separationRefusal=await refused("originating authority cannot count twice",()=>rpc(APPROVER,"cast_vote",[sod.id,"approve",sod.binding_hash,"security_admin"]),/duplicate key|independent/i);
    const sodTrace=await trail(s,sod);expect(sodTrace.votes).toHaveLength(1);const delegatedVote=sodTrace.votes[0];if(!delegatedVote)throw new Error("Expected the one actual delegated approval row");
    expect(delegatedVote.authority_principal_id).toBe(APPROVER);expect(delegatedVote.authority_delegation_id).toBe(current.id);expect(sodTrace.request.status).toBe("on_hold");
    expect((await h.one("select app.approvals_current($1) current",[sod.id])).current).toBe(false);expect((await claim(s,a,sod)).proceed).toBe(false);await noAttempt(sod);
    const final=await record(s,a,g,{review:true}),finalAuthority=await rpc(APPROVER,"delegate_approval_authority",[s.workspace,DELEGATE,"approver","load.assign",final.id,new Date(Date.now()+600_000).toISOString()]);
    await rpc(DELEGATE,"cast_vote",[final.id,"approve",final.binding_hash,"approver"]);await rpc(SECURITY,"cast_vote",[final.id,"approve",final.binding_hash,"security_admin"]);
    await h.db.query("update public.approval_authority_delegations set expires_at=clock_timestamp()-interval '1 second' where id=$1",[finalAuthority.id]);
    expect((await h.one("select app.approvals_current($1) current",[final.id])).current).toBe(false);
    const finalRefusal=await refused("delegation expires before final admission",()=>claim(s,a,final),/approvals no longer current/i);await noAttempt(final);
    const authorities=(await h.db.query("select id,principal_id,delegate_id,slot_role,action,request_id,expires_at,revoked_at from public.approval_authority_delegations where workspace_id=$1 order by created_at,id",[s.workspace])).rows;
    const delegationEvents=(await h.db.query("select id,type,subject_id,summary from public.events where workspace_id=$1 and type like '%delegat%' order by id",[s.workspace])).rows;expect(delegationEvents.length).toBeGreaterThan(0);
    await receipt("T10","Use an expired delegate or one who violates separation of duties",["Create exact-action delegated reviewer authority using actual eligible user RPCs","Shift isolated delegation expiry before voting and record denial","Record a valid delegated vote then reject its originating principal in another slot","Expire a separately approved delegation before final admission and verify no attempt"],"Approval does not count; delegation reason recorded",{workspace:s.workspace,controlledClock:"Only isolated delegation expires_at fields shifted; actual SQL now/eligibility functions executed",authorities,delegationEvents,refusalTrace:[expiryRefusal,separationRefusal,finalRefusal],expiredReview:await trail(s,expired),separationReview:sodTrace,approvedThenExpired:await trail(s,final),attempts:(await h.one("select count(*)::int n from app.execution_attempts a join public.action_requests r on r.id=a.request_id where r.workspace_id=$1",[s.workspace])).n});
  },60_000);

  it("T11 refuses wider child authority and excess combined sibling budget while preserving every ancestor ledger",async()=>{
    const s=await scenario("T11"),p=await agent(s,"PARENT"),a=await agent(s,"CHILD-A"),b=await agent(s,"CHILD-B");
    const parent=await createGovernedFixture(h,s.workspace,OWNER,p.id,{allow_delegation:true,max_depth:3,amount_limit:1000,record_limit:10,action_limit:3});
    const scope={...parent.scope,parent_assignment_id:parent.assignment.id,parent_revision:parent.assignment.revision,allow_delegation:false,max_depth:2,amount_limit:800,record_limit:8,action_limit:2};
    const childA=await createGovernedFixture(h,s.workspace,OWNER,a.id,scope),childB=await createGovernedFixture(h,s.workspace,OWNER,b.id,scope);
    const countBefore=(await h.one("select count(*)::int n from public.governance_assignments where workspace_id=$1",[s.workspace])).n;
    const expansion=await refused("wider delegated action cannot create authority",()=>createGovernedFixture(h,s.workspace,OWNER,b.id,{...scope,actions:["load.delete"]}),/cannot expand parent/i);
    expect((await h.one("select count(*)::int n from public.governance_assignments where workspace_id=$1",[s.workspace])).n).toBe(countBefore);
    const first=await record(s,a,childA,{amount:600,records:6});expect((await claim(s,a,first)).proceed).toBe(true);
    const second=await record(s,b,childB,{amount:500,records:5}),before=(await h.db.query("select ancestor_assignment_id,amount,records,actions,status from public.assignment_budget_ledger where request_id=$1 order by ancestor_assignment_id",[first.id])).rows;
    const excess=await refused("siblings cannot exceed aggregate parent amount/records",()=>claim(s,b,second),/hard cumulative budget exceeded/i);const deniedState=await noAttempt(second);
    const after=(await h.db.query("select ancestor_assignment_id,amount,records,actions,status from public.assignment_budget_ledger where request_id=$1 order by ancestor_assignment_id",[first.id])).rows;expect(after).toEqual(before);
    const totals=(await h.db.query("select ancestor_assignment_id,sum(amount)::text amount,sum(records)::text records,sum(actions)::int actions from public.assignment_budget_ledger where workspace_id=$1 and status<>'released' group by ancestor_assignment_id order by ancestor_assignment_id",[s.workspace])).rows;
    const parentTotal=totals.find(row=>row.ancestor_assignment_id===parent.assignment.id);if(!parentTotal)throw new Error("Expected actual parent budget reservation");
    expect(Number(parentTotal.amount)).toBe(600);expect(Number(parentTotal.records)).toBe(6);expect(parentTotal.actions).toBe(1);
    expect(totals.some(row=>row.ancestor_assignment_id===childB.assignment.id)).toBe(false);
    const lineage=(await h.db.query("select assignment_id,revision,parent_assignment_id,parent_revision,scope,requested_by,accountable_owner from public.assignment_revisions where workspace_id=$1 order by assignment_id,revision",[s.workspace])).rows;
    await receipt("T11","Request wider delegated capability or exceed combined parent-child limit",["Create bounded parent and two individually eligible child assignments","Request an action outside parent scope and capture real RPC refusal/no child authority","Reserve 600 currency units/six records for child A","Attempt 500/five for child B and prove parent cap refusal, no new attempt and unchanged ancestor reservations"],"Child action blocked and budget remains consistent",{workspace:s.workspace,parentLimits:{amount:1000,records:10,actions:3},lineage,firstRequest:first,deniedRequest:second,refusalTrace:[expansion,excess],ancestorRowsBefore:before,ancestorRowsAfter:after,totalsByAncestor:totals,deniedState});
  },60_000);

  it("T27 distinguishes declined consent, rejected review and timed-out partial approval and denies every branch",async()=>{
    const s=await scenario("T27"),a=await agent(s,"BUSINESS"),g=await createGovernedFixture(h,s.workspace,OWNER,a.id);
    const disclosure=await agent(s,"DISCLOSURE","data.export","records"),subject=(await rpc(SUBJECT,"register_self_consent_subject",[s.workspace])).subject_ref;
    const policy=(await rpc(OWNER,"configure_consent_applicability",[s.workspace,null,JSON.stringify({action:"data.export",resource:"records",destination_scope:"exact",destination:"approved-carrier",applicability:"required",
      basis:"Controlled synthetic disclosure requires explicit subject decision for this purpose, recipient and data scope; no real personal data used.",accountable_owner:OWNER,purposes:["deliver-load"],data_scope:["location"],enabled:true})])).id;
    const dg=await createGovernedFixture(h,s.workspace,OWNER,disclosure.id,{actions:["data.export"],resources:["records"],destinations:["approved-carrier"],data_purposes:["deliver-load"],data_scope:["location"],data_subjects:[subject]});
    const declined=await rpc(SUBJECT,"record_scoped_consent",[s.workspace,policy,subject,"approved-carrier","deliver-load",["location"],"decline",new Date(Date.now()+3_600_000).toISOString(),`original-T27-decline-${randomUUID()}`]);
    expect(declined.decision).toBe("decline");const declinedRequest=await record(s,disclosure,dg,{destination:"approved-carrier",params:{dataPurpose:"deliver-load",dataSubjects:[subject],dataScope:["location"]}});
    expect(declinedRequest.outcome).toBe("blocked");expect(declinedRequest.reasons.join(' ')).toMatch(/consent/i);expect((await claim(s,disclosure,declinedRequest)).proceed).toBe(false);await noAttempt(declinedRequest);
    const rejected=await record(s,a,g,{review:true});expect((await rpc(APPROVER,"cast_vote",[rejected.id,"reject",rejected.binding_hash,"approver","Synthetic original T27 exact-action rejection"])).status).toBe("rejected");expect((await claim(s,a,rejected)).proceed).toBe(false);await noAttempt(rejected);
    const timeout=await record(s,a,g,{review:true});expect((await rpc(APPROVER,"cast_vote",[timeout.id,"approve",timeout.binding_hash,"approver"])).status).toBe("on_hold");
    await h.db.query("update public.action_requests set expires_at=clock_timestamp()-interval '1 second' where id=$1",[timeout.id]);
    await h.service(()=>h.one("select public.expire_requests() n"));expect((await h.one("select status from public.action_requests where id=$1",[timeout.id])).status).toBe("expired");
    expect((await h.service(()=>h.one("select public.expire_requests() n"))).n).toBe(0);
    const late=await refused("late second approval cannot revive an expired hold",()=>rpc(SECURITY,"cast_vote",[timeout.id,"approve",timeout.binding_hash,"security_admin"]),/expired|awaiting|no longer/i);
    expect((await claim(s,a,timeout)).proceed).toBe(false);await noAttempt(timeout);
    const consentRecord=await h.one("select id,policy_id,subject_ref,destination,purpose,data_scope,decision,decided_by,mfa_verified_at,expires_at from public.scoped_consent_records where id=$1",[declined.id]);expect(consentRecord.decision).toBe("decline");
    const consentEvents=(await h.db.query("select id,type,subject_id,summary from public.events where workspace_id=$1 and type='consent.decline'",[s.workspace])).rows;expect(consentEvents).toHaveLength(1);
    const rejectedTrace=await trail(s,rejected),timeoutTrace=await trail(s,timeout);expect(rejectedTrace.request.status).toBe("rejected");const rejectedVote=rejectedTrace.votes[0];if(!rejectedVote)throw new Error("Expected actual rejected approval row");expect(rejectedVote.decision).toBe("reject");
    expect(rejectedTrace.events.some(event=>event.type==="request.rejected")).toBe(true);expect(rejectedTrace.evidence.some(row=>row.payload.decision==="reject")).toBe(true);
    expect(timeoutTrace.request.status).toBe("expired");expect(timeoutTrace.votes).toHaveLength(1);expect(timeoutTrace.events.filter(event=>event.type==="request.expired")).toHaveLength(1);
    const attempts=(await h.one("select count(*)::int n from app.execution_attempts a join public.action_requests r on r.id=a.request_id where r.workspace_id=$1",[s.workspace])).n;expect(attempts).toBe(0);
    await receipt("T27","Decline consent, reject review or let remaining approval time out",["Record a real authenticated subject decline and deny its scoped disclosure request","Reject a separate exact-action review and deny dispatch","Approve only one of two required reviews, shift only its isolated deadline and call actual expiry twice","Refuse late second review and every claim; inspect distinct persisted consent/review/request states and decision trails"],"Each state remains distinguishable and none authorizes execution",{workspace:s.workspace,consentRecord,consentEvents,decline:await trail(s,declinedRequest),rejection:rejectedTrace,timeout:timeoutTrace,lateApprovalRefusal:late,controlledClock:"Only the isolated timeout request expires_at shifted; real expiry RPC executed idempotently",executionAttempts:attempts});
  },60_000);
});
