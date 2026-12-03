-- Cybergents core schema: multi-tenant, RLS on every table, append-only evidence and events,
-- all consequential writes go through SECURITY DEFINER functions so invariants live in one place.

create schema if not exists app;
grant usage on schema app to anon, authenticated, service_role;

-- ───────────────────────── Enums ─────────────────────────
create type public.workspace_role as enum ('owner','security_admin','analyst','approver','integration_admin','auditor','external_contact');
create type public.agent_origin as enum ('internal','external','unknown');
create type public.identity_status as enum ('verified','partial','unverified');
create type public.agent_posture as enum ('normal','elevated','dormant','insufficient_evidence');
create type public.sensitivity as enum ('public','internal','protected','sensitive');
create type public.decision_outcome as enum ('allowed','review_required','blocked');
create type public.enforcement_mode as enum ('enforced','monitor_only');
create type public.request_status as enum ('decided','on_hold','approved','rejected','expired','voided','executed','outcome_unknown');
create type public.rule_response as enum ('allow','review','block','monitor','restricted');
create type public.assurance as enum ('verified','reported','unknown');
create type public.vote_decision as enum ('approve','reject');
create type public.incident_status as enum ('open','contained','recovering','closed');
create type public.step_status as enum ('pending','complete','blocked','on_hold','review_required');
create type public.delivery_status as enum ('queued','scheduled','delivered','failed');

-- ───────────────────────── Tenancy ─────────────────────────
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$' and slug <> 'demo'),
  name text not null check (length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.memberships (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.workspace_role not null,
  display_name text,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id, role)
);
create index memberships_user_idx on public.memberships (user_id);

-- Platform operators. Deliberately granted NO tenant evidence access.
create table public.platform_admins (user_id uuid primary key references auth.users on delete cascade);

create or replace function app.has_role(ws uuid, roles public.workspace_role[] default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = ws and m.user_id = auth.uid() and (roles is null or m.role = any (roles))
  )
$$;

-- Staff = any member except external case contacts.
create or replace function app.is_staff(ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select app.has_role(ws, array['owner','security_admin','analyst','approver','integration_admin','auditor']::public.workspace_role[])
$$;

create or replace function app.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

-- ───────────────────────── Connections & agents ─────────────────────────
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null,
  kind text not null,                      -- api_gateway | activity_feed | identity_issuer | inventory
  primary_capability text,
  can_discover boolean not null default false,
  can_verify boolean not null default false,
  can_enforce boolean not null default false,
  can_confirm boolean not null default false,
  coverage text generated always as (
    case when can_enforce then 'enforced' when can_verify then 'verified' when can_discover then 'monitor_only' else 'none' end
  ) stored,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index connections_ws_idx on public.connections (workspace_id);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  stable_id text not null,
  name text not null,
  origin public.agent_origin not null,
  operator text,
  operator_verified boolean,               -- null = no evidence either way
  identity public.identity_status not null default 'unverified',
  posture public.agent_posture not null default 'insufficient_evidence',
  runtime_binding text,
  connection_id uuid references public.connections on delete set null,
  last_observed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, stable_id)
);

create table public.agent_credentials (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  agent_id uuid not null references public.agents on delete cascade,
  kind text not null,
  fingerprint text not null,
  scope text[] not null default '{}',
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, fingerprint)
);

create table public.delegations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  agent_id uuid not null references public.agents on delete cascade,
  principal text not null,
  actions text[] not null check (cardinality(actions) > 0),
  resources text[] not null check (cardinality(resources) > 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);
create index delegations_agent_idx on public.delegations (agent_id) where revoked_at is null;

-- ───────────────────────── Policy (versioned, immutable once active) ─────────────────────────
create table public.policies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  version int not null,
  status text not null default 'draft' check (status in ('draft','active','retired')),
  name text not null default 'Workspace policy',
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  unique (workspace_id, version)
);
create unique index policies_one_active on public.policies (workspace_id) where status = 'active';

create table public.policy_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  policy_id uuid not null references public.policies on delete cascade,
  name text not null,
  condition text not null,                 -- human-readable condition shown to reviewers
  priority int not null default 100,
  match jsonb not null default '{}',
  response public.rule_response not null,
  required_approvals int not null default 0 check (required_approvals between 0 and 5),
  approver_roles public.workspace_role[] not null default '{}'
);
create index policy_rules_policy_idx on public.policy_rules (policy_id);

