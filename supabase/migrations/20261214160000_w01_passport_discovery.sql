-- W01: source-attributed observations never grant identity, ownership or execution authority.
alter table public.discovery_events drop constraint discovery_events_workspace_id_idempotency_key_key;
alter table public.discovery_events add constraint discovery_events_source_event_key unique (workspace_id, connection_id, idempotency_key);
alter table public.agents
  add column observed_owner text,
  add column observed_permissions text[] not null default '{}',
  add column observed_tools text[] not null default '{}',
  add column discovery_confidence text check (discovery_confidence in ('high','medium','low'));

create or replace function public.ingest_discovery_event(p_workspace uuid,p_connection uuid,p_key text,p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_event public.discovery_events; v_agent public.agents; v_observed timestamptz;
  v_stable text; v_owner text; v_permissions text[]; v_tools text[]; v_count integer := 0;
begin
  perform id from public.api_keys where workspace_id=p_workspace and id=p_key::uuid
    and revoked_at is null and 'discovery:write'=any(scopes) for share;
  if not found then raise exception 'discovery key is unavailable or revoked' using errcode='42501'; end if;
  perform id from public.connections where workspace_id=p_workspace and id=p_connection and status='active' and can_discover for share;
  if not found then raise exception 'unknown or disabled discovery connection' using errcode='P0002'; end if;
  v_stable := nullif(p_event->>'stable_id','');
  v_observed := (p_event->>'observed_at')::timestamptz;
  v_owner := nullif(p_event->>'owner','');
  v_permissions := array(select jsonb_array_elements_text(coalesce(p_event->'permissions','[]')));
  v_tools := array(select jsonb_array_elements_text(coalesce(p_event->'tools','[]')));
  if v_stable is null or length(v_stable)>100 or nullif(p_event->>'name','') is null
    or length(p_event->>'idempotency_key') not between 8 and 200 or v_observed is null
    or v_observed > clock_timestamp()+interval '5 minutes'
    or coalesce(p_event->>'confidence','') not in ('high','medium','low')
    or coalesce(p_event->>'origin','') not in ('internal','external','unknown')
    or cardinality(v_permissions)>500 or cardinality(v_tools)>500 then
    raise exception 'invalid discovery event' using errcode='22023';
  end if;
  -- Serializes concurrent new-agent reconciliation, including events from different connections.
  perform pg_advisory_xact_lock(hashtextextended(p_workspace::text||':'||v_stable,0));
  insert into public.discovery_events(workspace_id,connection_id,stable_id,name,origin,owner,permissions,tools,confidence,idempotency_key,observed_at,payload)
  values(p_workspace,p_connection,v_stable,p_event->>'name',(p_event->>'origin')::public.agent_origin,v_owner,v_permissions,v_tools,p_event->>'confidence',p_event->>'idempotency_key',v_observed,p_event)
  on conflict (workspace_id,connection_id,idempotency_key) do nothing returning * into v_event;
  if not found then
    select * into v_event from public.discovery_events where workspace_id=p_workspace and connection_id=p_connection and idempotency_key=p_event->>'idempotency_key';
    if v_event.payload is distinct from p_event then raise exception 'discovery idempotency key reused with different content' using errcode='P0001'; end if;
    return jsonb_build_object('replay',true,'agent',v_event.stable_id,'findings',0);
  end if;
  select * into v_agent from public.agents where workspace_id=p_workspace and stable_id=v_stable for update;
  if found and v_agent.last_observed_at is not null and v_agent.last_observed_at>=v_observed then
    return jsonb_build_object('replay',false,'stale',true,'agent_id',v_agent.id,'stable_id',v_stable,'findings',0);
  end if;
  if v_agent.id is null then
    insert into public.agents(workspace_id,stable_id,name,origin,identity,posture,operator_verified,connection_id,last_observed_at,observed_owner,observed_permissions,observed_tools,discovery_confidence)
    values(p_workspace,v_stable,p_event->>'name',(p_event->>'origin')::public.agent_origin,'unverified','insufficient_evidence',false,p_connection,v_observed,v_owner,v_permissions,v_tools,p_event->>'confidence') returning * into v_agent;
  else
    -- Inventory observations cannot overwrite reviewed owner, operator, identity, lifecycle or posture.
    update public.agents set last_observed_at=v_observed,observed_owner=v_owner,
      observed_permissions=v_permissions,observed_tools=v_tools,discovery_confidence=p_event->>'confidence'
      where id=v_agent.id returning * into v_agent;
  end if;
  if cardinality(v_permissions)>=20 or v_permissions && array['*','admin','root','*:*'] then
    insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence,last_seen_at)
    values(p_workspace,v_agent.id,v_stable,'excessive_permissions','high',jsonb_build_object('permission_count',cardinality(v_permissions),'source_event',v_event.id,'connection_id',p_connection),v_observed)
    on conflict(workspace_id,stable_id,kind) do update set evidence=excluded.evidence,last_seen_at=excluded.last_seen_at,
      status=case when public.security_findings.status='accepted' then 'accepted' else 'open' end;
    v_count:=v_count+1;
  end if;
  if v_agent.owner is null then
    insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence,last_seen_at)
    values(p_workspace,v_agent.id,v_stable,'unmanaged_agent','high',jsonb_build_object('source_event',v_event.id,'claimed_owner',v_owner),v_observed)
    on conflict(workspace_id,stable_id,kind) do update set evidence=excluded.evidence,last_seen_at=excluded.last_seen_at,
      status=case when public.security_findings.status='accepted' then 'accepted' else 'open' end;
    v_count:=v_count+1;
  end if;
  if v_agent.runtime_binding is null then
    insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence,last_seen_at)
    values(p_workspace,v_agent.id,v_stable,'shadow_ai','high',jsonb_build_object('source_event',v_event.id,'limitation','No reviewed runtime binding'),v_observed)
    on conflict(workspace_id,stable_id,kind) do update set evidence=excluded.evidence,last_seen_at=excluded.last_seen_at;
    v_count:=v_count+1;
  end if;
  update public.connections set last_seen_at=greatest(last_seen_at,v_observed) where id=p_connection;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'agent.discovery','gateway',p_connection::text,'agent',v_agent.id::text,'Agent reconciled from authenticated telemetry','observed');
  return jsonb_build_object('replay',false,'stale',false,'agent_id',v_agent.id,'stable_id',v_stable,'findings',v_count,'observed_at',v_observed);
