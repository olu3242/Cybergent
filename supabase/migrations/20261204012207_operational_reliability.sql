-- One bucket per authenticated principal and operation, shared by every app instance.
create table app.rate_buckets (
  operation text not null,
  principal uuid not null,
  tokens double precision not null,
  checked_at timestamptz not null,
  primary key (operation, principal)
);

create function public.consume_rate_limit(p_operation text, p_principal uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  capacity int;
  refill double precision;
  remaining double precision;
  previous_check timestamptz;
  checked timestamptz;
  permitted boolean;
begin
  case p_operation
    when 'decision' then capacity := 120; refill := 20;
    when 'outcome' then capacity := 120; refill := 20;
    when 'connection_check' then capacity := 10; refill := 0.2;
    when 'vote' then capacity := 20; refill := 0.5;
    when 'vote_write' then capacity := 20; refill := 0.5;
    when 'admin' then capacity := 30; refill := 1;
    else raise exception 'unknown rate limit operation' using errcode = '22023';
  end case;

  insert into app.rate_buckets values (p_operation, p_principal, capacity, clock_timestamp()) on conflict do nothing;
  select tokens, checked_at into remaining, previous_check from app.rate_buckets
    where operation = p_operation and principal = p_principal for update;
  checked := greatest(previous_check, clock_timestamp());
  remaining := least(capacity, remaining + extract(epoch from checked - previous_check) * refill);
  permitted := remaining >= 1;
  if permitted then remaining := remaining - 1; end if;
  update app.rate_buckets set tokens = remaining, checked_at = checked
    where operation = p_operation and principal = p_principal;
  if permitted and p_operation in ('decision', 'outcome', 'connection_check') then
    update public.api_keys set last_used_at = checked
      where id = p_principal and (last_used_at is null or last_used_at < checked);
  end if;
  return jsonb_build_object('allowed', permitted, 'retry_after',
    case when permitted then 0 else greatest(1, ceil((1 - remaining) / refill)::int) end);
end;
$$;
revoke all on function public.consume_rate_limit(text, uuid) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, uuid) to service_role;

-- Record expiry once, regardless of whether a late vote or the scheduler transitions the row.
create function app.record_request_expiry()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  expiry_event bigint;
begin
  insert into public.events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
  values (new.workspace_id, 'request.expired', 'system', 'request', new.id::text,
    new.ref || ' approval window expired', 'expired')
  returning id into expiry_event;

  insert into public.evidence (workspace_id, subject, source, assurance, request_id, payload)
  values (new.workspace_id, new.ref || ' approval window expired', 'Approval record', 'verified', new.id,
    jsonb_build_object('status', 'expired', 'expires_at', new.expires_at));

  insert into public.notifications (workspace_id, event_id, title, recipient_role)
  values (new.workspace_id, expiry_event, new.ref || ' approval window expired', 'owner');
  return new;
end;
$$;
revoke all on function app.record_request_expiry() from public, anon, authenticated;
create trigger request_expiry_record after update of status on public.action_requests
  for each row when (old.status = 'on_hold' and new.status = 'expired')
  execute function app.record_request_expiry();

create index action_requests_expiring_idx on public.action_requests (expires_at, id) where status = 'on_hold';
create or replace function public.expire_requests()
returns int language plpgsql security definer set search_path = '' as $$
declare
  expired int;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('cybergents:expire_requests', 0)) then return 0; end if;
  with due as (
    select id from public.action_requests
    where status = 'on_hold' and expires_at <= statement_timestamp()
    order by expires_at, id limit 200 for update skip locked
  )
  update public.action_requests r set status = 'expired' from due where r.id = due.id;
  get diagnostics expired = row_count;
  return expired;
end;
$$;

-- Delivery details live in a private schema. The existing notification row is the role-level summary.
alter table public.notifications add column expanded_at timestamptz;

