-- Admin console: lifecycle and readiness columns, workspace-consistent references, transactional admin
-- functions with audit, gateway context/key/check functions. Additive and backward compatible.

-- ───────────────────────── 1. Columns ─────────────────────────
alter table public.connections
  add column status text not null default 'active' check (status in ('active','disabled')),
  add column verified_at timestamptz,               -- last passing scoped gateway check: readiness, not capability
  add column disabled_at timestamptz,
  add column updated_at timestamptz not null default now();

alter table public.agents
  add column status text not null default 'active' check (status in ('active','suspended','retired')),
  add column owner text check (length(owner) <= 120),
  add column updated_at timestamptz not null default now();

alter table public.api_keys
  add column scopes text[] not null default '{decisions:write,outcomes:write}'
    check (cardinality(scopes) > 0 and scopes <@ array['decisions:write','outcomes:write']::text[]),
  add column rotated_from uuid references public.api_keys,
  add column revoked_by uuid references auth.users;
create index api_keys_rotated_from_idx on public.api_keys (rotated_from);
create index api_keys_revoked_by_idx on public.api_keys (revoked_by);

alter table public.policies
  add column revision int not null default 0,       -- optimistic concurrency for draft edits
  add column published_at timestamptz,
  add column published_by uuid references auth.users,
  add column retired_at timestamptz;
create index policies_published_by_idx on public.policies (published_by);
update public.policies set published_at = created_at where status <> 'draft' and published_at is null;
create unique index policies_one_draft on public.policies (workspace_id) where status = 'draft';

create or replace function app.stamp_policy() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and old.status <> 'active' then new.published_at := coalesce(new.published_at, now()); end if;
  if new.status = 'retired' and old.status <> 'retired' then new.retired_at := coalesce(new.retired_at, now()); end if;
  return new;
end $$;
create trigger policies_stamp before update of status on public.policies for each row execute function app.stamp_policy();

-- ───────────────────────── 2. References stay inside one workspace ─────────────────────────
alter table public.agents add constraint agents_ws_id_key unique (workspace_id, id);
alter table public.connections add constraint connections_ws_id_key unique (workspace_id, id);
alter table public.policies add constraint policies_ws_id_key unique (workspace_id, id);
alter table public.delegations add constraint delegations_agent_same_ws
  foreign key (workspace_id, agent_id) references public.agents (workspace_id, id) on delete cascade;
alter table public.agent_credentials add constraint agent_credentials_agent_same_ws
  foreign key (workspace_id, agent_id) references public.agents (workspace_id, id) on delete cascade;
alter table public.agents add constraint agents_connection_same_ws
  foreign key (workspace_id, connection_id) references public.connections (workspace_id, id) on delete set null (connection_id);
alter table public.policy_rules add constraint policy_rules_policy_same_ws
  foreign key (workspace_id, policy_id) references public.policies (workspace_id, id) on delete cascade;

-- Rules of a deleted policy (workspace deletion, discarded draft) may go; rules of a live policy may not change.
create or replace function app.guard_policy_rules() returns trigger language plpgsql set search_path = '' as $$
declare v_status text;
begin
  select status into v_status from public.policies where id = coalesce(new.policy_id, old.policy_id);
  if tg_op = 'DELETE' and v_status is null then return old; end if;
  if v_status is distinct from 'draft' then
    raise exception 'policy rules are immutable once a policy is % (create a new draft version)', v_status using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

-- Gateway requests: the connection and agent must belong to the workspace, and a disabled connection carries nothing new.
create or replace function app.guard_request_refs() returns trigger language plpgsql set search_path = '' as $$
declare v_status text;
begin
  if new.connection_id is not null then
    select status into v_status from public.connections where id = new.connection_id and workspace_id = new.workspace_id;
    if v_status is null then raise exception 'connection does not belong to this workspace' using errcode = 'P0002'; end if;
    if v_status <> 'active' then raise exception 'connection is disabled' using errcode = 'P0001'; end if;
  end if;
  if new.agent_id is not null and not exists (select 1 from public.agents where id = new.agent_id and workspace_id = new.workspace_id) then
    raise exception 'agent does not belong to this workspace' using errcode = 'P0002';
  end if;
  return new;
