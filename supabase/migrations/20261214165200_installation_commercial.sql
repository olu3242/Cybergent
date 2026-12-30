-- W08: customer installation, explicit service transitions and protection-preserving entitlements.
create or replace function app.mfa_fresh(p_max_age_seconds integer default 600) returns boolean language sql stable set search_path='' as $$
  select coalesce(auth.jwt()->>'aal','aal1')='aal2' and exists(
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) a
    where a->>'method' in ('totp','phone','webauthn') and (a->>'timestamp') ~ '^[0-9]{1,12}$'
      and to_timestamp((a->>'timestamp')::bigint) between clock_timestamp()-make_interval(secs=>p_max_age_seconds) and clock_timestamp()
  )
$$;
create table public.service_plans (
  id text primary key,
  version integer not null default 1,
  name text not null,
  integration_limit integer not null check(integration_limit>0),
  managed_service boolean not null default false,
  billable boolean not null default false
);
-- Unpriced local product configurations, not commercial offers or paid activation.
insert into public.service_plans values('trial',1,'Local evaluation',10,false,false),('standard',1,'Standard configuration',50,false,true),('managed',1,'Managed service configuration',200,true,true);
create table public.tenant_subscriptions (
  workspace_id uuid primary key references public.workspaces,
  plan_id text not null default 'trial' references public.service_plans,
  status text not null default 'trial' check(status in ('trial','active','transition','suspended','cancelled')),
  trial_expires_at timestamptz not null default clock_timestamp()+interval '14 days',
  current_period_end timestamptz,
  requested_plan text references public.service_plans,
  owner_authorized_by uuid references auth.users,
  owner_authorized_at timestamptz,
  external_subscription_ref text,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default clock_timestamp()
);
create table public.service_usage (
  workspace_id uuid not null references public.workspaces,
  metric text not null check(metric in ('decision','protected_action','integration')),
  source_id text not null,
  occurred_at timestamptz not null default clock_timestamp(),
  primary key(workspace_id,metric,source_id)
);
create index service_usage_reporting on public.service_usage(workspace_id,occurred_at,metric);
create table public.billing_events (
  provider_event_id text primary key,
  workspace_id uuid not null references public.workspaces,
  event_type text not null check(event_type in ('activated','renewed','cancelled','payment_failed')),
  received_at timestamptz not null default clock_timestamp(),
  payload_digest text not null check(payload_digest ~ '^[0-9a-f]{64}$')
);
create table public.customer_support_cases (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
  submitted_by uuid not null references auth.users, category text not null check(category in ('installation','security','billing','offboarding')),
  summary text not null check(length(summary) between 1 and 500), status text not null default 'open' check(status in ('open','in_review','resolved')),
  created_at timestamptz not null default clock_timestamp()
);
alter table public.service_plans enable row level security;
create policy plans_read on public.service_plans for select to authenticated using(true);
grant select on public.service_plans to authenticated;
alter table public.tenant_subscriptions enable row level security;
alter table public.service_usage enable row level security;
alter table public.billing_events enable row level security;
alter table public.customer_support_cases enable row level security;
create policy subscriptions_read on public.tenant_subscriptions for select to authenticated using(app.is_staff(workspace_id));
create policy usage_read on public.service_usage for select to authenticated using(app.is_staff(workspace_id));
create policy support_read on public.customer_support_cases for select to authenticated using(app.is_staff(workspace_id));
grant select on public.tenant_subscriptions,public.service_usage,public.customer_support_cases to authenticated;

create function app.start_service_trial() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.tenant_subscriptions(workspace_id) values(new.id); return new; end $$;
create trigger workspace_trial after insert on public.workspaces for each row execute function app.start_service_trial();
insert into public.tenant_subscriptions(workspace_id) select id from public.workspaces;

