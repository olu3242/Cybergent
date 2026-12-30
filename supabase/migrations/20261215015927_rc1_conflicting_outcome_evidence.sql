-- RC01/T15: preserve contradictory authenticated sources without refunding accounted work.
-- No automatic conflict resolution is introduced. Existing reviewers and engines remain authoritative.

create or replace function app.project_assignment_outcome() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.assignment_run_id is null then return new;end if;
 if new.status='executed' then
  update public.assignment_budget_ledger set status='accounted' where request_id=new.id and status<>'released';
  if not exists(select 1 from public.action_requests where workspace_id=new.workspace_id and assignment_run_id=new.assignment_run_id and status='outcome_unknown') then
   update public.assignment_runs set status='running' where workspace_id=new.workspace_id and id=new.assignment_run_id and status='reconciling';end if;
 elsif new.status='outcome_unknown' then
  update public.assignment_budget_ledger set status='unknown' where request_id=new.id and status='reserved';
  update public.assignment_runs set status='reconciling' where workspace_id=new.workspace_id and id=new.assignment_run_id and status not in ('completed','failed','cancelled');
 elsif new.status='on_hold' then update public.assignment_runs set status='waiting' where workspace_id=new.workspace_id and id=new.assignment_run_id and status='queued';end if;
 return new;
end $$;

create function app.guard_unresolved_execution_conflict() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.independent_no_effect_attestations proof join app.execution_attempts attempt
   on attempt.id=proof.attempt_id and attempt.request_id=proof.request_id
   where proof.workspace_id=old.workspace_id and proof.request_id=old.id and attempt.confirmed is true)
  and (new.status is distinct from 'outcome_unknown' or new.outcome_assurance is distinct from 'unknown'
   or new.executed_at is distinct from old.executed_at or new.outcome_confirmed_at is distinct from old.outcome_confirmed_at) then
  raise exception 'unresolved independent execution conflict cannot be overwritten by a runtime outcome' using errcode='P0001';
 end if;
 return new;
end $$;
create trigger request_unresolved_execution_conflict before update on public.action_requests
 for each row execute function app.guard_unresolved_execution_conflict();
revoke all on function app.guard_unresolved_execution_conflict() from public,anon,authenticated,service_role;

create or replace function public.record_independent_no_effect(p_workspace uuid,p_authenticated_key uuid,p_verifier uuid,p_request uuid,p_attempt uuid,p_binding text,p_provider_operation text,p_terminal_state text,p_durable_reference text,p_observed timestamptz,p_finalized timestamptz,p_event text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare verifier public.independent_outcome_verifiers;r public.action_requests;attempt app.execution_attempts;existing public.independent_no_effect_attestations;digest text;v_evidence bigint;v_id uuid;released jsonb;
begin
 perform app.require_governance_metadata(jsonb_build_array(p_binding,p_provider_operation,p_terminal_state,p_durable_reference,p_event));
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into verifier from public.independent_outcome_verifiers where workspace_id=p_workspace and id=p_verifier and api_key_id=p_authenticated_key and status='active' for share;
 select * into r from public.action_requests where workspace_id=p_workspace and id=p_request for update;
 select * into attempt from app.execution_attempts where request_id=r.id and id=p_attempt for share;
 if verifier.id is null or r.id is null or attempt.id is null or verifier.reviewed_by is null or verifier.reviewed_by=verifier.configured_by
  or p_authenticated_key is not distinct from r.resume_gateway_id or verifier.connection_id is not distinct from r.connection_id then raise exception 'authenticated separately reviewed independent verifier required' using errcode='42501';end if;
 perform k.id from public.api_keys k join public.connections c on c.id=k.connection_id and c.workspace_id=k.workspace_id
  where k.workspace_id=p_workspace and k.id=p_authenticated_key and k.revoked_at is null and 'outcomes:write'=any(k.scopes)
   and c.id=verifier.connection_id and c.status='active' and c.can_confirm for share of k,c;
 if not found then raise exception 'independent source key/connection unavailable' using errcode='42501';end if;
 if attempt.valid_until>clock_timestamp() then raise exception 'live execution capability cannot release budget' using errcode='P0001';end if;
 if p_binding is distinct from r.binding_hash or p_provider_operation is distinct from r.id::text or p_terminal_state is distinct from 'terminal_no_effect'
  or length(btrim(coalesce(p_durable_reference,''))) not between 8 and 500 or length(coalesce(p_event,'')) not between 8 and 200
  or p_observed is null or p_finalized is null or p_finalized<attempt.claimed_at or p_finalized>p_observed or p_observed<attempt.valid_until
  or p_observed<clock_timestamp()-interval '5 minutes' or p_observed>clock_timestamp()+interval '1 second' then
  raise exception 'attempt/binding/provider operation, durable terminal tombstone and fresh post-expiry observation required; absence is insufficient' using errcode='22023';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('attempt',p_attempt,'binding',p_binding,'operation',p_provider_operation,'state',p_terminal_state,'reference',p_durable_reference,'observed',p_observed,'finalized',p_finalized)::text,'UTF8')),'hex');
 select * into existing from public.independent_no_effect_attestations where workspace_id=p_workspace and verifier_id=p_verifier and event_id=p_event;
 if existing.id is not null then if existing.payload_hash<>digest or existing.request_id<>r.id then raise exception 'conflicting finality event' using errcode='23505';end if;return jsonb_build_object('attestation_id',existing.id,'evidence_id',existing.evidence_id,'replay',true);end if;
 insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values(p_workspace,r.ref||' authenticated terminal no-effect attestation','Authenticated independent outcome verifier','verified',r.id,
  jsonb_build_object('verifier_id',p_verifier,'authenticated_key_id',p_authenticated_key,'connection_id',verifier.connection_id,'attempt_id',p_attempt,'binding_hash',p_binding,
   'provider_operation_id',p_provider_operation,'terminal_state',p_terminal_state,'durable_reference',p_durable_reference,'observed_at',p_observed,'finalized_at',p_finalized,'contract',verifier.finality_contract_reference)) returning id into v_evidence;
 insert into public.independent_no_effect_attestations(workspace_id,verifier_id,authenticated_key_id,request_id,attempt_id,binding_hash,provider_operation_id,terminal_state,durable_reference,observed_at,finalized_at,evidence_id,event_id,payload_hash)
  values(p_workspace,p_verifier,p_authenticated_key,r.id,p_attempt,p_binding,p_provider_operation,p_terminal_state,p_durable_reference,p_observed,p_finalized,v_evidence,p_event,digest) returning id into v_id;
 -- Preserve both contradictory sources and every charge. A verified source identity
 -- authenticates this assertion; it does not silently erase the runtime assertion.
 if attempt.confirmed is true or r.status='executed' then
  update public.action_requests set status='outcome_unknown',outcome_assurance='unknown' where id=r.id;
  update public.assignment_runs set status='reconciling',finished_at=null where workspace_id=p_workspace and id=r.assignment_run_id;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload)
   values(p_workspace,r.ref||' contradictory execution evidence','Authenticated independent outcome conflict','unknown',r.id,
    jsonb_build_object('conflict',true,'attestation_id',v_id,'independent_evidence_id',v_evidence,'attempt_id',attempt.id,
     'runtime_report',attempt.receipt,'runtime_confirmed',attempt.confirmed,'runtime_assurance',r.outcome_assurance,
     'independent_terminal_state',p_terminal_state,'charges_retained',true,'resolution','unresolved'));
  insert into public.events(workspace_id,type,actor_type,subject_type,subject_id,summary,outcome,payload)
   values(p_workspace,'outcome.conflict','gateway','request',r.id::text,r.ref||' conflicting runtime and independent business outcomes require reconciliation','outcome_unknown',
    jsonb_build_object('attestation_id',v_id,'attempt_id',attempt.id,'evidence_id',v_evidence,'charges_retained',true));
  return jsonb_build_object('attestation_id',v_id,'evidence_id',v_evidence,'released',false,'conflict',true,'status','outcome_unknown','replay',false);
 end if;
 released:=public.reconcile_assignment_reservation(p_workspace,r.id,v_evidence);
 return jsonb_build_object('attestation_id',v_id,'evidence_id',v_evidence,'released',released->'released','replay',false);
