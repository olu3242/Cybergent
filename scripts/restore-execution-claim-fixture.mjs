// Controlled SQL fixture: actually allocate execution claims and reserve their
// governed budgets. No external business mutation or independent outcome proof.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {bindingHash} from '../sdk/binding.mjs';

export async function seedRestoreExecutionClaims(h,{workspaceId,ownerId,connectionId,agentId}){
 const one=(sql,args)=>h.one(sql,args);
 const user=async(fn,args)=>(await h.as(ownerId,()=>one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args),{aal2:true})).r;
 const service=async(fn,args)=>(await h.service(()=>one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args))).r;
 const connection=await one('select name,kind from public.connections where workspace_id=$1 and id=$2',[workspaceId,connectionId]);
 await user('admin_save_connection',[workspaceId,connectionId,JSON.stringify({name:connection.name,kind:connection.kind,can_discover:true,can_enforce:true,can_confirm:true})]);
 await user('admin_installation_action',[workspaceId,connectionId,'reconnect',null]);
 await h.db.query("update public.agents set identity='verified',operator_verified=true,owner='Synthetic restore operator' where id=$1",[agentId]);
 const agent=await one('select stable_id,runtime_binding from public.agents where id=$1',[agentId]);
 const credential=await one('select fingerprint from public.agent_credentials where workspace_id=$1 and agent_id=$2 and revoked_at is null order by created_at desc limit 1',[workspaceId,agentId]);
 const key=(await one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Controlled restore claim source',$2,'controlled-local-fixture',array['decisions:write','outcomes:write','discovery:write']) returning id",[workspaceId,'rc'+randomBytes(5).toString('hex')])).id;
 const delegation=(await one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic restore operator',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day') returning id",[workspaceId,agentId])).id;
 await user('configure_consent_applicability',[workspaceId,null,JSON.stringify({action:'load.assign',resource:'loads',destination_scope:'any',destination:null,applicability:'inapplicable',basis:'Controlled synthetic restoration records only; no actual personal data or external transfer.',accountable_owner:ownerId,purposes:[],data_scope:[],enabled:true})]);
 await service('ingest_discovery_event',[workspaceId,connectionId,key,JSON.stringify({idempotency_key:'restore-claim-observation-'+randomUUID(),stable_id:agent.stable_id,name:agent.stable_id,origin:'internal',owner:'Synthetic restore operator',permissions:['load.assign'],tools:['load.assign'],confidence:'high',observed_at:new Date().toISOString(),payload:{synthetic:true}})]);
 await service('schedule_security_assessments',[100]);
 const claimed=(await h.service(()=>h.db.query('select * from public.claim_workflow_steps(50)'))).rows;
 for(const claim of claimed.filter(row=>row.definition_key==='security_assessment')){
  const result=await service('wf_security_assess',[claim.step_id,claim.lease_token]);assert.equal(result.completed,true);
 }
 const otherClaims=claimed.filter(row=>row.definition_key!=='security_assessment');
 const deployment=await user('register_governed_deployment',[workspaceId,agentId,'restore-claim-fixture/v1','test',agent.runtime_binding]);
 const scope={objective:'Preserve issued-claim ambiguity across isolated restore',purpose:'Controlled SQL recovery fixture',accountable_owner:ownerId,actions:['load.assign'],resources:['loads'],destinations:[],allow_local:true,data_purposes:[],data_scope:[],data_subjects:[],required_actions:[],expires_at:new Date(Date.now()+3600000).toISOString(),allow_delegation:false,max_depth:1,amount_limit:10000,record_limit:100,action_limit:10};
 const assignment=await user('create_governance_assignment',[workspaceId,agentId,deployment.id,JSON.stringify(scope)]);
 await user('authorize_governance_assignment',[workspaceId,assignment.id,assignment.revision]);
 const run=await user('start_assignment_run',[workspaceId,assignment.id,assignment.revision,'restore-issued-claim-'+randomUUID()]);
 const params={assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id};
 const body={action:'load.assign',resource:'loads',sensitivity:'protected',destination:null,amount:100,recordCount:1,params};
 const binding=await bindingHash(agentId,body);
 const record=async()=>{
  const payload={agent_id:agentId,agent_label:'Controlled restore claim',connection_id:connectionId,credential_fingerprint:credential.fingerprint,authorization_delegation_id:delegation,action:body.action,resource:body.resource,sensitivity:body.sensitivity,destination:null,amount:100,record_count:1,params,binding_hash:binding,idempotency_key:'restore-request-'+randomUUID(),outcome:'allowed',enforcement:'enforced',checks:[],reasons:['Controlled gateway decision fixture; no external execution'],required_approvals:0,approver_roles:[],policy_version:1};
  return (await service('record_gateway_decision',[workspaceId,key,JSON.stringify(payload)])).request;
 };
 const context=()=>service('gateway_context',[workspaceId,connectionId,agent.stable_id,credential.fingerprint]);
 const claim=async request=>service('claim_gateway_resume',[workspaceId,request.ref,key,connectionId,binding,credential.fingerprint,delegation,JSON.stringify(await context())]);
 const pending=await record(),pendingGrant=await claim(pending);assert.equal(pendingGrant.proceed,true);
 const noAttempt=await record();
 const committed=await record(),committedGrant=await claim(committed);assert.equal(committedGrant.proceed,true);
 const admitted=await service('admit_gateway_execution',[workspaceId,committed.ref,key,connectionId,binding,committedGrant.attemptId,credential.fingerprint,delegation,JSON.stringify(await context()),committedGrant.epoch]);assert.equal(admitted.status,'admission_granted');
 const reported=await service('report_gateway_resume_outcome',[workspaceId,committed.id,binding,committedGrant.attemptId,true,JSON.stringify({receipt_id:'controlled-reported-receipt-'+committed.id,assurance:'reported fixture only; no business mutation asserted'})]);assert.equal(reported.status,'executed');
 const before=await one('select (select to_jsonb(x) from app.execution_attempts x where request_id=$1) pending_attempt,(select to_jsonb(r) from public.action_requests r where id=$1) pending_request,(select to_jsonb(x) from app.execution_attempts x where request_id=$2) committed_attempt,(select to_jsonb(r) from public.action_requests r where id=$2) committed_request',[pending.id,committed.id]);
 const budget=(await h.db.query('select to_jsonb(ledger) row from public.assignment_budget_ledger ledger where request_id in($1,$2) order by request_id,id',[pending.id,committed.id])).rows.map(row=>row.row);
 assert.equal(before.pending_attempt.confirmed,null);assert.equal(before.pending_request.status,'decided');assert.ok(budget.some(row=>row.request_id===pending.id&&row.status==='reserved'));
 return {workspaceId,pendingId:pending.id,noAttemptId:noAttempt.id,committedId:committed.id,before,budget,otherClaims};
}

