-- OS03/05/08: observable invocations of the existing runtime, not another queue.
-- A tick/worker UUID is attribution only and never protected execution authority.
create table app.reliability_ticks(
 id uuid primary key default gen_random_uuid(),worker_id uuid not null,
 started_at timestamptz not null default clock_timestamp(),finished_at timestamptz,
 status text not null default 'running' check(status in('running','succeeded','degraded','failed','interrupted')),
 registered_handlers text[] not null,notifications_configured boolean not null,
 summary jsonb not null default '{}'
);
create index reliability_ticks_recent on app.reliability_ticks(started_at desc,id);
alter table app.reliability_ticks enable row level security;
revoke all on app.reliability_ticks from public,anon,authenticated,service_role;
create function app.protect_finished_reliability_tick() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' or old.finished_at is not null then raise exception 'finished runtime receipts are append-only' using errcode='P0001';end if;
 return new;
end $$;
revoke all on function app.protect_finished_reliability_tick() from public,anon,authenticated,service_role;
create trigger reliability_ticks_immutable before update or delete on app.reliability_ticks for each row execute function app.protect_finished_reliability_tick();

create function public.begin_reliability_tick(p_worker uuid,p_registered_handlers text[],p_notification_configured boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare tick app.reliability_ticks;
begin
 if p_worker is null or p_notification_configured is null or p_registered_handlers is null
  or cardinality(p_registered_handlers) not between 1 and 64 or array_position(p_registered_handlers,null) is not null
  or exists(select 1 from unnest(p_registered_handlers) handler where length(handler)>120 or handler!~'^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$') then
  raise exception 'bounded server runtime identity and handler catalogue required' using errcode='22023';end if;
 -- A crashed invocation has no successful receipt. A later tick observes its interruption.
 update app.reliability_ticks set status='interrupted',finished_at=clock_timestamp(),summary=jsonb_build_object('status','interrupted','reason','worker_interrupted')
  where status='running' and finished_at is null and started_at<clock_timestamp()-interval '2 minutes';
 insert into app.reliability_ticks(worker_id,registered_handlers,notifications_configured)
  values(p_worker,p_registered_handlers,p_notification_configured) returning * into tick;
 return jsonb_build_object('tick_id',tick.id,'worker_id',tick.worker_id,'started_at',tick.started_at);
end $$;

create function public.finish_reliability_tick(p_tick uuid,p_summary jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare tick app.reliability_ticks;entry record;stages jsonb;workflow jsonb;notification jsonb;
begin
 if p_summary is null or jsonb_typeof(p_summary)<>'object' or octet_length(p_summary::text)>8192
  or coalesce(p_summary->>'status','') not in('succeeded','degraded','failed')
  or exists(select 1 from jsonb_object_keys(p_summary) key where key not in('status','stages','workflows','notifications','expired','pruned','assessmentsScheduled')) then
  raise exception 'sanitized runtime summary required' using errcode='22023';end if;
 stages:=p_summary->'stages';workflow:=p_summary->'workflows';notification:=p_summary->'notifications';
 if jsonb_typeof(stages) is distinct from 'object' or exists(select 1 from jsonb_each_text(stages) where key not in('expiry','pruning','assessments','workflows','notifications') or coalesce(value,'') not in('ok','unavailable','disabled','not_run','degraded'))
  or not(stages ?& array['expiry','pruning','assessments','workflows','notifications']) then raise exception 'sanitized stage codes required' using errcode='22023';end if;
 if workflow is not null and jsonb_typeof(workflow)<>'null' then
  if jsonb_typeof(workflow)<>'object' or exists(select 1 from jsonb_each(workflow) where key not in('claimed','completed','retried','failed','fenced','unrecorded','deferred') or jsonb_typeof(value)<>'number' or value::text!~'^[0-9]{1,7}$') then
   raise exception 'bounded runtime counters required' using errcode='22023';end if;
 end if;
 if jsonb_typeof(notification) is distinct from 'object' or coalesce(notification->>'mode','') not in('disabled','configured','unavailable')
  or exists(select 1 from jsonb_object_keys(notification) key where key not in('mode','claimed','accepted','rejected','retryRequested','unsaved')) then
  raise exception 'sanitized notification counters required' using errcode='22023';end if;
 for entry in select key,value from jsonb_each(notification-'mode') union all select key,value from jsonb_each(p_summary-'status'-'stages'-'workflows'-'notifications') loop
  if jsonb_typeof(entry.value)<>'null' and (jsonb_typeof(entry.value)<>'number' or entry.value::text!~'^[0-9]{1,7}$') then
   raise exception 'bounded runtime counters required' using errcode='22023';end if;
 end loop;
 if p_summary->>'status'='succeeded' and (stages->>'expiry' is distinct from 'ok' or stages->>'pruning' is distinct from 'ok' or stages->>'assessments' is distinct from 'ok' or stages->>'workflows' is distinct from 'ok'
   or coalesce(stages->>'notifications','') not in('ok','disabled')
   or coalesce((workflow->>'failed')::int,0)+coalesce((workflow->>'retried')::int,0)+coalesce((workflow->>'unrecorded')::int,0)+coalesce((workflow->>'deferred')::int,0)>0
   or coalesce((notification->>'unsaved')::int,0)+coalesce((notification->>'retryRequested')::int,0)+coalesce((notification->>'rejected')::int,0)>0) then
  raise exception 'degraded work cannot be recorded as a successful tick' using errcode='22023';end if;
 select * into tick from app.reliability_ticks where id=p_tick for update;
 if tick.id is null then raise exception 'runtime tick not found' using errcode='P0002';end if;
 if tick.finished_at is null then
  update app.reliability_ticks set status=p_summary->>'status',summary=p_summary,finished_at=clock_timestamp() where id=tick.id returning * into tick;
 end if;
 return jsonb_build_object('recorded',true,'tick_id',tick.id,'status',tick.status,'started_at',tick.started_at,'finished_at',tick.finished_at,
  'duration_ms',greatest(0,round(extract(epoch from tick.finished_at-tick.started_at)*1000)));
end $$;
revoke all on function public.begin_reliability_tick(uuid,text[],boolean),public.finish_reliability_tick(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.begin_reliability_tick(uuid,text[],boolean),public.finish_reliability_tick(uuid,jsonb) to service_role;

-- Append-only ownership observations of existing leases. These records neither
-- claim work nor grant admission and are never a second execution queue.
create table app.reliability_tick_steps(
 tick_id uuid not null references app.reliability_ticks,worker_id uuid not null,
 workspace_id uuid not null references public.workspaces,run_id uuid not null,step_id uuid not null references public.workflow_steps,
 lease_hash text not null check(lease_hash~'^[a-f0-9]{64}$'),observed_at timestamptz not null default clock_timestamp(),
 primary key(tick_id,step_id,lease_hash),foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
alter table app.reliability_tick_steps enable row level security;
revoke all on app.reliability_tick_steps from public,anon,authenticated,service_role;
create trigger runtime_claim_receipts_immutable before update or delete on app.reliability_tick_steps for each row execute function app.append_only();
create index runtime_claim_receipts_workspace on app.reliability_tick_steps(workspace_id,observed_at desc);
create function public.record_workflow_claims(p_tick uuid,p_claims jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare tick app.reliability_ticks;claim jsonb;step public.workflow_steps;n integer:=0;
begin
 if p_claims is null or jsonb_typeof(p_claims)<>'array' or jsonb_array_length(p_claims) not between 1 and 50 or octet_length(p_claims::text)>20000 then
  raise exception 'bounded existing workflow claims required' using errcode='22023';end if;
 if exists(select 1 from jsonb_array_elements(p_claims) incoming(value) group by incoming.value->>'step_id' having count(*)>1) then
  raise exception 'duplicate step claim attribution refused' using errcode='22023';end if;
 select * into tick from app.reliability_ticks where id=p_tick and status='running' and finished_at is null for share;
 if tick.id is null then raise exception 'runtime invocation is no longer current' using errcode='40001';end if;
 for claim in select * from jsonb_array_elements(p_claims) loop
  if jsonb_typeof(claim)<>'object' or not(claim ?& array['step_id','lease_token'])
   or exists(select 1 from jsonb_object_keys(claim) key where key not in('step_id','lease_token')) then
   raise exception 'existing step and lease identifiers required' using errcode='22023';end if;
  select * into step from public.workflow_steps where id=(claim->>'step_id')::uuid and lease=(claim->>'lease_token')::uuid
    and status='leased' and lease_until>clock_timestamp() for share;
  if step.id is null then raise exception 'workflow lease is no longer current' using errcode='40001';end if;
  insert into app.reliability_tick_steps(tick_id,worker_id,workspace_id,run_id,step_id,lease_hash)
   values(tick.id,tick.worker_id,step.workspace_id,step.run_id,step.id,encode(sha256(convert_to(step.lease::text,'UTF8')),'hex')) on conflict do nothing;
  n:=n+1;
 end loop;
 return jsonb_build_object('recorded',true,'claims',n,'tick_id',tick.id,'worker_id',tick.worker_id);
end $$;
revoke all on function public.record_workflow_claims(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.record_workflow_claims(uuid,jsonb) to service_role;

-- Staff see only their own queue/workflow/configuration aggregates. Shared scheduler
-- status/timestamps reveal no other workspace identifiers, workload counts or errors.
create function public.automation_runtime_state(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare tick app.reliability_ticks;success_at timestamptz;scheduler_status text;queue jsonb;catalogue jsonb;own_notifications jsonb;observed timestamptz:=statement_timestamp();
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 select * into tick from app.reliability_ticks order by started_at desc,id desc limit 1;
 select max(finished_at) into success_at from app.reliability_ticks where status='succeeded';
 scheduler_status:=case when tick.id is null then 'unobserved' when tick.started_at<observed-interval '3 minutes' then 'unavailable'
  when tick.status in('failed','interrupted') then 'unavailable' when tick.status='degraded' then 'degraded'
  when tick.status='running' and (success_at is null or success_at<observed-interval '3 minutes') then 'degraded' else 'healthy' end;
 select jsonb_build_object('queue_depth',count(*) filter(where status in('scheduled','leased')),'due',count(*) filter(where status='scheduled' and due_at<=observed),
  'scheduled',count(*) filter(where status='scheduled'),'leased',count(*) filter(where status='leased'),'expired_leases',count(*) filter(where status='leased' and lease_until<=observed),
  'retries',count(*) filter(where status='scheduled' and attempts>0 and last_error is not null),'dead_letters',count(*) filter(where status='failed'),
  'oldest_due_at',min(due_at) filter(where status='scheduled' and due_at<=observed),'oldest_lag_ms',coalesce(greatest(0,round(extract(epoch from observed-min(due_at) filter(where status='scheduled' and due_at<=observed))*1000)),0),
  'approval_waiting',(select count(*) from public.action_requests where workspace_id=p_workspace and status='on_hold'),
  'oldest_waiting_at',(select min(decided_at) from public.action_requests where workspace_id=p_workspace and status='on_hold'),
  'last_run_duration_ms',(select greatest(0,round(extract(epoch from finished_at-started_at)*1000)) from public.workflow_runs where workspace_id=p_workspace and finished_at is not null order by finished_at desc,id desc limit 1))
 into queue from public.workflow_steps where workspace_id=p_workspace;
 select jsonb_build_object('queued',count(*) filter(where delivery.status in('queued','scheduled')),'failed',count(*) filter(where delivery.status='failed'),
   'oldest_due_at',min(delivery.due_at) filter(where delivery.status in('queued','scheduled')))
 into own_notifications from app.notification_deliveries delivery join public.notifications notification on notification.id=delivery.notification_id where notification.workspace_id=p_workspace;
 with latest as(select distinct on(key) * from public.workflow_definitions order by key,version desc), states as(
 select definition.*,case when tick.id is null then false else not exists(select 1 from unnest(definition.steps) step where not((definition.key||'.'||step)=any(tick.registered_handlers))) end registered,
 case
  when definition.status<>'active' then 'planned'
  when definition.key='approval_escalation' then case when exists(select 1 from public.policy_rules rule join public.policies policy on policy.id=rule.policy_id and policy.workspace_id=rule.workspace_id where policy.workspace_id=p_workspace and policy.status='active' and rule.escalation is not null) then 'configured' else 'blocked' end
  when definition.key in('security_assessment','external_lifecycle_projection','observation_freshness') then case when exists(select 1 from public.connections where workspace_id=p_workspace and status='active' and can_discover) then 'configured' else 'blocked' end
  when definition.key='incident_containment' then case when exists(select 1 from public.security_response_policies where workspace_id=p_workspace and automatic_quarantine and enabled_until>observed) then 'configured' else 'blocked' end
  when definition.key='specialist_analysis' then case when exists(select 1 from public.security_specialists where workspace_id=p_workspace and status='active') then 'configured' else 'blocked' end
  else 'unobserved' end configured
 from latest definition
 ), records as(
 select state.key,state.version,state.registered registered_handler,state.status definition_state,state.configured configuration_state,
 case when state.status<>'active' then jsonb_build_array('Definition is not an active implementation')
  when tick.id is null then jsonb_build_array('No authenticated scheduler tick has reported its registered handlers')
  when not state.registered then jsonb_build_array('Required handler is absent from the last authenticated runtime catalogue')
  when state.key='incident_containment' and state.configured='blocked' then jsonb_build_array('Automatic containment requires explicit current expiring policy; authorized manual suspension is a separate path')
  when state.configured='blocked' then jsonb_build_array('Required tenant configuration is unavailable')
  when state.key='specialist_analysis' then jsonb_build_array('Deterministic advisory fallback; live AI provider is not established by scheduler registration')
  when state.configured='unobserved' then jsonb_build_array('Exact authorization and trigger prerequisites must be reviewed for this workflow') else '[]'::jsonb end blockers,
 (select count(*) from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id and run.workspace_id=step.workspace_id where run.workspace_id=p_workspace and run.definition_key=state.key and step.status in('scheduled','leased')) queued,
 (select count(*) from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id and run.workspace_id=step.workspace_id where run.workspace_id=p_workspace and run.definition_key=state.key and step.status='scheduled' and step.due_at<=observed) due,
 (select count(*) from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id and run.workspace_id=step.workspace_id where run.workspace_id=p_workspace and run.definition_key=state.key and step.status='leased') leased,
 (select count(*) from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id and run.workspace_id=step.workspace_id where run.workspace_id=p_workspace and run.definition_key=state.key and step.status='scheduled' and step.attempts>0 and step.last_error is not null) retries,
 (select count(*) from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id and run.workspace_id=step.workspace_id where run.workspace_id=p_workspace and run.definition_key=state.key and step.status='failed') dead_letters,
 (select max(started_at) from public.workflow_runs where workspace_id=p_workspace and definition_key=state.key) last_started_at,
 (select max(finished_at) from public.workflow_runs where workspace_id=p_workspace and definition_key=state.key) last_finished_at,
 (select min(step.due_at) from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id and run.workspace_id=step.workspace_id where run.workspace_id=p_workspace and run.definition_key=state.key and step.status='scheduled') next_due_at,
 exists(select 1 from public.workflow_runs where workspace_id=p_workspace and definition_key=state.key) trigger_verified
 from states state
 ) select coalesce(jsonb_agg(to_jsonb(records) order by key),'[]'::jsonb) into catalogue from records;
 return jsonb_build_object('observed_at',observed,'scheduler',jsonb_build_object('status',scheduler_status,'last_started_at',tick.started_at,'last_finished_at',tick.finished_at,
  'last_success_at',success_at,'last_tick_status',tick.status,'notification_mode',case when tick.id is null then 'unobserved' when tick.summary->'notifications'->>'mode' is not null then tick.summary->'notifications'->>'mode' when tick.notifications_configured then 'configured' else 'disabled' end,
  'stale_after_seconds',180,'limitations',jsonb_build_array('An authenticated tick receipt proves an invocation, not an enabled hosted schedule or provider delivery.','No other tenant workload counts or errors are exposed.')),
  'runtime',queue,'definitions',catalogue,'notifications',own_notifications,
  'limitations',jsonb_build_array('Queue and workflow aggregates are scoped to this workspace.','Failed workflow steps are retained dead letters in the existing queue, not a separate execution system.','Current execution authority and fencing are checked at admission independently of scheduler polling.'));
end $$;
revoke all on function public.automation_runtime_state(uuid) from public,anon,service_role;
grant execute on function public.automation_runtime_state(uuid) to authenticated;
