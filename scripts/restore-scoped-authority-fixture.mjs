// Controlled synthetic diagnostic state for the physical backup rehearsal.
// These incomplete proposal/validation rows are not human acceptance or proof.
import assert from "node:assert/strict";
import {randomUUID} from 'node:crypto';
import {seedRestoreExecutionClaims,assertRestoreExecutionAmbiguity} from './restore-execution-claim-fixture.mjs';
const until=()=>new Date(Date.now()+3600000).toISOString();
export async function seedRestoreScopedAuthority(h,{workspaceId,ownerId,recipientId,connectionId,agentId}){
 const execution=await seedRestoreExecutionClaims(h,{workspaceId,ownerId,connectionId,agentId});
 const user=async(fn,args)=>(await h.as(ownerId,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args),{aal2:true})).r;
 await h.db.query("update auth.users set email=case when id=$1 then 'restore-owner@example.invalid' else 'restore-recipient@example.invalid' end,email_confirmed_at=clock_timestamp() where id in($1,$2)",[ownerId,recipientId]);
 const profile={organization_name:'Synthetic restoration',domain:'restore.example.invalid',objectives:['Controlled local recovery'],security_requirements:['Current scoped authority'],applications:[],terms_version:'service-evaluation-v1',terms_accepted:true};
 const revision=(await h.one('select revision from public.tenant_onboarding where workspace_id=$1',[workspaceId])).revision;
 await user('save_onboarding_profile',[workspaceId,revision,JSON.stringify(profile)]);
 await user('issue_onboarding_domain_challenge',[workspaceId]);
 const invitation=await user('invite_onboarding_administrator',[workspaceId,'restore-recipient@example.invalid','auditor']);
 await h.db.query('update public.connections set can_confirm=true where id=$1',[connectionId]);
 await user('configure_connector_installation',[workspaceId,connectionId,'iway','RESTORE_FIXTURE','restore-tenant','{decisions:write,outcomes:write,discovery:write}',until(),300,'{}']);
 await user('request_connector_conformance',[workspaceId,connectionId,'controlled_local']);
 const evidenceId=(await h.one("select id from public.evidence where workspace_id=$1 and source='Synthetic restoration rehearsal' order by id limit 1",[workspaceId])).id;
 await user('configure_workforce_controls',[workspaceId,JSON.stringify({provider_enabled:true,provider_id:'fixture-provider',model_id:'fixture-model',max_tokens_per_call:4096,max_cost_micros_per_call:100,daily_token_budget:16384,daily_cost_budget_micros:400,timeout_ms:1000}),until()]);
 const task=await user('request_workforce_task',[workspaceId,'RISK',[evidenceId],'restore-ambiguous-provider-task',null]);
 await user('configure_security_response',[workspaceId,true,'high',until()]);await user('configure_security_advisory',[workspaceId,true,until()]);await user('configure_customer_success',[workspaceId,true,until()]);
 const facts=(await h.one('select app.onboarding_facts($1) facts',[workspaceId])).facts;
 const proposal=(await h.one("insert into public.onboarding_activation_proposals(workspace_id,target,binding_hash,facts,created_by,expires_at) values($1,'monitoring',$2,$3,$4,$5) returning id",[workspaceId,'a'.repeat(64),JSON.stringify(facts),ownerId,until()])).id;
 const activation=(await h.one("insert into public.onboarding_activations(workspace_id,proposal_id,target,environment,reviewed_binding_hash,summary) values($1,$2,'monitoring','monitor_only',$3,$4) returning id",[workspaceId,proposal,'a'.repeat(64),JSON.stringify({scope_hash:facts.scope_hash,synthetic_fixture:true,authority:'none'})])).id;
 const credential=(await h.one('select id from public.agent_credentials where workspace_id=$1 and agent_id=$2 and revoked_at is null order by created_at desc limit 1',[workspaceId,agentId])).id;
 const recovery=(await h.one("insert into public.agent_recovery_proposals(workspace_id,agent_id,credential_id,remediation_ids,scope,scope_hash,initial_epoch,created_by,expires_at) values($1,$2,$3,$4,'{}',$5,1,$6,$7) returning id",[workspaceId,agentId,credential,[evidenceId],'b'.repeat(64),ownerId,until()])).id;
 const validation=(await h.one("insert into app.agent_remediation_validations(workspace_id,agent_id,credential_id,revision,request,authorized_by,authorized_until) select $1,$2,$3,security_revision,'{}',$4,$5 from public.agents where id=$2 returning id",[workspaceId,agentId,credential,ownerId,until()])).id;
 await h.one("select app.wf_start($1,'agent_recovery','agent_recovery_proposal',$2,'Synthetic pending recovery',$3,jsonb_build_array(jsonb_build_object('key','recover','due_at',clock_timestamp())))",[workspaceId,recovery,JSON.stringify({proposal_id:recovery})]);
 await h.one("select app.wf_start($1,'agent_remediation_validation','remediation_validation',$2,'Synthetic pending validation',$3,jsonb_build_array(jsonb_build_object('key','validate','due_at',clock_timestamp())))",[workspaceId,validation,JSON.stringify({validation_id:validation})]);
 // Use the actual scoped configuration/leased receipt RPCs to install a finite
 // optional M365 permission grant. The provider snapshot is synthetic; no Graph
 // transport, external identities, human acceptance or business effect is claimed.
 await h.db.query("insert into auth.mfa_factors(user_id,status) select $1,'verified' where not exists(select 1 from auth.mfa_factors where user_id=$1 and status='verified')",[ownerId]);
 const microsoftConnection=(await user('admin_save_connection',[workspaceId,null,JSON.stringify({name:'Synthetic restore Microsoft source',kind:'api_gateway',can_discover:true,can_enforce:false,can_confirm:false})])).id;
 const microsoftPrincipal=randomUUID();
 const microsoftConfigured=await user('configure_connector_installation',[workspaceId,microsoftConnection,'microsoft365','RESTORE_M365_READER',workspaceId,['Application.Read.All','Organization.Read.All','Directory.Read.All'],until(),300,[]]);
 const microsoftInitialClaims=(await h.service(()=>h.db.query('select * from public.claim_workflow_steps(50)'))).rows;
 let microsoftInitial;
 for(const row of microsoftInitialClaims.filter(row=>row.definition_key==='connector_sync')){
  const run=await h.one("select context->>'connection_id' connection from public.workflow_runs where id=$1",[row.run_id]);
  if(run.connection===microsoftConnection)microsoftInitial=row;
 }
 assert.ok(microsoftInitial,'actual M365 initial observation lease required');
 const microsoftSnapshot={status:'observed',observedAt:new Date().toISOString(),provider:'microsoft365',providerTenant:workspaceId,grantedScopes:['Application.Read.All','Organization.Read.All','Directory.Read.All'],candidates:[{externalId:microsoftPrincipal,name:'Synthetic restore workload',kind:'workload_candidate',declaredPermissions:[],enabled:true}],complete:true,mode:'monitor_only',providerRevocation:'unverified'};
 const microsoftReceipt=(await h.service(()=>h.one('select public.complete_connector_sync($1,$2,$3) r',[microsoftInitial.step_id,microsoftInitial.lease_token,JSON.stringify(microsoftSnapshot)]))).r;
 assert.equal(microsoftReceipt.completed,true);
 const microsoftPermission=await user('configure_microsoft365_permission_inventory',[workspaceId,microsoftConnection,microsoftConfigured.revision,[microsoftPrincipal],true,new Date(Date.now()+1800000).toISOString()]);
 assert.equal(microsoftPermission.permission_authorized_by,ownerId);
 const liveClaims=[...execution.otherClaims,...microsoftInitialClaims.filter(row=>row.step_id!==microsoftInitial.step_id),...(await h.service(()=>h.db.query('select * from public.claim_workflow_steps(50)'))).rows];
 let microsoftClaim;
 for(const row of liveClaims.filter(row=>row.definition_key==='connector_sync'&&row.run_id!==microsoftInitial.run_id)){
  const run=await h.one("select context->>'connection_id' connection from public.workflow_runs where id=$1",[row.run_id]);
  if(run.connection===microsoftConnection)microsoftClaim=row;
 }
 assert.ok(microsoftClaim,'actual optional M365 permission observation lease required');
 const call=liveClaims.find(row=>row.run_id===task.run_id);assert.ok(call,'actual leased workforce task is required');
 const reservation=(await h.service(()=>h.one('select public.reserve_workforce_provider_call($1,$2,$3,$4,$5,$6) r',[call.step_id,call.lease_token,'fixture-provider','fixture-model','fixture-v1','controlled_fixture']))).r;
 assert.equal(reservation.dispatch,true);
 // Deliberately incomplete provider-review/dispatch diagnostics, never actual
 // Google calls or human approval. Quarantine must fence both kinds while
 // retaining an already issued write intent and immutable observation history.
 const providerReview=(await h.one("insert into public.connector_provider_actions(workspace_id,connection_id,provider,external_id,user_key,client_id,write_credential_ref,scope,scope_hash,created_by,expires_at) values($1,$2,'google_workspace','restore-user:review-client','restore-user','review-client','RESTORE_GOOGLE_WRITER','{\"diagnostic_fixture\":true}',$3,$4,$5) returning id",[workspaceId,connectionId,'d'.repeat(64),ownerId,until()])).id;
 const providerDispatched=(await h.one("insert into public.connector_provider_actions(workspace_id,connection_id,provider,external_id,user_key,client_id,write_credential_ref,scope,scope_hash,state,created_by,expires_at,write_intent_at,write_permit) values($1,$2,'google_workspace','restore-user:dispatched-client','restore-user','dispatched-client','RESTORE_GOOGLE_WRITER','{\"diagnostic_fixture\":true}',$3,'dispatching',$4,$5,clock_timestamp(),gen_random_uuid()) returning id",[workspaceId,connectionId,'e'.repeat(64),ownerId,until()])).id;
 await h.db.query("insert into public.connector_provider_action_votes(action_id,workspace_id,user_id,slot,scope_hash,mfa_at) values($1,$2,$3,'owner',$4,clock_timestamp())",[providerReview,workspaceId,ownerId,'d'.repeat(64)]);
 await h.db.query("insert into public.connector_provider_action_receipts(workspace_id,action_id,run_id,result,result_digest,authority_current) values($1,$2,$3,'{\"diagnostic_fixture\":true,\"transport_invoked\":false,\"outcome\":\"uncertain\"}',$4,false)",[workspaceId,providerDispatched,task.run_id,'f'.repeat(64)]);
 const providerActionHistory=await h.one("select (select jsonb_agg(to_jsonb(v) order by user_id) from public.connector_provider_action_votes v where action_id=$1) votes,(select jsonb_agg(to_jsonb(r) order by id) from public.connector_provider_action_receipts r where action_id=$2) receipts,(select jsonb_build_object('write_intent_at',write_intent_at,'write_permit',write_permit) from public.connector_provider_actions where id=$2) intent",[providerReview,providerDispatched]);
 const history=(await h.one('select (select to_jsonb(p) from public.onboarding_activation_proposals p where id=$1) proposal,(select to_jsonb(a) from public.onboarding_activations a where id=$2) activation',[proposal,activation]));
 return {workspaceId,recipientId,connectionId,agentId,proposal,activation,validation,recovery,history,liveClaims,providerCall:reservation.call_id,providerReview,providerDispatched,providerActionHistory,microsoftConnection,microsoftRevision:microsoftPermission.revision,microsoftClaim,microsoftReceiptId:microsoftReceipt.receipt_id,microsoftSnapshot,invitationToken:invitation.invitation_token,execution};
}