end;
$$;

-- Independent evidence review: submission cannot assert verification. Existing self-asserted
-- assurance is downgraded until the new review process supplies current evidence.
alter table public.organization_evidence add column submitted_by uuid references auth.users,
  add column reviewed_by uuid references auth.users;
update public.organization_evidence set assurance='reported',reviewed_at=null where reviewed_by is null;
update public.organizations set assurance='OV-0',status='under_review' where assurance<>'OV-0';

create or replace function public.add_organization_evidence(p_workspace uuid,p_organization uuid,p_kind text,p_source text,p_reference text,p_assurance public.assurance,p_expires_at timestamptz,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_assurance<>'reported' or p_kind not in ('business_registration','representative_authority','independent_review','conflicting_evidence','signature','other')
    or length(btrim(p_source)) not between 1 and 200 or length(btrim(p_reference)) not between 1 and 200
    or p_expires_at is null or p_expires_at<=clock_timestamp() then
    raise exception 'submit reported evidence with future expiry; domain control uses a DNS challenge' using errcode='22023';
  end if;
  perform id from public.organizations where id=p_organization and workspace_id=p_workspace for share;
  if not found then raise exception 'unknown organization' using errcode='P0002'; end if;
  insert into public.organization_evidence(workspace_id,organization_id,kind,source,reference,assurance,expires_at,payload,submitted_by)
  values(p_workspace,p_organization,p_kind,btrim(p_source),btrim(p_reference),'reported',p_expires_at,coalesce(p_payload,'{}'),auth.uid()) returning id into v_id;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'organization.evidence','user',auth.uid()::text,'organization',p_organization::text,'Organization evidence submitted for independent review','reported');
  return jsonb_build_object('id',v_id,'kind',p_kind,'assurance','reported');
