-- Controlled external-agent cryptographic handshake.

alter table public.api_keys
  drop constraint if exists api_keys_scopes_check;
alter table public.api_keys
  add constraint api_keys_scopes_check
  check (cardinality(scopes) > 0 and scopes <@ array[
    'decisions:write','outcomes:write','discovery:write','handshake:write'
  ]::text[]);

create table public.trusted_identity_issuers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null,
  issuer text not null check (length(issuer) between 1 and 500),
  audience text not null check (length(audience) between 1 and 300),
  jwks_uri text not null check (jwks_uri ~ '^https://' and length(jwks_uri) <= 1000),
  algorithms text[] not null default '{RS256,PS256,ES256,EdDSA}'
    check (algorithms <@ array['RS256','PS256','ES256','EdDSA']::text[]),
  status text not null default 'active' check (status in ('active','disabled','revoked')),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, issuer)
);

create table public.external_handshakes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  issuer_id uuid not null references public.trusted_identity_issuers on delete restrict,
  agent_id uuid references public.agents on delete set null,
  subject text not null,
  audience text not null,
  jti text not null,
  token_fingerprint text not null check (length(token_fingerprint) = 64),
  identity_assurance text not null check (identity_assurance in ('verified','partial','unverified')),
  delegation_recorded boolean not null default false,
  evidence jsonb not null default '{}',
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null,
  replayed_at timestamptz,
  unique (workspace_id, issuer_id, jti)
);
create index external_handshakes_workspace_idx
  on public.external_handshakes (workspace_id, verified_at desc);

alter table public.trusted_identity_issuers enable row level security;
alter table public.external_handshakes enable row level security;
create policy issuers_read on public.trusted_identity_issuers for select to authenticated
  using (app.is_staff(workspace_id));
create policy issuers_manage on public.trusted_identity_issuers for insert to authenticated
  with check (app.has_role(workspace_id, array['owner','security_admin','integration_admin']::public.workspace_role[]));
create policy issuers_update on public.trusted_identity_issuers for update to authenticated
  using (app.has_role(workspace_id, array['owner','security_admin','integration_admin']::public.workspace_role[]))
  with check (app.has_role(workspace_id, array['owner','security_admin','integration_admin']::public.workspace_role[]));
create policy handshakes_read on public.external_handshakes for select to authenticated
  using (app.is_staff(workspace_id));

grant select, insert, update on public.trusted_identity_issuers to authenticated;
grant select on public.external_handshakes to authenticated;

create or replace function public.record_external_handshake(
  p_workspace uuid,
  p_issuer uuid,
  p_subject text,
  p_audience text,
  p_jti text,
  p_fingerprint text,
  p_expires_at timestamptz,
  p_stable_id text,
  p_name text,
  p_delegation jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_issuer public.trusted_identity_issuers;
  v_agent public.agents;
  v_handshake public.external_handshakes;
  v_delegation uuid;
begin
  select * into v_issuer
  from public.trusted_identity_issuers
  where id = p_issuer and workspace_id = p_workspace
    and status = 'active' and revoked_at is null;
  if not found then raise exception 'trusted issuer unavailable' using errcode = 'P0002'; end if;
  if p_expires_at <= clock_timestamp() then
    raise exception 'credential expired' using errcode = 'P0001';
  end if;

  insert into public.external_handshakes (
    workspace_id, issuer_id, subject, audience, jti, token_fingerprint,
    identity_assurance, evidence, expires_at
  ) values (
    p_workspace, p_issuer, p_subject, p_audience, p_jti, p_fingerprint,
    'verified', jsonb_build_object('issuer',v_issuer.issuer,'subject',p_subject),
    p_expires_at
  ) on conflict (workspace_id, issuer_id, jti) do nothing
  returning * into v_handshake;
  if not found then
    select * into v_handshake
    from public.external_handshakes
    where workspace_id = p_workspace and issuer_id = p_issuer and jti = p_jti;
    update public.external_handshakes set replayed_at = coalesce(replayed_at, clock_timestamp())
      where id = v_handshake.id;
    return jsonb_build_object('replay',true,'agent_id',v_handshake.agent_id,'handshake_id',v_handshake.id);
  end if;

  insert into public.agents (
    workspace_id, stable_id, name, origin, identity, posture,
    operator_verified, external_identity_ref, evidence_confidence,
    passport_assessed_at, passport_expires_at, last_observed_at
  ) values (
    p_workspace, p_stable_id, coalesce(nullif(p_name,''), p_subject),
    'external', 'verified', 'insufficient_evidence',
    null, p_subject, 'reported', clock_timestamp(), p_expires_at, clock_timestamp()
  )
  on conflict (workspace_id, stable_id) do update set
    name = excluded.name,
    identity = 'verified',
    external_identity_ref = excluded.external_identity_ref,
    evidence_confidence = 'reported',
    passport_assessed_at = excluded.passport_assessed_at,
    passport_expires_at = excluded.passport_expires_at,
    last_observed_at = excluded.last_observed_at
  returning * into v_agent;

  insert into public.agent_credentials (
    workspace_id, agent_id, kind, fingerprint, scope, expires_at
  ) values (
    p_workspace, v_agent.id, 'signed_request', p_fingerprint,
    coalesce(
      array(select jsonb_array_elements_text(coalesce(p_delegation->'actions','[]'::jsonb))),
      '{}'::text[]
    ),
    p_expires_at
  )
  on conflict (workspace_id, fingerprint) do update set
    scope = excluded.scope, expires_at = excluded.expires_at, revoked_at = null;

  if p_delegation is not null
    and coalesce(jsonb_array_length(p_delegation->'actions'),0) > 0
    and coalesce(jsonb_array_length(p_delegation->'resources'),0) > 0 then
    insert into public.delegations (
      workspace_id, agent_id, principal, represented_principal,
      actions, resources, expires_at, signature
    ) values (
      p_workspace, v_agent.id,
      coalesce(p_delegation->>'principal','External issuer subject'),
      coalesce(p_delegation->>'represented_principal',p_subject),
      array(select jsonb_array_elements_text(p_delegation->'actions')),
      array(select jsonb_array_elements_text(p_delegation->'resources')),
      p_expires_at,
      jsonb_build_object('issuer_id',p_issuer,'subject',p_subject,'jti',p_jti)
    ) returning id into v_delegation;
  end if;

  update public.external_handshakes set
    agent_id = v_agent.id,
    delegation_recorded = v_delegation is not null
  where id = v_handshake.id;

  insert into public.events (workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values (p_workspace,'agent.handshake','gateway',p_issuer::text,'agent',v_agent.id::text,
    'External agent cryptographic identity verified','verified');
  return jsonb_build_object(
    'replay',false,'agent_id',v_agent.id,'stable_id',v_agent.stable_id,
    'identity','verified','delegation_recorded',v_delegation is not null,
    'handshake_id',v_handshake.id
  );
end;
$$;
revoke all on function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb) to service_role;