export async function assertRestoredScopedQuarantine(client,fixture){
 const one=async(sql,args)=>(await client.query(sql,args)).rows[0];
 const {workspaceId}=fixture;
 const provider=await one('select status,usage,max_tokens,max_cost_micros from app.workforce_provider_calls where id=$1',[fixture.providerCall]);
 assert.equal(provider.status,'uncertain');assert.equal(provider.usage,null);assert.equal(provider.max_tokens,4096);assert.equal(Number(provider.max_cost_micros),100);
 for(const [table,condition] of [['app.onboarding_invitations','revoked_at is null'],['app.onboarding_domain_challenges','superseded_at is null and authorized_until>clock_timestamp()'],['public.workforce_controls','provider_enabled or automatic_handoffs'],['public.customer_success_controls','enabled'],['public.connector_installations','enabled'],['app.connector_conformance_requests','authority_until>clock_timestamp()'],['app.agent_remediation_validations','authorized_until>clock_timestamp()'],['public.agent_recovery_proposals',"state in('review','pending_ack') and expires_at>clock_timestamp()"]]){
  assert.equal((await one(`select count(*)::int n from ${table} where workspace_id=$1 and(${condition})`,[workspaceId])).n,0,table+' old scoped authority remains');
 }
 const history=await one('select (select to_jsonb(p) from public.onboarding_activation_proposals p where id=$1) proposal,(select to_jsonb(a) from public.onboarding_activations a where id=$2) activation',[fixture.proposal,fixture.activation]);
 assert.deepEqual(history,fixture.history);
 const providerReview=await one('select state,expires_at<=clock_timestamp() expired from public.connector_provider_actions where id=$1',[fixture.providerReview]);
 const providerDispatched=await one('select state,expires_at<=clock_timestamp() expired from public.connector_provider_actions where id=$1',[fixture.providerDispatched]);
 assert.deepEqual(providerReview,{state:'expired',expired:true});assert.deepEqual(providerDispatched,{state:'uncertain',expired:true});
 const providerActionHistory=await one("select (select jsonb_agg(to_jsonb(v) order by user_id) from public.connector_provider_action_votes v where action_id=$1) votes,(select jsonb_agg(to_jsonb(r) order by id) from public.connector_provider_action_receipts r where action_id=$2) receipts,(select jsonb_build_object('write_intent_at',write_intent_at,'write_permit',write_permit) from public.connector_provider_actions where id=$2) intent",[fixture.providerReview,fixture.providerDispatched]);
 assert.deepEqual(providerActionHistory,fixture.providerActionHistory);
 const microsoft=await one('select enabled,revision,permission_inventory,permission_authorized_by,permission_authorized_at from public.connector_installations where connection_id=$1',[fixture.microsoftConnection]);
 assert.equal(microsoft.enabled,false);assert.ok(Number(microsoft.revision)>Number(fixture.microsoftRevision));assert.equal(microsoft.permission_inventory,null);assert.equal(microsoft.permission_authorized_by,null);assert.equal(microsoft.permission_authorized_at,null);
 assert.deepEqual((await one('select snapshot from public.connector_sync_receipts where id=$1',[fixture.microsoftReceiptId])).snapshot,fixture.microsoftSnapshot);
 await client.query('set role service_role');
 try{
  assert.deepEqual((await one('select public.connector_sync_context($1,$2) r',[fixture.microsoftClaim.step_id,fixture.microsoftClaim.lease_token])).r,{fenced:true});
  for(const claim of fixture.liveClaims)assert.equal((await one("select public.complete_workflow_step($1,$2,'done','{}',null) acknowledged",[claim.step_id,claim.lease_token])).acknowledged,false,'archived unconsumed lease remained usable');
  assert.equal((await client.query('select * from public.claim_workflow_steps(50)')).rows.length,0);
  await assert.rejects(client.query('select app.quarantine_restored_database(current_database(),$1,$2)',['c'.repeat(64),'No service-role restore authority']),/permission denied/);
 }finally{await client.query('reset role');}
 await client.query('set role authenticated');
 try{
  await client.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:fixture.recipientId,role:'authenticated',aal:'aal2',amr:[{method:'totp',timestamp:Math.floor(Date.now()/1000)-30}]})]);
  await assert.rejects(client.query('select public.accept_onboarding_invitation($1)',[fixture.invitationToken]),/invitation unavailable/);
  await assert.rejects(client.query('select app.quarantine_restored_database(current_database(),$1,$2)',['c'.repeat(64),'No authenticated restore authority']),/permission denied/);
 }finally{await client.query("reset role;select set_config('request.jwt.claims','',false)");}
 assert.equal((await one("select app.has_entitlement($1,'mandatory_protection') protection,app.has_entitlement($1,'data_export') export",[workspaceId])).protection,true);
 const executionAmbiguity=await assertRestoreExecutionAmbiguity(client,fixture.execution);
 return {scopedGrantFamiliesInvalidated:9,archivedUnconsumedLeasesDenied:fixture.liveClaims.length,oldInvitationDenied:true,ownerOnlyInvocation:true,executionAmbiguity,
  providerRevocation:{pendingReviewExpired:true,issuedWriteIntentRetainedUncertain:true,immutableVotesAndObservationHistoryPreserved:true,transportInvoked:false,scope:'Incomplete restoration diagnostic fixtures only; no actual provider or human acceptance proof'},
  microsoftPermissionInventory:{optionalGrantCleared:true,archivedLeaseDenied:true,immutableSyntheticObservationPreserved:true,providerTransportInvoked:false},
  immutableProposalActivationHistoryPreserved:true,unresolvedProviderBudget:{status:'uncertain',heldTokens:4096,heldCostMicros:100,transportInvoked:false},automaticResume:false};
}