end;
$$;

create function public.review_organization_evidence(p_workspace uuid,p_evidence uuid,p_approve boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.organization_evidence;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  select * into v from public.organization_evidence where id=p_evidence and workspace_id=p_workspace for update;
  if not found then raise exception 'unknown evidence' using errcode='P0002'; end if;
  if v.submitted_by is null or v.submitted_by=auth.uid() or v.kind in ('domain_control','independent_review') then
    raise exception 'independent reviewer required; OV-3 review is unavailable' using errcode='42501';
  end if;
  if v.revoked_at is not null or v.expires_at<=clock_timestamp() then raise exception 'evidence expired or revoked' using errcode='P0001'; end if;
  update public.organization_evidence set assurance=case when p_approve then 'verified'::public.assurance else 'unknown'::public.assurance end,
    reviewed_by=auth.uid(),reviewed_at=clock_timestamp() where id=v.id returning * into v;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'organization.evidence.review','user',auth.uid()::text,'organization',v.organization_id::text,'Organization evidence independently reviewed',v.assurance::text);
  return jsonb_build_object('id',v.id,'assurance',v.assurance);
end;
$$;
revoke all on function public.review_organization_evidence(uuid,uuid,boolean) from public,anon;
grant execute on function public.review_organization_evidence(uuid,uuid,boolean) to authenticated;

