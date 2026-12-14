-- W04: explicit cumulative financial/nonfinancial approval thresholds.
-- Existing requests are durable reservations; per-tenant admission locks serialize recording and execution claims.
create table public.transaction_aggregation_policies(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 name text not null,action text not null,resource text not null,destination text,
 window_seconds int not null check(window_seconds between 60 and 86400),
 amount_threshold numeric check(amount_threshold>0 and amount_threshold::text not in ('NaN','Infinity','-Infinity')),record_threshold bigint check(record_threshold>0),action_threshold int check(action_threshold>0),
 approver_roles public.workspace_role[] not null check(cardinality(approver_roles) between 1 and 8),
 enabled boolean not null default true,revision int not null default 1,configured_by uuid not null references auth.users,
 updated_at timestamptz not null default clock_timestamp(),
 check(amount_threshold is not null or record_threshold is not null or action_threshold is not null),unique(workspace_id,id)
);
alter table public.transaction_aggregation_policies enable row level security;
create policy aggregation_policy_read on public.transaction_aggregation_policies for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.transaction_aggregation_policies from public,anon,authenticated;
grant select on public.transaction_aggregation_policies to authenticated;
grant all on public.transaction_aggregation_policies to service_role;
alter table public.action_requests add column aggregation_principal text,add column aggregation_policy_versions jsonb not null default '{}';
alter table public.action_requests add constraint request_amount_nonnegative_finite check(amount is null or (amount>=0 and amount::text not in ('NaN','Infinity','-Infinity'))),
 add constraint request_records_nonnegative check(record_count is null or record_count>=0);
alter table app.execution_attempts add column claimed_at timestamptz not null default clock_timestamp();
create index requests_aggregation_scope on public.action_requests(workspace_id,aggregation_principal,action,resource,destination,decided_at desc);

