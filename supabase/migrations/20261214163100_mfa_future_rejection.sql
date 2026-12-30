-- W04: future MFA evidence never establishes freshness.
create or replace function public.cast_vote(p_request uuid, p_decision public.vote_decision, p_binding text, p_slot public.workspace_role, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_req public.action_requests;
  v_mfa timestamptz;
  v_rate jsonb;
  v_approvals int;
  v_missing int;
  v_new_status public.request_status;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into v_req from action_requests where id = p_request for update;
  if v_req.id is null then raise exception 'request not found' using errcode = 'P0002'; end if;
  if not app.has_role(v_req.workspace_id, array[p_slot]) then raise exception 'you do not hold the % role here', p_slot using errcode = '42501'; end if;
  if not (p_slot = any (v_req.approver_roles)) then raise exception '% is not an approver role for this request', p_slot using errcode = '42501'; end if;
  if v_req.status <> 'on_hold' then raise exception 'request is %, not awaiting review', v_req.status using errcode = 'P0001'; end if;
  if clock_timestamp() >= v_req.expires_at then
    update action_requests set status = 'expired' where id = v_req.id;
    return jsonb_build_object('status', 'expired');
  end if;
  if p_binding is distinct from v_req.binding_hash then raise exception 'approval does not match the exact request' using errcode = 'P0001'; end if;

  v_mfa := (select to_timestamp(max((x->>'timestamp')::bigint)) from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) x
            where x->>'method' in ('totp','phone','webauthn'));
  if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' or v_mfa is null or v_mfa > clock_timestamp() or v_mfa < clock_timestamp() - interval '10 minutes' then
    raise exception 'a fresh multifactor check is required' using errcode = '42501';
  end if;

  if p_decision = 'approve' and (select count(*) from approval_votes where request_id = v_req.id and slot_role = p_slot and decision = 'approve')
       >= (select count(*) from unnest(v_req.approver_roles) r where r = p_slot) then
    raise exception 'the % slot is already filled', p_slot using errcode = 'P0001';
  end if;

  -- The authenticated RPC is also callable through the Supabase Data API.
  -- Count valid votes here so direct callers share the same write budget.
  v_rate := public.consume_rate_limit('vote_write', auth.uid());
  if not (v_rate->>'allowed')::boolean then
    raise exception 'Rate limit exceeded' using errcode = 'PT429', detail = v_rate->>'retry_after';
  end if;

  insert into approval_votes (workspace_id, request_id, approver_id, slot_role, decision, binding_hash, mfa_verified_at, comment)
  values (v_req.workspace_id, v_req.id, auth.uid(), p_slot, p_decision, p_binding, v_mfa, p_comment);  -- unique(request, approver) = separation of duties

  select count(*) filter (where decision = 'approve') into v_approvals from approval_votes where request_id = v_req.id;
  select count(*) into v_missing from (
    select r, count(*) as need from unnest(v_req.approver_roles) r group by r
  ) s where s.need > (select count(*) from approval_votes v where v.request_id = v_req.id and v.slot_role = s.r and v.decision = 'approve');

  v_new_status := case
    when p_decision = 'reject' then 'rejected'
    when v_approvals >= v_req.required_approvals and v_missing = 0 then 'approved'
    else 'on_hold' end;
  if v_new_status <> v_req.status then update action_requests set status = v_new_status where id = v_req.id; end if;

  insert into events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary, outcome)
  values (v_req.workspace_id, case when v_new_status = 'on_hold' then 'approval.cast' else 'request.' || v_new_status end, 'user', auth.uid()::text,
    'request', v_req.id::text, v_req.ref || ' · ' || p_slot || ' ' || p_decision || 'd', v_new_status::text);
  insert into evidence (workspace_id, subject, source, assurance, request_id, payload)
  values (v_req.workspace_id, v_req.ref || ' approval state', 'Approval record', 'verified', v_req.id,
    jsonb_build_object('slot', p_slot, 'decision', p_decision, 'approvals', v_approvals, 'required', v_req.required_approvals, 'status', v_new_status));

  return jsonb_build_object('status', v_new_status, 'approvals', v_approvals, 'required', v_req.required_approvals, 'missing_slots', v_missing);
end $$;