create table public.organization_domain_challenges(
  id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
  organization_id uuid not null references public.organizations,domain text not null,token text not null,
  requested_by uuid not null references auth.users,expires_at timestamptz not null,verified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.organization_domain_challenges enable row level security;
create policy domain_challenges_read on public.organization_domain_challenges for select to authenticated
  using(app.has_role(workspace_id,array['owner','security_admin']::public.workspace_role[]));
grant select on public.organization_domain_challenges to authenticated;
grant all on public.organization_domain_challenges to service_role;

create function public.begin_organization_domain_challenge(p_workspace uuid,p_organization uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.organizations; c public.organization_domain_challenges;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  select * into v from public.organizations where id=p_organization and workspace_id=p_workspace for share;
  if not found then raise exception 'unknown organization' using errcode='P0002'; end if;
  if v.domain is null or v.domain !~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$' or length(v.domain)>253 then raise exception 'valid public organization domain required' using errcode='22023'; end if;
  insert into public.organization_domain_challenges(workspace_id,organization_id,domain,token,requested_by,expires_at)
  values(p_workspace,p_organization,v.domain,'cybergents-verification='||gen_random_uuid()::text||gen_random_uuid()::text,auth.uid(),clock_timestamp()+interval '30 minutes') returning * into c;
  return jsonb_build_object('id',c.id,'name','_cybergents.'||v.domain,'type','TXT','value',c.token,'expiresAt',c.expires_at);
end;
$$;
revoke all on function public.begin_organization_domain_challenge(uuid,uuid) from public,anon;
grant execute on function public.begin_organization_domain_challenge(uuid,uuid) to authenticated;

create function public.complete_organization_domain_challenge(p_workspace uuid,p_challenge uuid,p_actor uuid,p_txt text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.organization_domain_challenges; v_id uuid;
begin
  if not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=p_actor and role in ('owner','security_admin')) then raise exception 'permission denied' using errcode='42501'; end if;
  select * into c from public.organization_domain_challenges where id=p_challenge and workspace_id=p_workspace for update;
  if not found or c.verified_at is not null or c.expires_at<=clock_timestamp() or c.token<>p_txt then raise exception 'domain challenge unavailable' using errcode='P0001'; end if;
  perform id from public.organizations where id=c.organization_id and workspace_id=p_workspace and domain=c.domain for share;
  if not found then raise exception 'organization domain changed' using errcode='P0001'; end if;
  update public.organization_domain_challenges set verified_at=clock_timestamp() where id=c.id;
  insert into public.organization_evidence(workspace_id,organization_id,kind,source,reference,assurance,reviewed_at,expires_at,payload,submitted_by)
  values(p_workspace,c.organization_id,'domain_control','Authoritative DNS TXT observation','_cybergents.'||c.domain,'verified',clock_timestamp(),clock_timestamp()+interval '30 days',jsonb_build_object('challenge_id',c.id,'domain',c.domain),c.requested_by) returning id into v_id;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'organization.domain.verified','user',p_actor::text,'organization',c.organization_id::text,'DNS domain control challenge verified','verified');
  return jsonb_build_object('id',v_id,'assurance','verified');
end;
$$;
revoke all on function public.complete_organization_domain_challenge(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.complete_organization_domain_challenge(uuid,uuid,uuid,text) to service_role;

create or replace function public.save_organization(p_workspace uuid,p_id uuid,p_name text,p_domain text,p_assurance text,p_status text,p_expires_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_domain text:=nullif(lower(btrim(p_domain)),''); v_old public.organizations;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_assurance not in ('OV-0','OV-1','OV-2') or p_status not in ('unverified','verified','expired','revoked','under_review')
    or length(btrim(p_name)) not between 1 and 200 then raise exception 'invalid organization; OV-3 independent assurance is unavailable' using errcode='22023'; end if;
  if p_id is not null then
    select * into v_old from public.organizations where workspace_id=p_workspace and id=p_id for update;
    if not found then raise exception 'unknown organization' using errcode='P0002'; end if;
  end if;
  v_id:=coalesce(p_id,gen_random_uuid());
  if p_assurance<>'OV-0' then
    if p_status not in ('verified','expired','revoked') or p_expires_at is null or (p_status='verified' and p_expires_at<=clock_timestamp()) then raise exception 'assurance requires current expiration' using errcode='22023'; end if;
    if p_status='verified' and (v_old.domain is distinct from v_domain or not exists(
      select 1 from public.organization_evidence where organization_id=v_id and workspace_id=p_workspace
      and kind='domain_control' and assurance='verified' and revoked_at is null and expires_at>=p_expires_at
      and payload->>'domain'=v_domain)) then raise exception 'current domain-control evidence required' using errcode='P0001'; end if;
    if p_assurance='OV-2' and p_status='verified' and (
      select count(distinct kind) from public.organization_evidence where organization_id=v_id and workspace_id=p_workspace
      and kind in ('business_registration','representative_authority') and assurance='verified' and reviewed_by is not null
      and submitted_by is distinct from reviewed_by and revoked_at is null and expires_at>=p_expires_at)<2 then
      raise exception 'current independently reviewed business and representative evidence required' using errcode='P0001';
    end if;
  end if;
  insert into public.organizations(id,workspace_id,name,domain,assurance,status,expires_at,revoked_at)
  values(v_id,p_workspace,btrim(p_name),v_domain,p_assurance,p_status,p_expires_at,case when p_status='revoked' then clock_timestamp() end)
  on conflict(id) do update set name=excluded.name,domain=excluded.domain,assurance=excluded.assurance,status=excluded.status,
    expires_at=excluded.expires_at,revoked_at=excluded.revoked_at,reassessment_at=clock_timestamp();
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'organization.assurance','user',auth.uid()::text,'organization',v_id::text,'Organization assurance record updated',p_assurance);
  return jsonb_build_object('id',v_id,'assurance',p_assurance,'status',p_status);
end;
$$;

-- Export history is append-only; only monotonic revocation may change an existing signed package.
alter table public.passport_exports add column kid text,add column expires_at timestamptz,
  add column signature_algorithm text not null default 'HMAC-SHA256';
alter table public.passport_exports drop constraint passport_exports_workspace_id_agent_id_payload_hash_key;
alter table public.agents add constraint agents_workspace_id_id_key unique(workspace_id,id);
alter table public.passport_exports add constraint passport_exports_agent_same_tenant foreign key(workspace_id,agent_id) references public.agents(workspace_id,id);
create function app.protect_passport_export() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' or (to_jsonb(new)-'revoked_at') is distinct from (to_jsonb(old)-'revoked_at') or old.revoked_at is not null or new.revoked_at is null then
    raise exception 'signed passport exports are immutable; only first revocation is permitted' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger passport_exports_immutable before update or delete on public.passport_exports for each row execute function app.protect_passport_export();
grant select,insert,update on public.passport_exports to authenticated;
grant all on public.passport_exports to service_role;

grant select on public.discovery_events,public.security_findings,public.organizations,public.organization_evidence to authenticated;
grant all on public.discovery_events,public.security_findings,public.organizations,public.organization_evidence to service_role;

create function public.revoke_organization_evidence(p_workspace uuid,p_evidence uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.organization_evidence;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  update public.organization_evidence set revoked_at=clock_timestamp() where workspace_id=p_workspace and id=p_evidence and revoked_at is null returning * into v;
  if not found then raise exception 'active evidence not found' using errcode='P0002'; end if;
  update public.organizations set assurance='OV-0',status='under_review',reassessment_at=clock_timestamp() where id=v.organization_id and workspace_id=p_workspace;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'organization.evidence.revoked','user',auth.uid()::text,'organization',v.organization_id::text,'Organization evidence revoked; assurance invalidated','revoked');
  return jsonb_build_object('id',v.id,'revokedAt',v.revoked_at);
end;
$$;
revoke all on function public.revoke_organization_evidence(uuid,uuid) from public,anon;
grant execute on function public.revoke_organization_evidence(uuid,uuid) to authenticated;

create function public.review_security_finding(p_workspace uuid,p_finding uuid,p_status text,p_evidence text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.security_findings;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_status not in ('reviewing','resolved','accepted') or length(btrim(coalesce(p_evidence,''))) not between 8 and 1000 then raise exception 'review disposition and evidence reference required' using errcode='22023'; end if;
  update public.security_findings set status=p_status,resolved_at=case when p_status='resolved' then clock_timestamp() end,
    evidence=evidence||jsonb_build_object('remediation_reference',p_evidence,'reviewed_by',auth.uid(),'reviewed_at',clock_timestamp())
    where workspace_id=p_workspace and id=p_finding returning * into v;
  if not found then raise exception 'finding not found' using errcode='P0002'; end if;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'security.finding.reviewed','user',auth.uid()::text,'agent',v.agent_id::text,'Security finding reviewed with remediation reference',p_status);
  return jsonb_build_object('id',v.id,'status',v.status,'evidence',v.evidence);
end;
$$;
revoke all on function public.review_security_finding(uuid,uuid,text,text) from public,anon;
grant execute on function public.review_security_finding(uuid,uuid,text,text) to authenticated;

create function app.record_passport_history_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
  values(new.workspace_id,case when tg_op='INSERT' then 'passport.exported' else 'passport.revoked' end,
    'user',coalesce(auth.uid(),new.signed_by)::text,'agent',new.agent_id::text,
    case when tg_op='INSERT' then 'Security Passport export recorded' else 'Security Passport export revoked' end,
    case when tg_op='INSERT' then 'issued' else 'revoked' end,
    jsonb_build_object('export_id',new.id,'payload_hash',new.payload_hash,'kid',new.kid,'expires_at',new.expires_at));
  return new;
end;
$$;
create trigger passport_exports_history after insert or update on public.passport_exports for each row execute function app.record_passport_history_event();
