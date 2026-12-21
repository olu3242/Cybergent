-- R02/R06 original Assignment → immutable revision → Run → exact Action contract.
-- Match the ingress known-credential guard at direct authenticated RPC boundaries.
-- This rejects known reusable credential forms; it is not a claim of infallible DLP.
create function app.safe_governance_metadata(p_value jsonb,p_depth int default 0) returns boolean language plpgsql immutable set search_path='' as $$
declare item record;s text;
begin
 if p_value is null or p_depth>20 or octet_length(p_value::text)>131072 then return false;end if;
 if jsonb_typeof(p_value)='string' then s:=p_value#>>'{}';return length(s)<=16000 and s!~*'(Bearer[[:space:]]+[^[:space:]]+|cg_live_[a-z0-9]+_[A-Za-z0-9_-]+|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)';end if;
 if jsonb_typeof(p_value)='object' then
  for item in select key,value from jsonb_each(p_value) loop
   if item.key~*'^(password|passwd|secret|client_secret|api[_-]?key|access[_-]?token|refresh[_-]?token|private[_-]?key|authorization|__proto__|constructor|prototype)$' or not app.safe_governance_metadata(item.value,p_depth+1) then return false;end if;
  end loop;
 elsif jsonb_typeof(p_value)='array' then for item in select value from jsonb_array_elements(p_value) loop if not app.safe_governance_metadata(item.value,p_depth+1) then return false;end if;end loop;
 end if;return true;
end $$;
create function app.require_governance_metadata(p_value jsonb) returns void language plpgsql immutable set search_path='' as $$
begin if not app.safe_governance_metadata(p_value) then raise exception 'bounded opaque metadata required; known reusable credentials are forbidden' using errcode='22023';end if;end $$;
revoke all on function app.safe_governance_metadata(jsonb,int),app.require_governance_metadata(jsonb) from public,anon,authenticated;
create table public.governed_deployments(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,agent_id uuid not null,
 version_ref text not null,environment text not null,binding_ref text not null,status text not null default 'active' check(status in ('active','revoked')),
 reviewed_by uuid not null references auth.users,reviewed_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null default(clock_timestamp()+interval '30 days'),
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id),unique(workspace_id,id)
);
create table public.governance_assignments(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,agent_id uuid not null,deployment_id uuid not null,
 current_revision int not null default 1,status text not null default 'draft' check(status in ('draft','under_review','authorized','suspended','cancelled','completed','expired','denied')),
 authorization_generation bigint not null default 1,created_by uuid not null references auth.users,created_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id),foreign key(workspace_id,deployment_id) references public.governed_deployments(workspace_id,id),unique(workspace_id,id)
);
create table public.assignment_revisions(
 workspace_id uuid not null,assignment_id uuid not null,revision int not null,scope jsonb not null,scope_hash text not null,
 requested_by uuid not null references auth.users,accountable_owner uuid not null references auth.users,deployment_id uuid not null,created_at timestamptz not null default clock_timestamp(),
 parent_assignment_id uuid,parent_revision int,
 foreign key(workspace_id,assignment_id) references public.governance_assignments(workspace_id,id),
 foreign key(workspace_id,deployment_id) references public.governed_deployments(workspace_id,id),
 foreign key(workspace_id,parent_assignment_id,parent_revision) references public.assignment_revisions(workspace_id,assignment_id,revision),
 primary key(workspace_id,assignment_id,revision)
);
create table public.assignment_authorizations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,assignment_id uuid not null,revision int not null,
 authorized_by uuid not null references auth.users,mfa_verified_at timestamptz not null,scope_hash text not null,authorized_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,assignment_id,revision) references public.assignment_revisions(workspace_id,assignment_id,revision)
);
create table public.assignment_runs(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,assignment_id uuid not null,assignment_revision int not null,
 status text not null default 'queued' check(status in ('queued','running','waiting','reconciling','completed','failed','cancelled')),
 idempotency_key text not null,started_by uuid not null references auth.users,started_at timestamptz not null default clock_timestamp(),finished_at timestamptz,
 foreign key(workspace_id,assignment_id,assignment_revision) references public.assignment_revisions(workspace_id,assignment_id,revision),unique(workspace_id,id),unique(workspace_id,assignment_id,idempotency_key)
);
create table public.assignment_budget_ledger(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,request_id uuid not null,attempt_id uuid not null,
 leaf_assignment_id uuid not null,leaf_revision int not null,ancestor_assignment_id uuid not null,ancestor_revision int not null,run_id uuid not null,
 amount numeric not null,records bigint not null,actions int not null default 1,
 status text not null default 'reserved' check(status in ('reserved','accounted','unknown','released')),
 reserved_at timestamptz not null default clock_timestamp(),reconciliation_evidence bigint references public.evidence,
 foreign key(workspace_id,request_id) references public.action_requests(workspace_id,id),
 foreign key(workspace_id,leaf_assignment_id,leaf_revision) references public.assignment_revisions(workspace_id,assignment_id,revision),
 foreign key(workspace_id,ancestor_assignment_id,ancestor_revision) references public.assignment_revisions(workspace_id,assignment_id,revision),
 foreign key(workspace_id,run_id) references public.assignment_runs(workspace_id,id),unique(request_id,ancestor_assignment_id)
);
create index assignment_budget_totals on public.assignment_budget_ledger(workspace_id,ancestor_assignment_id,status);
alter table public.action_requests add column assignment_id uuid,add column assignment_revision int,add column assignment_run_id uuid,add column governed_deployment_id uuid,
 add constraint request_assignment_same_ws foreign key(workspace_id,assignment_id,assignment_revision) references public.assignment_revisions(workspace_id,assignment_id,revision),
 add constraint request_assignment_run_same_ws foreign key(workspace_id,assignment_run_id) references public.assignment_runs(workspace_id,id),
 add constraint request_deployment_same_ws foreign key(workspace_id,governed_deployment_id) references public.governed_deployments(workspace_id,id);
