-- W03/W05: versioned evidence-based assessment and containment on the existing Workflow OS.
-- Identity, authority, posture and confidence remain distinct. Missing evidence is never safety.
alter table public.agents
  add column security_revision bigint not null default 1,
  add column posture_assessed_revision bigint,
  add column posture_classification text not null default 'insufficient_evidence'
    check (posture_classification in ('low_observed_risk','moderate_risk','high_risk','critical_risk','insufficient_evidence')),
  add column posture_confidence text not null default 'insufficient'
    check (posture_confidence in ('verified','reported','inferred','insufficient')),
  add column posture_assessed_at timestamptz,
  add column posture_valid_until timestamptz,
  add column posture_policy_version int;

create table public.security_assessments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  agent_id uuid not null references public.agents,
  engine_version int not null default 1,
  security_revision bigint not null,
  policy_version int,
  identity_assurance public.identity_status not null,
  authorization_status text not null check (authorization_status in ('delegated','not_delegated','revoked')),
  classification text not null check (classification in ('low_observed_risk','moderate_risk','high_risk','critical_risk','insufficient_evidence')),
  confidence text not null check (confidence in ('verified','reported','inferred','insufficient')),
  findings jsonb not null,
  evidence jsonb not null,
  assessed_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  unique (workspace_id, agent_id, security_revision),
  foreign key (workspace_id, agent_id) references public.agents(workspace_id,id)
);
create index assessments_agent_history on public.security_assessments (workspace_id, agent_id, assessed_at desc);
alter table public.security_assessments enable row level security;
create policy assessments_read on public.security_assessments for select to authenticated using (app.is_staff(workspace_id));
create trigger assessments_immutable before update or delete on public.security_assessments for each row execute function app.append_only();
revoke all on public.security_assessments from public, anon, authenticated;
grant select on public.security_assessments to authenticated;
grant select, insert on public.security_assessments to service_role;

create table public.security_response_policies (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  automatic_quarantine boolean not null default false,
  minimum_severity text not null default 'critical' check (minimum_severity in ('high','critical')),
  enabled_until timestamptz not null,
  authorized_by uuid not null references auth.users,
  authorized_at timestamptz not null default clock_timestamp(),
  revision bigint not null default 1
);
alter table public.security_response_policies enable row level security;
create policy response_policy_read on public.security_response_policies for select to authenticated using (app.is_staff(workspace_id));
revoke all on public.security_response_policies from public, anon, authenticated;
grant select on public.security_response_policies to authenticated;
grant all on public.security_response_policies to service_role;

create function public.configure_security_response(p_workspace uuid, p_enabled boolean, p_severity text, p_until timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.security_response_policies; m timestamptz;
begin
  perform app.require_role(p_workspace, '{owner,security_admin}');
  select to_timestamp(max((x->>'timestamp')::bigint)) into m from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) x
    where x->>'method' in ('totp','phone','webauthn');
  if auth.jwt()->>'aal' is distinct from 'aal2' or m is null or m > clock_timestamp() or m < clock_timestamp() - interval '10 minutes' then
    raise exception 'fresh multifactor authentication required' using errcode = '42501';
  end if;
  if p_enabled is null or p_severity not in ('high','critical') or p_until is null
    or p_until <= clock_timestamp() or p_until > clock_timestamp() + interval '30 days' then
    raise exception 'response policy requires a severity and expiry within 30 days' using errcode = '22023';
  end if;
  insert into public.security_response_policies (workspace_id,automatic_quarantine,minimum_severity,enabled_until,authorized_by)
    values (p_workspace,p_enabled,p_severity,p_until,auth.uid())
  on conflict (workspace_id) do update set automatic_quarantine=excluded.automatic_quarantine,
    minimum_severity=excluded.minimum_severity,enabled_until=excluded.enabled_until,authorized_by=auth.uid(),
    authorized_at=clock_timestamp(),revision=public.security_response_policies.revision+1 returning * into v;
  perform app.audit(p_workspace,'security.response_policy','workspace',p_workspace::text,'Security response policy updated',to_jsonb(v));
  -- Explicit renewed policy authorization reopens previously escalated local-containment steps.
  if p_enabled then
    update public.workflow_steps s set status='scheduled',due_at=clock_timestamp(),finished_at=null,output='{}',attempts=0
      from public.workflow_runs r join public.incidents i on i.id=r.subject_id and i.workspace_id=r.workspace_id
      where s.run_id=r.id and r.workspace_id=p_workspace and r.definition_key='incident_containment'
      and s.status='done' and s.output->>'escalated'='true' and i.status='open';
    update public.workflow_runs r set status='running',finished_at=null
      where r.workspace_id=p_workspace and r.definition_key='incident_containment'
      and exists(select 1 from public.workflow_steps s where s.run_id=r.id and s.status='scheduled');
  end if;
  return to_jsonb(v);
