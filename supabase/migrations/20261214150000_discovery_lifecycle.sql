-- Authenticated discovery ingestion and attributable lifecycle findings.

alter table public.api_keys
  drop constraint if exists api_keys_scopes_check;
alter table public.api_keys
  add constraint api_keys_scopes_check
  check (cardinality(scopes) > 0 and scopes <@ array[
    'decisions:write','outcomes:write','discovery:write'
  ]::text[]);

create table public.discovery_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  connection_id uuid not null references public.connections on delete cascade,
  stable_id text not null,
  name text not null,
  origin public.agent_origin not null,
  owner text,
  permissions text[] not null default '{}',
  tools text[] not null default '{}',
  confidence text not null check (confidence in ('high','medium','low')),
  idempotency_key text not null check (length(idempotency_key) between 8 and 200),
  observed_at timestamptz not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (workspace_id, idempotency_key)
);
create index discovery_events_ws_time_idx on public.discovery_events (workspace_id, observed_at desc);
create index discovery_events_agent_idx on public.discovery_events (workspace_id, stable_id);

create table public.security_findings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  agent_id uuid references public.agents on delete set null,
  stable_id text not null,
  kind text not null check (kind in (
    'shadow_ai','unmanaged_agent','dormant_privileged','excessive_permissions','stale_credential','missing_telemetry'
  )),
  severity text not null check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','reviewing','resolved','accepted')),
  evidence jsonb not null default '{}',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (workspace_id, stable_id, kind)
);
create index security_findings_ws_status_idx on public.security_findings (workspace_id, status, severity);

alter table public.discovery_events enable row level security;
alter table public.security_findings enable row level security;

create policy discovery_read on public.discovery_events for select to authenticated
  using (app.is_staff(workspace_id));
create policy findings_read on public.security_findings for select to authenticated
  using (app.is_staff(workspace_id));

create or replace function public.ingest_discovery_event(
  p_workspace uuid,
  p_connection uuid,
  p_key text,
  p_event jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_connection public.connections;
  v_agent public.agents;
  v_event public.discovery_events;
  v_observed timestamptz;
  v_idempotency text;
  v_stable text;
  v_name text;
  v_origin public.agent_origin;
  v_owner text;
  v_permissions text[];
  v_tools text[];
  v_confidence text;
  v_findings integer := 0;
begin
  perform id from public.api_keys
    where workspace_id = p_workspace and id = p_key::uuid and revoked_at is null
      and 'discovery:write' = any(scopes) for share;
  if not found then raise exception 'discovery key is unavailable or revoked' using errcode = '42501'; end if;

  select * into v_connection
  from public.connections
  where id = p_connection and workspace_id = p_workspace and status = 'active';
  if not found then raise exception 'unknown or disabled discovery connection' using errcode = 'P0002'; end if;

  v_idempotency := nullif(p_event->>'idempotency_key','');
  v_observed := nullif(p_event->>'observed_at','')::timestamptz;
  v_stable := nullif(p_event->>'stable_id','');
  v_name := nullif(p_event->>'name','');
  v_origin := nullif(p_event->>'origin','')::public.agent_origin;
  v_owner := nullif(p_event->>'owner','');
  v_permissions := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_event->'permissions','[]'::jsonb))),
    '{}'::text[]
  );
  v_tools := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_event->'tools','[]'::jsonb))),
    '{}'::text[]
  );
  v_confidence := coalesce(p_event->>'confidence','low');

  if length(v_idempotency) < 8 or v_stable is null or v_name is null
    or v_origin is null or v_observed is null or v_confidence not in ('high','medium','low') then
    raise exception 'invalid discovery event' using errcode = '22023';
  end if;

  insert into public.discovery_events (
    workspace_id, connection_id, stable_id, name, origin, owner, permissions, tools,
    confidence, idempotency_key, observed_at, payload
  ) values (
    p_workspace, p_connection, v_stable, v_name, v_origin, v_owner, v_permissions, v_tools,
    v_confidence, v_idempotency, v_observed, p_event
  ) on conflict (workspace_id, idempotency_key) do nothing
  returning * into v_event;
  if not found then
    select * into v_event
    from public.discovery_events
    where workspace_id = p_workspace and idempotency_key = v_idempotency;
    return jsonb_build_object('replay', true, 'agent', v_event.stable_id, 'findings', 0);
  end if;

  insert into public.agents (
    workspace_id, stable_id, name, origin, operator, operator_verified, identity,
    posture, connection_id, last_observed_at
  ) values (
    p_workspace, v_stable, v_name, v_origin, v_owner,
    case when v_owner is not null then true else null end,
    case when v_confidence = 'high' then 'partial'::public.identity_status else 'unverified'::public.identity_status end,
    case when v_confidence = 'low' then 'insufficient_evidence'::public.agent_posture else 'normal'::public.agent_posture end,
    p_connection, v_observed
  )
  on conflict (workspace_id, stable_id) do update set
    name = excluded.name,
    origin = excluded.origin,
    operator = coalesce(excluded.operator, public.agents.operator),
    operator_verified = coalesce(excluded.operator_verified, public.agents.operator_verified),
    connection_id = excluded.connection_id,
    last_observed_at = greatest(public.agents.last_observed_at, excluded.last_observed_at)
  returning * into v_agent;

  if v_permissions is not null and cardinality(v_permissions) >= 20 then
    insert into public.security_findings (
      workspace_id, agent_id, stable_id, kind, severity, evidence, last_seen_at
    ) values (
      p_workspace, v_agent.id, v_stable, 'excessive_permissions', 'high',
      jsonb_build_object('permission_count', cardinality(v_permissions), 'source_event', v_event.id),
      v_observed
    )
    on conflict (workspace_id, stable_id, kind) do update set
      evidence = excluded.evidence, last_seen_at = excluded.last_seen_at,
      status = case when public.security_findings.status = 'accepted' then 'accepted' else 'open' end;
    v_findings := v_findings + 1;
  end if;

  if v_owner is null then
    insert into public.security_findings (
      workspace_id, agent_id, stable_id, kind, severity, evidence, last_seen_at
    ) values (
      p_workspace, v_agent.id, v_stable, 'unmanaged_agent', 'high',
      jsonb_build_object('source_event', v_event.id),
      v_observed
    )
    on conflict (workspace_id, stable_id, kind) do update set
      evidence = excluded.evidence, last_seen_at = excluded.last_seen_at,
      status = case when public.security_findings.status = 'accepted' then 'accepted' else 'open' end;
    v_findings := v_findings + 1;
  end if;

  update public.connections set last_seen_at = v_observed where id = p_connection;
  insert into public.events (workspace_id, type, actor_type, actor_id, subject_type, subject_id, summary, outcome)
  values (
    p_workspace, 'agent.discovery', 'gateway', p_connection::text, 'agent', v_agent.id::text,
    v_agent.name || ' reconciled from telemetry', 'observed'
  );
  return jsonb_build_object('replay', false, 'agent_id', v_agent.id, 'stable_id', v_stable,
    'findings', v_findings, 'observed_at', v_observed);
end;
$$;
revoke all on function public.ingest_discovery_event(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_discovery_event(uuid, uuid, text, jsonb) to service_role;