end $$;
create trigger action_requests_refs before insert on public.action_requests for each row execute function app.guard_request_refs();

create or replace function app.observe_request() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.connection_id is not null then update public.connections set last_seen_at = new.decided_at where id = new.connection_id; end if;
  if new.agent_id is not null then update public.agents set last_observed_at = new.decided_at where id = new.agent_id; end if;
  return new;
end $$;
create trigger action_requests_observe after insert on public.action_requests for each row execute function app.observe_request();

-- ───────────────────────── 3. Admin writes only through functions ─────────────────────────
revoke insert, update, delete on public.connections, public.agents, public.agent_credentials, public.delegations,
  public.policies, public.policy_rules, public.api_keys from authenticated;
-- Key hashes never leave the server, even for administrators.
revoke select on public.api_keys from authenticated;
grant select (id, workspace_id, name, prefix, scopes, created_by, created_at, last_used_at, revoked_at, revoked_by, rotated_from)
  on public.api_keys to authenticated;

-- ───────────────────────── 4. Helpers ─────────────────────────
create or replace function app.require_role(p_ws uuid, p_roles public.workspace_role[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if not app.has_role(p_ws, p_roles) then
    raise exception 'requires one of these roles: %', array_to_string(p_roles, ', ') using errcode = '42501';
  end if;
end $$;

-- Audit record for an administrative change. Callers pass only non-secret fields.
create or replace function app.audit(p_ws uuid, p_type text, p_subject_type text, p_subject_id text, p_summary text,
  p_payload jsonb default '{}', p_evidence boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary, payload)
  values (p_ws, p_type, 'user', auth.uid()::text, p_subject_type, p_subject_id, p_summary, coalesce(p_payload, '{}'));
  if p_evidence then
    insert into public.evidence (workspace_id, subject, source, assurance, payload)
    values (p_ws, p_summary, 'Administrative change', 'verified',
      coalesce(p_payload, '{}') || jsonb_build_object('type', p_type, 'actor', auth.uid(), p_subject_type || '_id', p_subject_id));
  end if;
end $$;

create or replace function app.diff(a jsonb, b jsonb, keys text[]) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object('from', a->k, 'to', b->k)), '{}'::jsonb)
  from unnest(keys) k where a->k is distinct from b->k
$$;

