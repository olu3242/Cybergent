-- B46–48: unpriced configurations, ordered inbound billing and in-app service
-- operations. No payment, provider provisioning or external delivery authority.
create table public.service_plan_versions (
 plan_id text not null references public.service_plans,version integer not null check(version>0),
 name text not null check(length(name) between 1 and 100),integration_limit integer not null check(integration_limit between 1 and 10000),
 managed_service boolean not null,trial_days integer not null default 14 check(trial_days between 1 and 90),
 publication_class text not null default 'unpriced_local_configuration' check(publication_class='unpriced_local_configuration'),
 published_by uuid references auth.users,published_at timestamptz not null default clock_timestamp(),primary key(plan_id,version)
);
insert into public.service_plan_versions(plan_id,version,name,integration_limit,managed_service) select id,version,name,integration_limit,managed_service from public.service_plans;
alter table public.service_plan_versions enable row level security;
create policy plan_versions_read on public.service_plan_versions for select to authenticated using(true);
grant select on public.service_plan_versions to authenticated;
create function app.commercial_append_only() returns trigger language plpgsql set search_path='' as $$begin raise exception 'commercial history is append-only' using errcode='42501';end $$;
create trigger plan_versions_immutable before update or delete on public.service_plan_versions for each row execute function app.commercial_append_only();
alter table public.tenant_subscriptions add column plan_version integer not null default 1,add column requested_plan_version integer,
 add column billing_sequence bigint not null default 0,add column billing_occurred_at timestamptz,
 add foreign key(plan_id,plan_version) references public.service_plan_versions(plan_id,version),
 add foreign key(requested_plan,requested_plan_version) references public.service_plan_versions(plan_id,version);
create or replace function app.start_service_trial() returns trigger language plpgsql security definer set search_path='' as $$
declare v public.service_plan_versions;begin
 select * into v from public.service_plan_versions where plan_id='trial' order by version desc limit 1;
 insert into public.tenant_subscriptions(workspace_id,plan_version,trial_expires_at) values(new.id,v.version,clock_timestamp()+make_interval(days=>v.trial_days));return new;
end $$;

