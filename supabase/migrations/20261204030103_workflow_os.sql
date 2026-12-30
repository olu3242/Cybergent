-- Workflow OS: versioned workflow definitions, durable runs and lease-claimed steps in Postgres,
-- plus the first scenario, approval escalation. Additive and backward compatible.
-- Escalation changes who is notified, never who may vote: cast_vote, request binding, fresh MFA and
-- two independent approvals are untouched.

-- ───────────────────────── 1. Escalation settings on review rules ─────────────────────────
alter table public.policy_rules add column escalation jsonb;
alter table public.action_requests add column escalation jsonb;

-- {remindBeforeMinutes 1-1440, backupRole?, escalateBeforeMinutes? (< remind, required with backupRole)}
create function app.validate_escalation(p_rule jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare e jsonb := p_rule->'escalation'; k text; v_remind numeric; v_escalate numeric;
begin
  if e is null or jsonb_typeof(e) = 'null' then return; end if;
  if p_rule->>'response' is distinct from 'review' then perform app.invalid('only review rules can escalate'); end if;
  if jsonb_typeof(e) <> 'object' then perform app.invalid('escalation must be an object'); end if;
  for k in select jsonb_object_keys(e) loop
    if k not in ('remindBeforeMinutes','backupRole','escalateBeforeMinutes') then perform app.invalid('unsupported escalation setting: ' || k); end if;
  end loop;
  if jsonb_typeof(e->'remindBeforeMinutes') is distinct from 'number' then perform app.invalid('escalation needs a reminder time'); end if;
  v_remind := (e->>'remindBeforeMinutes')::numeric;
  if v_remind <> trunc(v_remind) or v_remind not between 1 and 1440 then perform app.invalid('reminder must be 1-1440 minutes before the deadline'); end if;
  if (e ? 'backupRole') <> (e ? 'escalateBeforeMinutes') then perform app.invalid('a backup reviewer needs an escalation time, and the reverse'); end if;
  if e ? 'backupRole' then
    if jsonb_typeof(e->'backupRole') <> 'string' or e->>'backupRole' not in ('owner','security_admin','approver','analyst','integration_admin') then
      perform app.invalid('the backup reviewer must use an approving role');
    end if;
    if jsonb_typeof(e->'escalateBeforeMinutes') <> 'number' then perform app.invalid('escalation time must be a number'); end if;
    v_escalate := (e->>'escalateBeforeMinutes')::numeric;
    if v_escalate <> trunc(v_escalate) or v_escalate < 1 or v_escalate >= v_remind then
      perform app.invalid('escalate to the backup after the reminder: fewer minutes before the deadline');
    end if;
  end if;
end $$;

-- Same checks as before, plus escalation.
create or replace function app.validate_rules(p_rules jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare r jsonb; m jsonb; k text; v_resp text; v_n int; v_roles text[];
begin
  if jsonb_typeof(p_rules) <> 'array' or jsonb_array_length(p_rules) not between 1 and 50 then
    perform app.invalid('a policy needs 1-50 rules');
  end if;
  for r in select * from jsonb_array_elements(p_rules) loop
    if length(btrim(coalesce(r->>'name', ''))) not between 1 and 80 then perform app.invalid('each rule needs a name (1-80 characters)'); end if;
    if length(btrim(coalesce(r->>'condition', ''))) not between 1 and 200 then perform app.invalid('rule "' || (r->>'name') || '" needs a condition (1-200 characters)'); end if;
    if coalesce((r->>'priority')::int, -1) not between 0 and 1000 then perform app.invalid('priority must be 0-1000'); end if;
    v_resp := r->>'response';
    if v_resp is null or v_resp not in ('allow','review','block','monitor','restricted') then perform app.invalid('unknown rule response'); end if;
    m := coalesce(r->'match', '{}');
    if jsonb_typeof(m) <> 'object' then perform app.invalid('rule match must be an object'); end if;
    for k in select jsonb_object_keys(m) loop
      if k not in ('actions','resources','sensitivity','origins','minAmount','minRecords','outsideDelegation','unverifiedIdentity') then
        perform app.invalid('unsupported rule condition: ' || k);
      end if;
    end loop;
    if exists (select 1 from unnest(app.text_array(m->'actions')) a where a !~ '^[a-z0-9_*]+(\.[a-z0-9_*]+)*$')
       or (m ? 'actions' and app.text_array(m->'actions') is null) then perform app.invalid('actions must be names or patterns such as *.export'); end if;
    if exists (select 1 from unnest(app.text_array(m->'resources')) x where x !~ '^[a-z0-9_*-]+$')
       or (m ? 'resources' and app.text_array(m->'resources') is null) then perform app.invalid('resources must be names or patterns'); end if;
    if exists (select 1 from unnest(app.text_array(m->'sensitivity')) x where x not in ('public','internal','protected','sensitive')) then perform app.invalid('unknown sensitivity'); end if;
    if exists (select 1 from unnest(app.text_array(m->'origins')) x where x not in ('internal','external','unknown')) then perform app.invalid('unknown origin'); end if;
    if m ? 'minAmount' and (jsonb_typeof(m->'minAmount') <> 'number' or (m->>'minAmount')::numeric < 0) then perform app.invalid('amount threshold must be a non-negative number'); end if;
    if m ? 'minRecords' and (jsonb_typeof(m->'minRecords') <> 'number' or (m->>'minRecords')::numeric < 0) then perform app.invalid('record threshold must be a non-negative number'); end if;
    if (m ? 'outsideDelegation' and jsonb_typeof(m->'outsideDelegation') <> 'boolean') or (m ? 'unverifiedIdentity' and jsonb_typeof(m->'unverifiedIdentity') <> 'boolean') then
      perform app.invalid('delegation and identity conditions must be true or false');
    end if;
    v_n := coalesce((r->>'required_approvals')::int, 0);
    v_roles := coalesce(app.text_array(r->'approver_roles'), '{}');
    if v_resp = 'review' then
      if v_n not between 1 and 2 or cardinality(v_roles) <> v_n then perform app.invalid('a review rule needs one or two reviewer slots, one role per slot'); end if;
      if exists (select 1 from unnest(v_roles) x where x not in ('owner','security_admin','approver','analyst','integration_admin')) then
        perform app.invalid('reviewer slots must use an approving role');
      end if;
    elsif v_n <> 0 or cardinality(v_roles) <> 0 then
      perform app.invalid('only review rules take reviewers');
    end if;
    perform app.validate_escalation(r);
  end loop;
end $$;

create or replace function public.admin_create_policy_draft(p_workspace uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_active policies; v_draft policies;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  perform 1 from workspaces where id = p_workspace for update;
  select * into v_draft from policies where workspace_id = p_workspace and status = 'draft';
  if v_draft.id is not null then return app.policy_json(v_draft.id) || jsonb_build_object('existing', true); end if;
  select * into v_active from policies where workspace_id = p_workspace and status = 'active';
  insert into policies (workspace_id, version, status, name, created_by)
  values (p_workspace, coalesce((select max(version) from policies where workspace_id = p_workspace), 0) + 1, 'draft',
    coalesce(v_active.name, 'Workspace policy'), auth.uid())
  returning * into v_draft;
  insert into policy_rules (workspace_id, policy_id, name, condition, priority, match, response, required_approvals, approver_roles, escalation)
  select p_workspace, v_draft.id, name, condition, priority, match, response, required_approvals, approver_roles, escalation
  from policy_rules where policy_id = v_active.id;
  perform app.audit(p_workspace, 'admin.policy.draft_created', 'policy', v_draft.id::text,
    'Policy draft v' || v_draft.version || ' created' || coalesce(' from v' || v_active.version, ''), jsonb_build_object('version', v_draft.version));
  return app.policy_json(v_draft.id) || jsonb_build_object('existing', false);
end $$;

create or replace function public.admin_save_policy_draft(p_workspace uuid, p_policy uuid, p_revision int, p_name text, p_rules jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v policies; r jsonb;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  select * into v from policies where id = p_policy and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'policy not found' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'version % is %, only drafts can be edited', v.version, v.status using errcode = 'P0001'; end if;
  if v.revision <> p_revision then raise exception 'this draft was changed by someone else; reload it before saving' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 1 and 120 then perform app.invalid('policy name is required'); end if;
  perform app.validate_rules(p_rules);
  delete from policy_rules where policy_id = v.id;
  for r in select * from jsonb_array_elements(p_rules) loop
    insert into policy_rules (workspace_id, policy_id, name, condition, priority, match, response, required_approvals, approver_roles, escalation)
    values (p_workspace, v.id, btrim(r->>'name'), btrim(r->>'condition'), (r->>'priority')::int, coalesce(r->'match', '{}'),
      (r->>'response')::rule_response, coalesce((r->>'required_approvals')::int, 0),
      coalesce(app.text_array(r->'approver_roles'), '{}')::workspace_role[],
      case when jsonb_typeof(r->'escalation') = 'object' then r->'escalation' end);
  end loop;
  update policies set name = btrim(p_name), revision = revision + 1 where id = v.id;
  perform app.audit(p_workspace, 'admin.policy.draft_saved', 'policy', v.id::text,
    'Policy draft v' || v.version || ' saved · ' || jsonb_array_length(p_rules) || ' rules', jsonb_build_object('version', v.version, 'revision', v.revision + 1));
  return app.policy_json(v.id);
end $$;

-- The published digest now covers escalation, so an escalation change is a visible policy change.
create or replace function public.admin_publish_policy(p_workspace uuid, p_policy uuid, p_expected_active int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v policies; v_active policies; v_digest text;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  perform 1 from workspaces where id = p_workspace for update;
  select * into v from policies where id = p_policy and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'policy not found' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'version % is already %', v.version, v.status using errcode = 'P0001'; end if;
  select * into v_active from policies where workspace_id = p_workspace and status = 'active' for update;
  if v_active.version is distinct from p_expected_active then
    raise exception 'the active version changed to v% since you started; review the draft again', coalesce(v_active.version::text, 'none') using errcode = 'P0001';
  end if;
  if not exists (select 1 from policy_rules where policy_id = v.id) then perform app.invalid('a policy needs at least one rule'); end if;
  perform app.validate_rules(coalesce((select jsonb_agg(to_jsonb(r)) from policy_rules r where r.policy_id = v.id), '[]'));
  update policies set status = 'retired', retired_at = now() where id = v_active.id;
  update policies set status = 'active', published_at = now(), published_by = auth.uid() where id = v.id;
  v_digest := encode(sha256(convert_to((select jsonb_agg(jsonb_build_object('name', name, 'priority', priority, 'match', match, 'response', response,
    'required_approvals', required_approvals, 'approver_roles', approver_roles, 'escalation', escalation) order by priority, name)::text
    from policy_rules where policy_id = v.id), 'UTF8')), 'hex');
  perform app.audit(p_workspace, 'admin.policy.published', 'policy', v.id::text,
    'Policy v' || v.version || ' published' || coalesce(', replacing v' || v_active.version, ''),
    jsonb_build_object('version', v.version, 'previous_version', v_active.version, 'rules_digest', v_digest), true);
  return jsonb_build_object('version', v.version, 'previous_version', v_active.version, 'rules_digest', v_digest);
end $$;

-- A held request copies the escalation of the review rule that put it on hold (the first matched review rule,
-- the same rule decide() uses), from the exact policy version that governed it.
create function app.stamp_request_escalation() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'on_hold' and new.escalation is null and new.expires_at is not null then
    select r.escalation into new.escalation
    from public.policy_rules r join public.policies p on p.id = r.policy_id
    where p.workspace_id = new.workspace_id and p.version = new.policy_version
      and r.response = 'review' and r.id::text = any (new.matched_rule_ids)
    order by array_position(new.matched_rule_ids, r.id::text) limit 1;
  end if;
  return new;
end $$;
create trigger action_requests_escalation before insert on public.action_requests
  for each row execute function app.stamp_request_escalation();

-- ───────────────────────── 2. Engine tables ─────────────────────────
create type public.workflow_run_status as enum ('running','completed','failed','cancelled');
create type public.workflow_step_status as enum ('scheduled','leased','done','skipped','cancelled','failed');

create table public.workflow_definitions (
  key text not null check (key ~ '^[a-z][a-z0-9_]{2,60}$'),
  version int not null check (version > 0),
  name text not null,
  description text not null,
  trigger text not null,
  steps text[] not null,
  status text not null check (status in ('active','planned','retired')),
  created_at timestamptz not null default now(),
  primary key (key, version)
);

create table public.workflow_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  definition_key text not null,
  definition_version int not null,
  subject_type text not null,
  subject_id uuid not null,
  subject_ref text,
  status public.workflow_run_status not null default 'running',
  outcome text,
  context jsonb not null default '{}',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (definition_key, definition_version) references public.workflow_definitions (key, version),
  unique (workspace_id, definition_key, subject_id),
  unique (workspace_id, id)
);
create index workflow_runs_ws_time_idx on public.workflow_runs (workspace_id, started_at desc);
create index workflow_runs_definition_idx on public.workflow_runs (definition_key, definition_version);

create table public.workflow_steps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  run_id uuid not null,
  step_key text not null,
  status public.workflow_step_status not null default 'scheduled',
  due_at timestamptz not null,
  attempts int not null default 0,
  max_attempts int not null default 5 check (max_attempts between 1 and 10),
  lease uuid,
  lease_until timestamptz,
  output jsonb not null default '{}',
  last_error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (workspace_id, run_id) references public.workflow_runs (workspace_id, id) on delete cascade,
  unique (run_id, step_key)
);
create index workflow_steps_due_idx on public.workflow_steps (due_at, id) where status = 'scheduled';
create index workflow_steps_lease_idx on public.workflow_steps (lease_until) where status = 'leased';
create index workflow_steps_ws_run_idx on public.workflow_steps (workspace_id, run_id);

alter table public.workflow_definitions enable row level security;
alter table public.workflow_runs enable row level security;
alter table public.workflow_steps enable row level security;
create policy wf_defs_select on public.workflow_definitions for select to authenticated using (true);
create policy wf_runs_select on public.workflow_runs for select to authenticated using (app.is_staff(workspace_id));
create policy wf_steps_select on public.workflow_steps for select to authenticated using (app.is_staff(workspace_id));
revoke all on public.workflow_definitions, public.workflow_runs, public.workflow_steps from anon, authenticated;
grant select on public.workflow_definitions, public.workflow_runs, public.workflow_steps to authenticated;
grant all on public.workflow_definitions, public.workflow_runs, public.workflow_steps to service_role;

insert into public.workflow_definitions (key, version, name, description, trigger, steps, status) values
  ('approval_escalation', 1, 'Approval escalation',
   'Reminds assigned reviewers before a hold expires, notifies an eligible backup reviewer when the policy allows it, and expires the hold at its original deadline. Never changes who may vote.',
   'A request is put on hold by a review rule with escalation settings', '{remind,escalate,settle}', 'active'),
  ('credential_hygiene', 1, 'Credential and key hygiene',
   'Finds expiring or unused agent credentials and gateway keys, asks their owners to rotate, and revokes on schedule.',
   'Scheduled sweep', '{scan,notify,revoke}', 'planned'),
  ('incident_containment', 1, 'Incident containment',
   'Coordinates containment steps for an incident opened by a blocked protected request.',
   'An incident is opened', '{contain,coordinate,recover}', 'planned');

-- ───────────────────────── 3. Engine functions ─────────────────────────
create function app.wf_event(p_ws uuid, p_type text, p_run public.workflow_runs, p_summary text, p_outcome text, p_payload jsonb default '{}')
returns bigint language sql security definer set search_path = '' as $$
  insert into public.events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary, outcome, payload)
  values (p_ws, p_type, 'system', 'workflow:' || p_run.definition_key, p_run.subject_type, p_run.subject_id::text, p_summary, p_outcome,
    jsonb_build_object('run_id', p_run.id, 'definition', p_run.definition_key, 'version', p_run.definition_version) || coalesce(p_payload, '{}'))
  returning id
$$;

-- Finishes a run once no step is active. A failed step fails the run; other steps still run to the end.
create function app.wf_settle_run(p_run uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.workflow_runs; v_failed boolean;
begin
  select * into v from public.workflow_runs where id = p_run for update;
  if v.id is null or v.status <> 'running' then return; end if;
  if exists (select 1 from public.workflow_steps where run_id = p_run and status in ('scheduled','leased')) then return; end if;
  v_failed := exists (select 1 from public.workflow_steps where run_id = p_run and status = 'failed');
  update public.workflow_runs set status = (case when v_failed then 'failed' else 'completed' end)::public.workflow_run_status,
    finished_at = clock_timestamp() where id = p_run returning * into v;
  perform app.wf_event(v.workspace_id, case when v_failed then 'workflow.failed' else 'workflow.completed' end, v,
    initcap(replace(v.definition_key, '_', ' ')) || coalesce(' · ' || v.subject_ref, '') || case when v_failed then ' failed' else ' completed' end,
    coalesce(v.outcome, v.status::text));
end $$;

-- Marks a leased step finished, fenced by its lease. Used by SQL actions in the same transaction as their work.
create function app.wf_finish_step(p_step uuid, p_lease uuid, p_status public.workflow_step_status, p_output jsonb default '{}', p_error text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_run uuid;
begin
  update public.workflow_steps set status = p_status, output = coalesce(p_output, '{}'), last_error = p_error,
    lease = null, lease_until = null, finished_at = clock_timestamp()
  where id = p_step and lease = p_lease and status = 'leased' and lease_until > clock_timestamp()
  returning run_id into v_run;
  if v_run is null then return false; end if;
  perform app.wf_settle_run(v_run);
  return true;
end $$;

-- Locks and returns a leased step, or nothing when the caller no longer holds the lease.
create function app.wf_leased(p_step uuid, p_lease uuid, p_key text) returns public.workflow_steps
language sql security definer set search_path = '' as $$
  select * from public.workflow_steps where id = p_step and lease = p_lease and status = 'leased'
    and lease_until > clock_timestamp() and step_key = p_key for update
$$;

-- Idempotent: one run per workspace, definition and subject.
create function app.wf_start(p_ws uuid, p_key text, p_subject_type text, p_subject uuid, p_ref text, p_context jsonb, p_steps jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.workflow_runs; s jsonb; v_version int;
begin
  select version into v_version from public.workflow_definitions where key = p_key and status = 'active' order by version desc limit 1;
  if v_version is null then return null; end if;
  insert into public.workflow_runs (workspace_id, definition_key, definition_version, subject_type, subject_id, subject_ref, context)
  values (p_ws, p_key, v_version, p_subject_type, p_subject, p_ref, coalesce(p_context, '{}'))
  on conflict (workspace_id, definition_key, subject_id) do nothing returning * into v;
  if v.id is null then
    return (select id from public.workflow_runs where workspace_id = p_ws and definition_key = p_key and subject_id = p_subject);
  end if;
  for s in select * from jsonb_array_elements(p_steps) loop
    insert into public.workflow_steps (workspace_id, run_id, step_key, due_at, status, finished_at, output)
    values (p_ws, v.id, s->>'key', (s->>'due_at')::timestamptz,
      (case when coalesce((s->>'skip')::boolean, false) then 'skipped' else 'scheduled' end)::public.workflow_step_status,
      case when coalesce((s->>'skip')::boolean, false) then clock_timestamp() end,
      case when coalesce((s->>'skip')::boolean, false) then jsonb_build_object('reason', 'due before the hold started') else '{}' end);
  end loop;
  perform app.wf_event(p_ws, 'workflow.started', v, initcap(replace(p_key, '_', ' ')) || coalesce(' · ' || p_ref, '') || ' started', 'running',
    jsonb_build_object('steps', p_steps));
  return v.id;
end $$;

-- Lease up to p_limit due steps. Expired leases are recovered first; a step out of attempts fails.
create function public.claim_workflow_steps(p_limit int default 10)
returns table (step_id uuid, lease_token uuid, run_id uuid, workspace_id uuid, definition_key text, step_key text, attempt int)
language plpgsql security definer set search_path = '' as $$
declare item record; batch int := greatest(1, least(coalesce(p_limit, 10), 50));
begin
  for item in
    select s.id, s.run_id, s.attempts, s.max_attempts from public.workflow_steps s
    where s.status = 'leased' and s.lease_until <= clock_timestamp()
    order by s.lease_until limit 100 for update skip locked
  loop
    if item.attempts >= item.max_attempts then
      update public.workflow_steps set status = 'failed', lease = null, lease_until = null, finished_at = clock_timestamp(),
        last_error = coalesce(last_error, 'lease_expired') where id = item.id;
      perform app.wf_settle_run(item.run_id);
    else
      update public.workflow_steps set status = 'scheduled', lease = null, lease_until = null, due_at = clock_timestamp(),
        last_error = coalesce(last_error, 'lease_expired') where id = item.id;
    end if;
  end loop;

  for item in
    select s.id, r.workspace_id as ws, r.id as rid, r.definition_key as dk, s.step_key as sk from public.workflow_steps s
    join public.workflow_runs r on r.id = s.run_id
    where s.status = 'scheduled' and s.due_at <= clock_timestamp() and r.status = 'running'
    order by s.due_at, s.id limit batch for update of s skip locked
  loop
    update public.workflow_steps set status = 'leased', lease = gen_random_uuid(), lease_until = clock_timestamp() + interval '2 minutes',
      attempts = attempts + 1
    where id = item.id returning id, lease, attempts into step_id, lease_token, attempt;
    run_id := item.rid; workspace_id := item.ws; definition_key := item.dk; step_key := item.sk;
    return next;
  end loop;
end $$;

-- Result of a TypeScript handler. retry backs off 30s·2^(n-1) up to 15 minutes, then fails at max attempts.
create function public.complete_workflow_step(p_step uuid, p_lease uuid, p_result text, p_output jsonb default '{}', p_error text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v public.workflow_steps;
begin
  if p_result is null or p_result not in ('done','skipped','retry','failed') then
    raise exception 'invalid step result' using errcode = '22023';
  end if;
  select * into v from public.workflow_steps where id = p_step and lease = p_lease and status = 'leased'
    and lease_until > clock_timestamp() for update;
  if v.id is null then return false; end if;
  if p_result = 'retry' and v.attempts < v.max_attempts then
    update public.workflow_steps set status = 'scheduled', lease = null, lease_until = null, last_error = left(p_error, 500),
      due_at = clock_timestamp() + make_interval(secs => least(900, 30 * power(2, greatest(v.attempts - 1, 0))))
    where id = v.id;
    return true;
  end if;
  return app.wf_finish_step(v.id, p_lease,
    (case p_result when 'retry' then 'failed' else p_result end)::public.workflow_step_status,
    coalesce(p_output, '{}'), left(p_error, 500));
end $$;

-- ───────────────────────── 4. Approval escalation scenario ─────────────────────────
create function app.start_approval_escalation() returns trigger language plpgsql security definer set search_path = '' as $$
declare e jsonb := new.escalation; v_floor timestamptz := new.decided_at + interval '1 minute'; v_steps jsonb; v_remind timestamptz; v_escalate timestamptz;
begin
  v_remind := new.expires_at - make_interval(mins => (e->>'remindBeforeMinutes')::int);
  v_steps := jsonb_build_array(jsonb_build_object('key', 'remind', 'due_at', v_remind, 'skip', v_remind <= v_floor));
  if e ? 'backupRole' then
    v_escalate := new.expires_at - make_interval(mins => (e->>'escalateBeforeMinutes')::int);
    v_steps := v_steps || jsonb_build_object('key', 'escalate', 'due_at', v_escalate, 'skip', v_escalate <= v_floor);
  end if;
  v_steps := v_steps || jsonb_build_object('key', 'settle', 'due_at', new.expires_at, 'skip', false);
  perform app.wf_start(new.workspace_id, 'approval_escalation', 'request', new.id, new.ref,
    jsonb_build_object('expires_at', new.expires_at, 'escalation', e, 'approver_roles', new.approver_roles), v_steps);
  return new;
end $$;
create trigger action_requests_start_escalation after insert on public.action_requests
  for each row when (new.status = 'on_hold' and new.escalation is not null and new.expires_at is not null)
  execute function app.start_approval_escalation();

-- When a hold resolves (approved, rejected, expired, voided) nothing more is sent; a step already leased finishes and rechecks.
create function app.resolve_request_workflows() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_run uuid;
begin
  for v_run in select id from public.workflow_runs where subject_id = new.id and workspace_id = new.workspace_id and status = 'running' loop
    update public.workflow_runs set outcome = new.status::text where id = v_run;
    update public.workflow_steps set status = 'cancelled', finished_at = clock_timestamp(),
      output = jsonb_build_object('reason', 'request ' || new.status::text)
    where run_id = v_run and status = 'scheduled';
    perform app.wf_settle_run(v_run);
  end loop;
  return new;
end $$;
create trigger action_requests_resolve_workflows after update of status on public.action_requests
  for each row when (old.status = 'on_hold' and new.status <> 'on_hold')
  execute function app.resolve_request_workflows();

-- Per-user notifications: the role stays the eligibility gate, the user narrows who receives it.
alter table public.notifications add column recipient_user uuid references auth.users on delete cascade,
  add column dedupe_key text;
create unique index notifications_dedupe_idx on public.notifications (workspace_id, dedupe_key) where dedupe_key is not null;
create index notifications_recipient_user_idx on public.notifications (recipient_user) where recipient_user is not null;

-- Holders of a slot role still unfilled on the request who have not voted.
create function app.pending_reviewers(p_req public.action_requests)
returns table (user_id uuid, role public.workspace_role) language sql stable security definer set search_path = '' as $$
  select distinct on (m.user_id) m.user_id, m.role
  from public.memberships m join auth.users u on u.id = m.user_id
  where m.workspace_id = p_req.workspace_id and u.email_confirmed_at is not null and nullif(u.email, '') is not null
    and m.role = any (p_req.approver_roles)
    and (select count(*) from unnest(p_req.approver_roles) x where x = m.role)
      > (select count(*) from public.approval_votes v where v.request_id = p_req.id and v.slot_role = m.role and v.decision = 'approve')
    and not exists (select 1 from public.approval_votes v where v.request_id = p_req.id and v.approver_id = m.user_id)
  order by m.user_id, array_position(p_req.approver_roles, m.role)
$$;

create function public.wf_approval_remind(p_step uuid, p_lease uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.workflow_steps; run public.workflow_runs; req public.action_requests; v_event bigint; v_sent int; v_out jsonb;
  v_users uuid[]; v_roles public.workspace_role[];
begin
  s := app.wf_leased(p_step, p_lease, 'remind');
  if s.id is null then return jsonb_build_object('fenced', true); end if;
  select * into run from public.workflow_runs where id = s.run_id;
  select * into req from public.action_requests where id = run.subject_id and workspace_id = run.workspace_id for update;
  if req.status is distinct from 'on_hold' or req.expires_at <= clock_timestamp() then
    v_out := jsonb_build_object('skipped', 'request ' || coalesce(req.status::text, 'missing'));
    perform app.wf_finish_step(s.id, p_lease, 'skipped', v_out);
    return v_out;
  end if;
  select coalesce(array_agg(p.user_id order by p.user_id), '{}'), coalesce(array_agg(p.role order by p.user_id), '{}') into v_users, v_roles
  from app.pending_reviewers(req) p
  where not exists (select 1 from public.notifications n where n.workspace_id = req.workspace_id and n.dedupe_key = 'wf:' || s.id || ':' || p.user_id);
  v_sent := cardinality(v_users);
  if v_sent > 0 then
    v_event := app.wf_event(req.workspace_id, 'approval.reminder', run, req.ref || ' · review reminder before the hold expires', 'on_hold',
      jsonb_build_object('ref', req.ref, 'expires_at', req.expires_at, 'recipients', v_sent));
    insert into public.notifications (workspace_id, event_id, title, recipient_role, recipient_user, dedupe_key)
    select req.workspace_id, v_event, 'Reminder: ' || req.ref || ' · ' || req.action || ' expires ' || to_char(req.expires_at at time zone 'UTC', 'HH24:MI') || ' UTC',
      t.role, t.user_id, 'wf:' || s.id || ':' || t.user_id from unnest(v_users, v_roles) as t(user_id, role)
    on conflict (workspace_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;
  v_out := jsonb_build_object('reminded', v_sent);
  perform app.wf_finish_step(s.id, p_lease, 'done', v_out);
  return v_out;
end $$;

-- Notifies backup-role holders who have not voted. can_vote only reports whether their existing role fills an open slot.
create function public.wf_approval_escalate(p_step uuid, p_lease uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.workflow_steps; run public.workflow_runs; req public.action_requests; v_role public.workspace_role;
  v_event bigint; v_sent int; v_out jsonb; v_users uuid[]; v_can boolean[];
begin
  s := app.wf_leased(p_step, p_lease, 'escalate');
  if s.id is null then return jsonb_build_object('fenced', true); end if;
  select * into run from public.workflow_runs where id = s.run_id;
  select * into req from public.action_requests where id = run.subject_id and workspace_id = run.workspace_id for update;
  if req.status is distinct from 'on_hold' or req.expires_at <= clock_timestamp() or req.escalation->>'backupRole' is null then
    v_out := jsonb_build_object('skipped', 'request ' || coalesce(req.status::text, 'missing'));
    perform app.wf_finish_step(s.id, p_lease, 'skipped', v_out);
    return v_out;
  end if;
  v_role := (req.escalation->>'backupRole')::public.workspace_role;
  select coalesce(array_agg(m.user_id order by m.user_id), '{}'),
    coalesce(array_agg(exists (select 1 from app.pending_reviewers(req) p where p.user_id = m.user_id) order by m.user_id), '{}')
  into v_users, v_can
  from public.memberships m join auth.users u on u.id = m.user_id
  where m.workspace_id = req.workspace_id and m.role = v_role and u.email_confirmed_at is not null and nullif(u.email, '') is not null
    and not exists (select 1 from public.approval_votes v where v.request_id = req.id and v.approver_id = m.user_id)
    and not exists (select 1 from public.notifications n where n.workspace_id = req.workspace_id and n.dedupe_key = 'wf:' || s.id || ':' || m.user_id);
  v_sent := cardinality(v_users);
  if v_sent > 0 then
    v_event := app.wf_event(req.workspace_id, 'approval.escalated', run, req.ref || ' · escalated to backup reviewers', 'on_hold',
      jsonb_build_object('ref', req.ref, 'backup_role', v_role, 'recipients', v_sent, 'vote_authority', 'unchanged'));
    insert into public.evidence (workspace_id, subject, source, assurance, request_id, payload)
    values (req.workspace_id, req.ref || ' escalated to backup reviewers', 'Workflow: approval escalation', 'verified', req.id,
      jsonb_build_object('backup_role', v_role, 'recipients', v_sent, 'approver_roles', req.approver_roles,
        'vote_authority', 'unchanged: only holders of an open reviewer slot role may vote', 'run_id', run.id));
    insert into public.notifications (workspace_id, event_id, title, recipient_role, recipient_user, dedupe_key)
    select req.workspace_id, v_event,
      'Escalation: ' || req.ref || ' · ' || req.action || ' still needs review'
        || case when t.can_vote then ' (you can review)' else ' (follow up with the assigned reviewers)' end,
      v_role, t.user_id, 'wf:' || s.id || ':' || t.user_id from unnest(v_users, v_can) as t(user_id, can_vote)
    on conflict (workspace_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;
  v_out := jsonb_build_object('escalated', v_sent, 'backup_role', v_role);
  perform app.wf_finish_step(s.id, p_lease, 'done', v_out);
  return v_out;
end $$;

-- Expires the hold at its original deadline. Expiry is recorded once by request_expiry_record, whichever path wins.
create function public.wf_approval_settle(p_step uuid, p_lease uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.workflow_steps; run public.workflow_runs; req public.action_requests; v_out jsonb;
begin
  s := app.wf_leased(p_step, p_lease, 'settle');
  if s.id is null then return jsonb_build_object('fenced', true); end if;
  select * into run from public.workflow_runs where id = s.run_id;
  select * into req from public.action_requests where id = run.subject_id and workspace_id = run.workspace_id for update;
  if req.status = 'on_hold' and req.expires_at <= clock_timestamp() then
    update public.action_requests set status = 'expired' where id = req.id;
    v_out := jsonb_build_object('expired', true);
  elsif req.status = 'on_hold' then
    -- Not due yet (clock skew between scheduler and database): try again shortly.
    update public.workflow_steps set status = 'scheduled', lease = null, lease_until = null, due_at = req.expires_at where id = s.id;
    return jsonb_build_object('rescheduled', req.expires_at);
  else
    v_out := jsonb_build_object('skipped', 'request ' || coalesce(req.status::text, 'missing'));
  end if;
  update public.workflow_runs set outcome = coalesce(outcome, (select status::text from public.action_requests where id = req.id)) where id = run.id;
  perform app.wf_finish_step(s.id, p_lease, case when v_out ? 'expired' then 'done' else 'skipped' end::public.workflow_step_status, v_out);
  return v_out;
end $$;

-- ───────────────────────── 5. Notification eligibility for reminders and escalations ─────────────────────────
-- Review-related notices go out only while the request is on hold and unexpired, and never to someone who already voted.
create function app.notification_relevant(p_event bigint, p_ws uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e left join public.action_requests r on r.id::text = e.subject_id and r.workspace_id = e.workspace_id
    where e.id = p_event and e.workspace_id = p_ws
      and (not ((e.type = 'decision.made' and e.outcome = 'review_required') or e.type in ('approval.reminder','approval.escalated'))
        or (r.status = 'on_hold' and r.expires_at > clock_timestamp()
          and (p_user is null or not exists (select 1 from public.approval_votes v where v.request_id = r.id and v.approver_id = p_user)))))
$$;

create or replace function public.claim_notifications(p_limit int default 10)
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
    if notice.recipient_role <> 'external_contact' and notice.created_at > statement_timestamp() - interval '12 hours'
      and app.notification_relevant(notice.event_id, notice.workspace_id, null) then
      insert into app.notification_deliveries (notification_id, user_id, email)
      select notice.id, m.user_id, u.email from public.memberships m join auth.users u on u.id = m.user_id
      where m.workspace_id = notice.workspace_id and m.role = notice.recipient_role
        and (notice.recipient_user is null or m.user_id = notice.recipient_user)
        and u.email_confirmed_at is not null and nullif(u.email, '') is not null
        and app.notification_relevant(notice.event_id, notice.workspace_id, m.user_id)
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
      ) or not app.notification_relevant(item.event_id, item.workspace_id, item.user_id) then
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

create or replace function public.notification_recipient(p_delivery uuid, p_lease uuid)
returns text language sql security definer set search_path = '' as $$
  select d.email from app.notification_deliveries d
  join public.notifications n on n.id = d.notification_id
  join public.memberships m on m.workspace_id = n.workspace_id
    and m.user_id = d.user_id and m.role = n.recipient_role
  join auth.users u on u.id = m.user_id and u.email = d.email and u.email_confirmed_at is not null
  where d.id = p_delivery and d.lease = p_lease and d.status = 'scheduled'
    and d.due_at > statement_timestamp() and n.created_at > statement_timestamp() - interval '12 hours'
    and n.recipient_role <> 'external_contact'
    and (n.recipient_user is null or n.recipient_user = d.user_id)
    and app.notification_relevant(n.event_id, n.workspace_id, d.user_id)
$$;

-- ───────────────────────── 6. Privileges ─────────────────────────
revoke all on function app.validate_escalation(jsonb), app.stamp_request_escalation(), app.wf_event(uuid, text, public.workflow_runs, text, text, jsonb),
  app.wf_settle_run(uuid), app.wf_finish_step(uuid, uuid, public.workflow_step_status, jsonb, text), app.wf_leased(uuid, uuid, text),
  app.wf_start(uuid, text, text, uuid, text, jsonb, jsonb), app.start_approval_escalation(), app.resolve_request_workflows(),
  app.pending_reviewers(public.action_requests), app.notification_relevant(bigint, uuid, uuid) from public, anon, authenticated;
revoke all on function public.claim_workflow_steps(int), public.complete_workflow_step(uuid, uuid, text, jsonb, text),
  public.wf_approval_remind(uuid, uuid), public.wf_approval_escalate(uuid, uuid), public.wf_approval_settle(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.claim_workflow_steps(int), public.complete_workflow_step(uuid, uuid, text, jsonb, text),
  public.wf_approval_remind(uuid, uuid), public.wf_approval_escalate(uuid, uuid), public.wf_approval_settle(uuid, uuid) to service_role;
revoke all on function public.claim_notifications(int), public.notification_recipient(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_notifications(int), public.notification_recipient(uuid, uuid) to service_role;