create or replace function app.text_array(p jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'array' then array(select jsonb_array_elements_text(p)) else null end
$$;

create or replace function app.invalid(p_message text) returns void language plpgsql set search_path = '' as $$
begin raise exception '%', p_message using errcode = '22023'; end $$;

-- ───────────────────────── 5. Connections ─────────────────────────
create or replace function public.admin_save_connection(p_workspace uuid, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v connections; v_old connections;
  v_name text := btrim(coalesce(p->>'name', ''));
  v_kind text := p->>'kind';
  v_keys text[] := array['name','kind','primary_capability','can_discover','can_verify','can_enforce','can_confirm'];
begin
  perform app.require_role(p_workspace, '{owner,integration_admin}');
  if length(v_name) not between 1 and 120 then perform app.invalid('name is required (1-120 characters)'); end if;
  if v_kind is null or v_kind not in ('api_gateway','activity_feed','identity_issuer','inventory') then perform app.invalid('unknown connection type'); end if;
  if length(coalesce(p->>'primary_capability', '')) > 120 then perform app.invalid('capability is too long'); end if;

  if p_id is null then
    insert into connections (workspace_id, name, kind, primary_capability, can_discover, can_verify, can_enforce, can_confirm)
    values (p_workspace, v_name, v_kind, nullif(btrim(p->>'primary_capability'), ''),
      coalesce((p->>'can_discover')::boolean, false), coalesce((p->>'can_verify')::boolean, false),
      coalesce((p->>'can_enforce')::boolean, false), coalesce((p->>'can_confirm')::boolean, false))
    returning * into v;
    perform app.audit(p_workspace, 'admin.connection.created', 'connection', v.id::text, 'Connection added · ' || v.name,
      jsonb_build_object('kind', v.kind, 'coverage', v.coverage));
  else
    select * into v_old from connections where id = p_id and workspace_id = p_workspace for update;
    if v_old.id is null then raise exception 'connection not found' using errcode = 'P0002'; end if;
    update connections set name = v_name, kind = v_kind, primary_capability = nullif(btrim(p->>'primary_capability'), ''),
      can_discover = coalesce((p->>'can_discover')::boolean, can_discover), can_verify = coalesce((p->>'can_verify')::boolean, can_verify),
      can_enforce = coalesce((p->>'can_enforce')::boolean, can_enforce), can_confirm = coalesce((p->>'can_confirm')::boolean, can_confirm),
      updated_at = now()
    where id = p_id returning * into v;
    -- A changed enforcement configuration is unverified until the gateway passes a fresh check.
    if (v.kind, v.can_enforce) is distinct from (v_old.kind, v_old.can_enforce) then
      update connections set verified_at = null where id = p_id returning * into v;
    end if;
    perform app.audit(p_workspace, 'admin.connection.updated', 'connection', v.id::text, 'Connection updated · ' || v.name,
      jsonb_build_object('changes', app.diff(to_jsonb(v_old), to_jsonb(v), v_keys)));
  end if;
  return to_jsonb(v);
end $$;

create or replace function public.admin_set_connection_status(p_workspace uuid, p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v connections; v_old connections;
begin
  perform app.require_role(p_workspace, '{owner,integration_admin}');
  if p_status not in ('active','disabled') then perform app.invalid('status must be active or disabled'); end if;
  select * into v_old from connections where id = p_id and workspace_id = p_workspace for update;
  if v_old.id is null then raise exception 'connection not found' using errcode = 'P0002'; end if;
  if v_old.status = p_status then return to_jsonb(v_old); end if;
  update connections set status = p_status, updated_at = now(),
    disabled_at = case when p_status = 'disabled' then now() end,
    verified_at = case when p_status = 'disabled' then null else verified_at end
  where id = p_id returning * into v;
  perform app.audit(p_workspace, 'admin.connection.' || case when p_status = 'disabled' then 'disabled' else 'enabled' end,
    'connection', v.id::text, 'Connection ' || case when p_status = 'disabled' then 'disabled' else 're-enabled' end || ' · ' || v.name,
    jsonb_build_object('status', p_status), true);
  return to_jsonb(v);
end $$;

-- ───────────────────────── 6. Agents, credentials, delegations ─────────────────────────
create or replace function public.admin_save_agent(p_workspace uuid, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v agents; v_old agents;
  v_name text := btrim(coalesce(p->>'name', ''));
  v_conn uuid := nullif(p->>'connection_id', '')::uuid;
  v_status text := coalesce(p->>'status', 'active');
  v_keys text[] := array['name','owner','operator','runtime_binding','connection_id','status'];
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  if length(v_name) not between 1 and 120 then perform app.invalid('name is required (1-120 characters)'); end if;
  if v_status not in ('active','suspended','retired') then perform app.invalid('unknown lifecycle status'); end if;
  if length(coalesce(p->>'runtime_binding', '')) > 200 or length(coalesce(p->>'operator', '')) > 120 or length(coalesce(p->>'owner', '')) > 120 then
    perform app.invalid('a field is too long');
  end if;
  if v_conn is not null and not exists (select 1 from connections where id = v_conn and workspace_id = p_workspace) then
    perform app.invalid('connection is not in this workspace');
  end if;

  if p_id is null then
    if coalesce(p->>'stable_id', '') !~ '^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$' then
      perform app.invalid('stable ID must be 2-64 letters, numbers, dots, dashes or underscores');
    end if;
    if coalesce(p->>'origin', 'internal') <> 'internal' then
      perform app.invalid('the console registers internal agents only; external agents are verified through a partner issuer');
    end if;
    -- Registration by a workspace administrator establishes the organization link for an internal agent.
    -- Identity stays unverified until a registered credential is presented by the gateway.
    insert into agents (workspace_id, stable_id, name, origin, owner, operator, operator_verified, runtime_binding, connection_id, status)
    values (p_workspace, p->>'stable_id', v_name, 'internal', nullif(btrim(p->>'owner'), ''),
      coalesce(nullif(btrim(p->>'operator'), ''), (select name from workspaces where id = p_workspace)), true,
      nullif(btrim(p->>'runtime_binding'), ''), v_conn, 'active')
    returning * into v;
    perform app.audit(p_workspace, 'admin.agent.registered', 'agent', v.id::text, 'Agent registered · ' || v.stable_id,
      jsonb_build_object('stable_id', v.stable_id, 'origin', v.origin), true);
  else
    select * into v_old from agents where id = p_id and workspace_id = p_workspace for update;
    if v_old.id is null then raise exception 'agent not found' using errcode = 'P0002'; end if;
    if p ? 'stable_id' and p->>'stable_id' <> v_old.stable_id then perform app.invalid('stable ID cannot change'); end if;
    if v_old.status = 'retired' and v_status <> 'retired' then raise exception 'a retired agent cannot be reactivated; register a new one' using errcode = 'P0001'; end if;
    update agents set name = v_name, owner = nullif(btrim(p->>'owner'), ''), operator = coalesce(nullif(btrim(p->>'operator'), ''), operator),
      runtime_binding = nullif(btrim(p->>'runtime_binding'), ''), connection_id = v_conn, status = v_status, updated_at = now()
    where id = p_id returning * into v;
    if v_status = 'retired' and v_old.status <> 'retired' then
      update delegations set revoked_at = now() where agent_id = v.id and revoked_at is null;
      update agent_credentials set revoked_at = now() where agent_id = v.id and revoked_at is null;
    end if;
    perform app.audit(p_workspace, 'admin.agent.updated', 'agent', v.id::text, 'Agent updated · ' || v.stable_id,
      jsonb_build_object('changes', app.diff(to_jsonb(v_old), to_jsonb(v), v_keys)), v.status is distinct from v_old.status);
  end if;
  return to_jsonb(v);
end $$;

create or replace function public.admin_add_credential(p_workspace uuid, p_agent uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v agent_credentials; v_agent agents; v_exp timestamptz; v_scope text[] := coalesce(app.text_array(p->'scope'), '{}');
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  select * into v_agent from agents where id = p_agent and workspace_id = p_workspace;
  if v_agent.id is null then raise exception 'agent not found' using errcode = 'P0002'; end if;
  if v_agent.status <> 'active' then raise exception 'agent is %; credentials can be added to active agents only', v_agent.status using errcode = 'P0001'; end if;
  if coalesce(p->>'kind', '') not in ('workload_jwt','mtls_certificate','spiffe_svid','signed_request') then perform app.invalid('unknown credential kind'); end if;
  if coalesce(p->>'fingerprint', '') !~ '^[A-Za-z0-9:_./+=-]{8,200}$' then perform app.invalid('fingerprint must be 8-200 characters (for example sha256:…)'); end if;
  if exists (select 1 from unnest(v_scope) s where s !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$') or cardinality(v_scope) > 20 then
    perform app.invalid('scope must list explicit actions such as invoice.export');
  end if;
  v_exp := (p->>'expires_at')::timestamptz;
  if v_exp is null or v_exp <= now() or v_exp > now() + interval '400 days' then perform app.invalid('expiry must be in the future and within 400 days'); end if;
  insert into agent_credentials (workspace_id, agent_id, kind, fingerprint, scope, expires_at)
  values (p_workspace, p_agent, p->>'kind', p->>'fingerprint', v_scope, v_exp) returning * into v;
  perform app.audit(p_workspace, 'admin.credential.registered', 'agent', p_agent::text, 'Credential registered · ' || v_agent.stable_id,
    jsonb_build_object('kind', v.kind, 'fingerprint_tail', right(v.fingerprint, 8), 'expires_at', v.expires_at), true);
  return to_jsonb(v);
end $$;

create or replace function public.admin_revoke_credential(p_workspace uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v agent_credentials;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  select * into v from agent_credentials where id = p_id and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'credential not found' using errcode = 'P0002'; end if;
  if v.revoked_at is not null then return to_jsonb(v); end if;
  update agent_credentials set revoked_at = now() where id = p_id returning * into v;
  perform app.audit(p_workspace, 'admin.credential.revoked', 'agent', v.agent_id::text, 'Credential revoked · …' || right(v.fingerprint, 8),
    jsonb_build_object('kind', v.kind, 'fingerprint_tail', right(v.fingerprint, 8)), true);
  return to_jsonb(v);
end $$;

-- Narrow delegations only: explicit actions and resources (no wildcards) and a mandatory expiry.
create or replace function public.admin_create_delegation(p_workspace uuid, p_agent uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v delegations; v_agent agents; v_exp timestamptz;
  v_actions text[] := app.text_array(p->'actions');
  v_resources text[] := app.text_array(p->'resources');
  v_principal text := btrim(coalesce(p->>'principal', ''));
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  select * into v_agent from agents where id = p_agent and workspace_id = p_workspace;
  if v_agent.id is null then raise exception 'agent not found' using errcode = 'P0002'; end if;
  if v_agent.status <> 'active' then raise exception 'agent is %; delegations can be granted to active agents only', v_agent.status using errcode = 'P0001'; end if;
  if length(v_principal) not between 1 and 120 then perform app.invalid('principal (who is delegating) is required'); end if;
  if v_actions is null or cardinality(v_actions) not between 1 and 20
     or exists (select 1 from unnest(v_actions) a where a !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$') then
    perform app.invalid('actions must be 1-20 explicit names such as invoice.export (no wildcards)');
  end if;
  if v_resources is null or cardinality(v_resources) not between 1 and 20
     or exists (select 1 from unnest(v_resources) r where r !~ '^[a-z0-9_-]+$') then
    perform app.invalid('resources must be 1-20 explicit names such as invoices (no wildcards)');
  end if;
  v_exp := (p->>'expires_at')::timestamptz;
  if v_exp is null or v_exp <= now() + interval '1 minute' or v_exp > now() + interval '366 days' then
    perform app.invalid('expiry is required, in the future and within 366 days');
  end if;
  insert into delegations (workspace_id, agent_id, principal, actions, resources, expires_at, created_by)
  values (p_workspace, p_agent, v_principal, v_actions, v_resources, v_exp, auth.uid()) returning * into v;
  perform app.audit(p_workspace, 'admin.delegation.granted', 'agent', p_agent::text,
    'Delegation granted · ' || v_agent.stable_id || ' · ' || array_to_string(v_actions, ', '),
    jsonb_build_object('delegation_id', v.id, 'actions', v.actions, 'resources', v.resources, 'expires_at', v.expires_at, 'principal', v.principal), true);
  return to_jsonb(v);
end $$;

create or replace function public.admin_revoke_delegation(p_workspace uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v delegations;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  select * into v from delegations where id = p_id and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'delegation not found' using errcode = 'P0002'; end if;
  if v.revoked_at is not null then return to_jsonb(v); end if;
  update delegations set revoked_at = now() where id = p_id returning * into v;
  perform app.audit(p_workspace, 'admin.delegation.revoked', 'agent', v.agent_id::text,
    'Delegation revoked · ' || array_to_string(v.actions, ', '), jsonb_build_object('delegation_id', v.id), true);
  return to_jsonb(v);
end $$;

-- ───────────────────────── 7. Gateway keys ─────────────────────────
-- The server generates the key and computes the peppered hash; only prefix + hash reach the database.
-- Rotation is one transaction: the old key is revoked and the new key inserted together, or neither.
create or replace function public.admin_issue_api_key(p_workspace uuid, p_name text, p_prefix text, p_hash text,
  p_scopes text[] default null, p_rotate_from uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v api_keys; v_old api_keys; v_name text := btrim(coalesce(p_name, ''));
begin
  perform app.require_role(p_workspace, '{owner,integration_admin}');
  if coalesce(p_prefix, '') !~ '^[a-z0-9]{8}$' or coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then perform app.invalid('malformed key material'); end if;
  if p_rotate_from is not null then
    select * into v_old from api_keys where id = p_rotate_from and workspace_id = p_workspace for update;
    if v_old.id is null then raise exception 'key not found' using errcode = 'P0002'; end if;
    if v_old.revoked_at is not null then raise exception 'key % is already revoked or rotated', v_old.prefix using errcode = 'P0001'; end if;
    update api_keys set revoked_at = now(), revoked_by = auth.uid() where id = v_old.id;
    v_name := coalesce(nullif(v_name, ''), v_old.name);
    p_scopes := coalesce(p_scopes, v_old.scopes);
  end if;
  if length(v_name) not between 1 and 80 then perform app.invalid('name is required (1-80 characters)'); end if;
  insert into api_keys (workspace_id, name, prefix, key_hash, scopes, created_by, rotated_from)
  values (p_workspace, v_name, p_prefix, p_hash, coalesce(p_scopes, '{decisions:write,outcomes:write}'), auth.uid(), v_old.id)
  returning * into v;
  perform app.audit(p_workspace, case when v_old.id is null then 'admin.api_key.issued' else 'admin.api_key.rotated' end,
    'api_key', v.id::text,
    case when v_old.id is null then 'Gateway key issued · ' || v.prefix else 'Gateway key rotated · ' || v_old.prefix || ' → ' || v.prefix end,
    jsonb_build_object('prefix', v.prefix, 'scopes', v.scopes, 'rotated_from_prefix', v_old.prefix), v_old.id is not null);
  return jsonb_build_object('id', v.id, 'name', v.name, 'prefix', v.prefix, 'scopes', v.scopes, 'created_at', v.created_at,
    'rotated_from', v_old.id, 'revoked_prefix', v_old.prefix);
end $$;

create or replace function public.admin_revoke_api_key(p_workspace uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v api_keys;
begin
  perform app.require_role(p_workspace, '{owner,integration_admin}');
  select * into v from api_keys where id = p_id and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'key not found' using errcode = 'P0002'; end if;
  if v.revoked_at is null then
    update api_keys set revoked_at = now(), revoked_by = auth.uid() where id = p_id returning * into v;
    perform app.audit(p_workspace, 'admin.api_key.revoked', 'api_key', v.id::text, 'Gateway key revoked · ' || v.prefix,
      jsonb_build_object('prefix', v.prefix), true);
  end if;
  return jsonb_build_object('id', v.id, 'prefix', v.prefix, 'revoked_at', v.revoked_at);
end $$;

-- ───────────────────────── 8. Policy drafts and publishing ─────────────────────────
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
      -- One slot per approval; each slot is filled by a different person (cast_vote enforces distinct approvers).
      if v_n not between 1 and 2 or cardinality(v_roles) <> v_n then perform app.invalid('a review rule needs one or two reviewer slots, one role per slot'); end if;
      if exists (select 1 from unnest(v_roles) x where x not in ('owner','security_admin','approver','analyst','integration_admin')) then
        perform app.invalid('reviewer slots must use an approving role');
      end if;
    elsif v_n <> 0 or cardinality(v_roles) <> 0 then
      perform app.invalid('only review rules take reviewers');
    end if;
  end loop;
end $$;

create or replace function app.policy_json(p_policy uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) || jsonb_build_object('rules', coalesce((select jsonb_agg(to_jsonb(r) order by r.priority, r.name) from public.policy_rules r where r.policy_id = p.id), '[]'::jsonb))
  from public.policies p where p.id = p_policy
$$;

create or replace function public.admin_create_policy_draft(p_workspace uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_active policies; v_draft policies;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  perform 1 from workspaces where id = p_workspace for update;  -- serialize policy changes per workspace
  select * into v_draft from policies where workspace_id = p_workspace and status = 'draft';
  if v_draft.id is not null then return app.policy_json(v_draft.id) || jsonb_build_object('existing', true); end if;
  select * into v_active from policies where workspace_id = p_workspace and status = 'active';
  insert into policies (workspace_id, version, status, name, created_by)
  values (p_workspace, coalesce((select max(version) from policies where workspace_id = p_workspace), 0) + 1, 'draft',
    coalesce(v_active.name, 'Workspace policy'), auth.uid())
  returning * into v_draft;
  insert into policy_rules (workspace_id, policy_id, name, condition, priority, match, response, required_approvals, approver_roles)
  select p_workspace, v_draft.id, name, condition, priority, match, response, required_approvals, approver_roles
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
    insert into policy_rules (workspace_id, policy_id, name, condition, priority, match, response, required_approvals, approver_roles)
    values (p_workspace, v.id, btrim(r->>'name'), btrim(r->>'condition'), (r->>'priority')::int, coalesce(r->'match', '{}'),
      (r->>'response')::rule_response, coalesce((r->>'required_approvals')::int, 0),
      coalesce(app.text_array(r->'approver_roles'), '{}')::workspace_role[]);
  end loop;
  update policies set name = btrim(p_name), revision = revision + 1 where id = v.id;
  perform app.audit(p_workspace, 'admin.policy.draft_saved', 'policy', v.id::text,
    'Policy draft v' || v.version || ' saved · ' || jsonb_array_length(p_rules) || ' rules', jsonb_build_object('version', v.version, 'revision', v.revision + 1));
  return app.policy_json(v.id);
end $$;

create or replace function public.admin_discard_policy_draft(p_workspace uuid, p_policy uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v policies;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  perform 1 from workspaces where id = p_workspace for update;
  select * into v from policies where id = p_policy and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'policy not found' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'version % is %, only drafts can be discarded', v.version, v.status using errcode = 'P0001'; end if;
  delete from policy_rules where policy_id = v.id;
  delete from policies where id = v.id;
  perform app.audit(p_workspace, 'admin.policy.draft_discarded', 'policy', v.id::text, 'Policy draft v' || v.version || ' discarded', jsonb_build_object('version', v.version));
  return jsonb_build_object('discarded', v.version);
end $$;

-- Publish = one transaction under a per-workspace lock. The caller states which version it expects to replace,
-- so two concurrent publishes cannot both succeed and there is never more than one active version.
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
    'required_approvals', required_approvals, 'approver_roles', approver_roles) order by priority, name)::text from policy_rules where policy_id = v.id), 'UTF8')), 'hex');
  perform app.audit(p_workspace, 'admin.policy.published', 'policy', v.id::text,
    'Policy v' || v.version || ' published' || coalesce(', replacing v' || v_active.version, ''),
    jsonb_build_object('version', v.version, 'previous_version', v_active.version, 'rules_digest', v_digest), true);
  return jsonb_build_object('version', v.version, 'previous_version', v_active.version, 'rules_digest', v_digest);
end $$;

-- ───────────────────────── 9. Gateway (service role) ─────────────────────────
create or replace function public.gateway_key(p_prefix text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'workspace_id', workspace_id, 'key_hash', key_hash, 'scopes', scopes)
  from api_keys where prefix = p_prefix and revoked_at is null
$$;

-- Everything a decision needs in one round trip, scoped to the key's workspace.
create or replace function public.gateway_context(p_workspace uuid, p_connection uuid, p_agent_stable_id text, p_fingerprint text) returns jsonb
language sql stable security definer set search_path = public as $$
  with a as (select * from agents where workspace_id = p_workspace and stable_id = p_agent_stable_id)
  select jsonb_build_object(
    'connection', (select jsonb_build_object('id', id, 'can_enforce', can_enforce, 'status', status) from connections where id = p_connection and workspace_id = p_workspace),
    'policy', (select jsonb_build_object('version', p.version, 'rules',
        coalesce((select jsonb_agg(to_jsonb(r) order by r.priority) from policy_rules r where r.policy_id = p.id), '[]'::jsonb))
      from policies p where p.workspace_id = p_workspace and p.status = 'active'),
    'agent', (select to_jsonb(a) from a),
    'credential', (select jsonb_build_object('scope', c.scope, 'expires_at', c.expires_at, 'revoked_at', c.revoked_at)
      from agent_credentials c join a on a.id = c.agent_id where c.workspace_id = p_workspace and c.fingerprint = p_fingerprint),
    'delegations', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'actions', d.actions, 'resources', d.resources,
        'expires_at', d.expires_at, 'revoked_at', d.revoked_at)) from delegations d join a on a.id = d.agent_id where d.workspace_id = p_workspace), '[]'::jsonb)
  )
$$;

-- Scoped readiness check: proves the enforcement point holds a valid key and reaches this connection.
create or replace function public.gateway_check_connection(p_workspace uuid, p_connection uuid, p_key uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v connections;
begin
  select * into v from connections where id = p_connection and workspace_id = p_workspace for update;
  if v.id is null then raise exception 'connection not found' using errcode = 'P0002'; end if;
  if v.status <> 'active' then raise exception 'connection is disabled' using errcode = 'P0001'; end if;
  update connections set verified_at = now(), last_seen_at = now() where id = v.id returning * into v;
  insert into events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary, outcome, payload)
  values (p_workspace, 'connection.checked', 'gateway', p_key::text, 'connection', v.id::text, 'Gateway check passed · ' || v.name, 'verified',
    jsonb_build_object('can_enforce', v.can_enforce));
  return jsonb_build_object('connection_id', v.id, 'status', v.status, 'can_enforce', v.can_enforce, 'coverage', v.coverage, 'verified_at', v.verified_at);
end $$;

-- ───────────────────────── 10. Grants ─────────────────────────
do $$
declare f text;
begin
  foreach f in array array[
    'admin_save_connection(uuid, uuid, jsonb)', 'admin_set_connection_status(uuid, uuid, text)',
    'admin_save_agent(uuid, uuid, jsonb)', 'admin_add_credential(uuid, uuid, jsonb)', 'admin_revoke_credential(uuid, uuid)',
    'admin_create_delegation(uuid, uuid, jsonb)', 'admin_revoke_delegation(uuid, uuid)',
    'admin_issue_api_key(uuid, text, text, text, text[], uuid)', 'admin_revoke_api_key(uuid, uuid)',
    'admin_create_policy_draft(uuid)', 'admin_save_policy_draft(uuid, uuid, int, text, jsonb)',
    'admin_discard_policy_draft(uuid, uuid)', 'admin_publish_policy(uuid, uuid, int)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['gateway_key(text)', 'gateway_context(uuid, uuid, text, text)', 'gateway_check_connection(uuid, uuid, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
revoke all on function app.audit(uuid, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function app.policy_json(uuid) from public, anon, authenticated;