create function public.publish_service_plan_version(p_plan text,p_settings jsonb,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current public.service_plans;result public.service_plan_versions;
begin
 if not app.is_platform_admin() then raise exception 'platform administrator required' using errcode='42501';end if;
 perform app.require_fresh_approval_mfa();perform app.require_governance_metadata(p_settings);
 if jsonb_typeof(p_settings) is distinct from 'object' or not(p_settings ?& array['name','integration_limit','managed_service','trial_days'])
  or exists(select 1 from jsonb_object_keys(p_settings) key where key not in('name','integration_limit','managed_service','trial_days'))
  or jsonb_typeof(p_settings->'managed_service') is distinct from 'boolean'
  or coalesce(p_settings->>'integration_limit','')!~'^[0-9]{1,5}$' or coalesce(p_settings->>'trial_days','')!~'^[0-9]{1,2}$' then raise exception 'bounded unpriced plan settings required' using errcode='22023';end if;
 select * into current from public.service_plans where id=p_plan for update;
 if current.id is null or current.version is distinct from p_expected_version then raise exception 'plan version changed or unavailable' using errcode='P0001';end if;
 insert into public.service_plan_versions(plan_id,version,name,integration_limit,managed_service,trial_days,published_by)
 values(p_plan,current.version+1,p_settings->>'name',(p_settings->>'integration_limit')::int,(p_settings->>'managed_service')::boolean,(p_settings->>'trial_days')::int,auth.uid()) returning * into result;
 -- Legacy v1 fixtures retain their existing catalogue contract. The ceiling may
 -- rise, while every versioned tenant is independently capped by its pinned row.
 update public.service_plans set version=result.version,integration_limit=greatest(integration_limit,result.integration_limit),managed_service=managed_service or result.managed_service where id=p_plan;
 return to_jsonb(result)||jsonb_build_object('charge_created',false,'commercial_validation','UNVERIFIED');
end $$;
create function public.request_service_plan_version(p_workspace uuid,p_plan text,p_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result public.tenant_subscriptions;
begin
 perform app.require_role(p_workspace,'{owner}');perform app.require_fresh_approval_mfa();
 if not exists(select 1 from public.service_plan_versions v join public.service_plans p on p.id=v.plan_id where v.plan_id=p_plan and v.version=p_version and p.billable) then raise exception 'unknown unpriced billable configuration' using errcode='22023';end if;
 select * into result from public.tenant_subscriptions where workspace_id=p_workspace for update;
 if result.status in('suspended','cancelled') then raise exception 'suspended service requires a separately reviewed recovery' using errcode='42501';end if;
 update public.tenant_subscriptions set requested_plan=p_plan,requested_plan_version=p_version,owner_authorized_by=auth.uid(),owner_authorized_at=clock_timestamp(),updated_at=clock_timestamp() where workspace_id=p_workspace returning * into result;
 perform app.audit(p_workspace,'service.version_requested','workspace',p_workspace::text,'Owner requested an unpriced service configuration',jsonb_build_object('plan',p_plan,'version',p_version,'charge_created',false,'protection_preserved',true));
 return to_jsonb(result)||jsonb_build_object('charge_created',false);
end $$;
-- A legacy request cannot reuse an earlier version-pinned MFA authorization.
-- Existing W08 callers remain supported, but ordered activation always needs
-- the separate exact-version owner request above.
alter function public.admin_service_transition(uuid,text,text) set schema app;
alter function app.admin_service_transition(uuid,text,text) rename to admin_service_transition_before_b46;
revoke all on function app.admin_service_transition_before_b46(uuid,text,text) from public,anon,authenticated,service_role;
create function public.admin_service_transition(p_workspace uuid,p_operation text,p_plan text default null) returns jsonb
language plpgsql security definer set search_path='' as $$declare result jsonb;begin
 result:=app.admin_service_transition_before_b46(p_workspace,p_operation,p_plan);
 update public.tenant_subscriptions set requested_plan_version=null where workspace_id=p_workspace;
 return result||jsonb_build_object('requested_plan_version',null);
end $$;
revoke all on function public.admin_service_transition(uuid,text,text) from public,anon,service_role;
grant execute on function public.admin_service_transition(uuid,text,text) to authenticated;
alter function app.has_entitlement(uuid,text) rename to has_entitlement_before_b46;
create function app.has_entitlement(p_workspace uuid,p_feature text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare s public.tenant_subscriptions;v public.service_plan_versions;
begin
 if p_feature=any(array['mandatory_protection','incident_response','evidence_access','data_export']) then return true;end if;
 if not app.has_entitlement_before_b46(p_workspace,p_feature) then return false;end if;
 select * into s from public.tenant_subscriptions where workspace_id=p_workspace;
 select * into v from public.service_plan_versions where plan_id=s.plan_id and version=s.plan_version;
 if v.plan_id is null then return false;end if;
 if p_feature='connector.install' then return(select count(*) from public.connections where workspace_id=p_workspace)<v.integration_limit;end if;
 if p_feature='managed_provider' then return v.managed_service;end if;
 return p_feature='connector.reconnect';
end $$;
revoke all on function app.has_entitlement_before_b46(uuid,text),app.has_entitlement(uuid,text),app.commercial_append_only() from public,anon,authenticated,service_role;

create table public.commercial_billing_receipts (
 provider_event_id text primary key check(provider_event_id~'^[A-Za-z0-9_.:-]{1,200}$'),workspace_id uuid not null references public.workspaces,
 sequence bigint not null check(sequence>0),event_type text not null check(event_type in('activated','renewed','cancelled','payment_failed','invoice_issued','invoice_paid','invoice_void')),
 subscription_ref text not null check(subscription_ref~'^[A-Za-z0-9_.:-]{1,200}$'),occurred_at timestamptz not null,
 payload_digest text not null check(payload_digest~'^[a-f0-9]{64}$'),received_at timestamptz not null default clock_timestamp(),unique(workspace_id,sequence)
);
create table public.customer_invoice_history (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,provider_event_id text not null unique references public.commercial_billing_receipts,
 invoice_ref text not null check(invoice_ref~'^[A-Za-z0-9_.:-]{1,200}$'),sequence bigint not null,status text not null check(status in('issued','paid','void')),
 amount_minor bigint not null check(amount_minor between 0 and 1000000000),currency text not null check(currency~'^[A-Z]{3}$'),recorded_at timestamptz not null default clock_timestamp()
);
alter table public.commercial_billing_receipts enable row level security;alter table public.customer_invoice_history enable row level security;
create policy commercial_receipts_read on public.commercial_billing_receipts for select to authenticated using(app.has_role(workspace_id,'{owner,security_admin,auditor}'));
create policy invoice_history_read on public.customer_invoice_history for select to authenticated using(app.has_role(workspace_id,'{owner,security_admin,auditor}'));
grant select on public.commercial_billing_receipts,public.customer_invoice_history to authenticated;
create trigger commercial_receipts_immutable before update or delete on public.commercial_billing_receipts for each row execute function app.commercial_append_only();
create trigger invoice_history_immutable before update or delete on public.customer_invoice_history for each row execute function app.commercial_append_only();

-- The legacy development RPC cannot override any tenant that has adopted the
-- ordered envelope. The public HTTP adapter accepts only the ordered envelope.
alter function public.apply_billing_event(uuid,text,text,text,text,timestamptz,text) set schema app;
alter function app.apply_billing_event(uuid,text,text,text,text,timestamptz,text) rename to apply_billing_event_before_b46;
revoke all on function app.apply_billing_event_before_b46(uuid,text,text,text,text,timestamptz,text) from public,anon,authenticated,service_role;
create function public.apply_billing_event(p_workspace uuid,p_event text,p_type text,p_plan text,p_subscription text,p_period_end timestamptz,p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$declare result jsonb;s public.tenant_subscriptions;begin
 perform app.require_governance_metadata(jsonb_build_object('event',p_event,'subscription',p_subscription));
 select * into s from public.tenant_subscriptions where workspace_id=p_workspace for update;
 if s.billing_sequence>0 then raise exception 'ordered billing envelope required; legacy event cannot override established order' using errcode='42501';end if;
 if p_type in('activated','renewed') and s.current_period_end is not null and p_period_end<s.current_period_end then raise exception 'billing period cannot shorten' using errcode='22023';end if;
 result:=app.apply_billing_event_before_b46(p_workspace,p_event,p_type,p_plan,p_subscription,p_period_end,p_digest);
 if p_type='activated' and result->>'replay'='false' then update public.tenant_subscriptions set plan_version=coalesce(s.requested_plan_version,1),requested_plan_version=null where workspace_id=p_workspace;end if;
 return result;
end $$;
create function public.apply_ordered_billing_event(p_workspace uuid,p_event text,p_type text,p_plan text,p_plan_version integer,p_subscription text,p_period_end timestamptz,p_digest text,p_sequence bigint,p_occurred_at timestamptz,p_invoice jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.tenant_subscriptions;prior public.commercial_billing_receipts;result jsonb;invoice_status text;last_invoice public.customer_invoice_history;
begin
 perform app.require_governance_metadata(jsonb_build_object('event',p_event,'subscription',p_subscription,'invoice',p_invoice));
 if p_event!~'^[A-Za-z0-9_.:-]{1,200}$' or p_subscription!~'^[A-Za-z0-9_.:-]{1,200}$' or p_digest!~'^[a-f0-9]{64}$'
  or p_event is null or p_subscription is null or p_digest is null or p_sequence is null or p_sequence<1 or p_occurred_at is null
  or p_occurred_at>clock_timestamp()+interval '5 minutes' or p_type not in('activated','renewed','cancelled','payment_failed','invoice_issued','invoice_paid','invoice_void') or p_type is null then raise exception 'invalid ordered billing envelope' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-event:'||p_event,0));
 select * into s from public.tenant_subscriptions where workspace_id=p_workspace for update;
 if s.workspace_id is null then raise exception 'subscription unavailable' using errcode='P0002';end if;
 select * into prior from public.commercial_billing_receipts where provider_event_id=p_event;
 if prior.provider_event_id is not null then
  if prior.workspace_id is distinct from p_workspace or prior.payload_digest is distinct from p_digest or prior.sequence is distinct from p_sequence then raise exception 'conflicting billing event' using errcode='23505';end if;
  return jsonb_build_object('replay',true,'sequence',prior.sequence,'protection_preserved',true);
 end if;
 if p_sequence<>s.billing_sequence+1 or(p_occurred_at<s.billing_occurred_at) then raise exception 'billing event out of order; reconcile missing or stale event' using errcode='P0001';end if;
 if p_type in('activated','renewed') then
  if p_period_end is null or(s.current_period_end is not null and p_period_end<s.current_period_end) then raise exception 'billing period cannot shorten' using errcode='22023';end if;
  if p_type='activated' and(s.requested_plan is distinct from p_plan or s.requested_plan_version is distinct from p_plan_version) then raise exception 'current owner authorization for exact plan version required' using errcode='42501';end if;
  if p_type='renewed' and(s.plan_version is distinct from p_plan_version) then raise exception 'renewal plan version changed' using errcode='42501';end if;
  result:=app.apply_billing_event_before_b46(p_workspace,p_event,p_type,p_plan,p_subscription,p_period_end,p_digest);
  update public.tenant_subscriptions set plan_version=p_plan_version,requested_plan_version=null where workspace_id=p_workspace;
 elsif p_type in('cancelled','payment_failed') then
  result:=app.apply_billing_event_before_b46(p_workspace,p_event,p_type,p_plan,p_subscription,p_period_end,p_digest);
 else
  if s.external_subscription_ref is distinct from p_subscription or s.status in('suspended','cancelled') then raise exception 'current subscription required for invoice history' using errcode='42501';end if;
 end if;
 if p_type like 'invoice_%' and p_invoice is null then raise exception 'invoice receipt required' using errcode='22023';end if;
 if p_invoice is not null then
  if jsonb_typeof(p_invoice) is distinct from 'object' or not(p_invoice ?& array['ref','status','amount_minor','currency'])
   or exists(select 1 from jsonb_object_keys(p_invoice) key where key not in('ref','status','amount_minor','currency'))
   or coalesce(p_invoice->>'ref','')!~'^[A-Za-z0-9_.:-]{1,200}$' or coalesce(p_invoice->>'amount_minor','')!~'^[0-9]{1,10}$'
   or coalesce(p_invoice->>'currency','')!~'^[A-Z]{3}$' or coalesce(p_invoice->>'status','') not in('issued','paid','void')
   or(p_type like 'invoice_%' and p_invoice->>'status'<>substring(p_type from 9)) then raise exception 'bounded non-sensitive invoice receipt required' using errcode='22023';end if;
  select * into last_invoice from public.customer_invoice_history where workspace_id=p_workspace and invoice_ref=p_invoice->>'ref' order by sequence desc limit 1;
  invoice_status:=p_invoice->>'status';
  if last_invoice.id is not null and(last_invoice.status in('paid','void') or last_invoice.amount_minor is distinct from(p_invoice->>'amount_minor')::bigint or last_invoice.currency is distinct from p_invoice->>'currency') then raise exception 'invoice terminal state or immutable amount cannot change' using errcode='P0001';end if;
 end if;
 insert into public.commercial_billing_receipts(provider_event_id,workspace_id,sequence,event_type,subscription_ref,occurred_at,payload_digest) values(p_event,p_workspace,p_sequence,p_type,p_subscription,p_occurred_at,p_digest);
 if p_invoice is not null then insert into public.customer_invoice_history(workspace_id,provider_event_id,invoice_ref,sequence,status,amount_minor,currency) values(p_workspace,p_event,p_invoice->>'ref',p_sequence,invoice_status,(p_invoice->>'amount_minor')::bigint,p_invoice->>'currency');end if;
 update public.tenant_subscriptions set billing_sequence=p_sequence,billing_occurred_at=p_occurred_at where workspace_id=p_workspace;
 insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload) values(p_workspace,'billing.ordered_receipt','system','billing:authenticated_inbound','workspace',p_workspace::text,'Ordered authenticated billing assertion recorded; no charge initiated','reported',jsonb_build_object('sequence',p_sequence,'type',p_type,'charge_created',false,'protection_preserved',true));
 return jsonb_build_object('replay',false,'sequence',p_sequence,'protection_preserved',true,'charge_created',false,'assurance','authenticated_provider_assertion');
end $$;
revoke all on function public.apply_billing_event(uuid,text,text,text,text,timestamptz,text),public.apply_ordered_billing_event(uuid,text,text,text,integer,text,timestamptz,text,bigint,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.apply_billing_event(uuid,text,text,text,text,timestamptz,text),public.apply_ordered_billing_event(uuid,text,text,text,integer,text,timestamptz,text,bigint,timestamptz,jsonb) to service_role;

alter table public.customer_support_cases add column assigned_role public.workspace_role,add column response_due_at timestamptz,
 add column first_response_at timestamptz,add column resolved_at timestamptz,add column revision integer not null default 1;
create table public.customer_support_history (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,case_id uuid not null references public.customer_support_cases,
 revision integer not null,status text not null,actor_id uuid references auth.users,reason text not null check(length(reason) between 1 and 1000),recorded_at timestamptz not null default clock_timestamp(),unique(case_id,revision)
);
create table app.customer_support_requests (
 workspace_id uuid not null references public.workspaces,idempotency_key text not null,request_digest text not null,case_id uuid not null references public.customer_support_cases,primary key(workspace_id,idempotency_key)
);
create table public.customer_service_messages (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,kind text not null check(kind in('onboarding','diagnostic','posture','incident','support_sla','education','renewal')),
 dedupe_key text not null,summary text not null check(length(summary) between 1 and 500),payload jsonb not null default '{}',recorded_at timestamptz not null default clock_timestamp(),unique(workspace_id,dedupe_key)
);
alter table public.customer_support_history enable row level security;alter table public.customer_service_messages enable row level security;alter table app.customer_support_requests enable row level security;
create policy support_history_read on public.customer_support_history for select to authenticated using(app.is_staff(workspace_id));
create policy customer_messages_read on public.customer_service_messages for select to authenticated using(app.is_staff(workspace_id));
grant select on public.customer_support_history,public.customer_service_messages to authenticated;
revoke all on app.customer_support_requests from public,anon,authenticated,service_role;
create trigger support_history_immutable before update or delete on public.customer_support_history for each row execute function app.commercial_append_only();
create trigger customer_messages_immutable before update or delete on public.customer_service_messages for each row execute function app.commercial_append_only();
create function app.route_customer_support() returns trigger language plpgsql security definer set search_path='' as $$begin
 perform app.require_governance_metadata(to_jsonb(new.summary));
 new.assigned_role:=(case new.category when 'security' then 'security_admin' when 'installation' then 'integration_admin' else 'owner' end)::public.workspace_role;
 new.response_due_at:=new.created_at+case new.category when 'security' then interval '1 hour' when 'billing' then interval '24 hours' else interval '4 hours' end;
 return new;
end $$;
create trigger customer_support_route before insert on public.customer_support_cases for each row execute function app.route_customer_support();
update public.customer_support_cases set assigned_role=(case category when 'security' then 'security_admin' when 'installation' then 'integration_admin' else 'owner' end)::public.workspace_role,
 response_due_at=created_at+case category when 'security' then interval '1 hour' when 'billing' then interval '24 hours' else interval '4 hours' end;
alter table public.customer_support_cases alter column assigned_role set not null,alter column response_due_at set not null;
create function public.request_customer_support(p_workspace uuid,p_category text,p_summary text,p_idempotency_key text) returns jsonb
language plpgsql security definer set search_path='' as $$declare receipt app.customer_support_requests;digest text;result jsonb;begin
 perform app.require_role(p_workspace,'{owner,security_admin,integration_admin,analyst,auditor}');perform app.require_governance_metadata(to_jsonb(p_summary));
 if p_idempotency_key is null or p_idempotency_key!~'^[A-Za-z0-9_.:-]{8,120}$' then raise exception 'bounded support idempotency key required' using errcode='22023';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('category',p_category,'summary',p_summary,'requester',auth.uid())::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('support-request:'||p_workspace::text||':'||p_idempotency_key,0));
 select * into receipt from app.customer_support_requests where workspace_id=p_workspace and idempotency_key=p_idempotency_key;
 if receipt.case_id is not null then
  if receipt.request_digest<>digest then raise exception 'support key used with different input' using errcode='23505';end if;
  return jsonb_build_object('id',receipt.case_id,'replay',true);
 end if;
 result:=public.admin_support_case(p_workspace,p_category,p_summary);
 insert into app.customer_support_requests values(p_workspace,p_idempotency_key,digest,(result->>'id')::uuid);
 return result||jsonb_build_object('replay',false);
end $$;
create function public.review_customer_support(p_workspace uuid,p_case uuid,p_revision integer,p_status text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$declare c public.customer_support_cases;begin
 perform app.require_governance_metadata(to_jsonb(p_reason));
 select * into c from public.customer_support_cases where workspace_id=p_workspace and id=p_case for update;
 if c.id is null or not app.has_role(p_workspace,array['owner'::public.workspace_role,c.assigned_role]) then raise exception 'current routed support role required' using errcode='42501';end if;
 if c.revision is distinct from p_revision or c.status='resolved' then raise exception 'support case changed or already resolved' using errcode='P0001';end if;
 if p_status is null or p_status not in('in_review','resolved') or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'bounded support review required' using errcode='22023';end if;
 if p_status='resolved' and c.category in('security','offboarding') then perform app.require_fresh_approval_mfa();end if;
 update public.customer_support_cases set status=p_status,revision=revision+1,first_response_at=coalesce(first_response_at,clock_timestamp()),resolved_at=case when p_status='resolved' then clock_timestamp() end where id=c.id returning * into c;
 insert into public.customer_support_history(workspace_id,case_id,revision,status,actor_id,reason) values(p_workspace,c.id,c.revision,c.status,auth.uid(),p_reason);
 perform app.audit(p_workspace,'support.reviewed','support_case',c.id::text,'Current routed staff role updated support case',jsonb_build_object('revision',c.revision,'status',c.status,'security_authority','none'));
 return to_jsonb(c);
end $$;

insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('customer_success',1,'Customer service monitoring','In-app diagnostics, support routing and SLA reminders only','workspace created',array['check'],'active');
create table public.customer_success_controls (
 workspace_id uuid primary key references public.workspaces,enabled boolean not null,revision integer not null default 1,
 authorized_by uuid not null references auth.users,enabled_until timestamptz not null,updated_at timestamptz not null default clock_timestamp()
);
alter table public.customer_success_controls enable row level security;
create policy customer_success_controls_read on public.customer_success_controls for select to authenticated using(app.is_staff(workspace_id));
grant select on public.customer_success_controls to authenticated;
create function public.configure_customer_success(p_workspace uuid,p_enabled boolean,p_until timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$declare s public.tenant_subscriptions;c public.customer_success_controls;begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 select * into s from public.tenant_subscriptions where workspace_id=p_workspace for share;
 if s.workspace_id is null or s.status='cancelled' then raise exception 'offboarded service cannot enable monitoring' using errcode='42501';end if;
 if p_enabled is null or p_until is null or p_until<=clock_timestamp() or p_until>clock_timestamp()+interval '30 days' then raise exception 'bounded in-app monitoring authorization required' using errcode='22023';end if;
 insert into public.customer_success_controls(workspace_id,enabled,authorized_by,enabled_until) values(p_workspace,p_enabled,auth.uid(),p_until)
 on conflict(workspace_id) do update set enabled=excluded.enabled,authorized_by=excluded.authorized_by,enabled_until=excluded.enabled_until,revision=public.customer_success_controls.revision+1,updated_at=clock_timestamp() returning * into c;
 if p_enabled then perform app.wf_start(p_workspace,'customer_success','workspace',p_workspace,'In-app service monitoring','{}',jsonb_build_array(jsonb_build_object('key','check','due_at',clock_timestamp())));end if;
 perform app.audit(p_workspace,'customer_success.configured','workspace',p_workspace::text,'Expiring in-app observations configured',jsonb_build_object('enabled',p_enabled,'enabled_until',p_until,'external_delivery','NOT_CONFIGURED','security_authority','none'));
 return to_jsonb(c);
end $$;
create function app.start_customer_success() returns trigger language plpgsql security definer set search_path='' as $$begin
 if not new.enabled or new.profile->>'terms_accepted' is distinct from 'true' or not exists(select 1 from public.memberships where workspace_id=new.workspace_id and user_id=new.updated_by and role in('owner','security_admin')) then return new;end if;
 insert into public.customer_success_controls(workspace_id,enabled,authorized_by,enabled_until) values(new.workspace_id,true,new.updated_by,clock_timestamp()+interval '30 days') on conflict(workspace_id) do nothing;
 perform app.wf_start(new.workspace_id,'customer_success','workspace',new.workspace_id,'In-app service monitoring','{}',jsonb_build_array(jsonb_build_object('key','check','due_at',clock_timestamp())));return new;
end $$;
-- Legacy create_workspace remains unchanged. Only explicitly enabled onboarding
-- or a fresh-MFA current operator opts in to this read-only service automation.
create trigger customer_success_start after update of enabled,profile on public.tenant_onboarding for each row execute function app.start_customer_success();
create function public.wf_customer_success_check(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;run public.workflow_runs;s public.tenant_subscriptions;c public.customer_support_cases;incident public.incidents;day text;n integer;owners integer;outcome jsonb;policy public.customer_success_controls;
begin
 step:=app.wf_leased(p_step,p_lease,'check');if step.id is null then return jsonb_build_object('fenced',true);end if;
 select * into run from public.workflow_runs where id=step.run_id and definition_key='customer_success';
 if run.id is null or run.subject_id<>run.workspace_id then raise exception 'wrong customer monitoring workflow' using errcode='42501';end if;
 select * into s from public.tenant_subscriptions where workspace_id=run.workspace_id for share;
 if s.workspace_id is null or s.status='cancelled' then
  if not app.wf_finish_step(p_step,p_lease,'skipped',jsonb_build_object('reason','service_offboarded')) then raise exception 'customer monitoring lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'reason','service_offboarded');end if;
 select * into policy from public.customer_success_controls where workspace_id=run.workspace_id for share;
 if policy.workspace_id is null or not policy.enabled or policy.enabled_until<=clock_timestamp() or not exists(select 1 from public.memberships where workspace_id=run.workspace_id and user_id=policy.authorized_by and role in('owner','security_admin')) then
  update public.workflow_steps set status='scheduled',due_at=clock_timestamp()+interval '15 minutes',attempts=0,lease=null,lease_until=null,output='{"observations":"policy_disabled_or_expired"}' where id=step.id and lease=p_lease and lease_until>clock_timestamp();
  if not found then raise exception 'customer monitoring lease expired' using errcode='40001';end if;
  return jsonb_build_object('rescheduled',true,'observations','policy_disabled_or_expired');end if;
 select count(*) into owners from public.memberships where workspace_id=run.workspace_id and role='owner';
 day:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD');
 if owners>0 then
  if not exists(select 1 from public.connections where workspace_id=run.workspace_id) then
   insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'onboarding','onboarding:'||day,'Installation prerequisites are incomplete; review setup and connector diagnostics.',jsonb_build_object('channel','in_app','independent_enforcement','UNVERIFIED')) on conflict do nothing;
  end if;
  select count(*) into n from public.connections where workspace_id=run.workspace_id and(status<>'active' or verified_at is null);
  if n>0 then insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'diagnostic','diagnostic:'||day,'Review connector configuration or authentication gaps before relying on coverage.',jsonb_build_object('affected_connections',n,'independent_enforcement','UNVERIFIED')) on conflict do nothing;end if;
  insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'posture','posture:'||day,'Review current posture and unresolved findings; this summary grants no security authority.',jsonb_build_object('assessment_records',(select count(*) from public.security_assessments where workspace_id=run.workspace_id),'open_findings',(select count(*) from public.security_findings where workspace_id=run.workspace_id and status in('open','reviewing')))) on conflict do nothing;
  insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'education','education:'||to_char(clock_timestamp() at time zone 'UTC','IYYY-IW'),'Review least privilege, independent approvals, recovery and evidence-export procedures. Never paste credentials into support requests.','{"channel":"in_app","authority":"none"}') on conflict do nothing;
  if coalesce(s.current_period_end,s.trial_expires_at)<clock_timestamp()+interval '7 days' then insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'renewal','renewal:'||day,'Review service expiry or renewal with your owner. Mandatory protection and export remain available; no payment is initiated.',jsonb_build_object('effective_until',coalesce(s.current_period_end,s.trial_expires_at),'charge_created',false)) on conflict do nothing;end if;
 end if;
 for c in select * from public.customer_support_cases where workspace_id=run.workspace_id and status<>'resolved' and first_response_at is null and response_due_at<=clock_timestamp() order by response_due_at limit 50 for update loop
  insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'support_sla','support-sla:'||c.id::text||':'||c.revision::text,'Support response target exceeded; current routed staff should review this case.',jsonb_build_object('case_id',c.id,'assigned_role',c.assigned_role,'response_due_at',c.response_due_at,'routed_staff_available',exists(select 1 from public.memberships where workspace_id=run.workspace_id and role in('owner',c.assigned_role)))) on conflict do nothing;
 end loop;
 for incident in select * from public.incidents where workspace_id=run.workspace_id order by opened_at desc limit 50 loop
  insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload) values(run.workspace_id,'incident','incident:'||incident.id::text||':'||incident.status::text,'Review the incident record and downstream acknowledgment evidence; requested containment is not proof of containment.',jsonb_build_object('incident_id',incident.id,'status',incident.status,'containment_verified',false)) on conflict do nothing;
 end loop;
 outcome:=jsonb_build_object('channel','in_app','external_delivery','NOT_CONFIGURED','charge_created',false,'security_authority','none','checked_at',clock_timestamp());
 update public.workflow_steps set status='scheduled',due_at=clock_timestamp()+interval '15 minutes',attempts=0,lease=null,lease_until=null,output=outcome,last_error=null where id=step.id and lease=p_lease and lease_until>clock_timestamp();
 if not found then raise exception 'customer monitoring lease expired before checkpoint' using errcode='40001';end if;
 return jsonb_build_object('rescheduled',true,'channel','in_app','external_delivery','NOT_CONFIGURED');
