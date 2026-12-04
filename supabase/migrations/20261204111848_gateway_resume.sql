-- Opt-in resume preserves existing gateway clients while new clients use a one-time dispatch.
alter table public.action_requests add column resume_gateway_id uuid;

create table app.execution_attempts (
  request_id uuid primary key references public.action_requests(id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  valid_until timestamptz not null,
  confirmed boolean,
  receipt jsonb
);
revoke all on app.execution_attempts from public, anon, authenticated;

create function public.record_gateway_decision(p_workspace uuid, p_key uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; r public.action_requests;
begin
  result := public.record_decision(p_workspace, p);
  select * into r from public.action_requests
    where id = (result->'request'->>'id')::uuid and workspace_id = p_workspace for update;
  if r.connection_id is distinct from nullif(p->>'connection_id','')::uuid
    or r.sensitivity is distinct from (p->>'sensitivity')::public.sensitivity
    or ((result->>'replay')::boolean and r.outcome = 'review_required' and r.enforcement = 'enforced'
        and r.resume_gateway_id is distinct from p_key) then
    raise exception 'idempotency key is bound to a different gateway request' using errcode = '23505';
  end if;
  if not (result->>'replay')::boolean and r.status = 'on_hold' and r.enforcement = 'enforced' then
    update public.action_requests set resume_gateway_id = p_key where id = r.id returning * into r;
    result := jsonb_set(result, '{request}', to_jsonb(r));
  end if;
  return result;
end;
$$;

create function public.claim_gateway_resume(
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
  if r.status in ('on_hold','approved') and r.expires_at <= clock_timestamp() then
    return jsonb_build_object('status', 'approval_window_ended', 'proceed', false);
  end if;
  if r.status <> 'approved' then
    return jsonb_build_object('status', r.status, 'proceed', false);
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
  if public.gateway_context(p_workspace, p_connection, a.stable_id, p_fingerprint) is distinct from p_context then
    return jsonb_build_object('status', 'ready_retry', 'proceed', false);
  end if;

  checked := clock_timestamp();
  if r.expires_at <= checked then return jsonb_build_object('status', 'approval_window_ended', 'proceed', false); end if;
  insert into app.execution_attempts (request_id, valid_until)
  select r.id, least(r.expires_at, c.expires_at, coalesce(d.expires_at, 'infinity'), checked + interval '30 seconds')
  from public.agent_credentials c cross join public.delegations d
  where c.workspace_id = p_workspace and c.agent_id = a.id and c.fingerprint = p_fingerprint
    and d.id = p_delegation and c.expires_at > checked and (d.expires_at is null or d.expires_at > checked)
  returning * into attempt;
  if not found then raise exception 'credential or delegation expired' using errcode = 'P0001'; end if;

  insert into public.events (workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values (p_workspace,'execution.claimed','gateway',p_key::text,'request',r.id::text,r.ref || ' dispatch claimed','approved');
  insert into public.evidence (workspace_id,subject,source,assurance,request_id,payload)
  values (p_workspace,r.ref || ' dispatch authorized','Gateway authorization','verified',r.id,
    jsonb_build_object('attempt_id',attempt.id,'binding_hash',r.binding_hash,'valid_until',attempt.valid_until));
  return jsonb_build_object('status','dispatch_granted','proceed',true,
    'attemptId',attempt.id,'validUntil',attempt.valid_until);
end;
$$;

create function public.report_gateway_resume_outcome(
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
  if r.status not in ('approved','outcome_unknown') or p_confirmed is null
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

create or replace function public.report_outcome(p_workspace uuid, p_request uuid, p_binding text, p_confirmed boolean, p_receipt jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_req public.action_requests; v_status public.request_status;
begin
  select * into v_req from action_requests where id = p_request and workspace_id = p_workspace for update;
  if v_req.id is null then raise exception 'request not found' using errcode = 'P0002'; end if;
  if v_req.resume_gateway_id is not null then
    raise exception 'an execution attempt is required for this request' using errcode = 'P0001';
  end if;
  if not ((v_req.status = 'decided' and v_req.outcome = 'allowed') or v_req.status = 'approved') then
    raise exception 'request % is not executable (status %)', v_req.ref, v_req.status using errcode = 'P0001';
  end if;
  if p_binding is distinct from v_req.binding_hash then
    update action_requests set status = 'voided' where id = v_req.id;
    insert into events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
    values (p_workspace, 'request.voided', 'gateway', 'request', v_req.id::text, v_req.ref || ' executed with a different payload than approved', 'voided');
    -- Return instead of raising so the void and its event persist.
    return jsonb_build_object('status', 'voided', 'error', 'executed action does not match the approved request');
  end if;
  v_status := (case when p_confirmed then 'executed' else 'outcome_unknown' end)::public.request_status;
  update action_requests set status = v_status, executed_at = now(),
    outcome_confirmed_at = case when p_confirmed then now() end,
    outcome_assurance = case when p_confirmed then 'verified' else 'unknown' end::public.assurance
  where id = v_req.id;
  insert into evidence (workspace_id, subject, source, assurance, request_id, payload)
  values (p_workspace, v_req.ref || ' downstream outcome', case when p_confirmed then 'System of record receipt' else 'No authoritative receipt' end,
    (case when p_confirmed then 'verified' else 'unknown' end)::public.assurance, v_req.id, coalesce(p_receipt, '{}'));
  insert into events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
  values (p_workspace, 'outcome.reported', 'gateway', 'request', v_req.id::text, v_req.ref || ' outcome ' || case when p_confirmed then 'confirmed' else 'unconfirmed' end, v_status::text);
  return jsonb_build_object('status', v_status);
end $$;
revoke all on function public.record_gateway_decision(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.record_gateway_decision(uuid, uuid, jsonb) to service_role;
revoke all on function public.claim_gateway_resume(uuid, text, uuid, uuid, text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.claim_gateway_resume(uuid, text, uuid, uuid, text, text, uuid, jsonb) to service_role;
revoke all on function public.report_gateway_resume_outcome(uuid, uuid, text, uuid, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.report_gateway_resume_outcome(uuid, uuid, text, uuid, boolean, jsonb) to service_role;