end $$;
revoke all on function public.configure_security_response(uuid,boolean,text,timestamptz) from public, anon;
grant execute on function public.configure_security_response(uuid,boolean,text,timestamptz) to authenticated;

insert into public.workflow_definitions (key,version,name,description,trigger,steps,status) values
 ('security_assessment',1,'Continuous security assessment','Assess current evidence; record independent identity, authority, posture and confidence.','Material evidence changes or scheduled expiry','{assess}','active');
update public.workflow_definitions set status='active',steps='{contain}',
 description='Apply explicitly authorized reversible local quarantine, revoke local credentials, verify admission block, and queue notices. Provider revocation remains independently unverified.'
 where key='incident_containment' and version=1;

-- Each security revision owns a distinct durable job, using the existing workflow leases/retries.
create table app.posture_jobs (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, agent_id uuid not null,
  revision bigint not null, unique (workspace_id,agent_id,revision)
);
revoke all on app.posture_jobs from public,anon,authenticated;

create function app.queue_security_assessment(p_workspace uuid,p_agent uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.agents; j uuid;
begin
  update public.agents set security_revision=security_revision+1,posture_valid_until=null
    where id=p_agent and workspace_id=p_workspace returning * into a;
  if a.id is null then return; end if;
  insert into app.posture_jobs(workspace_id,agent_id,revision) values(p_workspace,p_agent,a.security_revision) returning id into j;
  perform app.wf_start(p_workspace,'security_assessment','assessment',j,a.stable_id,
    jsonb_build_object('agent_id',p_agent,'revision',a.security_revision),
    jsonb_build_array(jsonb_build_object('key','assess','due_at',clock_timestamp())));
end $$;

create function app.invalidate_agent_security() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name='agents' then perform app.queue_security_assessment(new.workspace_id,new.id);
  elsif tg_op='DELETE' then perform app.queue_security_assessment(old.workspace_id,old.agent_id);
  else perform app.queue_security_assessment(new.workspace_id,new.agent_id); end if;
  return coalesce(new,old);
end $$;

create function public.request_security_assessment(p_workspace uuid,p_agent uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role(p_workspace,'{owner,security_admin}');
  perform id from public.agents where workspace_id=p_workspace and id=p_agent for share;
  if not found then raise exception 'agent not found' using errcode='P0002';end if;
  perform app.queue_security_assessment(p_workspace,p_agent);
  perform app.audit(p_workspace,'security.assessment.requested','agent',p_agent::text,'Security reassessment requested');
  return jsonb_build_object('status','queued');
end $$;
revoke all on function public.request_security_assessment(uuid,uuid) from public,anon;
grant execute on function public.request_security_assessment(uuid,uuid) to authenticated;
create trigger agents_security_insert after insert on public.agents for each row execute function app.invalidate_agent_security();
create trigger agents_security_change after update of status, runtime_binding, identity, operator_verified, organization_id, observed_permissions, observed_tools, discovery_confidence on public.agents
  for each row when (old.status is distinct from new.status or old.runtime_binding is distinct from new.runtime_binding
   or old.identity is distinct from new.identity or old.operator_verified is distinct from new.operator_verified
   or old.organization_id is distinct from new.organization_id or old.observed_permissions is distinct from new.observed_permissions
   or old.observed_tools is distinct from new.observed_tools or old.discovery_confidence is distinct from new.discovery_confidence)
  execute function app.invalidate_agent_security();
create trigger credentials_security_change after insert or update or delete on public.agent_credentials for each row execute function app.invalidate_agent_security();
create trigger delegations_security_change after insert or update or delete on public.delegations for each row execute function app.invalidate_agent_security();
create trigger findings_security_change after insert or update or delete on public.security_findings for each row execute function app.invalidate_agent_security();

create function app.invalidate_workspace_security() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  for a in select id from public.agents where workspace_id=new.workspace_id loop
    perform app.queue_security_assessment(new.workspace_id,a.id);
  end loop;
  return new;
end $$;
create trigger policies_security_change after update of status on public.policies for each row
  when (old.status is distinct from new.status) execute function app.invalidate_workspace_security();
create trigger organization_security_change after update on public.organizations for each row execute function app.invalidate_workspace_security();
create trigger organization_evidence_security_change after insert or update on public.organization_evidence for each row execute function app.invalidate_workspace_security();
create trigger connection_security_change after update of status,can_enforce on public.connections for each row
  when (old.status is distinct from new.status or old.can_enforce is distinct from new.can_enforce) execute function app.invalidate_workspace_security();

-- A denial is behavioral evidence; it invalidates posture even if no incident was opened by the gateway.
create function app.assess_denied_action() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.agent_id is not null and new.outcome='blocked' then perform app.queue_security_assessment(new.workspace_id,new.agent_id); end if;
  return new;
end $$;
create trigger actions_security_change after insert on public.action_requests for each row execute function app.assess_denied_action();

create function app.start_security_containment() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_run uuid;
begin
  if new.agent_id is not null then
    v_run:=app.wf_start(new.workspace_id,'incident_containment','incident',new.id,new.ref,
      jsonb_build_object('agent_id',new.agent_id),jsonb_build_array(jsonb_build_object('key','contain','due_at',clock_timestamp())));
    if tg_op='UPDATE' then
      update public.workflow_steps set status='scheduled',due_at=clock_timestamp(),finished_at=null,output='{}',attempts=0
        where run_id=v_run and step_key='contain' and status='done' and output->>'escalated'='true';
      update public.workflow_runs set status='running',finished_at=null where id=v_run
        and exists(select 1 from public.workflow_steps where run_id=v_run and status='scheduled');
    end if;
  end if;
  return new;
end $$;
create trigger incidents_start_containment after insert on public.incidents for each row execute function app.start_security_containment();
create trigger incidents_escalate_containment after update of severity on public.incidents for each row
  when(old.severity is distinct from new.severity and new.status='open') execute function app.start_security_containment();

create function public.wf_security_assess(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.workflow_steps; r public.workflow_runs; a public.agents; c public.connections; o public.organizations;
  v_class text:='low_observed_risk'; v_conf text:='reported'; v_authority text:='not_delegated';
  v_findings jsonb:='[]'; v_evidence jsonb; v_id uuid; v_incident uuid; v_policy int; v_blocked int;
  v_credential boolean; v_delegate boolean; v_missing boolean; v_high int; v_critical int; v_now timestamptz:=clock_timestamp();
begin
  s:=app.wf_leased(p_step,p_lease,'assess');
  if s.id is null then return jsonb_build_object('fenced',true); end if;
  select * into r from public.workflow_runs where id=s.run_id and definition_key='security_assessment';
  if r.id is null then raise exception 'wrong workflow definition'; end if;
  select * into a from public.agents where workspace_id=r.workspace_id and id=(r.context->>'agent_id')::uuid for update;
  if a.id is null or a.security_revision<>(r.context->>'revision')::bigint then
    perform app.wf_finish_step(s.id,p_lease,'skipped',jsonb_build_object('reason','superseded security revision'));
    return jsonb_build_object('superseded',true);
  end if;
  select * into c from public.connections where id=a.connection_id and workspace_id=a.workspace_id;
  select * into o from public.organizations where id=a.organization_id and workspace_id=a.workspace_id;
  select version into v_policy from public.policies where workspace_id=a.workspace_id and status='active';
  select exists(select 1 from public.agent_credentials where workspace_id=a.workspace_id and agent_id=a.id and revoked_at is null and expires_at>v_now) into v_credential;
  select exists(select 1 from public.delegations where workspace_id=a.workspace_id and agent_id=a.id and revoked_at is null and (expires_at is null or expires_at>v_now)) into v_delegate;
  if v_delegate then v_authority:='delegated'; elsif exists(select 1 from public.delegations where agent_id=a.id and workspace_id=a.workspace_id and revoked_at is not null) then v_authority:='revoked'; end if;
  select count(*) filter(where severity='high'),count(*) filter(where severity='critical') into v_high,v_critical
    from public.security_findings where agent_id=a.id and workspace_id=a.workspace_id and status in ('open','reviewing');
  select count(*) into v_blocked from public.action_requests where workspace_id=a.workspace_id and agent_id=a.id and outcome='blocked' and decided_at>v_now-interval '24 hours';
  v_missing:=a.last_observed_at is null or a.last_observed_at<v_now-interval '24 hours' or c.id is null or c.status<>'active';
  if v_missing then v_class:='insufficient_evidence';v_conf:='insufficient';v_findings:=v_findings||'"Missing or stale telemetry / disconnected coverage"'::jsonb; end if;
  if not v_credential then
    v_class:=case when exists(select 1 from public.agent_credentials where workspace_id=a.workspace_id and agent_id=a.id) then 'high_risk' else 'insufficient_evidence' end;
    v_findings:=v_findings||'"No current credential"'::jsonb;
  end if;
  if a.status<>'active' then v_class:='critical_risk';v_findings:=v_findings||'"Agent lifecycle blocks execution"'::jsonb; end if;
  if v_high>0 or v_blocked>=3 then v_class:=case when v_class='critical_risk' then v_class else 'high_risk' end;v_findings:=v_findings||jsonb_build_array('High-severity findings or repeated policy violations'); end if;
  if v_critical>0 or exists(select 1 from public.incidents where workspace_id=a.workspace_id and agent_id=a.id and severity='critical' and status<>'closed') then
    v_class:='critical_risk';v_findings:=v_findings||'"Critical finding or active critical incident"'::jsonb;
  end if;
  if a.last_observed_at<v_now-interval '7 days' and v_delegate then
    v_class:=case when v_class='critical_risk' then v_class else 'high_risk' end;
    v_findings:=v_findings||'"Dormant privileged agent"'::jsonb;
  end if;
  if o.id is not null and (o.status in ('revoked','expired') or o.revoked_at is not null or o.expires_at<=v_now) then
    v_class:=case when v_class='critical_risk' then v_class else 'high_risk' end;
    v_findings:=v_findings||'"Organizational evidence expired or revoked"'::jsonb;
  end if;
  -- Low observed risk describes bounded observations, never a certificate of safety.
  v_evidence:=jsonb_build_object('agent_id',a.id,'last_observed_at',a.last_observed_at,'connection_id',c.id,
    'connection_status',c.status,'enforcement_coverage',coalesce(c.can_enforce,false),'credential_current',v_credential,
    'active_delegation',v_delegate,'high_findings',v_high,'critical_findings',v_critical,'denials_24h',v_blocked,
    'organization_id',a.organization_id,'organization_status',o.status,'organization_assurance',o.assurance,
    'provider_intelligence','not connected','supply_chain_intelligence','not connected',
    'limitations',jsonb_build_array('Telemetry is source reported','No independent provider reputation or vulnerability feed is connected'));
  insert into public.security_assessments(workspace_id,agent_id,security_revision,policy_version,identity_assurance,authorization_status,classification,confidence,findings,evidence,expires_at)
    values(a.workspace_id,a.id,a.security_revision,v_policy,a.identity,v_authority,v_class,v_conf,v_findings,v_evidence,v_now+interval '15 minutes') returning id into v_id;
  update public.agents set posture_classification=v_class,posture_confidence=v_conf,posture_assessed_at=v_now,
    posture_valid_until=v_now+interval '15 minutes',posture_assessed_revision=a.security_revision,posture_policy_version=v_policy,
    posture=(case when v_class='low_observed_risk' then 'normal' when v_class='insufficient_evidence' then 'insufficient_evidence' else 'elevated' end)::public.agent_posture
    where id=a.id and workspace_id=a.workspace_id;
  insert into public.evidence(workspace_id,subject,source,assurance,payload)
    values(a.workspace_id,a.stable_id||' security assessment','Deterministic assessment v1','reported',
      jsonb_build_object('assessment_id',v_id,'classification',v_class,'revision',a.security_revision,'findings',v_findings,'evidence',v_evidence));
  if v_class in ('high_risk','critical_risk') and not exists(select 1 from public.incidents where workspace_id=a.workspace_id and agent_id=a.id and status<>'closed') then
    insert into public.incidents(workspace_id,title,severity,agent_id) values(a.workspace_id,a.name||' security posture requires response',
      case when v_class='critical_risk' then 'critical' else 'high' end,a.id) returning id into v_incident;
  elsif v_class in ('high_risk','critical_risk') then
    update public.incidents set severity=case when v_class='critical_risk' then 'critical' else 'high' end
      where workspace_id=a.workspace_id and agent_id=a.id and status='open' and severity<>'critical'
      and severity is distinct from case when v_class='critical_risk' then 'critical' else 'high' end;
  end if;
  perform app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('assessment_id',v_id,'classification',v_class,'incident_id',v_incident));
  return jsonb_build_object('assessment_id',v_id,'classification',v_class);
end $$;

create function public.wf_incident_contain(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.workflow_steps;r public.workflow_runs;i public.incidents;p public.security_response_policies;
 a public.agents;v_event bigint;v_out jsonb;
begin
  s:=app.wf_leased(p_step,p_lease,'contain');if s.id is null then return jsonb_build_object('fenced',true);end if;
  select * into r from public.workflow_runs where id=s.run_id and definition_key='incident_containment';
  if r.id is null then raise exception 'wrong workflow definition';end if;
  select * into i from public.incidents where id=r.subject_id and workspace_id=r.workspace_id for update;
  select * into p from public.security_response_policies where workspace_id=r.workspace_id for share;
  if i.id is null or i.status='closed' then
    v_out:=jsonb_build_object('skipped','incident missing or closed');
  elsif p.workspace_id is null or not p.automatic_quarantine or p.enabled_until<=clock_timestamp()
    or (p.minimum_severity='critical' and i.severity<>'critical') or i.severity not in ('high','critical') then
    v_out:=jsonb_build_object('escalated',true,'category','C','reason','No current policy authorizes reversible quarantine');
    v_event:=app.wf_event(r.workspace_id,'incident.authorization_required',r,i.ref||' requires authorized containment review','review_required',v_out);
    insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
      values(r.workspace_id,v_event,i.ref||' requires containment authorization','security_admin','contain-review:'||i.id) on conflict do nothing;
  else
    update public.agents set status='suspended' where id=i.agent_id and workspace_id=i.workspace_id and status='active';
    update public.agent_credentials set revoked_at=clock_timestamp() where agent_id=i.agent_id and workspace_id=i.workspace_id and revoked_at is null;
    select * into a from public.agents where id=i.agent_id and workspace_id=i.workspace_id;
    if a.id is null or a.status='active' or exists(select 1 from public.agent_credentials where agent_id=i.agent_id and workspace_id=i.workspace_id and revoked_at is null) then
      raise exception 'local containment verification failed';
    end if;
    update public.incidents set status='contained',local_block_at=coalesce(local_block_at,clock_timestamp()) where id=i.id;
    v_out:=jsonb_build_object('category','B','local_admission_blocked',true,'credentials_revoked',true,'policy_revision',p.revision,
      'provider_revocation','unverified','connector_acknowledgement','unverified','automatic_resume',false);
    v_event:=app.wf_event(r.workspace_id,'incident.contained',r,i.ref||' local quarantine verified','contained',v_out);
    insert into public.evidence(workspace_id,subject,source,assurance,incident_id,payload)
      values(r.workspace_id,i.ref||' local quarantine','Workflow: incident containment','verified',i.id,v_out);
    insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
      values(r.workspace_id,v_event,i.ref||' agent suspended and local credentials revoked','security_admin','contained:'||i.id) on conflict do nothing;
  end if;
  perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out;
end $$;

create function public.schedule_security_assessments(p_limit int default 50) returns int
language plpgsql security definer set search_path = '' as $$
declare a record;n int:=0;
begin
  update public.organizations set status='expired',assurance='OV-0'
    where status='verified' and expires_at<=clock_timestamp();
  for a in select id,workspace_id from public.agents where status<>'retired'
    and (posture_valid_until is null or posture_valid_until<=clock_timestamp())
    and not exists(select 1 from app.posture_jobs j join public.workflow_runs r on r.subject_id=j.id
      where j.agent_id=agents.id and j.revision=agents.security_revision and r.status='running')
    order by coalesce(posture_assessed_at,created_at),id limit greatest(1,least(coalesce(p_limit,50),100)) for update skip locked
  loop perform app.queue_security_assessment(a.workspace_id,a.id);n:=n+1;end loop;
  return n;
end $$;

-- Incident closure requires independent remediation/recovery evidence, not a status change alone.
create function app.require_incident_remediation() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status='closed' and old.status<>'closed' and not exists(
    select 1 from public.evidence where workspace_id=new.workspace_id and incident_id=new.id
    and assurance='verified' and payload->>'remediation_verified'='true' and payload->>'recovery_validated'='true') then
    raise exception 'incident closure requires verified remediation and recovery evidence' using errcode='P0001';
  end if;return new;
end $$;
create trigger incident_remediation_gate before update of status on public.incidents for each row execute function app.require_incident_remediation();

revoke all on function app.queue_security_assessment(uuid,uuid),app.invalidate_agent_security(),app.invalidate_workspace_security(),app.assess_denied_action(),
 app.start_security_containment(),app.require_incident_remediation() from public,anon,authenticated;
revoke all on function public.wf_security_assess(uuid,uuid),public.wf_incident_contain(uuid,uuid),public.schedule_security_assessments(int) from public,anon,authenticated;
grant execute on function public.wf_security_assess(uuid,uuid),public.wf_incident_contain(uuid,uuid),public.schedule_security_assessments(int) to service_role;