end $$;

alter function public.customer_service_report(uuid) set schema app;
alter function app.customer_service_report(uuid) rename to customer_service_report_before_b46;
revoke all on function app.customer_service_report_before_b46(uuid) from public,anon,authenticated,service_role;
create function public.customer_service_report(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;financial boolean;begin
 result:=app.customer_service_report_before_b46(p_workspace);financial:=app.has_role(p_workspace,'{owner,security_admin,auditor}');
 return result||jsonb_build_object('pinned_plan',(select to_jsonb(v) from public.service_plan_versions v join public.tenant_subscriptions s on s.plan_id=v.plan_id and s.plan_version=v.version where s.workspace_id=p_workspace),
  'available_plans',(select coalesce(jsonb_agg(to_jsonb(v) order by plan_id,version),'[]') from public.service_plan_versions v),
  'can_publish_plans',app.is_platform_admin(),'can_manage_service',app.has_role(p_workspace,'{owner}'),
  'invoices',case when financial then(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from(select * from public.customer_invoice_history where workspace_id=p_workspace order by sequence desc limit 50)i)else '[]'::jsonb end,
  'billing_receipts',case when financial then(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from(select provider_event_id,sequence,event_type,occurred_at,received_at from public.commercial_billing_receipts where workspace_id=p_workspace order by sequence desc limit 50)i)else '[]'::jsonb end,
  'support_cases',(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from(select c.*,app.has_role(p_workspace,array['owner'::public.workspace_role,c.assigned_role]) can_review from public.customer_support_cases c where workspace_id=p_workspace order by created_at desc limit 50)i),
  'messages',(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from(select * from public.customer_service_messages where workspace_id=p_workspace order by recorded_at desc limit 50)i),
  'monitoring_controls',(select to_jsonb(c)||jsonb_build_object('effective',c.enabled and c.enabled_until>statement_timestamp() and exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=c.authorized_by and role in('owner','security_admin'))) from public.customer_success_controls c where workspace_id=p_workspace),
  'monitoring',(select jsonb_build_object('run_id',r.id,'status',r.status,'next_check_at',step.due_at,'last_observation',step.output) from public.workflow_runs r join public.workflow_steps step on step.run_id=r.id where r.workspace_id=p_workspace and r.definition_key='customer_success' and step.step_key='check' order by r.started_at desc limit 1),
  'assurance','Local unpriced configuration; customer willingness to pay, real provider billing and external communications UNVERIFIED');
end $$;
revoke all on function app.route_customer_support(),app.start_customer_success() from public,anon,authenticated,service_role;
revoke all on function public.publish_service_plan_version(text,jsonb,integer),public.request_service_plan_version(uuid,text,integer),public.request_customer_support(uuid,text,text,text),public.review_customer_support(uuid,uuid,integer,text,text),public.customer_service_report(uuid) from public,anon,service_role;
grant execute on function public.publish_service_plan_version(text,jsonb,integer),public.request_service_plan_version(uuid,text,integer),public.request_customer_support(uuid,text,text,text),public.review_customer_support(uuid,uuid,integer,text,text),public.customer_service_report(uuid) to authenticated;
revoke all on function public.wf_customer_success_check(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_customer_success_check(uuid,uuid) to service_role;
revoke all on function public.configure_customer_success(uuid,boolean,timestamptz) from public,anon,service_role;
grant execute on function public.configure_customer_success(uuid,boolean,timestamptz) to authenticated;
