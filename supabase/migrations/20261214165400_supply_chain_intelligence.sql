-- W03: authenticated, versioned inventory and source-attributed intelligence.
-- No provider reputation is inferred, and submitted inventory is not certification.
alter table public.security_findings drop constraint if exists security_findings_kind_check;
alter table public.security_findings add constraint security_findings_kind_check check(kind in (
 'shadow_ai','unmanaged_agent','dormant_privileged','excessive_permissions','stale_credential','missing_telemetry',
 'supply_chain_vulnerability','provider_risk','unauthorized_destination','behavioral_anomaly','repeated_violation'
));
create table public.security_intelligence_sources (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 name text not null check(length(name) between 1 and 200),reference text not null check(reference ~ '^https://' and length(reference)<=1000),
 allowed_kinds text[] not null check(cardinality(allowed_kinds)>0 and allowed_kinds <@ array['sbom','vulnerabilities','provider_risk']::text[]),
 status text not null default 'active' check(status in ('active','revoked')),revision integer not null default 1,
 created_by uuid not null references auth.users,created_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,id),unique(workspace_id,name)
);
create table public.security_intelligence_ingestions (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,source_id uuid not null,agent_id uuid,
 event_id text not null check(length(event_id) between 8 and 200),kind text not null check(kind in ('sbom','vulnerabilities','provider_risk')),
 observed_at timestamptz not null,expires_at timestamptz not null,payload_digest text not null check(payload_digest ~ '^[0-9a-f]{64}$'),normalized_digest text not null check(normalized_digest ~ '^[0-9a-f]{64}$'),
 submitted_by uuid not null references auth.users,received_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,source_id) references public.security_intelligence_sources(workspace_id,id),
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id),unique(workspace_id,id),unique(workspace_id,source_id,event_id)
);
create table public.agent_dependency_inventories (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,source_id uuid not null,agent_id uuid not null,
 ingestion_id uuid not null unique,format text not null,components jsonb not null,dependencies jsonb not null,limitations jsonb not null,
 observed_at timestamptz not null,expires_at timestamptz not null,superseded boolean not null default false,
 foreign key(workspace_id,ingestion_id) references public.security_intelligence_ingestions(workspace_id,id),
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id),foreign key(workspace_id,source_id) references public.security_intelligence_sources(workspace_id,id),unique(workspace_id,id)
);
create index dependency_inventory_history on public.agent_dependency_inventories(workspace_id,agent_id,observed_at desc);
create table public.security_vulnerability_evidence (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,source_id uuid not null,ingestion_id uuid not null,
 advisory_id text not null,title text not null,severity text not null check(severity in ('low','medium','high','critical')),
 reference text not null,affected jsonb not null,withdrawn boolean not null default false,observed_at timestamptz not null,expires_at timestamptz not null,superseded boolean not null default false,
 foreign key(workspace_id,ingestion_id) references public.security_intelligence_ingestions(workspace_id,id),
 foreign key(workspace_id,source_id) references public.security_intelligence_sources(workspace_id,id),unique(workspace_id,id),unique(ingestion_id,advisory_id)
);
create index vulnerability_evidence_current on public.security_vulnerability_evidence(workspace_id,source_id,advisory_id,observed_at desc);
create table public.provider_security_evidence (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,source_id uuid not null,agent_id uuid not null,
 ingestion_id uuid not null unique,provider text not null,summary text not null,severity text not null check(severity in ('low','medium','high','critical')),
 reference text not null,observed_at timestamptz not null,expires_at timestamptz not null,superseded boolean not null default false,
 foreign key(workspace_id,ingestion_id) references public.security_intelligence_ingestions(workspace_id,id),
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id),foreign key(workspace_id,source_id) references public.security_intelligence_sources(workspace_id,id),unique(workspace_id,id)
);
create index provider_evidence_current on public.provider_security_evidence(workspace_id,agent_id,source_id,provider,observed_at desc);