create or replace function app.guard_policy_rules() returns trigger language plpgsql as $$
declare v_status text;
begin
  select status into v_status from public.policies where id = coalesce(new.policy_id, old.policy_id);
  if v_status is distinct from 'draft' then
    raise exception 'policy rules are immutable once a policy is % (create a new draft version)', v_status using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger policy_rules_immutable before insert or update or delete on public.policy_rules
  for each row execute function app.guard_policy_rules();

-- ───────────────────────── Requests, decisions, approvals ─────────────────────────
create sequence public.request_ref_seq start 100;
create sequence public.incident_ref_seq start 10;

create table public.action_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  ref text not null default ('REQ-' || nextval('public.request_ref_seq')),
  agent_id uuid references public.agents on delete set null,
  agent_label text not null,               -- preserved even for unattributed callers
  connection_id uuid references public.connections on delete set null,
  action text not null,
  resource text not null,
  sensitivity public.sensitivity not null,
  destination text,
  amount numeric,
  record_count int,
  params jsonb not null default '{}',
  binding_hash text not null check (binding_hash ~ '^[0-9a-f]{64}$'),
  idempotency_key text not null check (length(idempotency_key) between 8 and 200),
  outcome public.decision_outcome not null,
  enforcement public.enforcement_mode not null,
  status public.request_status not null,
  checks jsonb not null,
  reasons text[] not null default '{}',
  matched_rule_ids text[] not null default '{}',
  required_approvals int not null default 0,
  approver_roles public.workspace_role[] not null default '{}',
  policy_version int not null,
  decided_at timestamptz not null default now(),
  expires_at timestamptz,
  executed_at timestamptz,
  outcome_confirmed_at timestamptz,
  outcome_assurance public.assurance,
  unique (workspace_id, idempotency_key),
  unique (workspace_id, ref)
);
create index action_requests_ws_time_idx on public.action_requests (workspace_id, decided_at desc);
create index action_requests_hold_idx on public.action_requests (workspace_id, expires_at) where status = 'on_hold';

-- A vote is bound to the request's exact binding hash. Agents are not auth users, so they cannot vote.
create table public.approval_votes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  request_id uuid not null references public.action_requests on delete cascade,
  approver_id uuid not null references auth.users,
  slot_role public.workspace_role not null,
  decision public.vote_decision not null,
  binding_hash text not null,
  mfa_verified_at timestamptz not null,
  comment text,
  decided_at timestamptz not null default now(),
  unique (request_id, approver_id)
);

-- ───────────────────────── Incidents ─────────────────────────
create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  ref text not null default ('INC-' || lpad(nextval('public.incident_ref_seq')::text, 3, '0')),
  title text not null,
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  status public.incident_status not null default 'open',
  agent_id uuid references public.agents on delete set null,
  request_id uuid references public.action_requests on delete set null,
  shared_with_external boolean not null default false,
  -- Four facts tracked separately. A local stop is never presented as provider confirmation.
  local_block_at timestamptz,
  connector_ack_at timestamptz,
  provider_revoked_at timestamptz,
  outcome_reconciled_at timestamptz,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (workspace_id, ref)
);

create table public.incident_steps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  incident_id uuid not null references public.incidents on delete cascade,
  step text not null check (step in ('intake','containment','partner_coordination','recovery')),
  evidence text not null default '',
  status public.step_status not null default 'pending',
  updated_at timestamptz not null default now(),
  unique (incident_id, step)
);

-- ───────────────────────── Evidence (hash-chained) & events (append-only) ─────────────────────────
create table public.evidence (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  subject text not null,
  source text not null,
  assurance public.assurance not null,
  request_id uuid references public.action_requests on delete set null,
  incident_id uuid references public.incidents on delete set null,
  payload jsonb not null default '{}',
  prev_hash text,
  content_hash text not null default '',
  recorded_at timestamptz not null default now()
);
create index evidence_ws_idx on public.evidence (workspace_id, id desc);

create or replace function app.chain_evidence() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('evidence:' || new.workspace_id::text));
  select content_hash into new.prev_hash from public.evidence where workspace_id = new.workspace_id order by id desc limit 1;
  new.recorded_at := now();
  new.content_hash := encode(sha256(convert_to(
    coalesce(new.prev_hash, 'genesis') || '|' || new.subject || '|' || new.source || '|' || new.assurance::text || '|' ||
    coalesce(new.request_id::text, '') || '|' || new.payload::text || '|' || new.recorded_at::text, 'UTF8')), 'hex');
  return new;
