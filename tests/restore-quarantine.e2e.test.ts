import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {seedRestoreExecutionClaims,assertRestoreExecutionAmbiguity} from '../scripts/restore-execution-claim-fixture.mjs';
const OWNER='98560000-0000-4000-8000-000000000001',RECIPIENT='98560000-0000-4000-8000-000000000002';
let h:Awaited<ReturnType<typeof createDb>>,workspace:string,connection:string,agent:string,credential:string,database:string,invitation:string,proposal:string,activation:string;
let oldClaims:Record<string,unknown>[]=[],providerCall:string,providerRun:string;const nowPlus=()=>new Date(Date.now()+3600000).toISOString();
const user=async(fn:string,args:unknown[],actor=OWNER)=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args),{aal2:true})).r;
const service=async(fn:string,args:unknown[])=>h.service(async()=>fn==='claim_workflow_steps'?(await h.db.query('select * from public.claim_workflow_steps($1)',args)).rows:(await h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args)).r);
const history=async()=>({activation:await h.one('select to_jsonb(a) row from public.onboarding_activations a where id=$1',[activation]),proposal:await h.one('select to_jsonb(p) row from public.onboarding_activation_proposals p where id=$1',[proposal]),evidence:(await h.db.query('select id,content_hash,payload from public.evidence where workspace_id=$1 order by id',[workspace])).rows});
let before:Awaited<ReturnType<typeof history>>;
let execution:Awaited<ReturnType<typeof seedRestoreExecutionClaims>>;
beforeAll(async()=>{
 h=await createDb();database=(await h.one('select current_database() name')).name;
 await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'restore-owner@example.invalid',clock_timestamp()),($2,'restore-recipient@example.invalid',clock_timestamp())",[OWNER,RECIPIENT]);
 workspace=await user('create_workspace',['restore-quarantine-fixture','Synthetic restore authority']);
 const profile={organization_name:'Synthetic restore authority',domain:'restore.example.invalid',objectives:['Controlled local recovery'],security_requirements:['Current scoped authority'],applications:[],terms_version:'service-evaluation-v1',terms_accepted:true};
 await user('save_onboarding_profile',[workspace,1,JSON.stringify(profile)]);await user('issue_onboarding_domain_challenge',[workspace]);
 invitation=(await user('invite_onboarding_administrator',[workspace,'restore-recipient@example.invalid','auditor'])).invitation_token;
 connection=(await user('admin_save_connection',[workspace,null,JSON.stringify({name:'Controlled restore boundary',kind:'api_gateway',can_discover:true,can_enforce:true,can_confirm:true})])).id;
 agent=(await user('admin_save_agent',[workspace,null,JSON.stringify({stable_id:'RESTORE-BOUND',name:'Controlled restore agent',owner:'Synthetic test owner',runtime_binding:'synthetic-restore/v1',connection_id:connection})])).id;
 credential=(await h.one("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','restore-fixture-fingerprint',array['load.assign'],$3) returning id",[workspace,agent,nowPlus()])).id;
 execution=await seedRestoreExecutionClaims(h,{workspaceId:workspace,ownerId:OWNER,connectionId:connection,agentId:agent});
 await user('configure_connector_installation',[workspace,connection,'iway','RESTORE_FIXTURE','restore-tenant','{decisions:write,outcomes:write,discovery:write}',nowPlus(),300,'{}']);
 await user('request_connector_conformance',[workspace,connection,'controlled_local']);
 const evidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Synthetic archived source','Restore-quarantine fixture','reported','{\"synthetic\":true}') returning id",[workspace])).id;
 await user('configure_workforce_controls',[workspace,JSON.stringify({provider_enabled:true,provider_id:'fixture-provider',model_id:'fixture-model',max_tokens_per_call:4096,max_cost_micros_per_call:100,daily_token_budget:16384,daily_cost_budget_micros:400,timeout_ms:1000}),nowPlus()]);
 const task=await user('request_workforce_task',[workspace,'RISK',[evidence],'restore-provider-task',null]);providerRun=task.run_id;
 await user('configure_security_response',[workspace,true,'high',nowPlus()]);await user('configure_security_advisory',[workspace,true,nowPlus()]);await user('configure_customer_success',[workspace,true,nowPlus()]);
 // Diagnostic fixture history is deliberately incomplete and is never treated
 // as human acceptance or genuine recovery/conformance qualification.
 const facts=(await h.one('select app.onboarding_facts($1) facts',[workspace])).facts;
 proposal=(await h.one("insert into public.onboarding_activation_proposals(workspace_id,target,binding_hash,facts,created_by,expires_at) values($1,'monitoring',$2,$3,$4,$5) returning id",[workspace,'a'.repeat(64),JSON.stringify(facts),OWNER,nowPlus()])).id;
 activation=(await h.one("insert into public.onboarding_activations(workspace_id,proposal_id,target,environment,reviewed_binding_hash,summary) values($1,$2,'monitoring','monitor_only',$3,$4) returning id",[workspace,proposal,'a'.repeat(64),JSON.stringify({scope_hash:facts.scope_hash,synthetic_fixture:true,authority:'none'})])).id;
 const recovery=(await h.one("insert into public.agent_recovery_proposals(workspace_id,agent_id,credential_id,remediation_ids,scope,scope_hash,initial_epoch,created_by,expires_at) values($1,$2,$3,$4,'{}',$5,1,$6,$7) returning id",[workspace,agent,credential,[evidence],'b'.repeat(64),OWNER,nowPlus()])).id;
 const validation=(await h.one("insert into app.agent_remediation_validations(workspace_id,agent_id,credential_id,revision,request,authorized_by,authorized_until) values($1,$2,$3,1,'{}',$4,$5) returning id",[workspace,agent,credential,OWNER,nowPlus()])).id;
 await h.one("select app.wf_start($1,'agent_recovery','agent_recovery_proposal',$2,'Synthetic pending recovery',$3,jsonb_build_array(jsonb_build_object('key','recover','due_at',clock_timestamp())))",[workspace,recovery,JSON.stringify({proposal_id:recovery})]);
 await h.one("select app.wf_start($1,'agent_remediation_validation','remediation_validation',$2,'Synthetic pending validation',$3,jsonb_build_array(jsonb_build_object('key','validate','due_at',clock_timestamp())))",[workspace,validation,JSON.stringify({validation_id:validation})]);
 oldClaims=[...execution.otherClaims,...(await h.service(()=>h.db.query('select * from public.claim_workflow_steps(50)'))).rows];
 const call=oldClaims.find(row=>row.run_id===providerRun)!;expect(call).toBeDefined();
 const reserved=await service('reserve_workforce_provider_call',[call.step_id,call.lease_token,'fixture-provider','fixture-model','fixture-v1','controlled_fixture']);expect(reserved.dispatch).toBe(true);providerCall=reserved.call_id;
 before=await history();
},60000);
afterAll(async()=>{await h?.db.close();});
describe('owner-only atomic restored-database quarantine; diagnostic scoped-grant fixtures',()=>{
 it('refuses public/service invocation and explicit target mismatch without changing authority',async()=>{
  await expect(h.as(OWNER,()=>h.one('select app.quarantine_restored_database($1,$2,$3)',[database,'c'.repeat(64),'Synthetic restored database review']))).rejects.toThrow(/permission denied/);
  await expect(h.service(()=>h.one('select app.quarantine_restored_database($1,$2,$3)',[database,'c'.repeat(64),'Synthetic restored database review']))).rejects.toThrow(/permission denied/);
  await expect(h.one('select app.quarantine_restored_database($1,$2,$3)',[database+'-wrong','c'.repeat(64),'Synthetic restored database review'])).rejects.toThrow(/confirmation mismatch/);
  expect((await h.one('select status from app.workforce_provider_calls where id=$1',[providerCall])).status).toBe('reserved');
 });
 it('invalidates every finite scoped grant atomically and preserves unresolved worst-case provider budget',async()=>{
  const result=(await h.one('select app.quarantine_restored_database($1,$2,$3) r',[database,'c'.repeat(64),'Synthetic restored database review'])).r;
  expect(result.summary).toMatchObject({remaining_active_keys:0,remaining_active_credentials:0,remaining_old_leases:0,remaining_unconsumed_invites:0,remaining_domain_authorizations:0,remaining_provider_controls:0,held_provider_tokens:4096,held_provider_cost_micros:100,automatic_resume:false});
  expect((await h.one('select status,usage from app.workforce_provider_calls where id=$1',[providerCall]))).toEqual({status:'uncertain',usage:null});
  expect((await h.one('select status,enforcement_hold from public.agents where id=$1',[agent]))).toMatchObject({status:'suspended',enforcement_hold:true});
  expect((await h.one('select enabled,last_status from public.connector_installations where connection_id=$1',[connection]))).toMatchObject({enabled:false});
  expect((await h.one('select count(*)::int n from app.connector_conformance_requests where authority_until>clock_timestamp()')).n).toBe(0);
  expect((await h.one('select count(*)::int n from app.agent_remediation_validations where authorized_until>clock_timestamp()')).n).toBe(0);
  expect((await h.one("select count(*)::int n from public.agent_recovery_proposals where state in('review','pending_ack') and expires_at>clock_timestamp()")).n).toBe(0);
  expect((await user('workforce_state',[workspace])).provider_budget.held_cost_micros).toBe(100);
  await expect(h.db.query('delete from app.restore_quarantine_receipts')).rejects.toThrow(/append-only/);
 });
 it('rejects old invitation and every archived live workflow lease without dispatching old work',async()=>{
  await expect(user('accept_onboarding_invitation',[invitation],RECIPIENT)).rejects.toThrow(/invitation unavailable/);
  const contexts:Record<string,string>={domain_control_check:'onboarding_domain_execution_context',specialist_analysis:'specialist_execution_context',connector_conformance:'connector_conformance_context',agent_recovery:'agent_recovery_context',agent_remediation_validation:'agent_remediation_validation_context'};
  let checked=0;for(const claim of oldClaims){const name=contexts[claim.definition_key as string];if(name){expect(await service(name,[claim.step_id,claim.lease_token])).toMatchObject({fenced:true});checked++;}}
  expect(checked).toBeGreaterThanOrEqual(5);expect((await service('claim_workflow_steps',[50]))).toHaveLength(0);
  expect((await user('onboarding_state',[workspace])).current.activation_id).not.toBe(activation);
  expect((await user('connector_conformance_state',[workspace,connection])).qualified).toBe(false);
  expect((await h.one("select app.has_entitlement($1,'mandatory_protection') protection,app.has_entitlement($1,'data_export') export",[workspace]))).toEqual({protection:true,export:true});
 });
 it('keeps a real allocated unconfirmed execution outcome unknown, retains held budgets and preserves prior reported outcomes',async()=>{
  expect(await assertRestoreExecutionAmbiguity(h.db,execution)).toMatchObject({allocatedClaimBefore:{requestStatus:'decided',confirmed:null,protocol:3},afterStatus:'outcome_unknown',unconfirmedAttemptBytesPreserved:true,unclaimedRequest:'voided',existingReportedOutcomeBytesPreserved:true,budgetRowsRetained:2,reservedBudgetAfter:'unknown; never released'});
  const count=(await h.one('select count(*)::int n from app.execution_attempts where request_id in($1,$2)',[execution.pendingId,execution.committedId])).n;
  expect(count).toBe(2);
  await expect(user('set_assignment_run_status',[workspace,execution.before.pending_request.assignment_run_id,'completed','Cannot discard unresolved restored business outcome'])).rejects.toThrow(/reconcile/);
 });
 it('preserves original immutable activation/proposal/evidence bytes and never refunds ambiguous work on a repeated quarantine',async()=>{
  const after=await history();expect(after.activation).toEqual(before.activation);expect(after.proposal).toEqual(before.proposal);
  for(const row of before.evidence)expect(after.evidence.find(value=>value.id===row.id)).toEqual(row);
  const second=(await h.one('select app.quarantine_restored_database($1,$2,$3) r',[database,'c'.repeat(64),'Second attributable isolated restore review'])).r;
  expect(second.summary).toMatchObject({held_provider_tokens:4096,held_provider_cost_micros:100,reserved_provider_calls_held_uncertain:0});
 });
});