create function app.has_entitlement(p_workspace uuid,p_feature text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare s public.tenant_subscriptions; p public.service_plans;
begin
  -- Subscription state never removes protection, incident response, existing
  -- evidence access or data export. Suspension limits new optional service use.
  if p_feature=any(array['mandatory_protection','incident_response','evidence_access','data_export']) then return true; end if;
  select * into s from public.tenant_subscriptions where workspace_id=p_workspace;
  if not found or s.status not in ('active','trial') or (s.status='trial' and s.trial_expires_at<=clock_timestamp())
    or (s.status='active' and (s.current_period_end is null or s.current_period_end<=clock_timestamp())) then return false; end if;
  select * into p from public.service_plans where id=s.plan_id;
  if p_feature='connector.install' then return (select count(*) from public.connections where workspace_id=p_workspace)<p.integration_limit; end if;
  if p_feature='connector.reconnect' then return true; end if;
  if p_feature='managed_provider' then return p.managed_service; end if;
  return false;
end $$;
revoke all on function app.has_entitlement(uuid,text) from public,anon,authenticated;

alter table public.connections
  add column installation_method text not null default 'application_sdk' check(installation_method in ('application_sdk','api_gateway','server_middleware','agent_runtime','identity_provider','telemetry')),
  add column installed_by uuid references auth.users,
  add column mandatory_enforcement boolean not null default false,
  add column disconnected_at timestamptz;
update public.connections set mandatory_enforcement=can_enforce;
create function app.guard_connector_installation() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    perform workspace_id from public.tenant_subscriptions where workspace_id=new.workspace_id for update;
    if not app.has_entitlement(new.workspace_id,'connector.install') then raise exception 'new connector installation unavailable; existing mandatory protection remains active' using errcode='42501'; end if;
    new.installed_by:=auth.uid();
  elsif old.mandatory_enforcement and not new.can_enforce then
    raise exception 'mandatory enforcement cannot become monitor-only; suspend the connection for safe rollback' using errcode='P0001';
  end if;
  new.mandatory_enforcement:=new.can_enforce or (tg_op='UPDATE' and old.mandatory_enforcement);
  return new;
end $$;
create trigger connector_installation_guard before insert or update on public.connections for each row execute function app.guard_connector_installation();

create function app.meter_security_service() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='connections' then
    insert into public.service_usage(workspace_id,metric,source_id) values(new.workspace_id,'integration',new.id::text) on conflict do nothing;
  else
    insert into public.service_usage(workspace_id,metric,source_id) values(new.workspace_id,'decision',new.id::text) on conflict do nothing;
    if new.sensitivity in ('protected','sensitive') then insert into public.service_usage(workspace_id,metric,source_id) values(new.workspace_id,'protected_action',new.id::text) on conflict do nothing; end if;
  end if;
  return new;
end $$;
create trigger connection_usage after insert on public.connections for each row execute function app.meter_security_service();
create trigger decision_usage after insert on public.action_requests for each row execute function app.meter_security_service();

create function public.admin_service_transition(p_workspace uuid,p_operation text,p_plan text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.tenant_subscriptions;
begin
  perform app.require_role(p_workspace,array['owner']::public.workspace_role[]);
  select * into s from public.tenant_subscriptions where workspace_id=p_workspace for update;
  if p_operation='request_plan' then
    if p_plan is null or not exists(select 1 from public.service_plans where id=p_plan and billable) then raise exception 'unknown billable plan' using errcode='22023'; end if;
    update public.tenant_subscriptions set requested_plan=p_plan,owner_authorized_by=auth.uid(),owner_authorized_at=clock_timestamp(),updated_at=clock_timestamp() where workspace_id=p_workspace returning * into s;
  elsif p_operation='cancel' then
    update public.tenant_subscriptions set cancel_at_period_end=true,requested_plan=null,updated_at=clock_timestamp() where workspace_id=p_workspace returning * into s;
  elsif p_operation='suspend' then
    update public.tenant_subscriptions set status='suspended',requested_plan=null,updated_at=clock_timestamp() where workspace_id=p_workspace returning * into s;
  elsif p_operation='offboard' then
    if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required for offboarding' using errcode='28000'; end if;
    -- Never erase evidence or turn protection advisory. All protected routes
    -- are explicitly suspended and must reject execution after disconnection.
    update public.connections set status='disabled',disabled_at=clock_timestamp(),disconnected_at=clock_timestamp(),verified_at=null where workspace_id=p_workspace;
    update public.api_keys set revoked_at=coalesce(revoked_at,clock_timestamp()),revoked_by=auth.uid() where workspace_id=p_workspace;
    update public.tenant_subscriptions set status='cancelled',requested_plan=null,cancel_at_period_end=true,updated_at=clock_timestamp() where workspace_id=p_workspace returning * into s;
  else raise exception 'unsupported service transition' using errcode='22023'; end if;
  perform app.audit(p_workspace,'service.transition','workspace',p_workspace::text,'Owner requested service transition',jsonb_build_object('operation',p_operation,'requested_plan',p_plan,'protection_preserved',true),true);
  return to_jsonb(s);
end $$;
revoke all on function public.admin_service_transition(uuid,text,text) from public,anon,service_role;
grant execute on function public.admin_service_transition(uuid,text,text) to authenticated;

-- The billing adapter authenticates the signed event first. This privileged
-- function can fulfill only the owner's recorded request and cannot add members.
create function public.apply_billing_event(p_workspace uuid,p_event text,p_type text,p_plan text,p_subscription text,p_period_end timestamptz,p_digest text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.tenant_subscriptions;
begin
  select * into s from public.tenant_subscriptions where workspace_id=p_workspace for update;
  if not found then raise exception 'subscription not found' using errcode='P0002'; end if;
  if exists(select 1 from public.billing_events where provider_event_id=p_event) then
    if not exists(select 1 from public.billing_events where provider_event_id=p_event and workspace_id=p_workspace and payload_digest=p_digest) then raise exception 'conflicting billing event' using errcode='23505'; end if;
    return jsonb_build_object('replay',true);
  end if;
  if p_type in ('activated','renewed') then
    if p_period_end<=clock_timestamp() or p_period_end is null or nullif(p_subscription,'') is null
      or (p_type='activated' and (s.requested_plan is distinct from p_plan or s.owner_authorized_by is null or s.owner_authorized_at<clock_timestamp()-interval '1 day' or s.status in ('suspended','cancelled')
        or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=s.owner_authorized_by and role='owner')))
      or (p_type='renewed' and (s.plan_id is distinct from p_plan or s.external_subscription_ref is distinct from p_subscription or s.cancel_at_period_end or s.status not in ('active','transition')))
      or not exists(select 1 from public.service_plans where id=p_plan and billable) then raise exception 'billing event lacks current owner authorization' using errcode='42501'; end if;
    update public.tenant_subscriptions set plan_id=p_plan,status='active',external_subscription_ref=p_subscription,current_period_end=p_period_end,requested_plan=null,cancel_at_period_end=false,updated_at=clock_timestamp() where workspace_id=p_workspace;
  elsif p_type in ('cancelled','payment_failed') then
    if s.external_subscription_ref is distinct from p_subscription then raise exception 'billing subscription mismatch' using errcode='42501'; end if;
    update public.tenant_subscriptions set status='transition',cancel_at_period_end=true,updated_at=clock_timestamp() where workspace_id=p_workspace;
  else raise exception 'unsupported billing event' using errcode='22023'; end if;
  insert into public.billing_events(provider_event_id,workspace_id,event_type,payload_digest) values(p_event,p_workspace,p_type,p_digest);
  insert into public.events(workspace_id,type,actor_type,subject_type,subject_id,summary,payload) values(p_workspace,'billing.processed','system','workspace',p_workspace::text,'Authenticated billing event processed; mandatory protection preserved',jsonb_build_object('type',p_type,'event_id',p_event));
  return jsonb_build_object('replay',false,'protection_preserved',true);
end $$;
revoke all on function public.apply_billing_event(uuid,text,text,text,text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.apply_billing_event(uuid,text,text,text,text,timestamptz,text) to service_role;

create function public.customer_service_report(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform app.require_role(p_workspace,array['owner','security_admin','integration_admin','analyst','auditor']::public.workspace_role[]);
  select jsonb_build_object('subscription',to_jsonb(s),'effective_status',case when (s.status='trial' and s.trial_expires_at<=clock_timestamp()) or (s.status='active' and s.current_period_end<=clock_timestamp()) then 'transition' else s.status end,
    'plan',to_jsonb(p),'mandatory_protection',true,'can_install',app.has_entitlement(p_workspace,'connector.install'),
    'usage',coalesce((select jsonb_object_agg(metric,n) from (select metric,count(*) n from public.service_usage where workspace_id=p_workspace and occurred_at>=date_trunc('month',clock_timestamp()) group by metric) u),'{}'::jsonb)) into result
  from public.tenant_subscriptions s join public.service_plans p on p.id=s.plan_id where s.workspace_id=p_workspace;
  return result;
end $$;
revoke all on function public.customer_service_report(uuid) from public,anon,service_role;
grant execute on function public.customer_service_report(uuid) to authenticated;

create function public.admin_support_case(p_workspace uuid,p_category text,p_summary text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.customer_support_cases;
begin
  perform app.require_role(p_workspace,array['owner','security_admin','integration_admin','analyst','auditor']::public.workspace_role[]);
  insert into public.customer_support_cases(workspace_id,submitted_by,category,summary) values(p_workspace,auth.uid(),p_category,p_summary) returning * into v;
  perform app.audit(p_workspace,'support.created','support_case',v.id::text,'Customer support case created',jsonb_build_object('category',p_category));
  return to_jsonb(v);
end $$;
revoke all on function public.admin_support_case(uuid,text,text) from public,anon,service_role;
grant execute on function public.admin_support_case(uuid,text,text) to authenticated;

create function public.admin_managed_access(p_workspace uuid,p_user uuid,p_roles public.workspace_role[],p_revoke boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.require_role(p_workspace,array['owner']::public.workspace_role[]);
  if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='28000'; end if;
  if not p_roles <@ array['analyst','auditor']::public.workspace_role[] or cardinality(p_roles)=0 then raise exception 'managed access is limited to analyst or auditor' using errcode='22023'; end if;
  if p_revoke then delete from public.memberships where workspace_id=p_workspace and user_id=p_user and role=any(p_roles);
  else
    if not app.has_entitlement(p_workspace,'managed_provider') then raise exception 'managed service entitlement required' using errcode='42501'; end if;
    insert into public.memberships(workspace_id,user_id,role) select p_workspace,p_user,unnest(p_roles) on conflict do nothing;
  end if;
  perform app.audit(p_workspace,'managed_access.updated','user',p_user::text,'Owner updated scoped managed service access',jsonb_build_object('roles',p_roles,'revoked',p_revoke),true);
  return jsonb_build_object('workspace_id',p_workspace,'user_id',p_user,'roles',p_roles,'revoked',p_revoke);
end $$;
revoke all on function public.admin_managed_access(uuid,uuid,public.workspace_role[],boolean) from public,anon,service_role;
grant execute on function public.admin_managed_access(uuid,uuid,public.workspace_role[],boolean) to authenticated;

create function public.admin_installation_action(p_workspace uuid,p_connection uuid,p_operation text,p_method text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.connections;
begin
  perform app.require_role(p_workspace,array['owner','integration_admin']::public.workspace_role[]);
  select * into c from public.connections where workspace_id=p_workspace and id=p_connection for update;
  if not found then raise exception 'connection not found' using errcode='P0002'; end if;
  if p_operation='configure' then
    if p_method is null or p_method not in ('application_sdk','api_gateway','server_middleware','agent_runtime','identity_provider','telemetry') then raise exception 'unsupported installation method' using errcode='22023'; end if;
    update public.connections set installation_method=p_method,updated_at=clock_timestamp() where id=c.id returning * into c;
  elsif p_operation in ('disconnect','rollback') then
    update public.connections set status='disabled',disabled_at=clock_timestamp(),disconnected_at=clock_timestamp(),verified_at=null,updated_at=clock_timestamp() where id=c.id returning * into c;
  elsif p_operation='reconnect' then
    if not app.has_entitlement(p_workspace,'connector.reconnect') then raise exception 'service transition prevents new connector activation; existing mandatory protection remains active' using errcode='42501'; end if;
    update public.connections set status='active',disabled_at=null,disconnected_at=null,verified_at=null,updated_at=clock_timestamp() where id=c.id returning * into c;
  else raise exception 'unsupported installation operation' using errcode='22023'; end if;
  perform app.audit(p_workspace,'installation.updated','connection',c.id::text,'Installation state changed',jsonb_build_object('operation',p_operation,'method',c.installation_method,'mandatory_enforcement',c.mandatory_enforcement),true);
  return to_jsonb(c);
end $$;
revoke all on function public.admin_installation_action(uuid,uuid,text,text) from public,anon,service_role;
grant execute on function public.admin_installation_action(uuid,uuid,text,text) to authenticated;
