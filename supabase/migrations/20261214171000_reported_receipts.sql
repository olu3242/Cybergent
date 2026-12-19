-- W06/W09: receipt submission is source-reported; independent downstream verification is separate.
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
    outcome_assurance = case when p_confirmed then 'reported'::public.assurance else 'unknown'::public.assurance end
  where id = r.id;
  insert into public.evidence (workspace_id,subject,source,assurance,request_id,payload)
  values (p_workspace,r.ref || ' downstream outcome',
    case when p_confirmed then 'Gateway-reported system of record receipt' else 'No authoritative receipt' end,
    case when p_confirmed then 'reported'::public.assurance else 'unknown'::public.assurance end,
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
    outcome_assurance = case when p_confirmed then 'reported' else 'unknown' end::public.assurance
  where id = v_req.id;
  insert into evidence (workspace_id, subject, source, assurance, request_id, payload)
  values (p_workspace, v_req.ref || ' downstream outcome', case when p_confirmed then 'Gateway-reported system of record receipt' else 'No authoritative receipt' end,
    (case when p_confirmed then 'reported' else 'unknown' end)::public.assurance, v_req.id, coalesce(p_receipt, '{}'));
  insert into events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
  values (p_workspace, 'outcome.reported', 'gateway', 'request', v_req.id::text, v_req.ref || ' outcome ' || case when p_confirmed then 'confirmed' else 'unconfirmed' end, v_status::text);
  return jsonb_build_object('status', v_status);
end $$;