end $$;
create trigger evidence_chain before insert on public.evidence for each row execute function app.chain_evidence();

create table public.events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  occurred_at timestamptz not null default now(),
  type text not null,                      -- decision.made | approval.cast | request.approved | outcome.reported | incident.opened ...
  actor_type text not null check (actor_type in ('agent','user','system','gateway')),
  actor_id text,
  subject_type text,
  subject_id text,
  summary text not null,
  outcome text,
  payload jsonb not null default '{}'
);
create index events_ws_time_idx on public.events (workspace_id, occurred_at desc);

create or replace function app.append_only() returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end $$;
create trigger evidence_append_only before update or delete on public.evidence for each row execute function app.append_only();
create trigger events_append_only before update or delete on public.events for each row execute function app.append_only();
create trigger votes_append_only before update or delete on public.approval_votes for each row execute function app.append_only();

-- ───────────────────────── Notifications (outbox with retries) ─────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  event_id bigint references public.events on delete set null,
  title text not null,
  recipient_role public.workspace_role not null,
  recipient_contact text,
  channel text not null default 'email',
  status public.delivery_status not null default 'queued',
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_due_idx on public.notifications (next_attempt_at) where status in ('queued','scheduled');

-- ───────────────────────── Gateway keys, sharing, leads ─────────────────────────
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null,
  prefix text not null unique,
  key_hash text not null,
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table public.audit_shares (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  token_hash text not null unique,
  scope jsonb not null default '{}',
  redactions text[] not null default '{}',
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create table public.early_access_leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) <= 200),
  email text not null check (length(email) <= 320),
  business text not null check (length(business) <= 300),
  use_case text not null,
  notes text check (length(notes) <= 4000),
  ip_hash text,
  created_at timestamptz not null default now()
);
create index early_access_email_idx on public.early_access_leads (lower(email));

-- ───────────────────────── RLS ─────────────────────────
alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.platform_admins enable row level security;
alter table public.connections enable row level security;
alter table public.agents enable row level security;
alter table public.agent_credentials enable row level security;
alter table public.delegations enable row level security;
alter table public.policies enable row level security;
alter table public.policy_rules enable row level security;
alter table public.action_requests enable row level security;
alter table public.approval_votes enable row level security;
alter table public.incidents enable row level security;
alter table public.incident_steps enable row level security;
alter table public.evidence enable row level security;
alter table public.events enable row level security;
alter table public.notifications enable row level security;
alter table public.api_keys enable row level security;
alter table public.audit_shares enable row level security;
alter table public.early_access_leads enable row level security; -- no policies: service role only

create policy ws_select on public.workspaces for select to authenticated using (app.has_role(id) or app.is_platform_admin());
create policy ws_update on public.workspaces for update to authenticated using (app.has_role(id, '{owner}')) with check (app.has_role(id, '{owner}'));

create policy mem_select on public.memberships for select to authenticated using (app.has_role(workspace_id));
create policy mem_write on public.memberships for all to authenticated
  using (app.has_role(workspace_id, '{owner}')) with check (app.has_role(workspace_id, '{owner}'));

create policy pa_self on public.platform_admins for select to authenticated using (user_id = auth.uid());

create policy conn_select on public.connections for select to authenticated using (app.is_staff(workspace_id) or app.is_platform_admin());
create policy conn_write on public.connections for all to authenticated
  using (app.has_role(workspace_id, '{owner,integration_admin}')) with check (app.has_role(workspace_id, '{owner,integration_admin}'));

create policy agents_select on public.agents for select to authenticated using (app.is_staff(workspace_id));
create policy agents_write on public.agents for all to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin}')) with check (app.has_role(workspace_id, '{owner,security_admin}'));

create policy creds_select on public.agent_credentials for select to authenticated using (app.is_staff(workspace_id));
create policy creds_write on public.agent_credentials for all to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin}')) with check (app.has_role(workspace_id, '{owner,security_admin}'));

create policy deleg_select on public.delegations for select to authenticated using (app.is_staff(workspace_id));
create policy deleg_write on public.delegations for all to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin}')) with check (app.has_role(workspace_id, '{owner,security_admin}'));