create index request_assignment_lineage on public.action_requests(workspace_id,assignment_id,assignment_revision);
create trigger assignment_scope_immutable before update or delete on public.assignment_revisions for each row execute function app.append_only();
create trigger assignment_authorization_immutable before update or delete on public.assignment_authorizations for each row execute function app.append_only();
do $$ declare name text;begin foreach name in array array['governed_deployments','governance_assignments','assignment_revisions','assignment_authorizations','assignment_runs','assignment_budget_ledger'] loop
 execute format('alter table public.%I enable row level security',name);
 execute format('create policy %I on public.%I for select to authenticated using(app.is_staff(workspace_id))',name||'_read',name);
 execute format('revoke all on public.%I from public,anon,authenticated,service_role',name);
 execute format('grant select on public.%I to authenticated,service_role',name);
end loop;end $$;

create function public.register_governed_deployment(p_workspace uuid,p_agent uuid,p_version text,p_environment text,p_binding text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.agents;d public.governed_deployments;
begin
 perform app.require_governance_metadata(jsonb_build_array(p_version,p_environment,p_binding));
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent for share;
 if a.id is null or a.status<>'active' or length(btrim(coalesce(p_version,''))) not between 1 and 200 or p_environment not in ('test','development','staging','production')
  or p_binding is null or p_binding is distinct from (case when a.origin='external' then a.external_identity_ref else a.runtime_binding end)
  or (a.origin='external' and a.identity<>'verified') or not exists(select 1 from public.agent_credentials where workspace_id=p_workspace and agent_id=a.id and revoked_at is null and expires_at>clock_timestamp()) then raise exception 'reviewed version and current verified workload binding required' using errcode='42501';end if;
 select * into d from public.governed_deployments where workspace_id=p_workspace and agent_id=p_agent and version_ref=p_version and environment=p_environment and binding_ref=p_binding and status='active' and expires_at>clock_timestamp() order by reviewed_at limit 1;
 if d.id is null then insert into public.governed_deployments(workspace_id,agent_id,version_ref,environment,binding_ref,reviewed_by)
  values(p_workspace,p_agent,p_version,p_environment,p_binding,auth.uid()) returning * into d;end if;
 perform app.audit(p_workspace,'assignment.deployment.reviewed','deployment',d.id::text,'Governed workload deployment reference reviewed',jsonb_build_object('agent_id',p_agent,'version_ref',p_version,'environment',p_environment));return to_jsonb(d);
end $$;

create function app.validate_assignment_scope(p_workspace uuid,p_scope jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actions text[]:=app.text_array(p_scope->'actions');resources text[]:=app.text_array(p_scope->'resources');destinations text[]:=coalesce(app.text_array(p_scope->'destinations'),'{}');
 purposes text[]:=coalesce(app.text_array(p_scope->'data_purposes'),'{}');data_fields text[]:=coalesce(app.text_array(p_scope->'data_scope'),'{}');subjects text[]:=coalesce(app.text_array(p_scope->'data_subjects'),'{}');required_actions text[]:=coalesce(app.text_array(p_scope->'required_actions'),'{}');
begin
 perform app.require_governance_metadata(p_scope);
 if length(btrim(coalesce(p_scope->>'objective',''))) not between 5 and 2000 or length(btrim(coalesce(p_scope->>'purpose',''))) not between 3 and 300
  or actions is null or cardinality(actions) not between 1 and 50 or resources is null or cardinality(resources) not between 1 and 50
  or exists(select 1 from unnest(actions) value where value!~'^[a-z0-9_]+(\.[a-z0-9_]+)+$')
  or exists(select 1 from unnest(resources) value where value!~'^[a-z0-9_-]+$') or not(required_actions<@actions)
  or cardinality(destinations)>50 or cardinality(purposes)>50 or cardinality(data_fields)>50 or cardinality(subjects)>100
  or exists(select 1 from unnest(destinations||purposes||data_fields) value where length(btrim(value)) not between 1 and 300)
  or jsonb_typeof(p_scope->'allow_local') is distinct from 'boolean' or jsonb_typeof(p_scope->'allow_delegation') is distinct from 'boolean'
  or coalesce((p_scope->>'max_depth')::int,0) not between 1 and 8 or coalesce((p_scope->>'action_limit')::int,0) not between 1 and 1000000
  or (p_scope->>'expires_at')::timestamptz<=clock_timestamp() or p_scope->>'expires_at' is null
  or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=(p_scope->>'accountable_owner')::uuid and role in ('owner','security_admin','approver'))
  or (p_scope->>'amount_limit')::numeric<0 or (p_scope->>'amount_limit') in ('NaN','Infinity','-Infinity') or (p_scope->>'record_limit')::bigint<0
  or ((p_scope->>'parent_assignment_id') is null)<>((p_scope->>'parent_revision') is null) then raise exception 'invalid finite scoped assignment, accountable owner, deadline or budget' using errcode='22023';end if;
 return jsonb_build_object('objective',btrim(p_scope->>'objective'),'purpose',btrim(p_scope->>'purpose'),'accountable_owner',(p_scope->>'accountable_owner')::uuid,
  'actions',actions,'resources',resources,'destinations',destinations,'allow_local',(p_scope->>'allow_local')::boolean,'data_purposes',purposes,'data_scope',data_fields,'data_subjects',subjects,
  'required_actions',required_actions,'expires_at',(p_scope->>'expires_at')::timestamptz,'parent_assignment_id',nullif(p_scope->>'parent_assignment_id','')::uuid,'parent_revision',(p_scope->>'parent_revision')::int,
  'allow_delegation',(p_scope->>'allow_delegation')::boolean,'max_depth',(p_scope->>'max_depth')::int,'amount_limit',(p_scope->>'amount_limit')::numeric,
  'record_limit',(p_scope->>'record_limit')::bigint,'action_limit',(p_scope->>'action_limit')::int);
end $$;

create function app.assignment_lineage(p_workspace uuid,p_assignment uuid,p_revision int) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare a public.governance_assignments;r public.assignment_revisions;chain jsonb:='[]';seen uuid[]:='{}';depth int:=0;current_id uuid:=p_assignment;current_revision int:=p_revision;
begin
 loop
  depth:=depth+1;if depth>8 or current_id=any(seen) then return jsonb_build_object('allowed',false,'reason','Assignment lineage cycle or depth exceeded');end if;seen:=seen||current_id;
  select * into a from public.governance_assignments where workspace_id=p_workspace and id=current_id for share;
  select * into r from public.assignment_revisions where workspace_id=p_workspace and assignment_id=current_id and revision=current_revision;
  if a.id is null or r.assignment_id is null or a.current_revision<>current_revision or a.status<>'authorized' or (r.scope->>'expires_at')::timestamptz<=clock_timestamp() then
   return jsonb_build_object('allowed',false,'reason','Assignment or ancestor is unavailable, revised, suspended or expired');end if;
  perform agent.id from public.agents agent join public.governed_deployments d on d.agent_id=agent.id and d.workspace_id=agent.workspace_id
    where agent.workspace_id=p_workspace and agent.id=a.agent_id and agent.status='active' and d.id=r.deployment_id and d.status='active' and d.expires_at>clock_timestamp()
     and d.binding_ref=case when agent.origin='external' then agent.external_identity_ref else agent.runtime_binding end for share of agent,d;
  if not found then return jsonb_build_object('allowed',false,'reason','Assignment ancestor agent/deployment is not active or current');end if;
  if depth>(r.scope->>'max_depth')::int then return jsonb_build_object('allowed',false,'reason','Ancestor assignment depth exceeded');end if;
  chain:=chain||jsonb_build_array(jsonb_build_object('assignment_id',a.id,'revision',current_revision,'authorization_generation',a.authorization_generation,
   'agent_id',a.agent_id,'agent_authorization_revision',(select authorization_revision from public.agents where workspace_id=p_workspace and id=a.agent_id),
   'scope_hash',r.scope_hash,'scope',r.scope,'deployment_id',r.deployment_id,
   'deployment',(select jsonb_build_object('id',id,'version_ref',version_ref,'environment',environment,'binding_ref',binding_ref,'expires_at',expires_at) from public.governed_deployments where workspace_id=p_workspace and id=r.deployment_id)));
  if r.parent_assignment_id is null then exit;end if;current_id:=r.parent_assignment_id;current_revision:=r.parent_revision;
 end loop;
 return jsonb_build_object('allowed',true,'lineage',chain);
end $$;

create function app.validate_assignment_parent(p_workspace uuid,p_scope jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare parent public.assignment_revisions;lineage jsonb;
begin
 if p_scope->>'parent_assignment_id' is null then return;end if;
 lineage:=app.assignment_lineage(p_workspace,(p_scope->>'parent_assignment_id')::uuid,(p_scope->>'parent_revision')::int);
 if not(lineage->>'allowed')::boolean then raise exception 'parent assignment is unavailable or not authorized' using errcode='P0001';end if;
 select * into parent from public.assignment_revisions where workspace_id=p_workspace and assignment_id=(p_scope->>'parent_assignment_id')::uuid and revision=(p_scope->>'parent_revision')::int;
 if not(parent.scope->>'allow_delegation')::boolean or not(app.text_array(p_scope->'actions')<@app.text_array(parent.scope->'actions'))
  or not(app.text_array(p_scope->'resources')<@app.text_array(parent.scope->'resources')) or not(app.text_array(p_scope->'destinations')<@app.text_array(parent.scope->'destinations'))
  or ((p_scope->>'allow_local')::boolean and not(parent.scope->>'allow_local')::boolean)
  or not(app.text_array(p_scope->'data_purposes')<@app.text_array(parent.scope->'data_purposes')) or not(app.text_array(p_scope->'data_scope')<@app.text_array(parent.scope->'data_scope')) or not(app.text_array(p_scope->'data_subjects')<@app.text_array(parent.scope->'data_subjects'))
  or (p_scope->>'expires_at')::timestamptz>(parent.scope->>'expires_at')::timestamptz or (p_scope->>'max_depth')::int>(parent.scope->>'max_depth')::int-1
  or (p_scope->>'action_limit')::int>(parent.scope->>'action_limit')::int
  or (parent.scope->>'amount_limit' is not null and (p_scope->>'amount_limit' is null or (p_scope->>'amount_limit')::numeric>(parent.scope->>'amount_limit')::numeric))
  or (parent.scope->>'record_limit' is not null and (p_scope->>'record_limit' is null or (p_scope->>'record_limit')::bigint>(parent.scope->>'record_limit')::bigint)) then
  raise exception 'child assignment cannot expand parent scope, lifetime, depth or budget' using errcode='42501';end if;
end $$;

create function public.create_governance_assignment(p_workspace uuid,p_agent uuid,p_deployment uuid,p_scope jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare scope jsonb;a public.governance_assignments;
begin
 perform app.require_role(p_workspace,'{owner,security_admin,analyst}');perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));scope:=app.validate_assignment_scope(p_workspace,p_scope);perform app.validate_assignment_parent(p_workspace,scope);
 perform id from public.governed_deployments where workspace_id=p_workspace and id=p_deployment and agent_id=p_agent and status='active' for share;
 if not found then raise exception 'eligible deployment not found' using errcode='P0002';end if;
 insert into public.governance_assignments(workspace_id,agent_id,deployment_id,created_by) values(p_workspace,p_agent,p_deployment,auth.uid()) returning * into a;
 scope:=scope||jsonb_build_object('deployment_id',p_deployment);
 insert into public.assignment_revisions(workspace_id,assignment_id,revision,scope,scope_hash,requested_by,accountable_owner,deployment_id,parent_assignment_id,parent_revision)
 values(p_workspace,a.id,1,scope,encode(sha256(convert_to(scope::text,'UTF8')),'hex'),auth.uid(),(scope->>'accountable_owner')::uuid,p_deployment,(scope->>'parent_assignment_id')::uuid,(scope->>'parent_revision')::int);
 perform app.audit(p_workspace,'assignment.created','assignment',a.id::text,'Scoped governance assignment created',jsonb_build_object('revision',1,'scope',scope));return jsonb_build_object('id',a.id,'revision',1,'status','draft');
end $$;

create function public.revise_governance_assignment(p_workspace uuid,p_assignment uuid,p_expected_revision int,p_scope jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.governance_assignments;scope jsonb;next_revision int;deployment uuid;parent_lineage jsonb;
begin
 perform app.require_role(p_workspace,'{owner,security_admin,analyst}');perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.governance_assignments where workspace_id=p_workspace and id=p_assignment for update;
 if a.id is null then raise exception 'assignment not found' using errcode='P0002';end if;
 if a.current_revision<>p_expected_revision or a.status in ('cancelled','completed','denied') then raise exception 'assignment changed or is terminal; reload or create a new assignment' using errcode='P0001';end if;
 scope:=app.validate_assignment_scope(p_workspace,p_scope);
 if scope->>'parent_assignment_id'=a.id::text then raise exception 'assignment cannot parent itself' using errcode='42501';end if;
 if scope->>'parent_assignment_id' is not null then
  parent_lineage:=app.assignment_lineage(p_workspace,(scope->>'parent_assignment_id')::uuid,(scope->>'parent_revision')::int);
  if parent_lineage->'lineage' @> jsonb_build_array(jsonb_build_object('assignment_id',a.id)) then raise exception 'assignment lineage cycle denied' using errcode='42501';end if;
 end if;
 deployment:=coalesce((p_scope->>'deployment_id')::uuid,a.deployment_id);
 perform id from public.governed_deployments where workspace_id=p_workspace and id=deployment and agent_id=a.agent_id and status='active' for share;
 if not found then raise exception 'eligible deployment not found' using errcode='P0002';end if;scope:=scope||jsonb_build_object('deployment_id',deployment);
 perform app.validate_assignment_parent(p_workspace,scope);next_revision:=a.current_revision+1;
 insert into public.assignment_revisions(workspace_id,assignment_id,revision,scope,scope_hash,requested_by,accountable_owner,deployment_id,parent_assignment_id,parent_revision)
 values(p_workspace,a.id,next_revision,scope,encode(sha256(convert_to(scope::text,'UTF8')),'hex'),auth.uid(),(scope->>'accountable_owner')::uuid,deployment,(scope->>'parent_assignment_id')::uuid,(scope->>'parent_revision')::int);
 update public.governance_assignments set current_revision=next_revision,deployment_id=deployment,status='draft',authorization_generation=authorization_generation+1 where id=a.id;
 perform app.audit(p_workspace,'assignment.revised','assignment',a.id::text,'Assignment scope revised; older derived authority invalidated',jsonb_build_object('revision',next_revision,'scope',scope));return jsonb_build_object('id',a.id,'revision',next_revision,'status','draft');
end $$;

create function public.authorize_governance_assignment(p_workspace uuid,p_assignment uuid,p_revision int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.governance_assignments;r public.assignment_revisions;m timestamptz;
begin
 perform app.require_role(p_workspace,'{owner,security_admin,approver}');m:=app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.governance_assignments where workspace_id=p_workspace and id=p_assignment for update;
 select * into r from public.assignment_revisions where workspace_id=p_workspace and assignment_id=p_assignment and revision=p_revision;
 if a.id is null or a.current_revision<>p_revision or a.status not in ('draft','under_review','suspended') or r.accountable_owner is distinct from auth.uid() then raise exception 'named accountable owner must authorize the exact current revision' using errcode='42501';end if;
 perform app.validate_assignment_scope(p_workspace,r.scope);perform app.validate_assignment_parent(p_workspace,r.scope);
 perform d.id from public.governed_deployments d join public.agents agent on agent.id=d.agent_id and agent.workspace_id=d.workspace_id
  where d.workspace_id=p_workspace and d.id=a.deployment_id and d.status='active' and d.expires_at>clock_timestamp() and agent.status='active'
   and d.binding_ref=case when agent.origin='external' then agent.external_identity_ref else agent.runtime_binding end for share of d,agent;
 if not found then raise exception 'deployment binding is unavailable or changed' using errcode='P0001';end if;
 insert into public.assignment_authorizations(workspace_id,assignment_id,revision,authorized_by,mfa_verified_at,scope_hash) values(p_workspace,a.id,p_revision,auth.uid(),m,r.scope_hash);
 update public.governance_assignments set status='authorized',authorization_generation=authorization_generation+1 where id=a.id;
 perform app.audit(p_workspace,'assignment.authorized','assignment',a.id::text,'Named accountable owner authorized current assignment scope',jsonb_build_object('revision',p_revision,'scope_hash',r.scope_hash));return jsonb_build_object('id',a.id,'revision',p_revision,'status','authorized');
end $$;

create function public.start_assignment_run(p_workspace uuid,p_assignment uuid,p_revision int,p_idempotency text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare lineage jsonb;r public.assignment_runs;
begin
 perform app.require_governance_metadata(to_jsonb(p_idempotency));
 perform app.require_role(p_workspace,'{owner,security_admin,analyst}');perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 if length(coalesce(p_idempotency,'')) not between 8 and 200 then raise exception 'run idempotency key required' using errcode='22023';end if;
 lineage:=app.assignment_lineage(p_workspace,p_assignment,p_revision);if not(lineage->>'allowed')::boolean then raise exception 'assignment is not currently authorized' using errcode='P0001';end if;
 insert into public.assignment_runs(workspace_id,assignment_id,assignment_revision,idempotency_key,started_by) values(p_workspace,p_assignment,p_revision,p_idempotency,auth.uid())
  on conflict(workspace_id,assignment_id,idempotency_key) do nothing returning * into r;
 if r.id is null then select * into r from public.assignment_runs where workspace_id=p_workspace and assignment_id=p_assignment and idempotency_key=p_idempotency;
  if r.assignment_revision<>p_revision then raise exception 'run key belongs to an earlier revision' using errcode='23505';end if;end if;
 return to_jsonb(r);
end $$;
revoke all on function app.validate_assignment_scope(uuid,jsonb),app.assignment_lineage(uuid,uuid,int),app.validate_assignment_parent(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.register_governed_deployment(uuid,uuid,text,text,text),public.create_governance_assignment(uuid,uuid,uuid,jsonb),
 public.revise_governance_assignment(uuid,uuid,int,jsonb),public.authorize_governance_assignment(uuid,uuid,int),public.start_assignment_run(uuid,uuid,int,text) from public,anon;
grant execute on function public.register_governed_deployment(uuid,uuid,text,text,text),public.create_governance_assignment(uuid,uuid,uuid,jsonb),
 public.revise_governance_assignment(uuid,uuid,int,jsonb),public.authorize_governance_assignment(uuid,uuid,int),public.start_assignment_run(uuid,uuid,int,text) to authenticated;

create function app.evaluate_assignment_request(p_workspace uuid,p jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare params jsonb:=coalesce(p->'params','{}');a public.governance_assignments;r public.assignment_revisions;run public.assignment_runs;d public.governed_deployments;agent public.agents;
 lineage jsonb;scope jsonb;entry jsonb;
begin
 if nullif(params->>'assignmentId','') is null and p->>'sensitivity' not in ('protected','sensitive') then return jsonb_build_object('allowed',true,'governed',false);end if;
 if coalesce(params->>'assignmentId','')!~'^[0-9a-f-]{36}$' or coalesce(params->>'assignmentRunId','')!~'^[0-9a-f-]{36}$' or coalesce(params->>'deploymentId','')!~'^[0-9a-f-]{36}$'
  or coalesce(params->>'assignmentRevision','')!~'^[1-9][0-9]{0,8}$' then return jsonb_build_object('allowed',false,'reason','Canonical current assignment, revision, run and eligible deployment references are required');end if;
 select * into a from public.governance_assignments where workspace_id=p_workspace and id=(params->>'assignmentId')::uuid and agent_id=nullif(p->>'agent_id','')::uuid for share;
 if a.id is null then return jsonb_build_object('allowed',false,'reason','Assignment is unavailable for this tenant and agent');end if;
 lineage:=app.assignment_lineage(p_workspace,a.id,(params->>'assignmentRevision')::int);
 if not(lineage->>'allowed')::boolean then return lineage;end if;
 select * into r from public.assignment_revisions where workspace_id=p_workspace and assignment_id=a.id and revision=(params->>'assignmentRevision')::int;scope:=r.scope;
 select * into run from public.assignment_runs where workspace_id=p_workspace and id=(params->>'assignmentRunId')::uuid and assignment_id=a.id and assignment_revision=r.revision for share;
 select * into d from public.governed_deployments where workspace_id=p_workspace and id=(params->>'deploymentId')::uuid and id=a.deployment_id and agent_id=a.agent_id and status='active' and expires_at>clock_timestamp() for share;
 select * into agent from public.agents where workspace_id=p_workspace and id=a.agent_id;
 if run.id is null or run.status not in ('queued','running','waiting') or d.id is null or d.binding_ref is distinct from (case when agent.origin='external' then agent.external_identity_ref else agent.runtime_binding end) then
  return jsonb_build_object('allowed',false,'reason','Assignment run or reviewed deployment is unavailable, changed or needs reconciliation');end if;
 for entry in select value from jsonb_array_elements(lineage->'lineage') loop
  scope:=entry->'scope';
  if not(p->>'action'=any(app.text_array(scope->'actions'))) or not(p->>'resource'=any(app.text_array(scope->'resources')))
   or ((p->>'destination') is null and not(scope->>'allow_local')::boolean) or ((p->>'destination') is not null and not(p->>'destination'=any(app.text_array(scope->'destinations'))))
   or (params ? 'dataPurpose' and not(params->>'dataPurpose'=any(app.text_array(scope->'data_purposes'))))
   or (params ? 'dataScope' and not(coalesce(app.text_array(params->'dataScope'),'{}')<@app.text_array(scope->'data_scope')))
   or (params ? 'dataSubjects' and not(coalesce(app.text_array(params->'dataSubjects'),'{}')<@app.text_array(scope->'data_subjects'))) then
   return jsonb_build_object('allowed',false,'reason','Requested action, recipient, purpose, subjects or data scope exceeds the assignment or an ancestor');end if;
  if (scope->>'amount_limit' is not null and p->>'amount' is null) or (scope->>'record_limit' is not null and p->>'record_count' is null) then return jsonb_build_object('allowed',false,'reason','Assignment hard budget requires a canonical amount/record measurement');end if;
 end loop;
 return jsonb_build_object('allowed',true,'governed',true,'assignment_id',a.id,'revision',r.revision,'run_id',run.id,'deployment_id',d.id,
  'deployment',jsonb_build_object('id',d.id,'agent_id',d.agent_id,'version_ref',d.version_ref,'environment',d.environment,'binding_ref',d.binding_ref,'expires_at',d.expires_at),
  'lineage',lineage->'lineage');
end $$;

create function app.apply_assignment_scope(p_workspace uuid,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare evaluation jsonb;
begin
 if p->>'enforcement'<>'enforced' or p->>'outcome'='blocked' or exists(select 1 from public.action_requests where workspace_id=p_workspace and idempotency_key=p->>'idempotency_key') then return p;end if;
 evaluation:=app.evaluate_assignment_request(p_workspace,p);
 if not(evaluation->>'allowed')::boolean then p:=p||jsonb_build_object('outcome','blocked','required_approvals',0,'approver_roles','[]'::jsonb,'reasons',coalesce(p->'reasons','[]')||jsonb_build_array(evaluation->>'reason'));end if;
 return p||jsonb_build_object('checks',coalesce(p->'checks','[]')||jsonb_build_array(jsonb_build_object('key','assignment','label','Governed assignment scope','detail',coalesce(evaluation->>'reason','Exact authorized assignment revision and deployment scope checked'),'tone',case when (evaluation->>'allowed')::boolean then 'ok' else 'bad' end,'result',case when (evaluation->>'allowed')::boolean then 'Scoped' else 'Not authorized' end)));
end $$;
create function app.record_assignment_scope(p_workspace uuid,p_request uuid,p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare evaluation jsonb;
begin
 evaluation:=app.evaluate_assignment_request(p_workspace,p);
 if (evaluation->>'allowed')::boolean and (evaluation->>'governed')::boolean then
  update public.action_requests set assignment_id=(evaluation->>'assignment_id')::uuid,assignment_revision=(evaluation->>'revision')::int,
   assignment_run_id=(evaluation->>'run_id')::uuid,governed_deployment_id=(evaluation->>'deployment_id')::uuid where workspace_id=p_workspace and id=p_request;
 end if;
end $$;
create function app.assignment_authority_snapshot(p_request uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.action_requests;evaluation jsonb;
begin
 select * into r from public.action_requests where id=p_request;
 if r.assignment_id is null then return jsonb_build_object('governed',false);end if;
 evaluation:=app.evaluate_assignment_request(r.workspace_id,to_jsonb(r));
 return evaluation-'reason';
end $$;
create function app.assignment_current(p_request uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.action_requests;evaluation jsonb;
begin
 select * into r from public.action_requests where id=p_request for update;
 evaluation:=app.evaluate_assignment_request(r.workspace_id,to_jsonb(r));
 if not(evaluation->>'allowed')::boolean then
  update public.action_requests set status='voided' where id=r.id;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values(r.workspace_id,r.ref||' assignment scope refused','Governed assignment control','verified',r.id,evaluation);return false;
 end if;return true;
end $$;

create function app.reserve_assignment_budget(p_request uuid,p_attempt uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.action_requests;evaluation jsonb;entry jsonb;scope jsonb;used_amount numeric;used_records numeric;used_actions bigint;amount_cost numeric;record_cost bigint;
begin
 select * into r from public.action_requests where id=p_request for update;
 if r.assignment_id is null then if r.sensitivity in ('protected','sensitive') then raise exception 'governed assignment missing';end if;return;end if;
 if exists(select 1 from public.assignment_budget_ledger where request_id=r.id) then return;end if;
 evaluation:=app.evaluate_assignment_request(r.workspace_id,to_jsonb(r));if not(evaluation->>'allowed')::boolean then raise exception 'assignment authority changed before budget reservation' using errcode='P0001';end if;
 amount_cost:=coalesce(r.amount,0);record_cost:=coalesce(r.record_count,0);
 for entry in select value from jsonb_array_elements(evaluation->'lineage') loop
  scope:=entry->'scope';
  select coalesce(sum(amount),0),coalesce(sum(records),0),coalesce(sum(actions),0) into used_amount,used_records,used_actions from public.assignment_budget_ledger
   where workspace_id=r.workspace_id and ancestor_assignment_id=(entry->>'assignment_id')::uuid and status<>'released';
  if used_actions+1>(scope->>'action_limit')::int or (scope->>'amount_limit' is not null and used_amount+amount_cost>(scope->>'amount_limit')::numeric)
   or (scope->>'record_limit' is not null and used_records+record_cost>(scope->>'record_limit')::bigint) then
   raise exception 'assignment ancestor hard cumulative budget exceeded; no execution attempt issued' using errcode='P0001';end if;
 end loop;
 for entry in select value from jsonb_array_elements(evaluation->'lineage') loop
  insert into public.assignment_budget_ledger(workspace_id,request_id,attempt_id,leaf_assignment_id,leaf_revision,ancestor_assignment_id,ancestor_revision,run_id,amount,records)
   values(r.workspace_id,r.id,p_attempt,r.assignment_id,r.assignment_revision,(entry->>'assignment_id')::uuid,(entry->>'revision')::int,r.assignment_run_id,amount_cost,record_cost);
 end loop;
 update public.assignment_runs set status='running' where workspace_id=r.workspace_id and id=r.assignment_run_id;
end $$;
create function app.governance_valid_until(p_request uuid) returns timestamptz language plpgsql volatile security definer set search_path='' as $$
declare r public.action_requests;lineage jsonb;deadline timestamptz;
begin
 select * into r from public.action_requests where id=p_request;
 if r.assignment_id is null then return 'infinity';end if;
 lineage:=app.assignment_lineage(r.workspace_id,r.assignment_id,r.assignment_revision);
 if not(lineage->>'allowed')::boolean then return '-infinity';end if;
 select min(least((entry->'scope'->>'expires_at')::timestamptz,d.expires_at)) into deadline
 from jsonb_array_elements(lineage->'lineage') entry join public.governed_deployments d on d.id=(entry->>'deployment_id')::uuid and d.workspace_id=r.workspace_id;
 return deadline;
end $$;
revoke all on function app.evaluate_assignment_request(uuid,jsonb),app.apply_assignment_scope(uuid,jsonb),app.record_assignment_scope(uuid,uuid,jsonb),app.assignment_authority_snapshot(uuid),app.assignment_current(uuid),app.reserve_assignment_budget(uuid,uuid),app.governance_valid_until(uuid) from public,anon,authenticated;

create function public.set_assignment_status(p_workspace uuid,p_assignment uuid,p_status text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.governance_assignments;r public.assignment_revisions;
begin
 perform app.require_governance_metadata(to_jsonb(p_reason));
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.governance_assignments where workspace_id=p_workspace and id=p_assignment for update;
 if a.id is null then raise exception 'assignment not found' using errcode='P0002';end if;
 if p_status is null or p_status not in ('under_review','suspended','cancelled','completed','denied') or length(btrim(coalesce(p_reason,''))) not between 5 and 1000
  or a.status in ('cancelled','completed','denied') then raise exception 'invalid assignment transition or review reason' using errcode='P0001';end if;
 if p_status='completed' then
  if exists(select 1 from public.assignment_runs where workspace_id=p_workspace and assignment_id=a.id and status not in ('completed','failed','cancelled'))
   or exists(select 1 from public.assignment_budget_ledger where workspace_id=p_workspace and ancestor_assignment_id=a.id and status in ('reserved','unknown')) then
   raise exception 'assignment has unresolved runs or in-flight outcomes' using errcode='P0001';end if;
  select * into r from public.assignment_revisions where workspace_id=p_workspace and assignment_id=a.id and revision=a.current_revision;
  if exists(select 1 from jsonb_array_elements_text(r.scope->'required_actions') required(action) where not exists(
   select 1 from public.action_requests request where request.workspace_id=p_workspace and request.assignment_id=a.id and request.assignment_revision=a.current_revision and request.action=required.action and request.status='executed')) then
   raise exception 'required assignment actions have no resolved execution outcome' using errcode='P0001';end if;
 end if;
 update public.governance_assignments set status=p_status,authorization_generation=authorization_generation+1 where id=a.id;
 perform app.audit(p_workspace,'assignment.'||p_status,'assignment',a.id::text,'Governance assignment '||p_status,jsonb_build_object('reason',p_reason,'revision',a.current_revision));return jsonb_build_object('id',a.id,'status',p_status);
end $$;

create function public.set_assignment_run_status(p_workspace uuid,p_run uuid,p_status text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare run public.assignment_runs;revision public.assignment_revisions;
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
  select * into revision from public.assignment_revisions where workspace_id=p_workspace and assignment_id=run.assignment_id and revision=run.assignment_revision;
  if exists(select 1 from jsonb_array_elements_text(revision.scope->'required_actions') required(action) where not exists(select 1 from public.action_requests request
   where request.workspace_id=p_workspace and request.assignment_run_id=run.id and request.action=required.action and request.status='executed')) then raise exception 'required run actions have not completed' using errcode='P0001';end if;
 end if;
 update public.assignment_runs set status=p_status,finished_at=case when p_status in ('completed','cancelled') then clock_timestamp() end where id=run.id;
 perform app.audit(p_workspace,'assignment.run.'||p_status,'assignment_run',run.id::text,'Assignment run '||p_status,jsonb_build_object('reason',p_reason,'assignment_id',run.assignment_id,'revision',run.assignment_revision));return jsonb_build_object('id',run.id,'status',p_status);
end $$;

create function public.revoke_governed_deployment(p_workspace uuid,p_deployment uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform app.require_governance_metadata(to_jsonb(p_reason));
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 if length(btrim(coalesce(p_reason,''))) not between 5 and 1000 then raise exception 'reviewed revocation reason required' using errcode='22023';end if;
 update public.governed_deployments set status='revoked' where workspace_id=p_workspace and id=p_deployment;
 if not found then raise exception 'deployment not found' using errcode='P0002';end if;
 perform app.audit(p_workspace,'assignment.deployment.revoked','deployment',p_deployment::text,'Governed deployment admission revoked',jsonb_build_object('reason',p_reason));return jsonb_build_object('revoked',true);
end $$;

create function public.reconcile_assignment_reservation(p_workspace uuid,p_request uuid,p_evidence bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 -- Remain conservative until the later independently authenticated finality contract is installed.
 raise exception 'authenticated independent finality source required; unresolved reservations remain charged' using errcode='P0001';
end $$;

create function app.project_assignment_outcome() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.assignment_run_id is null then return new;end if;
 if new.status='executed' then
  update public.assignment_budget_ledger set status='accounted' where request_id=new.id and status<>'released';
  if not exists(select 1 from public.action_requests where workspace_id=new.workspace_id and assignment_run_id=new.assignment_run_id and status='outcome_unknown') then
   update public.assignment_runs set status='running' where workspace_id=new.workspace_id and id=new.assignment_run_id and status='reconciling';end if;
 elsif new.status='outcome_unknown' then
  update public.assignment_budget_ledger set status='unknown' where request_id=new.id and status<>'released';
  update public.assignment_runs set status='reconciling' where workspace_id=new.workspace_id and id=new.assignment_run_id and status not in ('completed','failed','cancelled');
 elsif new.status='on_hold' then update public.assignment_runs set status='waiting' where workspace_id=new.workspace_id and id=new.assignment_run_id and status='queued';end if;
 return new;
end $$;
create trigger assignment_outcome_projection after update of status on public.action_requests for each row when(old.status is distinct from new.status) execute function app.project_assignment_outcome();

create function app.guard_governance_identity() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='governed_deployments' then
  if (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') or (old.status='revoked' and new.status<>'revoked') then raise exception 'deployment/version reference is immutable; register a new deployment';end if;
 else
  if new.agent_id is distinct from old.agent_id or new.workspace_id is distinct from old.workspace_id or new.current_revision<old.current_revision
   or new.authorization_generation<old.authorization_generation or (new.deployment_id is distinct from old.deployment_id and new.current_revision<=old.current_revision) then raise exception 'stable assignment identity and authority generations cannot be restored or overwritten';end if;
 end if;return new;
end $$;
create trigger governed_deployment_immutable before update on public.governed_deployments for each row execute function app.guard_governance_identity();
create trigger assignment_identity_immutable before update on public.governance_assignments for each row execute function app.guard_governance_identity();
revoke all on function app.project_assignment_outcome(),app.guard_governance_identity() from public,anon,authenticated;
revoke all on function public.set_assignment_status(uuid,uuid,text,text),public.set_assignment_run_status(uuid,uuid,text,text),public.revoke_governed_deployment(uuid,uuid,text) from public,anon;
grant execute on function public.set_assignment_status(uuid,uuid,text,text),public.set_assignment_run_status(uuid,uuid,text,text),public.revoke_governed_deployment(uuid,uuid,text) to authenticated;
revoke all on function public.reconcile_assignment_reservation(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.reconcile_assignment_reservation(uuid,uuid,bigint) to service_role;
