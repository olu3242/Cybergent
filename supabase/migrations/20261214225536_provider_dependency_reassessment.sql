-- GS21/W03: explicitly inventoried provider dependencies, scoped by tenant and
-- authorized intelligence source. A display name never creates shared trust.
alter table public.provider_security_evidence add column provider_ref text
  check(provider_ref is null or (length(provider_ref) between 8 and 200 and provider_ref ~ '^[A-Za-z0-9][A-Za-z0-9:._/-]+$'));
create index provider_dependency_lookup on public.provider_security_evidence(workspace_id,source_id,provider_ref,agent_id);
create or replace view app.current_provider_evidence as
 select distinct on(workspace_id,agent_id,source_id,coalesce(provider_ref,provider)) *
 from public.provider_security_evidence where not superseded
 order by workspace_id,agent_id,source_id,coalesce(provider_ref,provider),observed_at desc,id desc;

-- The membership row is itself attributed evidence explicitly submitted for an
-- agent. Sharing a human-readable provider name or another tenant is insufficient.
create view app.current_provider_dependencies as
 select d.agent_id dependent_agent_id,d.id dependency_evidence_id,d.expires_at dependency_expires_at,p.*
 from app.current_provider_evidence d join app.current_provider_evidence p
  on p.workspace_id=d.workspace_id and p.source_id=d.source_id and p.provider_ref=d.provider_ref
 where d.provider_ref is not null and d.expires_at>clock_timestamp()
 union all
 select p.agent_id,p.id,p.expires_at,p.* from app.current_provider_evidence p where p.provider_ref is null;
revoke all on app.current_provider_evidence,app.current_provider_dependencies from public,anon,authenticated;

do $$ declare d text;begin
 d:=pg_get_functiondef('app.reconcile_supply_chain(uuid,uuid)'::regprocedure);
 if strpos(d,'from app.current_provider_evidence p join public.security_intelligence_sources s')=0 then raise exception 'provider reconciliation marker missing';end if;
 d:=replace(d,'from app.current_provider_evidence p join public.security_intelligence_sources s','from app.current_provider_dependencies p join public.security_intelligence_sources s');
 d:=replace(d,'p.agent_id=p_agent','p.dependent_agent_id=p_agent');
 d:=replace(d,'''source_id'',p.source_id,''reference'',p.reference','''source_id'',p.source_id,''dependent_agent_id'',p.dependent_agent_id,''dependency_evidence_id'',p.dependency_evidence_id,''origin_agent_id'',p.agent_id,''provider_ref'',p.provider_ref,''reference'',p.reference');
 execute d;
 d:=pg_get_functiondef('app.supply_chain_evidence(uuid,uuid)'::regprocedure);
 d:=replace(d,'from app.current_provider_evidence where workspace_id=p_workspace and agent_id=p_agent','from app.current_provider_dependencies where workspace_id=p_workspace and dependent_agent_id=p_agent');
 d:=replace(d,'''provider'',provider,''severity'',severity','''provider'',provider,''provider_ref'',provider_ref,''dependency_evidence_id'',dependency_evidence_id,''origin_agent_id'',agent_id,''severity'',severity');
 execute d;
 d:=pg_get_functiondef('app.supply_chain_valid_until(uuid,uuid)'::regprocedure);
 d:=replace(d,'select expires_at from app.current_provider_evidence where workspace_id=p_workspace and agent_id=p_agent','select least(expires_at,dependency_expires_at) from app.current_provider_dependencies where workspace_id=p_workspace and dependent_agent_id=p_agent');
 execute d;
 d:=pg_get_functiondef('app.supply_chain_missing(uuid,uuid)'::regprocedure);
 d:=replace(d,'or (exists(select 1 from app.current_dependency_inventories',
  'or exists(select 1 from app.current_provider_dependencies p join public.security_intelligence_sources s on s.id=p.source_id and s.workspace_id=p.workspace_id where p.workspace_id=p_workspace and p.dependent_agent_id=p_agent and (p.expires_at<=clock_timestamp() or s.status<>''active'')) or (exists(select 1 from app.current_dependency_inventories');
 execute d;
end $$;

do $$ declare d text;begin
 d:=pg_get_functiondef('public.ingest_security_intelligence(uuid,uuid,uuid,text,text,timestamptz,timestamptz,text,jsonb)'::regprocedure);
 if strpos(d,'values(p_workspace,p_source,p_agent,receipt.id,p_payload->>''provider'',')=0 then raise exception 'provider ingestion marker missing';end if;
 d:=replace(d,'if p_kind<>''vulnerabilities'' then',
  'if p_kind=''provider_risk'' and p_payload ? ''providerRef'' and (coalesce(p_payload->>''providerRef'','''') !~ ''^[A-Za-z0-9][A-Za-z0-9:._/-]+$'' or length(p_payload->>''providerRef'') not between 8 and 200) then raise exception ''invalid explicit provider reference'' using errcode=''22023'';end if; if p_kind<>''vulnerabilities'' then');
 d:=replace(d,'provider,summary,severity,reference,observed_at,expires_at,superseded)',
  'provider,summary,severity,reference,observed_at,expires_at,superseded,provider_ref)');
 d:=replace(d,'and provider=p_payload->>''provider'' and observed_at>=p_observed)) returning id into v_id;',
  'and coalesce(provider_ref,provider)=coalesce(p_payload->>''providerRef'',p_payload->>''provider'') and observed_at>=p_observed),p_payload->>''providerRef'') returning id into v_id;');
 d:=replace(d,'perform app.reconcile_supply_chain(p_workspace,p_agent);'||chr(10)||' end if;',
  'perform app.reconcile_supply_chain(p_workspace,p_agent); for v in select distinct dependent_agent_id from app.current_provider_dependencies where workspace_id=p_workspace and source_id=p_source and provider_ref=p_payload->>''providerRef'' and dependent_agent_id<>p_agent order by dependent_agent_id loop perform app.reconcile_supply_chain(p_workspace,v.dependent_agent_id);end loop;'||chr(10)||' end if;');
 execute d;
end $$;
revoke all on function app.reconcile_supply_chain(uuid,uuid),app.supply_chain_evidence(uuid,uuid),app.supply_chain_valid_until(uuid,uuid),app.supply_chain_missing(uuid,uuid) from public,anon,authenticated;
