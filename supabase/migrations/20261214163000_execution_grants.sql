-- W04: every enforced decision requires a fresh, one-use execution claim.
create or replace function public.record_gateway_decision(p_workspace uuid, p_key uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; r public.action_requests;
begin
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
  p:=app.apply_assignment_scope(p_workspace,p);
  p:=app.apply_transaction_aggregation(p_workspace,p);
  p:=app.apply_scoped_consent(p_workspace,p);
  result := public.record_decision(p_workspace, p);
  if not (result->>'replay')::boolean then
    perform app.record_assignment_scope(p_workspace,(result->'request'->>'id')::uuid,p);
    perform app.record_authorization_snapshot(p_workspace,(result->'request'->>'id')::uuid,p);
  end if;
  select * into r from public.action_requests
    where id = (result->'request'->>'id')::uuid and workspace_id = p_workspace for update;
  if r.connection_id is distinct from nullif(p->>'connection_id','')::uuid
    or r.sensitivity is distinct from (p->>'sensitivity')::public.sensitivity
    or ((result->>'replay')::boolean and r.enforcement = 'enforced'
        and r.resume_gateway_id is distinct from p_key) then
    raise exception 'idempotency key is bound to a different gateway request' using errcode = '23505';
  end if;
  if not (result->>'replay')::boolean and r.enforcement = 'enforced' then
    update public.action_requests set resume_gateway_id = p_key,
      expires_at=coalesce(expires_at,clock_timestamp()+interval '1 minute') where id = r.id returning * into r;
    result := jsonb_set(result, '{request}', to_jsonb(r));
  end if;
  return result;
end;
$$;

create or replace function public.claim_gateway_resume(
  p_workspace uuid, p_ref text, p_key uuid, p_connection uuid, p_binding text,
  p_fingerprint text, p_delegation uuid, p_context jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.action_requests;
  attempt app.execution_attempts;
  a public.agents;
  checked timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
  -- Policy publication takes an exclusive lock on the same workspace row.
  perform id from public.workspaces where id = p_workspace for share;
  select * into r from public.action_requests where workspace_id = p_workspace and ref = p_ref
    and resume_gateway_id = p_key for update;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  if p_connection is distinct from r.connection_id or p_binding is distinct from r.binding_hash then
    raise exception 'resume does not match the approved request' using errcode = 'P0001';
  end if;
  if r.status = 'executed' then return jsonb_build_object('status', 'executed', 'proceed', false); end if;
  select * into attempt from app.execution_attempts where request_id = r.id;
  if found then
    -- Once a grant has been issued no poll, retry or concurrent worker can recover permission to execute.
    return jsonb_build_object('status',
      case when attempt.valid_until <= clock_timestamp() or r.status = 'outcome_unknown'
        then 'reconciliation_required' else 'dispatch_claimed' end,
      'proceed', false, 'attemptId', attempt.id);
  end if;
  if r.status in ('on_hold','approved','decided') and r.expires_at <= clock_timestamp() then
    return jsonb_build_object('status', 'approval_window_ended', 'proceed', false);
  end if;
  if r.status <> 'approved' and not (r.status = 'decided' and r.outcome = 'allowed') then
    return jsonb_build_object('status', r.status, 'proceed', false);
  end if;
  if not app.assignment_current(r.id) then
    return jsonb_build_object('status','assignment_unavailable','proceed',false);
  end if;
  if not app.scoped_consent_current(r.id) then
    return jsonb_build_object('status','consent_required','proceed',false);
  end if;
  if not app.transaction_aggregation_current(r.id,p_delegation) then
    return jsonb_build_object('status','additional_review_required','proceed',false);
  end if;
  if r.status='approved' and not app.approvals_current(r.id) then
    raise exception 'approvals no longer current' using errcode='P0001';
  end if;
  if p_context is null then
    return jsonb_build_object('status', 'ready_retry', 'proceed', false);
  end if;
  if r.enforcement <> 'enforced' or p_context->'agent'->>'id' is distinct from r.agent_id::text
    or p_context->'policy'->>'version' is distinct from r.policy_version::text then
    raise exception 'resume authorization changed; submit a new request' using errcode = 'P0001';
  end if;

  perform id from public.api_keys where workspace_id = p_workspace and id = p_key and revoked_at is null
    and 'decisions:write' = any(scopes) for share;
  if not found then raise exception 'gateway key is no longer authorized' using errcode = '42501'; end if;
  perform id from public.connections where workspace_id = p_workspace and id = r.connection_id
    and status = 'active' and can_enforce for share;
  if not found then raise exception 'connection is no longer enforceable' using errcode = 'P0001'; end if;
  select * into a from public.agents where workspace_id = p_workspace and id = r.agent_id
    and status = 'active' for share;
  if not found then raise exception 'agent is no longer active' using errcode = 'P0001'; end if;
  perform id from public.agent_credentials where workspace_id = p_workspace and agent_id = a.id
    and fingerprint = p_fingerprint and revoked_at is null for share;
  if not found then raise exception 'credential is no longer active' using errcode = 'P0001'; end if;
  perform id from public.delegations where workspace_id = p_workspace and agent_id = a.id
    and id = p_delegation and revoked_at is null for share;
  if not found then raise exception 'delegation is no longer active' using errcode = 'P0001'; end if;
  if not app.authorization_source_current(r.id,p_fingerprint,p_delegation) then
    raise exception 'originating credential or delegated authority changed; submit a new request for reapproval' using errcode='P0001';
  end if;
  if public.gateway_context(p_workspace, p_connection, a.stable_id, p_fingerprint) is distinct from p_context then
    return jsonb_build_object('status', 'ready_retry', 'proceed', false);
  end if;

  checked := clock_timestamp();
  if a.posture_valid_until is null or a.posture_valid_until <= checked or a.posture_assessed_revision is distinct from a.security_revision or a.posture_policy_version is distinct from r.policy_version or a.posture_classification in ('high_risk','critical_risk','insufficient_evidence') then
    raise exception 'current security assessment required' using errcode = 'P0001';
  end if;
  if r.expires_at <= checked then return jsonb_build_object('status', 'approval_window_ended', 'proceed', false); end if;
  insert into app.execution_attempts (request_id, valid_until)
  select r.id, least(r.expires_at, c.expires_at, coalesce(d.expires_at, 'infinity'), checked + interval '30 seconds', a.posture_valid_until, app.approval_authority_valid_until(r.id), app.scoped_consent_valid_until(r.id), app.governance_valid_until(r.id))
  from public.agent_credentials c cross join public.delegations d
  where c.workspace_id = p_workspace and c.agent_id = a.id and c.fingerprint = p_fingerprint
    and d.id = p_delegation and c.expires_at > checked and (d.expires_at is null or d.expires_at > checked)
    and app.approval_authority_valid_until(r.id)>checked
    and app.scoped_consent_valid_until(r.id)>checked
    and app.governance_valid_until(r.id)>checked
  returning * into attempt;
  if not found then raise exception 'credential or delegation expired' using errcode = 'P0001'; end if;
  perform app.reserve_assignment_budget(r.id,attempt.id);

  insert into public.events (workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values (p_workspace,'execution.claimed','gateway',p_key::text,'request',r.id::text,r.ref || ' dispatch claimed','approved');
  insert into public.evidence (workspace_id,subject,source,assurance,request_id,payload)
  values (p_workspace,r.ref || ' dispatch authorized','Gateway authorization','verified',r.id,
    jsonb_build_object('attempt_id',attempt.id,'binding_hash',r.binding_hash,'valid_until',attempt.valid_until));
  return jsonb_build_object('status','dispatch_granted','proceed',true,
    'attemptId',attempt.id,'validUntil',attempt.valid_until);
end;
$$;

create or replace function public.report_gateway_resume_outcome(
  p_workspace uuid, p_request uuid, p_binding text, p_attempt uuid, p_confirmed boolean, p_receipt jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.action_requests; attempt app.execution_attempts; result_status public.request_status;
begin
  select * into r from public.action_requests where workspace_id = p_workspace and id = p_request for update;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  if r.binding_hash is distinct from p_binding then raise exception 'receipt does not match request' using errcode = 'P0001'; end if;
  select * into attempt from app.execution_attempts where request_id = r.id and id = p_attempt;
  if not found then raise exception 'execution attempt not found' using errcode = 'P0002'; end if;
  if attempt.confirmed is not null and (attempt.confirmed or not p_confirmed) then
    if attempt.confirmed = p_confirmed and attempt.receipt = p_receipt then
      return jsonb_build_object('status',r.status,'replay',true);
    end if;
    raise exception 'receipt conflicts with the recorded outcome' using errcode = 'P0001';
  end if;
  if r.status not in ('approved','outcome_unknown','decided') or (r.status = 'decided' and r.outcome <> 'allowed') or p_confirmed is null
    or (p_confirmed and coalesce(length(btrim(p_receipt->>'receipt_id')), 0) = 0) then
    raise exception 'invalid execution outcome or missing receipt reference' using errcode = 'P0001';
  end if;
  result_status := case when p_confirmed then 'executed'::public.request_status else 'outcome_unknown'::public.request_status end;
  update app.execution_attempts set confirmed = p_confirmed, receipt = p_receipt where id = attempt.id;
  update public.action_requests set status = result_status,
    executed_at = case when p_confirmed then clock_timestamp() end,
    outcome_confirmed_at = case when p_confirmed then clock_timestamp() end,
    outcome_assurance = case when p_confirmed then 'verified'::public.assurance else 'unknown'::public.assurance end
  where id = r.id;
  insert into public.evidence (workspace_id,subject,source,assurance,request_id,payload)
  values (p_workspace,r.ref || ' downstream outcome',
    case when p_confirmed then 'System of record receipt' else 'No authoritative receipt' end,
    case when p_confirmed then 'verified'::public.assurance else 'unknown'::public.assurance end,
    r.id,jsonb_build_object('attempt_id',attempt.id,'receipt',p_receipt));
  insert into public.events (workspace_id,type,actor_type,subject_type,subject_id,summary,outcome)
  values (p_workspace,'outcome.reported','gateway','request',r.id::text,r.ref || ' outcome reported',result_status);
  return jsonb_build_object('status',result_status);
end;
$$;
