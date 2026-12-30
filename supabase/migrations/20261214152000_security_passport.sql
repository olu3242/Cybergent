-- Agent Security Passport and evidence-backed organizational assurance.
-- This is additive: existing identity, authorization and posture remain separate.

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (length(name) between 1 and 200),
  domain text,
  assurance text not null default 'OV-0'
    check (assurance in ('OV-0','OV-1','OV-2','OV-3')),
  status text not null default 'unverified'
    check (status in ('unverified','verified','expired','revoked','under_review')),
  expires_at timestamptz,
  revoked_at timestamptz,
  reassessment_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table public.organization_evidence (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  organization_id uuid not null references public.organizations on delete cascade,
  kind text not null check (kind in (
    'domain_control','business_registration','representative_authority',
    'independent_review','conflicting_evidence','signature','other'
  )),
  source text not null,
  reference text not null,
  assurance public.assurance not null default 'reported',
  reviewed_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index organization_evidence_org_idx on public.organization_evidence (organization_id);

alter table public.organizations
  add constraint organizations_ws_id_key unique (workspace_id, id);
alter table public.delegations
  add constraint delegations_ws_id_key unique (workspace_id, id);

alter table public.agents
  add column organization_id uuid,
  add column represented_principal text,
  add column external_identity_ref text,
  add column evidence_confidence text not null default 'insufficient'
    check (evidence_confidence in ('verified','reported','inferred','insufficient')),
  add column passport_assessed_at timestamptz,
  add column passport_expires_at timestamptz;

alter table public.agents
  add constraint agents_org_same_ws
  foreign key (workspace_id, organization_id)
  references public.organizations (workspace_id, id) on delete set null;

alter table public.delegations
  add column principal_org_id uuid,
  add column represented_principal text,
  add column financial_limit numeric check (financial_limit is null or financial_limit >= 0),
  add column destination_restrictions text[] not null default '{}',
  add column sensitivity_restrictions public.sensitivity[] not null default '{}',
  add column signature jsonb not null default '{}',
  add column parent_delegation_id uuid,
  add column chain_verified_at timestamptz;

alter table public.delegations
  add constraint delegations_principal_org_same_ws
  foreign key (workspace_id, principal_org_id)
  references public.organizations (workspace_id, id) on delete set null;

alter table public.delegations
  add constraint delegations_parent_same_ws
  foreign key (workspace_id, parent_delegation_id)
  references public.delegations (workspace_id, id) on delete restrict;

alter table public.organizations enable row level security;
alter table public.organization_evidence enable row level security;

create policy organizations_read on public.organizations for select to authenticated
  using (app.is_staff(workspace_id));
create policy organization_evidence_read on public.organization_evidence for select to authenticated
  using (app.is_staff(workspace_id));

create or replace function public.save_organization(
  p_workspace uuid,
  p_id uuid,
  p_name text,
  p_domain text,
  p_assurance text,
  p_status text,
  p_expires_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not app.has_role(p_workspace, array['owner','security_admin']::public.workspace_role[]) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_assurance not in ('OV-0','OV-1','OV-2','OV-3')
    or p_status not in ('unverified','verified','expired','revoked','under_review')
    or length(btrim(p_name)) = 0 or length(p_name) > 200 then
    raise exception 'invalid organization record' using errcode = '22023';
  end if;
  if p_assurance <> 'OV-0' and p_status <> 'verified' then
    raise exception 'assured organizations must be verified' using errcode = 'P0001';
  end if;
  insert into public.organizations (
    id, workspace_id, name, domain, assurance, status, expires_at
  ) values (
    coalesce(p_id, gen_random_uuid()), p_workspace, btrim(p_name),
    nullif(lower(btrim(p_domain)),''), p_assurance, p_status, p_expires_at
  )
  on conflict (workspace_id, name) do update set
    domain = excluded.domain,
    assurance = excluded.assurance,
    status = excluded.status,
    expires_at = excluded.expires_at,
    reassessment_at = case when excluded.assurance <> public.organizations.assurance
      then clock_timestamp() else public.organizations.reassessment_at end
  returning id into v_id;
  insert into public.events (workspace_id,type,actor_type,subject_type,subject_id,summary,outcome)
  values (p_workspace,'organization.assurance','user','organization',v_id::text,
    'Organization assurance record updated','' || p_assurance);
  return jsonb_build_object('id',v_id,'assurance',p_assurance,'status',p_status);
end;
$$;
revoke all on function public.save_organization(uuid, uuid, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.save_organization(uuid, uuid, text, text, text, text, timestamptz) to authenticated;

create or replace function public.add_organization_evidence(
  p_workspace uuid,
  p_organization uuid,
  p_kind text,
  p_source text,
  p_reference text,
  p_assurance public.assurance,
  p_expires_at timestamptz,
  p_payload jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not app.has_role(p_workspace, array['owner','security_admin']::public.workspace_role[]) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_kind not in ('domain_control','business_registration','representative_authority','independent_review','conflicting_evidence','signature','other')
    or length(btrim(p_source)) = 0 or length(btrim(p_reference)) = 0 then
    raise exception 'invalid organization evidence' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.organizations
    where id = p_organization and workspace_id = p_workspace
  ) then raise exception 'unknown organization' using errcode = 'P0002'; end if;
  insert into public.organization_evidence (
    workspace_id, organization_id, kind, source, reference, assurance,
    reviewed_at, expires_at, payload
  ) values (
    p_workspace, p_organization, p_kind, btrim(p_source), btrim(p_reference),
    p_assurance, clock_timestamp(), p_expires_at, coalesce(p_payload,'{}'::jsonb)
  ) returning id into v_id;
  insert into public.events (workspace_id,type,actor_type,subject_type,subject_id,summary,outcome)
  values (p_workspace,'organization.evidence','user','organization',p_organization::text,
    'Organization evidence submitted','' || p_assurance);
  return jsonb_build_object('id',v_id,'kind',p_kind,'assurance',p_assurance);
end;
$$;
revoke all on function public.add_organization_evidence(uuid, uuid, text, text, text, public.assurance, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.add_organization_evidence(uuid, uuid, text, text, text, public.assurance, timestamptz, jsonb) to authenticated;