create table app.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null,
  email text not null,
  status public.delivery_status not null default 'queued',
  attempts int not null default 0,
  due_at timestamptz not null default now(),
  lease uuid,
  failure_code text,
  provider_id text,
  unique (notification_id, user_id)
);
create index notification_deliveries_due_idx on app.notification_deliveries (due_at, id)
  where status in ('queued','scheduled');

create function app.summarize_notification(p_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  pending boolean;
  failed boolean;
begin
  perform id from public.notifications where id = p_id for update;
  select coalesce(bool_or(status in ('queued', 'scheduled')), false),
    coalesce(bool_or(status = 'failed'), true)
  into pending, failed from app.notification_deliveries where notification_id = p_id;

  update public.notifications
  set status = (case when pending then 'scheduled' when failed then 'failed' else 'delivered' end)::public.delivery_status,
    delivered_at = case when not pending and not failed then clock_timestamp() end,
    last_error = case when not pending and failed then 'delivery_incomplete' end,
    attempts = (select coalesce(sum(attempts), 0) from app.notification_deliveries where notification_id = p_id)
  where id = p_id;
end;
$$;

create function public.claim_notifications(p_limit int default 10)
returns table (delivery_id uuid, lease_token uuid, attempt int)
language plpgsql security definer set search_path = '' as $$
declare
  notice public.notifications%rowtype;
  item record;
  changed uuid[] := '{}';
  batch int := greatest(1, least(coalesce(p_limit, 10), 20));
begin
  for notice in
    select n.* from public.notifications n
    where n.expanded_at is null and n.channel = 'email' and n.status in ('queued','scheduled')
      and n.next_attempt_at <= statement_timestamp()
    order by n.next_attempt_at, n.id limit batch for update skip locked
  loop
    -- Avoid notifying on a review that was already decided or whose deadline elapsed.
    if notice.recipient_role <> 'external_contact' and notice.created_at > statement_timestamp() - interval '12 hours' and exists (
      select 1 from public.events e left join public.action_requests r
        on r.id::text = e.subject_id and r.workspace_id = e.workspace_id
      where e.id = notice.event_id and e.workspace_id = notice.workspace_id
        and (e.type <> 'decision.made' or e.outcome <> 'review_required'
          or (r.status = 'on_hold' and r.expires_at > statement_timestamp()))
    ) then
      insert into app.notification_deliveries (notification_id, user_id, email)
      select notice.id, m.user_id, u.email from public.memberships m join auth.users u on u.id = m.user_id
      where m.workspace_id = notice.workspace_id and m.role = notice.recipient_role
        and u.email_confirmed_at is not null and nullif(u.email, '') is not null
      on conflict (notification_id, user_id) do nothing;
    end if;
    update public.notifications set expanded_at = clock_timestamp() where id = notice.id;
    perform app.summarize_notification(notice.id);
  end loop;

  for item in
    select d.*, n.workspace_id, n.recipient_role, n.created_at, n.event_id
    from app.notification_deliveries d join public.notifications n on n.id = d.notification_id
    where d.status in ('queued','scheduled') and d.due_at <= clock_timestamp()
    order by d.due_at, d.id limit batch for update of d skip locked
  loop
    if item.attempts >= 5 or item.created_at <= clock_timestamp() - interval '12 hours'
      or not exists (
        select 1 from public.memberships m join auth.users u on u.id = m.user_id
        where m.workspace_id = item.workspace_id and m.role = item.recipient_role and m.user_id = item.user_id
          and u.email = item.email and u.email_confirmed_at is not null
      ) or exists (
        select 1 from public.events e left join public.action_requests r
          on r.id::text = e.subject_id and r.workspace_id = e.workspace_id
        where e.id = item.event_id and e.type = 'decision.made' and e.outcome = 'review_required'
          and (r.status is distinct from 'on_hold' or r.expires_at <= clock_timestamp())
      ) then
      update app.notification_deliveries set status = 'failed', lease = null, failure_code = 'no_longer_eligible'
        where id = item.id;
      changed := array_append(changed, item.notification_id);
    else
      update app.notification_deliveries
      set status = 'scheduled', lease = gen_random_uuid(), attempts = attempts + 1,
        due_at = clock_timestamp() + interval '2 minutes'
      where id = item.id returning id, lease, attempts into delivery_id, lease_token, attempt;
      return next;
    end if;
  end loop;

  for notice in select * from public.notifications where id = any(changed) order by id loop
    perform app.summarize_notification(notice.id);
  end loop;
end;
$$;

-- Recheck just before dispatch. The lease still belongs to the caller and the
-- verified address must match the original delivery so retries keep one payload.
create function public.notification_recipient(p_delivery uuid, p_lease uuid)
returns text language sql security definer set search_path = '' as $$
  select d.email from app.notification_deliveries d
  join public.notifications n on n.id = d.notification_id
  join public.memberships m on m.workspace_id = n.workspace_id
    and m.user_id = d.user_id and m.role = n.recipient_role
  join auth.users u on u.id = m.user_id and u.email = d.email and u.email_confirmed_at is not null
  join public.events e on e.id = n.event_id and e.workspace_id = n.workspace_id
  left join public.action_requests r on r.id::text = e.subject_id and r.workspace_id = e.workspace_id
  where d.id = p_delivery and d.lease = p_lease and d.status = 'scheduled'
    and d.due_at > statement_timestamp() and n.created_at > statement_timestamp() - interval '12 hours'
    and n.recipient_role <> 'external_contact'
    and (e.type <> 'decision.made' or e.outcome <> 'review_required'
      or (r.status = 'on_hold' and r.expires_at > statement_timestamp()))
$$;

create function public.finish_notification(p_delivery uuid, p_lease uuid, p_result text, p_provider_id text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  parent_id uuid;
begin
  if p_result is null or p_result not in ('accepted','retry','rejected')
    or (p_result = 'accepted' and (p_provider_id is null or length(p_provider_id) not between 1 and 128)) then
    raise exception 'invalid delivery result' using errcode = '22023';
  end if;
  update app.notification_deliveries set
    status = (case when p_result = 'accepted' then 'delivered'
      when p_result = 'retry' and attempts < 5 then 'scheduled' else 'failed' end)::public.delivery_status,
    due_at = clock_timestamp() + make_interval(secs => 60 * power(2, least(attempts - 1, 4))),
    lease = null,
    failure_code = case when p_result <> 'accepted' then p_result end,
    provider_id = case when p_result = 'accepted' then p_provider_id end
  where id = p_delivery and lease = p_lease and status = 'scheduled' and due_at > clock_timestamp()
  returning notification_id into parent_id;
  if not found then return false; end if;
  perform app.summarize_notification(parent_id);
  return true;
end;
$$;

revoke all on table app.rate_buckets, app.notification_deliveries from public, anon, authenticated;
revoke all on function app.summarize_notification(uuid) from public, anon, authenticated;
revoke all on function public.claim_notifications(int), public.notification_recipient(uuid, uuid), public.finish_notification(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_notifications(int), public.notification_recipient(uuid, uuid), public.finish_notification(uuid, uuid, text, text) to service_role;

-- Use wall-clock time after the request lock is acquired, including when a vote queues behind another.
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
  if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' or v_mfa is null or v_mfa < clock_timestamp() - interval '10 minutes' then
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

-- A receipt for a non-executable request cannot rewrite a terminal expiry.
create or replace function public.report_outcome(p_workspace uuid, p_request uuid, p_binding text, p_confirmed boolean, p_receipt jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_req public.action_requests; v_status public.request_status;
begin
  select * into v_req from action_requests where id = p_request and workspace_id = p_workspace for update;
  if v_req.id is null then raise exception 'request not found' using errcode = 'P0002'; end if;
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