create policy pol_select on public.policies for select to authenticated using (app.is_staff(workspace_id));
create policy pol_write on public.policies for all to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin}')) with check (app.has_role(workspace_id, '{owner,security_admin}'));
create policy rules_select on public.policy_rules for select to authenticated using (app.is_staff(workspace_id));
create policy rules_write on public.policy_rules for all to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin}')) with check (app.has_role(workspace_id, '{owner,security_admin}'));

-- Decisions, votes, evidence and events are written only by SECURITY DEFINER functions.
create policy req_select on public.action_requests for select to authenticated using (app.is_staff(workspace_id));
create policy votes_select on public.approval_votes for select to authenticated using (app.is_staff(workspace_id));
create policy evidence_select on public.evidence for select to authenticated using (app.is_staff(workspace_id));
create policy events_select on public.events for select to authenticated using (app.is_staff(workspace_id));

create policy inc_select on public.incidents for select to authenticated
  using (app.is_staff(workspace_id) or (shared_with_external and app.has_role(workspace_id, '{external_contact}')));
create policy inc_update on public.incidents for update to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin,analyst}')) with check (app.has_role(workspace_id, '{owner,security_admin,analyst}'));
create policy steps_select on public.incident_steps for select to authenticated
  using (exists (select 1 from public.incidents i where i.id = incident_id));  -- inherits incident visibility
create policy steps_update on public.incident_steps for update to authenticated
  using (app.has_role(workspace_id, '{owner,security_admin,analyst}')) with check (app.has_role(workspace_id, '{owner,security_admin,analyst}'));

create policy notif_select on public.notifications for select to authenticated
  using (app.is_staff(workspace_id) or (recipient_role = 'external_contact' and app.has_role(workspace_id, '{external_contact}')));

create policy keys_select on public.api_keys for select to authenticated using (app.has_role(workspace_id, '{owner,integration_admin}'));
create policy shares_select on public.audit_shares for select to authenticated using (app.has_role(workspace_id, '{owner,auditor}'));
create policy shares_write on public.audit_shares for insert to authenticated with check (app.has_role(workspace_id, '{owner}') and created_by = auth.uid());

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to authenticated, service_role;
revoke all on all tables in schema public from anon;  -- no anonymous table access at all (defense in depth beyond RLS)
revoke all on public.early_access_leads from authenticated;

-- ───────────────────────── Domain functions ─────────────────────────
-- Callable functions live in public (exposed to PostgREST rpc); helpers and triggers stay in the unexposed app schema.

-- Onboarding: create a workspace, make the caller owner, install the starter policy (active v1).
create or replace function public.create_workspace(p_slug text, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_ws uuid; v_pol uuid;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '28000'; end if;
  insert into workspaces (slug, name) values (lower(p_slug), p_name) returning id into v_ws;
  insert into memberships (workspace_id, user_id, role) values (v_ws, auth.uid(), 'owner');
  insert into policies (workspace_id, version, status, name, created_by) values (v_ws, 1, 'draft', 'Small business baseline', auth.uid()) returning id into v_pol;
  insert into policy_rules (workspace_id, policy_id, name, condition, priority, match, response, required_approvals, approver_roles) values
    (v_ws, v_pol, 'Sensitive export', 'Approved destination and sensitive data', 10, '{"actions":["*.export"],"sensitivity":["sensitive","protected"]}', 'review', 2, '{approver,security_admin}'),
    (v_ws, v_pol, 'Unknown requester', 'Protected customer records', 5, '{"resources":["customers"],"unverifiedIdentity":true}', 'block', 0, '{}'),
    (v_ws, v_pol, 'Higher-value transfer', 'Business threshold crossed', 10, '{"actions":["payment.*"],"minAmount":5000}', 'review', 2, '{approver,owner}'),
    (v_ws, v_pol, 'New connector', 'Telemetry available without enforcement', 50, '{"resources":["crm"]}', 'monitor', 0, '{}');
  update policies set status = 'active' where id = v_pol;
  insert into events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary)
    values (v_ws, 'workspace.created', 'user', auth.uid()::text, 'workspace', v_ws::text, 'Workspace created with starter policy v1');
  return v_ws;
end $$;
revoke all on function public.create_workspace(text, text) from public;
grant execute on function public.create_workspace(text, text) to authenticated;