do $$ declare t text;begin
 foreach t in array array['security_intelligence_sources','security_intelligence_ingestions','agent_dependency_inventories','security_vulnerability_evidence','provider_security_evidence'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy tenant_read on public.%I for select to authenticated using(app.is_staff(workspace_id))',t);
  execute format('grant select on public.%I to authenticated,service_role',t);
 end loop;
 foreach t in array array['security_intelligence_ingestions','agent_dependency_inventories','security_vulnerability_evidence','provider_security_evidence'] loop
  execute format('create trigger immutable before update or delete on public.%I for each row execute function app.append_only()',t);
 end loop;
end $$;

create view app.current_dependency_inventories as
 select distinct on(workspace_id,agent_id,source_id) * from public.agent_dependency_inventories where not superseded order by workspace_id,agent_id,source_id,observed_at desc,id desc;
create view app.current_vulnerability_evidence as
 select distinct on(workspace_id,source_id,advisory_id) * from public.security_vulnerability_evidence where not superseded order by workspace_id,source_id,advisory_id,observed_at desc,id desc;
create view app.current_provider_evidence as
 select distinct on(workspace_id,agent_id,source_id,provider) * from public.provider_security_evidence where not superseded order by workspace_id,agent_id,source_id,provider,observed_at desc,id desc;
revoke all on app.current_dependency_inventories,app.current_vulnerability_evidence,app.current_provider_evidence from public,anon,authenticated;

create function app.supply_chain_matches(p_workspace uuid,p_agent uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(distinct jsonb_build_object('inventory_id',i.id,'advisory_evidence_id',v.id,'advisory_id',v.advisory_id,'severity',v.severity,
   'reference',v.reference,'source_id',v.source_id,'source_observed_at',v.observed_at,'expires_at',v.expires_at,'purl',component.item->>'purl','version',component.item->>'version','confidence','reported')),'[]'::jsonb)
 from app.current_dependency_inventories i join public.security_intelligence_sources si on si.id=i.source_id and si.workspace_id=i.workspace_id,
 jsonb_array_elements(i.components) component(item),app.current_vulnerability_evidence v join public.security_intelligence_sources sv on sv.id=v.source_id and sv.workspace_id=v.workspace_id,
 jsonb_array_elements(v.affected) affected(component)
 where i.workspace_id=p_workspace and i.agent_id=p_agent and v.workspace_id=p_workspace and not v.withdrawn
   and si.status='active' and sv.status='active' and i.expires_at>clock_timestamp() and v.expires_at>clock_timestamp()
   and component.item->>'purl'=affected.component->>'purl' and component.item->>'version'=affected.component->>'version'
$$;

create function app.supply_chain_missing(p_workspace uuid,p_agent uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from app.current_dependency_inventories i join public.security_intelligence_sources s on s.id=i.source_id and s.workspace_id=i.workspace_id
   where i.workspace_id=p_workspace and i.agent_id=p_agent and (i.expires_at<=clock_timestamp() or s.status<>'active'))
 or exists(select 1 from app.current_provider_evidence p join public.security_intelligence_sources s on s.id=p.source_id and s.workspace_id=p.workspace_id
   where p.workspace_id=p_workspace and p.agent_id=p_agent and (p.expires_at<=clock_timestamp() or s.status<>'active'))
 or (exists(select 1 from app.current_dependency_inventories where workspace_id=p_workspace and agent_id=p_agent)
   and exists(select 1 from app.current_vulnerability_evidence v join public.security_intelligence_sources s on s.id=v.source_id and s.workspace_id=v.workspace_id
    where v.workspace_id=p_workspace and (v.expires_at<=clock_timestamp() or s.status<>'active')))
$$;
create function app.supply_chain_valid_until(p_workspace uuid,p_agent uuid) returns timestamptz language sql stable security definer set search_path='' as $$
 select coalesce(min(expires_at),'infinity'::timestamptz) from (
  select expires_at from app.current_dependency_inventories where workspace_id=p_workspace and agent_id=p_agent and expires_at>clock_timestamp()
  union all select expires_at from app.current_provider_evidence where workspace_id=p_workspace and agent_id=p_agent and expires_at>clock_timestamp()
  union all select expires_at from app.current_vulnerability_evidence where workspace_id=p_workspace and expires_at>clock_timestamp()
 ) e
$$;
create function app.supply_chain_evidence(p_workspace uuid,p_agent uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('confidence','reported','missing_or_expired',app.supply_chain_missing(p_workspace,p_agent),
  'inventories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'source_id',source_id,'format',format,'observed_at',observed_at,'expires_at',expires_at,'component_count',jsonb_array_length(components),'limitations',limitations)) from app.current_dependency_inventories where workspace_id=p_workspace and agent_id=p_agent),'[]'::jsonb),
  'matched_vulnerabilities',app.supply_chain_matches(p_workspace,p_agent),
  'provider_observations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'source_id',source_id,'provider',provider,'severity',severity,'reference',reference,'observed_at',observed_at,'expires_at',expires_at)) from app.current_provider_evidence where workspace_id=p_workspace and agent_id=p_agent),'[]'::jsonb),
  'limitations',jsonb_build_array('No automatic external intelligence feed is asserted','Exact PURL and version matching only; absent inventory and version ranges remain visibility limitations','Source assertions are not independent provider reputation or certification'))
$$;

create function app.reconcile_supply_chain(p_workspace uuid,p_agent uuid) returns void language plpgsql security definer set search_path='' as $$
declare a public.agents; matches jsonb; severity text; providers jsonb;
begin
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent for update;
 if not found then return;end if;
 matches:=app.supply_chain_matches(p_workspace,p_agent);
 if jsonb_array_length(matches)>0 then
  severity:=case when exists(select 1 from jsonb_array_elements(matches) m where m->>'severity'='critical') then 'critical'
    when exists(select 1 from jsonb_array_elements(matches) m where m->>'severity'='high') then 'high'
    when exists(select 1 from jsonb_array_elements(matches) m where m->>'severity'='medium') then 'medium' else 'low' end;
  insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence)
   values(p_workspace,p_agent,a.stable_id,'supply_chain_vulnerability',severity,jsonb_build_object('matches',matches,'confidence','reported','remediation','Independent remediation verification required'))
   on conflict(workspace_id,stable_id,kind) do update set
    evidence=case when public.security_findings.status in ('open','reviewing') and array_position(array['low','medium','high','critical'],public.security_findings.severity)>array_position(array['low','medium','high','critical'],excluded.severity) then public.security_findings.evidence||jsonb_build_object('new_evidence',excluded.evidence) else excluded.evidence end,
    severity=case when public.security_findings.status in ('open','reviewing') and array_position(array['low','medium','high','critical'],public.security_findings.severity)>array_position(array['low','medium','high','critical'],excluded.severity) then public.security_findings.severity else excluded.severity end,
    last_seen_at=clock_timestamp(),status='open',resolved_at=null;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'provider',p.provider,'severity',p.severity,'source_id',p.source_id,'reference',p.reference,'observed_at',p.observed_at,'expires_at',p.expires_at)),'[]') into providers
  from app.current_provider_evidence p join public.security_intelligence_sources s on s.workspace_id=p.workspace_id and s.id=p.source_id
  where p.workspace_id=p_workspace and p.agent_id=p_agent and s.status='active' and p.expires_at>clock_timestamp() and p.severity in ('high','critical');
 if jsonb_array_length(providers)>0 then
  severity:=case when exists(select 1 from jsonb_array_elements(providers) p where p->>'severity'='critical') then 'critical' else 'high' end;
  insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values(p_workspace,p_agent,a.stable_id,'provider_risk',severity,jsonb_build_object('observations',providers,'confidence','reported','limitation','Source-attributed observation; no independent reputation claim'))
   on conflict(workspace_id,stable_id,kind) do update set
    evidence=case when public.security_findings.status in ('open','reviewing') and array_position(array['low','medium','high','critical'],public.security_findings.severity)>array_position(array['low','medium','high','critical'],excluded.severity) then public.security_findings.evidence||jsonb_build_object('new_evidence',excluded.evidence) else excluded.evidence end,
    severity=case when public.security_findings.status in ('open','reviewing') and array_position(array['low','medium','high','critical'],public.security_findings.severity)>array_position(array['low','medium','high','critical'],excluded.severity) then public.security_findings.severity else excluded.severity end,
    last_seen_at=clock_timestamp(),status='open',resolved_at=null;
 end if;
 -- New inventories never auto-close a previous vulnerability or provider finding.
 -- A fresh independent remediation review is required by the existing findings workflow.
 perform app.queue_security_assessment(p_workspace,p_agent);
