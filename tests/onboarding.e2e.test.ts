import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID, createHash } from "node:crypto";
import { createDb } from "../scripts/db-harness.mjs";
import { matchingDomainProof } from "@/lib/onboarding/domain";
import { domainControlHandler, onboardingWorkflows } from "@/lib/onboarding/workflow";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";
import {AUDIT_SOURCE_KEYS} from "@/lib/audit/package";
const OWNER="83800000-0000-4000-8000-000000000001", SECURITY="83800000-0000-4000-8000-000000000002", OTHER="83800000-0000-4000-8000-000000000003", UNCONFIRMED="83800000-0000-4000-8000-000000000004";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,other:string,connection:string,agent:string,challenge:{record_name:string;record_value:string;id:string};
const user=async(fn:string,args:unknown[],actor=OWNER,mfa=true)=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
async function rpc(fn:string,params:Record<string,unknown>={}) {
 const names=Object.keys(params),values=Object.values(params).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v),expression=`public.${fn}(${names.map((n,i)=>`${n}=>$${i+1}`).join(",")})`;
 try{return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} r`,values)).r),error:null};}catch(e){return{data:null,error:{message:(e as Error).message}};}
}
const service={rpc};
const profile=()=>({organization_name:"Synthetic onboarding fixture",domain:"fixture.example",objectives:["Evaluate scoped workload security"],security_requirements:["Independent human review"],applications:[{connection_id:connection,classification:"critical",assets:["Synthetic loads"],actions:["load.assign"],resources:["loads"]}],terms_version:"service-evaluation-v1",terms_accepted:true});
async function drain(){for(let n=0;n<8;n++){const summary=await runWorkflowSteps(service,{...WORKFLOWS,...onboardingWorkflows,"domain_control_check.verify":domainControlHandler(async(name)=>name===challenge?.record_name?[[challenge.record_value]]:[])},{limit:50,concurrency:1});expect(summary.failed+summary.unrecorded).toBe(0);if(!summary.claimed)return;}throw new Error("Onboarding did not settle");}
type Claim={step_id:string;lease_token:string;definition_key:string;run_id:string;workspace_id:string;step_key:string;attempt:number};
async function claims(){return(await rpc("claim_workflow_steps",{p_limit:50})).data as Claim[];}
async function release(rows:Claim[]){for(const row of rows)await rpc("complete_workflow_step",{p_step:row.step_id,p_lease:row.lease_token,p_result:"retry",p_output:{},p_error:"synthetic_interruption"});}
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'owner@fixture.example',clock_timestamp()),($2,'security@fixture.example',clock_timestamp()),($3,'other@fixture.example',clock_timestamp()),($4,'unconfirmed@fixture.example',null)",[OWNER,SECURITY,OTHER,UNCONFIRMED]);
 await h.db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified'),($2,'verified')",[OWNER,SECURITY]);
 const registered=await user("register_organization_workspace",["83800000-0000-4000-8000-000000000010","onboarding-fixture","Synthetic onboarding fixture"]);ws=registered.workspace_id;
 other=await user("create_workspace",["onboarding-other","Separate tenant"],OTHER);
 connection=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic protected application",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 agent=(await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"ONBOARDING-AGENT",name:"Synthetic workload",owner:"Synthetic operator",runtime_binding:"synthetic/onboarding-v1",connection_id:connection})])).id;
 await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','sha256:onboarding-fixture',array['load.assign'],clock_timestamp()+interval '1 day')",[ws,agent]);
 await h.db.query("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic operator',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day')",[ws,agent]);
 const key=(await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Synthetic telemetry','onboard01','synthetic',array['discovery:write']) returning id",[ws])).id;
 await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,connection,key,JSON.stringify({idempotency_key:"onboarding-source",stable_id:"ONBOARDING-AGENT",name:"Synthetic workload",origin:"internal",owner:"Synthetic operator",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));
},60000);
afterAll(async()=>{await h?.db.close();});
describe("B21–B25 attributable onboarding (synthetic fixture; no external certification)",()=>{
 it("registers a confirmed owner idempotently with an immutable request key",async()=>{
  expect(await user("register_organization_workspace",["83800000-0000-4000-8000-000000000010","onboarding-fixture","Synthetic onboarding fixture"])).toMatchObject({workspace_id:ws,replay:true});
  await expect(user("register_organization_workspace",[randomUUID(),"unconfirmed-org","Unconfirmed"],UNCONFIRMED)).rejects.toThrow(/confirmed/);
  await expect(user("register_organization_workspace",["83800000-0000-4000-8000-000000000010","changed-org","Changed"])).rejects.toThrow(/key|different|conflict/);
  expect((await user("onboarding_state",[ws])).current).toMatchObject({state:"profile_required",hosted_verification:"BLOCKED",t32_acceptance:"UNACCEPTED"});
 });
 it("requires owner fresh MFA and the named confirmed email for a one-use invitation",async()=>{
  await expect(user("invite_onboarding_administrator",[ws,"security@fixture.example","security_admin"],OWNER,false)).rejects.toThrow(/multifactor/);
  await expect(user("invite_onboarding_administrator",[ws,"security@fixture.example","owner"])).rejects.toThrow(/bounded/);
  const invitation=await user("invite_onboarding_administrator",[ws,"security@fixture.example","security_admin"]);
  await expect(user("accept_onboarding_invitation",[invitation.invitation_token],OTHER)).rejects.toThrow(/confirmed account/);
  expect(await user("accept_onboarding_invitation",[invitation.invitation_token],SECURITY)).toMatchObject({workspace_id:ws,role:"security_admin",replay:false});
  expect(await user("accept_onboarding_invitation",[invitation.invitation_token],SECURITY)).toMatchObject({replay:true});
  const evidence=await h.one("select payload from public.events where workspace_id=$1 and type='onboarding.administrator_invited' limit 1",[ws]);expect(JSON.stringify(evidence)).not.toContain(invitation.invitation_token);
 });
 it("refuses tenant crossing, direct writes, stale revisions and wildcard scope",async()=>{
  await expect(user("onboarding_state",[ws],OTHER)).rejects.toThrow(/staff/);
  expect((await h.as(OTHER,()=>h.db.query("select * from public.tenant_onboarding where workspace_id=$1",[ws]))).rows).toHaveLength(0);
  await expect(h.as(OWNER,()=>h.db.query("update public.tenant_onboarding set state='protection_verified_locally' where workspace_id=$1",[ws]))).rejects.toThrow(/permission/);
  await expect(user("save_onboarding_profile",[ws,1,JSON.stringify({...profile(),applications:[{...profile().applications[0],actions:["*"]}]})])).rejects.toThrow(/bounded explicit/);
  await expect(user("save_onboarding_profile",[ws,1,JSON.stringify({...profile(),untrusted_verified:true})])).rejects.toThrow(/bounded/);
  expect((await user("save_onboarding_profile",[ws,1,JSON.stringify(profile())])).revision).toBe(2);
  await expect(user("save_onboarding_profile",[ws,1,JSON.stringify(profile())])).rejects.toThrow(/revision changed/);
 });
 it("does not promote reachable connections or declarations into domain and protection proof",async()=>{
  await drain();const state=await user("onboarding_state",[ws]);expect(state.current.domain_control).toBe("unverified");expect(state.current.protection_ready).toBe(false);expect(state.current.protection_blockers.join(" ")).toContain("independent_conformance");
  await expect(user("propose_onboarding_activation",[ws,"protection"])).rejects.toThrow(/prerequisites/);
  expect((await h.one("select count(*)::int n from public.onboarding_activations where workspace_id=$1",[ws])).n).toBe(0);
 });
 it("pins DNS proof and rejects incorrect and stale-lease checkpoints",async()=>{
  await expect(user("issue_onboarding_domain_challenge",[ws],OWNER,false)).rejects.toThrow(/multifactor/);
  challenge=await user("issue_onboarding_domain_challenge",[ws]);const hash=createHash("sha256").update(challenge.record_value).digest("hex");
  expect(await matchingDomainProof(challenge.record_name,hash,async()=>[["cg-domain-verification="+"0".repeat(64)]])).toBeNull();
  expect(await matchingDomainProof(challenge.record_name,hash,async()=>[[challenge.record_value.slice(0,30),challenge.record_value.slice(30)]])).toBe(hash);
  await expect(h.as(OWNER,()=>h.one("select public.onboarding_domain_execution_context($1,$2)",[randomUUID(),randomUUID()]))).rejects.toThrow(/permission/);
  const rows=await claims(),domain=rows.find((r)=>r.definition_key==="domain_control_check")!;expect(domain).toBeDefined();
  expect((await rpc("complete_onboarding_domain_check",{p_step:domain.step_id,p_lease:randomUUID(),p_digest:hash})).data).toEqual({fenced:true});
  expect((await rpc("complete_onboarding_domain_check",{p_step:domain.step_id,p_lease:domain.lease_token,p_digest:"0".repeat(64)})).error?.message).toContain("does not match");
  const completed=await domainControlHandler(async()=>[[challenge.record_value]])(service,{stepId:domain.step_id,lease:domain.lease_token,workspaceId:ws,runId:domain.run_id,definitionKey:"domain_control_check",stepKey:"verify",attempt:domain.attempt});expect(completed).toMatchObject({completed:true,output:{rescheduled:true}});
  await release(rows.filter((r)=>r.step_id!==domain.step_id));await h.db.query("update public.workflow_steps set due_at=clock_timestamp() where status='scheduled' and run_id in(select id from public.workflow_runs where definition_key='organization_onboarding')");
  await drain();expect((await user("onboarding_state",[ws])).current).toMatchObject({domain_control:"verified",legal_organization_identity:"unverified",monitoring_ready:true,protection_ready:false});
 });
 it("binds independent current MFA reviewers and automatically records monitoring only",async()=>{
  const proposal=await user("propose_onboarding_activation",[ws,"monitoring"]);
  await expect(user("approve_onboarding_activation",[ws,proposal.id,proposal.binding_hash,"owner"],OWNER,false)).rejects.toThrow(/multifactor/);
  await user("approve_onboarding_activation",[ws,proposal.id,proposal.binding_hash,"owner"]);
  await expect(user("approve_onboarding_activation",[ws,proposal.id,proposal.binding_hash,"security_admin"],OWNER)).rejects.toThrow(/requires one|independent|duplicate/);
  await user("approve_onboarding_activation",[ws,proposal.id,proposal.binding_hash,"security_admin"],SECURITY);
  await drain();const state=await user("onboarding_state",[ws]);expect(state.current).toMatchObject({state:"monitoring_ready",protection_ready:false,t32_acceptance:"UNACCEPTED",hosted_verification:"BLOCKED"});expect(state.initial_audit.status).toBe("pending");
  const activation=await h.one("select * from public.onboarding_activations where proposal_id=$1",[proposal.id]);expect(activation.summary).toMatchObject({authority:"none",audit_redacted:true,audit_distribution:"workspace_only"});
  expect(await user("complete_onboarding_activation",[ws,proposal.id,proposal.binding_hash])).toMatchObject({id:activation.id,replay:true});
  await expect(user("complete_onboarding_activation",[ws,proposal.id,"f".repeat(64)])).rejects.toThrow(/binding mismatch/);
  expect((await h.one("select can_enforce from public.connections where id=$1",[connection])).can_enforce).toBe(true);
 });
 it("leaves absent signing pending and reconciles successful storage after a lost response",async()=>{
  const job=await h.one("select s.id from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id where r.workspace_id=$1 and r.definition_key='onboarding_audit'",[ws]);
  await h.db.query("update public.workflow_steps set due_at=clock_timestamp() where id=$1",[job.id]);const rows=await claims(),audit=rows.find((r)=>r.definition_key==="onboarding_audit")!;expect(audit).toBeDefined();
  const context=(await rpc("onboarding_audit_context",{p_step:audit.step_id,p_lease:audit.lease_token})).data;expect(context).toMatchObject({workspace:{id:ws},authorized_by:OWNER,already_stored:false});
  const collected=await rpc("collect_onboarding_audit",{p_step:audit.step_id,p_lease:audit.lease_token});expect(collected.error).toBeNull();expect(collected.data).toMatchObject({redacted:true,origin:{activation_id:context.activation_id},coverage:{onboarding:{total:1,exported:1,truncated:false}}});
  expect(Object.keys(collected.data.coverage).sort()).toEqual([...AUDIT_SOURCE_KEYS].sort());expect(collected.data).not.toHaveProperty("records");expect(JSON.stringify(collected.data)).not.toContain("Synthetic onboarding fixture");
  await expect(h.as(OWNER,()=>h.one("select public.collect_onboarding_audit($1,$2)",[audit.step_id,audit.lease_token]))).rejects.toThrow(/permission/);
  await expect(h.service(()=>h.db.query("select * from public.tenant_onboarding where workspace_id=$1",[ws]))).rejects.toThrow(/permission/);
  expect((await rpc("complete_onboarding_audit",{p_step:audit.step_id,p_lease:audit.lease_token,p_report:randomUUID()})).error?.message).toMatch(/actual|report|audit/);
  // SQL authorization fixture only: root tests the real signer separately.
  const payload={redacted:true,origin:{kind:"onboarding_activation",activation_id:context.activation_id,proposal_hash:context.proposal_hash}},expiry=new Date(Date.now()+86_400_000).toISOString();
  const storage={p_step:audit.step_id,p_lease:audit.lease_token,p_payload:payload,p_payload_hash:"a".repeat(64),p_signature:"fixture-signature",p_kid:"fixture-kid",p_expires_at:expiry};
  expect((await rpc("store_onboarding_audit_report",{...storage,p_payload:{...payload,origin:{...payload.origin,activation_id:randomUUID()}}})).error?.message).toContain("exact redacted");
  await h.db.query("update auth.mfa_factors set status='unverified' where user_id=$1",[SECURITY]);
  expect((await rpc("store_onboarding_audit_report",storage)).error?.message).toContain("authorization unavailable");
  await h.db.query("update auth.mfa_factors set status='verified' where user_id=$1",[SECURITY]);
  await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1",[audit.step_id]);
  expect((await rpc("store_onboarding_audit_report",storage)).error?.message).toContain("lease required");
  const resumed=(await claims()).find((claim)=>claim.step_id===audit.step_id)!;expect(resumed.lease_token).not.toBe(audit.lease_token);audit.lease_token=resumed.lease_token;storage.p_lease=resumed.lease_token;
  expect((await rpc("store_onboarding_audit_report",storage)).error).toBeNull();
  expect((await rpc("store_onboarding_audit_report",storage)).data).toBe(context.report_id);
  expect((await rpc("store_onboarding_audit_report",{...storage,p_signature:"conflicting-fixture"})).error?.message).toContain("conflicting");
  expect((await rpc("onboarding_audit_context",{p_step:audit.step_id,p_lease:audit.lease_token})).data.already_stored).toBe(true);
  expect((await rpc("complete_onboarding_audit",{p_step:audit.step_id,p_lease:audit.lease_token,p_report:context.report_id})).data).toMatchObject({completed:true});
  expect((await rpc("complete_onboarding_audit",{p_step:audit.step_id,p_lease:audit.lease_token,p_report:context.report_id})).data).toEqual({fenced:true});
  expect((await h.one("select count(*)::int n from public.onboarding_initial_audits where workspace_id=$1",[ws])).n).toBe(1);await release(rows.filter((r)=>r.step_id!==audit.step_id));
 });
 it("invalidates exact reviews after profile drift and never restores removed invitation authority",async()=>{
  const proposal=await user("propose_onboarding_activation",[ws,"monitoring"]);await user("approve_onboarding_activation",[ws,proposal.id,proposal.binding_hash,"owner"]);
  await user("save_onboarding_profile",[ws,2,JSON.stringify({...profile(),objectives:["Changed explicit business scope"]})]);
  await expect(user("approve_onboarding_activation",[ws,proposal.id,proposal.binding_hash,"security_admin"],SECURITY)).rejects.toThrow(/evidence|changed|binding/);
  const invitation=await user("invite_onboarding_administrator",[ws,"other@fixture.example","auditor"]);await user("accept_onboarding_invitation",[invitation.invitation_token],OTHER);
  await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2 and role='auditor'",[ws,OTHER]);
  await expect(user("accept_onboarding_invitation",[invitation.invitation_token],OTHER)).rejects.toThrow(/cannot restore/);
  const next=await user("issue_onboarding_domain_challenge",[ws]);expect(next.id).not.toBe(challenge.id);
  await user("revoke_onboarding_domain_authorization",[ws]);
  const pending=await claims(),domain=pending.find((row)=>row.definition_key==="domain_control_check"&&(row.run_id!==undefined));
  expect(domain).toBeDefined();expect((await rpc("onboarding_domain_execution_context",{p_step:domain!.step_id,p_lease:domain!.lease_token})).data).toMatchObject({completed:true,cancelled:true});
  await release(pending.filter((row)=>row.step_id!==domain?.step_id));
  await user("admin_service_transition",[ws,"suspend",null]);
  await expect(user("issue_onboarding_domain_challenge",[ws])).rejects.toThrow(/optional installation service/);
  expect((await h.one("select can_enforce from public.connections where id=$1",[connection])).can_enforce).toBe(true);
  expect((await user("onboarding_state",[ws])).current.state).toBe("setup_blocked");expect(other).not.toBe(ws);
 });
});