-- Gateway decision recording. Called by the API (service role) after the TypeScript engine decides.
-- One transaction: request + event + evidence + notifications/incident. Idempotent on (workspace, key).
create or replace function public.record_decision(p_workspace uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_req public.action_requests;
  v_event bigint;
  v_status public.request_status;
  v_outcome public.decision_outcome := (p->>'outcome')::public.decision_outcome;
  v_enforcement public.enforcement_mode := (p->>'enforcement')::public.enforcement_mode;
  v_expires timestamptz;
  v_role public.workspace_role;
  v_inc uuid;
begin
  v_status := case v_outcome when 'review_required' then 'on_hold' else 'decided' end;
  v_expires := case when v_outcome = 'review_required' then now() + make_interval(mins => coalesce((p->>'approval_ttl_minutes')::int, 30)) end;

  insert into action_requests (workspace_id, agent_id, agent_label, connection_id, action, resource, sensitivity, destination, amount,
    record_count, params, binding_hash, idempotency_key, outcome, enforcement, status, checks, reasons, matched_rule_ids,
    required_approvals, approver_roles, policy_version, expires_at)
  values (p_workspace, nullif(p->>'agent_id','')::uuid, p->>'agent_label', nullif(p->>'connection_id','')::uuid, p->>'action', p->>'resource',
    (p->>'sensitivity')::public.sensitivity, p->>'destination', (p->>'amount')::numeric, (p->>'record_count')::int, coalesce(p->'params','{}'),
    p->>'binding_hash', p->>'idempotency_key', v_outcome, v_enforcement, v_status, p->'checks',
    coalesce(array(select jsonb_array_elements_text(p->'reasons')), '{}'),
    coalesce(array(select jsonb_array_elements_text(p->'matched_rule_ids')), '{}'),
    coalesce((p->>'required_approvals')::int, 0),
    coalesce(array(select jsonb_array_elements_text(p->'approver_roles'))::public.workspace_role[], '{}'),
    (p->>'policy_version')::int, v_expires)
  on conflict (workspace_id, idempotency_key) do nothing
  returning * into v_req;

  if v_req.id is null then
    select * into v_req from action_requests where workspace_id = p_workspace and idempotency_key = p->>'idempotency_key';
    if v_req.binding_hash <> p->>'binding_hash' then
      raise exception 'idempotency key reused for a different request' using errcode = '23505';
    end if;
    return jsonb_build_object('replay', true, 'request', to_jsonb(v_req));
  end if;

  insert into events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary, outcome, payload)
  values (p_workspace, 'decision.made', 'gateway', p->>'connection_id', 'request', v_req.id::text,
    v_req.agent_label || ' requested ' || v_req.action, v_outcome::text,
    jsonb_build_object('ref', v_req.ref, 'enforcement', v_enforcement, 'policy_version', v_req.policy_version))
  returning id into v_event;

  insert into evidence (workspace_id, subject, source, assurance, request_id, payload)
  values (p_workspace, initcap(replace(v_outcome::text, '_', ' ')) || ': ' || v_req.agent_label || ' · ' || v_req.action,
    case when v_enforcement = 'enforced' then 'Protected route decision' else 'Monitor-only observation' end,
    (case when v_enforcement = 'enforced' then 'verified' else 'reported' end)::public.assurance,
    v_req.id, jsonb_build_object('checks', v_req.checks, 'binding_hash', v_req.binding_hash, 'policy_version', v_req.policy_version));

  if v_outcome = 'review_required' then
    foreach v_role in array v_req.approver_roles loop
      insert into notifications (workspace_id, event_id, title, recipient_role)
      values (p_workspace, v_event, v_req.ref || ' · ' || v_req.action || ' awaiting review', v_role);
    end loop;
  elsif v_outcome = 'blocked' and v_req.sensitivity in ('protected','sensitive') and coalesce(p->>'open_incident','false')::boolean then
    insert into incidents (workspace_id, title, severity, agent_id, request_id, local_block_at)
    values (p_workspace, 'Blocked protected request · ' || v_req.agent_label, 'medium', v_req.agent_id, v_req.id,
      case when v_enforcement = 'enforced' then now() end)
    returning id into v_inc;
    insert into incident_steps (workspace_id, incident_id, step, evidence, status) values
      (p_workspace, v_inc, 'intake', 'Protected route refused request ' || v_req.ref, 'blocked'),
      (p_workspace, v_inc, 'containment', '', 'pending'),
      (p_workspace, v_inc, 'partner_coordination', '', 'pending'),
      (p_workspace, v_inc, 'recovery', '', 'on_hold');
    insert into events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
    values (p_workspace, 'incident.opened', 'system', 'incident', v_inc::text, 'Incident opened for ' || v_req.agent_label, 'open');
    insert into notifications (workspace_id, event_id, title, recipient_role)
    values (p_workspace, v_event, 'New blocked protected request · ' || v_req.ref, 'security_admin');
  end if;

  return jsonb_build_object('replay', false, 'request', to_jsonb(v_req));