end $$;

create function public.admin_security_intelligence_source(p_workspace uuid,p_id uuid,p_name text,p_reference text,p_kinds text[],p_status text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.security_intelligence_sources;a record;
begin
 perform app.require_role(p_workspace,array['owner','security_admin']::public.workspace_role[]);
 if p_status not in ('active','revoked') then raise exception 'invalid source status' using errcode='22023';end if;
 if p_id is null then
  insert into public.security_intelligence_sources(workspace_id,name,reference,allowed_kinds,status,created_by) values(p_workspace,p_name,p_reference,p_kinds,p_status,auth.uid()) returning * into s;
 else
  select * into s from public.security_intelligence_sources where workspace_id=p_workspace and id=p_id for update;
  if not found then raise exception 'source not found' using errcode='P0002';end if;
  if s.status='revoked' then raise exception 'source revocation is permanent' using errcode='P0001';end if;
  update public.security_intelligence_sources set name=p_name,reference=p_reference,allowed_kinds=p_kinds,status=p_status,revision=revision+1 where id=p_id returning * into s;
  for a in select id from public.agents where workspace_id=p_workspace loop perform app.queue_security_assessment(p_workspace,a.id);end loop;
 end if;
 perform app.audit(p_workspace,'intelligence.source.updated','intelligence_source',s.id::text,'Intelligence source configuration updated',jsonb_build_object('status',s.status,'revision',s.revision),true);
 return to_jsonb(s);
end $$;
revoke all on function public.admin_security_intelligence_source(uuid,uuid,text,text,text[],text) from public,anon,service_role;
grant execute on function public.admin_security_intelligence_source(uuid,uuid,text,text,text[],text) to authenticated;

create function public.ingest_security_intelligence(p_workspace uuid,p_agent uuid,p_source uuid,p_event text,p_kind text,p_observed timestamptz,p_expires timestamptz,p_digest text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare src public.security_intelligence_sources;receipt public.security_intelligence_ingestions;v record;item jsonb;v_id uuid;stale boolean:=false;
begin
 perform app.require_role(p_workspace,array['owner','security_admin']::public.workspace_role[]);
 select * into src from public.security_intelligence_sources where workspace_id=p_workspace and id=p_source for update;
 if not found or src.status<>'active' or not p_kind=any(src.allowed_kinds) then raise exception 'intelligence source unavailable or scope denied' using errcode='42501';end if;
 if p_observed is null or p_expires is null or p_expires<=p_observed or p_observed>clock_timestamp()+interval '5 minutes' or p_expires>clock_timestamp()+interval '30 days'
   or p_kind not in ('sbom','vulnerabilities','provider_risk') or p_payload is null or octet_length(convert_to(p_payload::text,'UTF8'))>262144 then raise exception 'invalid intelligence interval or size' using errcode='22023';end if;
 if p_kind<>'vulnerabilities' then
  perform id from public.agents where workspace_id=p_workspace and id=p_agent for update;
  if not found then raise exception 'agent not found' using errcode='P0002';end if;
 end if;
 insert into public.security_intelligence_ingestions(workspace_id,source_id,agent_id,event_id,kind,observed_at,expires_at,payload_digest,normalized_digest,submitted_by)
  values(p_workspace,p_source,p_agent,p_event,p_kind,p_observed,p_expires,p_digest,encode(sha256(convert_to(p_payload::text,'UTF8')),'hex'),auth.uid()) on conflict(workspace_id,source_id,event_id) do nothing returning * into receipt;
 if not found then
  select * into receipt from public.security_intelligence_ingestions where workspace_id=p_workspace and source_id=p_source and event_id=p_event;
  if receipt.payload_digest is distinct from p_digest or receipt.normalized_digest is distinct from encode(sha256(convert_to(p_payload::text,'UTF8')),'hex')
    or receipt.observed_at is distinct from p_observed or receipt.expires_at is distinct from p_expires or receipt.agent_id is distinct from p_agent or receipt.kind is distinct from p_kind then raise exception 'conflicting intelligence event' using errcode='23505';end if;
  return jsonb_build_object('replay',true,'ingestion_id',receipt.id);
 end if;
 if p_kind='sbom' then
  if coalesce(p_payload->>'format','') not in ('CycloneDX-1.5','CycloneDX-1.6','CycloneDX-1.7','SPDX-2.2','SPDX-2.3') or jsonb_typeof(p_payload->'components') is distinct from 'array'
    or jsonb_array_length(p_payload->'components') not between 1 and 500 or jsonb_typeof(p_payload->'dependencies') is distinct from 'array'
    or jsonb_array_length(p_payload->'dependencies')>2500 or jsonb_typeof(p_payload->'limitations') is distinct from 'array' or jsonb_array_length(p_payload->'limitations')>10 then raise exception 'invalid normalized inventory' using errcode='22023';end if;
  if exists(select 1 from jsonb_array_elements(p_payload->'components') c where jsonb_typeof(c) is distinct from 'object'
    or length(coalesce(c->>'ref','')) not between 1 and 300 or length(coalesce(c->>'name','')) not between 1 and 300
    or (c->>'version' is not null and c->>'version' !~ '^[A-Za-z0-9][A-Za-z0-9._+:-]{0,199}$')
    or (c->>'purl' is not null and (c->>'purl' !~ '^pkg:[a-z][a-z0-9.+-]*/[^[:space:]]+$' or length(c->>'purl')>1000))
    or exists(select 1 from jsonb_object_keys(c) k where k not in ('ref','name','version','purl')))
    or (select count(distinct c->>'ref') from jsonb_array_elements(p_payload->'components') c)<>jsonb_array_length(p_payload->'components') then raise exception 'invalid normalized component' using errcode='22023';end if;
  stale:=exists(select 1 from app.current_dependency_inventories where workspace_id=p_workspace and agent_id=p_agent and source_id=p_source and observed_at>=p_observed);
  insert into public.agent_dependency_inventories(workspace_id,source_id,agent_id,ingestion_id,format,components,dependencies,limitations,observed_at,expires_at,superseded)
   values(p_workspace,p_source,p_agent,receipt.id,p_payload->>'format',p_payload->'components',p_payload->'dependencies',p_payload->'limitations',p_observed,p_expires,stale) returning id into v_id;
  perform app.reconcile_supply_chain(p_workspace,p_agent);
 elsif p_kind='vulnerabilities' then
  if jsonb_typeof(p_payload->'advisories')<>'array' or jsonb_array_length(p_payload->'advisories') not between 1 and 100 then raise exception 'invalid advisory batch' using errcode='22023';end if;
  for item in select * from jsonb_array_elements(p_payload->'advisories') loop
   if length(coalesce(item->>'id','')) not between 1 and 300 or length(coalesce(item->>'title','')) not between 1 and 500 or coalesce(item->>'severity','') not in ('low','medium','high','critical') or coalesce(item->>'reference','') !~ '^https://'
    or jsonb_typeof(item->'affected') is distinct from 'array' or jsonb_array_length(item->'affected') not between 1 and 100 then raise exception 'invalid advisory evidence' using errcode='22023';end if;
   if exists(select 1 from jsonb_array_elements(item->'affected') a where jsonb_typeof(a) is distinct from 'object'
    or coalesce(a->>'purl','') !~ '^pkg:[a-z][a-z0-9.+-]*/[^[:space:]]+$' or length(a->>'purl')>1000
    or coalesce(a->>'version','') !~ '^[A-Za-z0-9][A-Za-z0-9._+:-]{0,199}$') then raise exception 'invalid exact advisory coordinates' using errcode='22023';end if;
   insert into public.security_vulnerability_evidence(workspace_id,source_id,ingestion_id,advisory_id,title,severity,reference,affected,withdrawn,observed_at,expires_at,superseded)
    values(p_workspace,p_source,receipt.id,item->>'id',item->>'title',item->>'severity',item->>'reference',item->'affected',coalesce((item->>'withdrawn')::boolean,false),p_observed,p_expires,
     exists(select 1 from app.current_vulnerability_evidence where workspace_id=p_workspace and source_id=p_source and advisory_id=item->>'id' and observed_at>=p_observed));
  end loop;
  for v in select distinct agent_id from app.current_dependency_inventories where workspace_id=p_workspace loop perform app.reconcile_supply_chain(p_workspace,v.agent_id);end loop;
 elsif p_kind='provider_risk' then
  if length(p_payload->>'provider') not between 1 and 200 or length(p_payload->>'summary') not between 1 and 500 or p_payload->>'severity' not in ('low','medium','high','critical') or p_payload->>'reference' !~ '^https://' then raise exception 'invalid provider observation' using errcode='22023';end if;
  insert into public.provider_security_evidence(workspace_id,source_id,agent_id,ingestion_id,provider,summary,severity,reference,observed_at,expires_at,superseded)
   values(p_workspace,p_source,p_agent,receipt.id,p_payload->>'provider',p_payload->>'summary',p_payload->>'severity',p_payload->>'reference',p_observed,p_expires,
    exists(select 1 from app.current_provider_evidence where workspace_id=p_workspace and agent_id=p_agent and source_id=p_source and provider=p_payload->>'provider' and observed_at>=p_observed)) returning id into v_id;
  perform app.reconcile_supply_chain(p_workspace,p_agent);
 end if;
 perform app.audit(p_workspace,'intelligence.ingested','agent',coalesce(p_agent::text,p_workspace::text),'Authenticated source evidence ingested',jsonb_build_object('source_id',p_source,'kind',p_kind,'ingestion_id',receipt.id,'payload_digest',p_digest,'confidence','reported'),true);
 return jsonb_build_object('replay',false,'ingestion_id',receipt.id,'record_id',v_id,'stale',stale,'confidence','reported');
end $$;
revoke all on function public.ingest_security_intelligence(uuid,uuid,uuid,text,text,timestamptz,timestamptz,text,jsonb) from public,anon,service_role;
grant execute on function public.ingest_security_intelligence(uuid,uuid,uuid,text,text,timestamptz,timestamptz,text,jsonb) to authenticated;

-- Extend the existing deterministic assessment, keeping one authoritative engine.
do $$ declare definition text;begin
 definition:=pg_get_functiondef('public.wf_security_assess(uuid,uuid)'::regprocedure);
 if strpos(definition,'''provider_intelligence'',''not connected'',''supply_chain_intelligence'',''not connected''')=0 then raise exception 'assessment extension marker missing';end if;
 definition:=replace(definition,'''provider_intelligence'',''not connected'',''supply_chain_intelligence'',''not connected''','''supply_chain_intelligence'',app.supply_chain_evidence(a.workspace_id,a.id)');
 definition:=replace(definition,'''No independent provider reputation or vulnerability feed is connected''','''Source-attributed intelligence is not independent provider reputation or certification''');
 definition:=replace(definition,'v_missing:=a.last_observed_at is null','v_missing:=app.supply_chain_missing(a.workspace_id,a.id) or a.last_observed_at is null');
 definition:=replace(definition,'Missing or stale telemetry / disconnected coverage','Missing or expired inventory/intelligence, stale telemetry or disconnected coverage');
 definition:=replace(definition,'v_now+interval ''15 minutes''','least(v_now+interval ''15 minutes'',app.supply_chain_valid_until(a.workspace_id,a.id))');
 execute definition;
end $$;
revoke all on function app.supply_chain_matches(uuid,uuid),app.supply_chain_missing(uuid,uuid),app.supply_chain_valid_until(uuid,uuid),app.supply_chain_evidence(uuid,uuid),app.reconcile_supply_chain(uuid,uuid) from public,anon,authenticated;