end $$;

create or replace function public.set_assignment_run_status(p_workspace uuid,p_run uuid,p_status text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare run public.assignment_runs;reviewed_revision public.assignment_revisions;
begin
 perform app.require_governance_metadata(to_jsonb(p_reason));
 perform app.require_role(p_workspace,'{owner,security_admin,analyst}');perform app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into run from public.assignment_runs where workspace_id=p_workspace and id=p_run for update;
 if run.id is null then raise exception 'run not found' using errcode='P0002';end if;
 if p_status is null or p_status not in ('completed','cancelled','running') or run.status in ('completed','failed','cancelled') or length(btrim(coalesce(p_reason,''))) not between 5 and 1000 then raise exception 'invalid run transition' using errcode='P0001';end if;
 if exists(select 1 from public.assignment_budget_ledger where workspace_id=p_workspace and run_id=run.id and status in ('reserved','unknown'))
  or exists(select 1 from public.action_requests where workspace_id=p_workspace and assignment_run_id=run.id and status='outcome_unknown') then raise exception 'reconcile in-flight/unknown outcomes before closing or resuming a run' using errcode='P0001';end if;
 if p_status='completed' then
  if exists(select 1 from public.action_requests request where request.workspace_id=p_workspace and request.assignment_run_id=run.id and request.status not in ('executed','rejected','expired','voided')
    and not(request.status='decided' and request.expires_at<=clock_timestamp() and not exists(select 1 from app.execution_attempts where request_id=request.id))) then raise exception 'run has unresolved required action state' using errcode='P0001';end if;
  select rev.* into reviewed_revision from public.assignment_revisions rev where rev.workspace_id=p_workspace and rev.assignment_id=run.assignment_id and rev.revision=run.assignment_revision;
  if exists(select 1 from jsonb_array_elements_text(reviewed_revision.scope->'required_actions') required(action) where not exists(select 1 from public.action_requests request
   where request.workspace_id=p_workspace and request.assignment_run_id=run.id and request.action=required.action and request.status='executed')) then raise exception 'required run actions have not completed' using errcode='P0001';end if;
 end if;
 update public.assignment_runs set status=p_status,finished_at=case when p_status in ('completed','cancelled') then clock_timestamp() end where id=run.id;
 perform app.audit(p_workspace,'assignment.run.'||p_status,'assignment_run',run.id::text,'Assignment run '||p_status,jsonb_build_object('reason',p_reason,'assignment_id',run.assignment_id,'revision',run.assignment_revision));return jsonb_build_object('id',run.id,'status',p_status);
end $$;