end $$;
revoke all on function public.record_decision(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.record_decision(uuid, jsonb) to service_role;

-- Human vote. MFA freshness comes from the caller's JWT (aal2 + amr timestamp), never from a parameter.
create or replace function public.cast_vote(p_request uuid, p_decision public.vote_decision, p_binding text, p_slot public.workspace_role, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_req public.action_requests;
  v_mfa timestamptz;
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
  if now() >= v_req.expires_at then
    update action_requests set status = 'expired' where id = v_req.id;
    return jsonb_build_object('status', 'expired');
  end if;
  if p_binding is distinct from v_req.binding_hash then raise exception 'approval does not match the exact request' using errcode = 'P0001'; end if;

  v_mfa := (select to_timestamp(max((x->>'timestamp')::bigint)) from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) x
            where x->>'method' in ('totp','phone','webauthn'));
  if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' or v_mfa is null or v_mfa < now() - interval '10 minutes' then
    raise exception 'a fresh multifactor check is required' using errcode = '42501';
  end if;

  if p_decision = 'approve' and (select count(*) from approval_votes where request_id = v_req.id and slot_role = p_slot and decision = 'approve')
       >= (select count(*) from unnest(v_req.approver_roles) r where r = p_slot) then
    raise exception 'the % slot is already filled', p_slot using errcode = 'P0001';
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
revoke all on function public.cast_vote(uuid, public.vote_decision, text, public.workspace_role, text) from public, anon;
grant execute on function public.cast_vote(uuid, public.vote_decision, text, public.workspace_role, text) to authenticated;

-- Enforcement point reports what actually happened. Only the system of record makes it "verified".
create or replace function public.report_outcome(p_workspace uuid, p_request uuid, p_binding text, p_confirmed boolean, p_receipt jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_req public.action_requests; v_status public.request_status;
begin
  select * into v_req from action_requests where id = p_request and workspace_id = p_workspace for update;
  if v_req.id is null then raise exception 'request not found' using errcode = 'P0002'; end if;
  if p_binding is distinct from v_req.binding_hash then
    update action_requests set status = 'voided' where id = v_req.id;
    insert into events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
    values (p_workspace, 'request.voided', 'gateway', 'request', v_req.id::text, v_req.ref || ' executed with a different payload than approved', 'voided');
    -- Return instead of raising so the void and its event persist.
    return jsonb_build_object('status', 'voided', 'error', 'executed action does not match the approved request');
  end if;
  if not ((v_req.status = 'decided' and v_req.outcome = 'allowed') or v_req.status = 'approved') then
    raise exception 'request % is not executable (status %)', v_req.ref, v_req.status using errcode = 'P0001';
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
revoke all on function public.report_outcome(uuid, uuid, text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.report_outcome(uuid, uuid, text, boolean, jsonb) to service_role;

-- Cron (pg_cron or scheduled edge function): expire stale holds. Idempotent.
create or replace function public.expire_requests() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with x as (update action_requests set status = 'expired' where status = 'on_hold' and expires_at <= now() returning id, workspace_id, ref)
  insert into events (workspace_id, type, actor_type, subject_type, subject_id, summary, outcome)
  select workspace_id, 'request.expired', 'system', 'request', id::text, ref || ' approval window expired', 'expired' from x;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.expire_requests() from public, anon, authenticated;
grant execute on function public.expire_requests() to service_role;

-- MFA readiness per member (reads auth.mfa_factors without exposing it).
create or replace function public.member_security(p_workspace uuid)
returns table (user_id uuid, display_name text, roles public.workspace_role[], mfa_enrolled boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, max(m.display_name), array_agg(m.role order by m.role),
    exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified')
  from public.memberships m
  where m.workspace_id = p_workspace and app.has_role(p_workspace)
  group by m.user_id
$$;
grant execute on function public.member_security(uuid) to authenticated;