export async function assertRestoreExecutionAmbiguity(db,fixture){
 const one=async(sql,args)=>(await db.query(sql,args)).rows[0];
 const current=await one('select (select to_jsonb(x) from app.execution_attempts x where request_id=$1) pending_attempt,(select to_jsonb(r) from public.action_requests r where id=$1) pending_request,(select to_jsonb(x) from app.execution_attempts x where request_id=$2) committed_attempt,(select to_jsonb(r) from public.action_requests r where id=$2) committed_request',[fixture.pendingId,fixture.committedId]);
 assert.equal(current.pending_request.status,'outcome_unknown');assert.deepEqual(current.pending_attempt,fixture.before.pending_attempt,'Issued unconfirmed claim/receipt bytes must remain unchanged');
 assert.equal((await one('select status from public.action_requests where id=$1',[fixture.noAttemptId])).status,'voided');
 assert.deepEqual(current.committed_attempt,fixture.before.committed_attempt);assert.deepEqual(current.committed_request,fixture.before.committed_request,'Recorded committed outcome must remain immutable');
 const budget=(await db.query('select to_jsonb(ledger) row from public.assignment_budget_ledger ledger where request_id in($1,$2) order by request_id,id',[fixture.pendingId,fixture.committedId])).rows.map(row=>row.row);
 assert.equal(budget.length,fixture.budget.length);
 for(const before of fixture.budget){const after=budget.find(row=>row.id===before.id);assert.ok(after);assert.deepEqual({...after,status:before.status},before,'No reservation amount/identity may be released or duplicated');assert.equal(after.status,before.request_id===fixture.pendingId?'unknown':before.status);}
 return {allocatedClaimBefore:{requestStatus:fixture.before.pending_request.status,confirmed:fixture.before.pending_attempt.confirmed,protocol:fixture.before.pending_attempt.protocol_version,validUntil:fixture.before.pending_attempt.valid_until},afterStatus:'outcome_unknown',unconfirmedAttemptBytesPreserved:true,unclaimedRequest:'voided',existingReportedOutcomeBytesPreserved:true,budgetRowsRetained:budget.length,reservedBudgetAfter:'unknown; never released',externalBusinessMutation:'NOT ASSERTED'};
}