create function public.configure_transaction_aggregation(p_workspace uuid,p_id uuid,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare roles public.workspace_role[];v public.transaction_aggregation_policies;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 roles:=array(select value::public.workspace_role from jsonb_array_elements_text(p->'approver_roles'));
 if length(btrim(coalesce(p->>'name',''))) not between 1 and 120 or p->>'action'!~'^[a-z0-9_]+(\.[a-z0-9_]+)+$'
  or p->>'resource'!~'^[a-z0-9_-]+$' or cardinality(roles) not between 1 and 8
  or exists(select 1 from unnest(roles) role where role not in ('owner','security_admin','approver','analyst','integration_admin')) then
  raise exception 'invalid aggregation policy name, exact operation, resource or independent reviewer roles' using errcode='22023';end if;
 if p_id is not null then
  select * into v from public.transaction_aggregation_policies where id=p_id and workspace_id=p_workspace for update;
  if v.id is null then raise exception 'aggregation policy not found' using errcode='P0002';end if;
 end if;
 insert into public.transaction_aggregation_policies(id,workspace_id,name,action,resource,destination,window_seconds,amount_threshold,record_threshold,action_threshold,approver_roles,enabled,configured_by)
 values(coalesce(p_id,gen_random_uuid()),p_workspace,p->>'name',p->>'action',p->>'resource',nullif(p->>'destination',''),(p->>'window_seconds')::int,
  (p->>'amount_threshold')::numeric,(p->>'record_threshold')::bigint,(p->>'action_threshold')::int,roles,coalesce((p->>'enabled')::boolean,true),auth.uid())
 on conflict(id) do update set name=excluded.name,action=excluded.action,resource=excluded.resource,destination=excluded.destination,window_seconds=excluded.window_seconds,
 amount_threshold=excluded.amount_threshold,record_threshold=excluded.record_threshold,action_threshold=excluded.action_threshold,approver_roles=excluded.approver_roles,
 enabled=excluded.enabled,configured_by=auth.uid(),revision=public.transaction_aggregation_policies.revision+1,updated_at=clock_timestamp() returning * into v;
 perform app.audit(p_workspace,'approval.aggregation.configured','aggregation_policy',v.id::text,'Cumulative transaction approval policy configured',to_jsonb(v));
 return to_jsonb(v);
end $$;
revoke all on function public.configure_transaction_aggregation(uuid,uuid,jsonb) from public,anon;
grant execute on function public.configure_transaction_aggregation(uuid,uuid,jsonb) to authenticated;

create function app.transaction_principal(p_workspace uuid,p_agent uuid,p_action text,p_resource text,p_delegation uuid default null)
returns text language sql stable security definer set search_path='' as $$
 with recursive lineage as (
  select d.id,d.parent_delegation_id,d.principal,d.represented_principal,1 depth from public.delegations d
   where d.id=(select selected.id from public.delegations selected where selected.workspace_id=p_workspace and selected.agent_id=p_agent
    and (p_delegation is null or selected.id=p_delegation) and selected.revoked_at is null and (selected.expires_at is null or selected.expires_at>clock_timestamp())
    and (p_action=any(selected.actions) or '*'=any(selected.actions)) and (p_resource=any(selected.resources) or '*'=any(selected.resources))
    order by selected.created_at,selected.id limit 1)
  union all select d.id,d.parent_delegation_id,d.principal,d.represented_principal,l.depth+1 from public.delegations d join lineage l on d.id=l.parent_delegation_id
   where d.workspace_id=p_workspace and l.depth<8
 ) select lower(btrim(coalesce((select coalesce(nullif(represented_principal,''),principal) from lineage order by depth desc limit 1),
  (select nullif(represented_principal,'') from public.agents where workspace_id=p_workspace and id=p_agent),'unresolved-principal')))
$$;

create function app.merge_approval_roles(p_existing public.workspace_role[],p_required public.workspace_role[])
returns public.workspace_role[] language sql immutable set search_path='' as $$
 select coalesce(array_agg(role order by role),'{}') from (
  select role from (
   select role,greatest(count(*) filter(where source=1),count(*) filter(where source=2)) n from (
    select unnest(p_existing) role,1 source union all select unnest(p_required),2
   ) both_roles group by role
  ) counts cross join lateral generate_series(1,counts.n)
 ) expanded
$$;

create function app.evaluate_transaction_aggregation(p_workspace uuid,p_agent uuid,p_action text,p_resource text,p_destination text,p_amount numeric,p_records bigint,p_exclude uuid default null,p_delegation uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare policy public.transaction_aggregation_policies;principal text;v_amount numeric;v_records numeric;v_count bigint;v_missing bigint;
 roles public.workspace_role[]:='{}';versions jsonb:='{}';requirements jsonb:='[]';blocked boolean:=false;
begin
 principal:=app.transaction_principal(p_workspace,p_agent,p_action,p_resource,p_delegation);
 for policy in select * from public.transaction_aggregation_policies where workspace_id=p_workspace and enabled and action=p_action and resource=p_resource
   and (destination is null or destination is not distinct from p_destination) order by id
 loop
  versions:=versions||jsonb_build_object(policy.id::text,policy.revision);
  select coalesce(sum(r.amount),0)+coalesce(p_amount,0),coalesce(sum(r.record_count),0)+coalesce(p_records,0),count(*)+1,
   count(*) filter(where (policy.amount_threshold is not null and r.amount is null) or (policy.record_threshold is not null and r.record_count is null))
   into v_amount,v_records,v_count,v_missing
  from public.action_requests r where r.workspace_id=p_workspace and r.aggregation_principal=principal and r.action=p_action and r.resource=p_resource
   and r.destination is not distinct from p_destination and (p_exclude is null or r.id<>p_exclude)
   and (coalesce(r.executed_at,(select claimed_at from app.execution_attempts a where a.request_id=r.id),r.decided_at)>clock_timestamp()-make_interval(secs=>policy.window_seconds)
    or r.status='outcome_unknown' or exists(select 1 from app.execution_attempts a where a.request_id=r.id and a.confirmed is distinct from true)
    or (r.status in ('decided','on_hold','approved') and (r.expires_at is null or r.expires_at>clock_timestamp())))
   and r.enforcement='enforced' and r.outcome<>'blocked'
   and (r.status in ('executed','outcome_unknown') or exists(select 1 from app.execution_attempts a where a.request_id=r.id)
    or (r.status in ('decided','on_hold','approved') and (r.expires_at is null or r.expires_at>clock_timestamp())));
  if (policy.amount_threshold is not null and p_amount is null) or (policy.record_threshold is not null and p_records is null) or v_missing>0 then blocked:=true;end if;
  if blocked or (policy.amount_threshold is not null and v_amount>=policy.amount_threshold)
   or (policy.record_threshold is not null and v_records>=policy.record_threshold) or (policy.action_threshold is not null and v_count>=policy.action_threshold) then
   roles:=app.merge_approval_roles(roles,policy.approver_roles);
   requirements:=requirements||jsonb_build_array(jsonb_build_object('policy_id',policy.id,'revision',policy.revision,'principal',principal,
    'window_seconds',policy.window_seconds,'aggregate_amount',v_amount,'aggregate_records',v_records,'aggregate_actions',v_count,
    'amount_threshold',policy.amount_threshold,'record_threshold',policy.record_threshold,'action_threshold',policy.action_threshold,'missing_measurement',blocked));
  end if;
 end loop;
 return jsonb_build_object('principal',principal,'blocked',blocked,'roles',roles,'versions',versions,'requirements',requirements);
end $$;

create function app.apply_transaction_aggregation(p_workspace uuid,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare evaluation jsonb;roles public.workspace_role[];
begin
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 if p->>'enforcement'<>'enforced' or p->>'outcome'='blocked' or exists(select 1 from public.action_requests where workspace_id=p_workspace and idempotency_key=p->>'idempotency_key') then return p;end if;
 evaluation:=app.evaluate_transaction_aggregation(p_workspace,nullif(p->>'agent_id','')::uuid,p->>'action',p->>'resource',p->>'destination',(p->>'amount')::numeric,(p->>'record_count')::bigint);
 if evaluation->'versions'='{}'::jsonb then return p;end if;
 if (evaluation->>'blocked')::boolean then
  p:=p||jsonb_build_object('outcome','blocked','required_approvals',0,'approver_roles','[]'::jsonb,'open_incident',true,
    'reasons',coalesce(p->'reasons','[]')||jsonb_build_array('Cumulative transaction policy requires canonical amount/record measurements; evidence is incomplete.'));
 elsif jsonb_array_length(evaluation->'roles')>0 then
  roles:=app.merge_approval_roles(coalesce(app.text_array(p->'approver_roles'),'{}')::public.workspace_role[],app.text_array(evaluation->'roles')::public.workspace_role[]);
  if cardinality(roles)>8 then
   return p||jsonb_build_object('outcome','blocked','required_approvals',0,'approver_roles','[]'::jsonb,'open_incident',true,
    'reasons',coalesce(p->'reasons','[]')||jsonb_build_array('Combined mandatory reviewer quorum exceeds the supported limit; submit for policy review.'));
  end if;
  p:=p||jsonb_build_object('outcome','review_required','required_approvals',cardinality(roles),'approver_roles',roles,
   'reasons',coalesce(p->'reasons','[]')||jsonb_build_array('Cumulative transaction threshold requires independent review across the represented principal, action and destination.'));
 end if;
 return p||jsonb_build_object('checks',coalesce(p->'checks','[]')||jsonb_build_array(jsonb_build_object('key','aggregation','label','Cumulative transaction thresholds','detail',(evaluation->'requirements')::text,'tone',case when (evaluation->>'blocked')::boolean then 'bad' when jsonb_array_length(evaluation->'roles')>0 then 'warn' else 'ok' end,'result',case when (evaluation->>'blocked')::boolean then 'Incomplete evidence' when jsonb_array_length(evaluation->'roles')>0 then 'Review required' else 'Within configured aggregate thresholds' end)));
end $$;

create function app.stamp_transaction_reservation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.aggregation_principal:=app.transaction_principal(new.workspace_id,new.agent_id,new.action,new.resource);
 select coalesce(jsonb_object_agg(id::text,revision),'{}') into new.aggregation_policy_versions from public.transaction_aggregation_policies
  where workspace_id=new.workspace_id and enabled and action=new.action and resource=new.resource and (destination is null or destination is not distinct from new.destination);
 return new;
end $$;
create trigger transaction_reservation before insert on public.action_requests for each row execute function app.stamp_transaction_reservation();

create function app.transaction_aggregation_current(p_request uuid,p_delegation uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.action_requests;evaluation jsonb;roles public.workspace_role[];event_id bigint;v_role public.workspace_role;
begin
 select * into r from public.action_requests where id=p_request for update;
 if r.id is null then return false;end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||r.workspace_id::text));
 evaluation:=app.evaluate_transaction_aggregation(r.workspace_id,r.agent_id,r.action,r.resource,r.destination,r.amount,r.record_count,r.id,p_delegation);
 update public.action_requests set aggregation_principal=evaluation->>'principal',aggregation_policy_versions=evaluation->'versions' where id=r.id;
 if (evaluation->>'blocked')::boolean then
  perform app.invalidate_approval_request(r.id,'Cumulative transaction measurement is incomplete');return false;
 end if;
 roles:=app.merge_approval_roles(r.approver_roles,app.text_array(evaluation->'roles')::public.workspace_role[]);
 if cardinality(roles)>8 then perform app.invalidate_approval_request(r.id,'Combined cumulative reviewer requirements exceed the supported quorum');return false;end if;
 if cardinality(roles)>r.required_approvals or exists(select 1 from (select role,count(*) n from unnest(roles) role group by role) required
   where required.n>(select count(*) from unnest(r.approver_roles) existing where existing=required.role)) then
  update public.action_requests set outcome='review_required',status='on_hold',required_approvals=cardinality(roles),approver_roles=roles,
   reasons=array_append(reasons,'Cumulative transaction threshold changed; additional independent approval is required.') where id=r.id;
  insert into public.events(workspace_id,type,actor_type,subject_type,subject_id,summary,outcome)
   values(r.workspace_id,'approval.aggregation.review_required','system','request',r.id::text,r.ref||' cumulative exposure requires additional review','on_hold') returning id into event_id;
  foreach v_role in array roles loop
   insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key) values(r.workspace_id,event_id,r.ref||' cumulative exposure requires independent review',v_role,'aggregate-review:'||r.id||':'||v_role) on conflict do nothing;
  end loop;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload)
   values(r.workspace_id,r.ref||' cumulative transaction admission','Deterministic cumulative approval control','verified',r.id,evaluation);
  return false;
 end if;
 return true;
end $$;
revoke all on function app.transaction_principal(uuid,uuid,text,text,uuid),app.merge_approval_roles(public.workspace_role[],public.workspace_role[]),
 app.evaluate_transaction_aggregation(uuid,uuid,text,text,text,numeric,bigint,uuid,uuid),app.apply_transaction_aggregation(uuid,jsonb),app.stamp_transaction_reservation(),app.transaction_aggregation_current(uuid,uuid) from public,anon,authenticated;
