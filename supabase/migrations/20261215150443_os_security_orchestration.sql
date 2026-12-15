-- Three logical operating layers share the existing Workflow OS queue and authority model.
alter table public.workflow_runs add column parent_run_id uuid,add column depends_on_run_id uuid,
 add column correlation_id uuid,add column cause_kind text,add column cause_id text;
update public.workflow_runs set correlation_id=id;
alter table public.workflow_runs alter column correlation_id set default gen_random_uuid(),alter column correlation_id set not null,
 add foreign key(workspace_id,parent_run_id) references public.workflow_runs(workspace_id,id),
 add foreign key(workspace_id,depends_on_run_id) references public.workflow_runs(workspace_id,id),
 add check(parent_run_id is distinct from id),add check(depends_on_run_id is distinct from id);
create index workflow_parent_correlation on public.workflow_runs(workspace_id,correlation_id,parent_run_id);

-- Canonical domain events, not caller-supplied workflow JSON, attach original causation.
create function app.trace_security_source_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.subject_type='agent' and new.type in('agent.discovery','intelligence.ingested','admin.credential.revoked','admin.delegation.revoked') then
  update public.workflow_runs run set cause_kind='event',cause_id=new.id::text
   from public.agents agent where run.workspace_id=new.workspace_id and agent.workspace_id=new.workspace_id
   and agent.id::text=new.subject_id and run.definition_key='security_assessment' and run.status='running'
   and run.context->>'agent_id'=agent.id::text and run.context->>'revision'=agent.security_revision::text and run.cause_kind is null;
 end if;
 return new;
end $$;
revoke all on function app.trace_security_source_event() from public,anon,authenticated,service_role;
create trigger security_source_event_trace after insert on public.events for each row execute function app.trace_security_source_event();

create table public.security_advisory_policies(
 workspace_id uuid primary key references public.workspaces,enabled boolean not null,
 enabled_until timestamptz not null,authorized_by uuid not null references auth.users,
 authorized_at timestamptz not null default clock_timestamp(),revision bigint not null default 1
);
alter table public.security_advisory_policies enable row level security;
create policy advisory_policy_staff_read on public.security_advisory_policies for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.security_advisory_policies from public,anon,authenticated,service_role;
grant select on public.security_advisory_policies to authenticated;

create table app.security_advisory_dispatches(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 assessment_id uuid not null references public.security_assessments,source_agent_id uuid not null,
 security_revision bigint not null,material_digest text not null,specialist_id uuid not null,
 evidence_id bigint not null references public.evidence,policy_revision bigint not null,
 run_id uuid,disposition text not null,recorded_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,source_agent_id,material_digest,specialist_id,policy_revision),
 foreign key(workspace_id,source_agent_id) references public.agents(workspace_id,id),
 foreign key(workspace_id,specialist_id) references public.security_specialists(workspace_id,id),
 foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
alter table app.security_advisory_dispatches enable row level security;
revoke all on app.security_advisory_dispatches from public,anon,authenticated,service_role;
alter table public.specialist_analyses alter column requested_by drop not null;
alter table public.specialist_analyses add column request_origin text not null default 'manual'
 check(request_origin in('manual','automatic_security_event')),
 add check((request_origin='manual')=(requested_by is not null));
revoke insert on public.specialist_analyses from service_role;

create function public.configure_security_advisory(p_workspace uuid,p_enabled boolean,p_until timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.security_advisory_policies;m timestamptz;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');
 select to_timestamp(max((x->>'timestamp')::bigint)) into m from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) x where x->>'method' in('totp','phone','webauthn');
 if auth.jwt()->>'aal' is distinct from 'aal2' or m is null or m>clock_timestamp() or m<clock_timestamp()-interval '10 minutes' then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 if p_enabled is null or p_until is null or p_until<=clock_timestamp() or p_until>clock_timestamp()+interval '30 days' then raise exception 'advisory policy requires an expiry within30days' using errcode='22023';end if;
 insert into public.security_advisory_policies(workspace_id,enabled,enabled_until,authorized_by) values(p_workspace,p_enabled,p_until,auth.uid())
 on conflict(workspace_id) do update set enabled=excluded.enabled,enabled_until=excluded.enabled_until,authorized_by=auth.uid(),authorized_at=clock_timestamp(),revision=public.security_advisory_policies.revision+1 returning * into p;
 perform app.audit(p_workspace,'security.advisory_policy','workspace',p_workspace::text,'Automatic read-only specialist policy configured',to_jsonb(p)||jsonb_build_object('security_authority','none'));
 return to_jsonb(p);
end $$;
revoke all on function public.configure_security_advisory(uuid,boolean,timestamptz) from public,anon,service_role;
grant execute on function public.configure_security_advisory(uuid,boolean,timestamptz) to authenticated;

-- Manual and event-driven advisory jobs share one quota lock. A workspace row
-- lock taken after an assessment's agent lock would invert protected admission's
-- workspace -> agent ordering. This lock serializes quotas without that row lock.
do $$ declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.request_specialist_analysis(uuid,text,bigint[])'::regprocedure);
 marker:='perform id from public.workspaces where id=p_workspace for update;';
 if strpos(definition,marker)=0 then raise exception 'shared specialist quota lock extension marker missing';end if;
 definition:=replace(definition,marker,'perform pg_advisory_xact_lock(hashtextextended(''security-specialist-quota:''||p_workspace::text,0));');
 execute definition;
end $$;

create function app.route_security_assessment(p_assessment uuid,p_parent uuid) returns void
language plpgsql security definer set search_path='' as $$
declare a public.security_assessments;source public.agents;p public.security_advisory_policies;s public.security_specialists;
 parent public.workflow_runs;e bigint;digest text;dispatch uuid;child uuid;reason text;previous_disposition text;active_count int;daily_count int;
begin
 select * into a from public.security_assessments where id=p_assessment;
 select * into parent from public.workflow_runs where id=p_parent and workspace_id=a.workspace_id and definition_key='security_assessment' and status='completed' and context->>'agent_id'=a.agent_id::text;
 if a.id is null or parent.id is null then raise exception 'trusted completed assessment required' using errcode='42501';end if;
 update public.workflow_runs set cause_kind=coalesce(cause_kind,'security_revision'),cause_id=coalesce(cause_id,a.agent_id::text||':'||a.security_revision::text) where id=parent.id;
 -- Existing incident work is causally dependent on the deterministic assessment, never on AI.
 update public.workflow_runs child_run set parent_run_id=parent.id,depends_on_run_id=parent.id,correlation_id=parent.correlation_id,cause_kind='incident',cause_id=incident.id::text
 from public.incidents incident where child_run.workspace_id=a.workspace_id and child_run.definition_key='incident_containment'
  and child_run.subject_id=incident.id and incident.workspace_id=a.workspace_id and incident.agent_id=a.agent_id
  and child_run.parent_run_id is null and child_run.status='running';
 select * into source from public.agents where workspace_id=a.workspace_id and id=a.agent_id;
 if a.classification not in('high_risk','critical_risk') or source.status<>'active'
  or exists(select 1 from public.security_specialists where workspace_id=a.workspace_id and agent_id=a.agent_id) then return;end if;
 select * into p from public.security_advisory_policies where workspace_id=a.workspace_id for share;
 if not found then return;end if;
 perform pg_advisory_xact_lock(hashtextextended('security-specialist-quota:'||a.workspace_id::text,0));
 select evidence.id into e from public.evidence evidence where evidence.workspace_id=a.workspace_id and evidence.source='Deterministic assessment v1' and evidence.payload->>'assessment_id'=a.id::text order by evidence.id desc limit 1;
 if e is null then raise exception 'canonical assessment evidence unavailable';end if;
 select encode(sha256(convert_to(jsonb_build_object('classification',a.classification,'findings',a.findings,
  'source_findings',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'kind',f.kind,'severity',f.severity) order by f.id) from public.security_findings f where f.workspace_id=a.workspace_id and f.agent_id=a.agent_id and f.status in('open','reviewing')),'[]'::jsonb))::text,'UTF8')),'hex') into digest;
 select count(*)::int into daily_count from public.workflow_runs where workspace_id=a.workspace_id and definition_key='specialist_analysis' and started_at>clock_timestamp()-interval '1 day';
 select count(*)::int into active_count from public.workflow_runs where workspace_id=a.workspace_id and definition_key='specialist_analysis' and status='running';
 for s in select * from public.security_specialists where workspace_id=a.workspace_id order by code loop
  reason:=case when not p.enabled or p.enabled_until<=clock_timestamp() then 'policy_disabled_or_expired'
   when not exists(select 1 from public.memberships where workspace_id=a.workspace_id and user_id=p.authorized_by and role in('owner','security_admin')) then 'authorizer_unavailable'
   when s.status<>'active' or not('evidence.read'=any(s.allowed_tools)) or not exists(select 1 from public.agents where workspace_id=a.workspace_id and id=s.agent_id and status='active') then 'specialist_disabled'
   when active_count>=10 or daily_count>=100 then 'quota_blocked' else 'queued' end;
  insert into app.security_advisory_dispatches(workspace_id,assessment_id,source_agent_id,security_revision,material_digest,specialist_id,evidence_id,policy_revision,disposition)
  values(a.workspace_id,a.id,a.agent_id,a.security_revision,digest,s.id,e,p.revision,reason)
  on conflict(workspace_id,source_agent_id,material_digest,specialist_id,policy_revision) do nothing returning id into dispatch;
  -- A blocked, never-queued dispatch may recover under this same still-current
  -- policy. Its immutable blocked event remains evidence; completed/queued work
  -- is never reopened, and every guard/quota above is evaluated again first.
  if dispatch is null and reason='queued' then
   select prior.id,prior.disposition into dispatch,previous_disposition from app.security_advisory_dispatches prior
    where prior.workspace_id=a.workspace_id and prior.source_agent_id=a.agent_id and prior.material_digest=digest
     and prior.specialist_id=s.id and prior.policy_revision=p.revision and prior.run_id is null
     and prior.disposition in('policy_disabled_or_expired','authorizer_unavailable','specialist_disabled','quota_blocked') for update;
   if dispatch is not null then
    update app.security_advisory_dispatches set assessment_id=a.id,security_revision=a.security_revision,evidence_id=e,disposition='queued' where id=dispatch;
   end if;
  end if;
  if dispatch is null then continue;end if;
  if reason='queued' then
   child:=app.wf_start(a.workspace_id,'specialist_analysis','automatic_security_advisory',dispatch,s.code,
    jsonb_build_object('specialist_id',s.id,'revision',s.revision,'requested_by',null,'request_origin','automatic_security_event','dispatch_id',dispatch,'evidence_ids',jsonb_build_array(e)),
    jsonb_build_array(jsonb_build_object('key','analyze','due_at',clock_timestamp())));
   update app.security_advisory_dispatches set run_id=child where id=dispatch;
   update public.workflow_runs set parent_run_id=parent.id,depends_on_run_id=parent.id,correlation_id=parent.correlation_id,cause_kind='security_assessment',cause_id=a.id::text where id=child;
   active_count:=active_count+1;daily_count:=daily_count+1;
  end if;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
   values(a.workspace_id,'security.advisory.'||reason,'system','workflow:security_assessment','agent',a.agent_id::text,s.code||' automatic advisory routing: '||reason,reason,
    jsonb_build_object('assessment_id',a.id,'dispatch_id',dispatch,'run_id',child,'parent_run_id',parent.id,'correlation_id',parent.correlation_id,'specialist_id',s.id,'code',s.code,'security_authority','none','previous_disposition',previous_disposition));
  dispatch:=null;child:=null;previous_disposition:=null;
 end loop;
end $$;
revoke all on function app.route_security_assessment(uuid,uuid) from public,anon,authenticated,service_role;

-- Automatic attribution is authenticated by a private dispatch receipt, not caller-supplied JSON.
do $$ declare d text;marker text;begin
 d:=pg_get_functiondef('public.specialist_execution_context(uuid,uuid)'::regprocedure);
 marker:='if not exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=(r.context->>''requested_by'')::uuid and role in (''owner'',''security_admin'',''analyst'',''auditor'')) then raise exception ''requester no longer authorized'';end if;';
 if strpos(d,marker)=0 then raise exception 'specialist requester guard marker missing';end if;
 d:=replace(d,marker,$body$if r.context->>'request_origin'='automatic_security_event' then
  if not exists(select 1 from app.security_advisory_dispatches dispatch join public.security_advisory_policies policy on policy.workspace_id=dispatch.workspace_id
   join public.security_assessments assessment on assessment.id=dispatch.assessment_id and assessment.workspace_id=dispatch.workspace_id
   where dispatch.id=(r.context->>'dispatch_id')::uuid and dispatch.workspace_id=r.workspace_id and dispatch.run_id=r.id and dispatch.specialist_id=s.id
   and dispatch.disposition='queued' and policy.enabled and policy.enabled_until>clock_timestamp() and policy.revision=dispatch.policy_revision
   and exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=policy.authorized_by and role in('owner','security_admin'))
   and (r.context->'evidence_ids')=jsonb_build_array(dispatch.evidence_id)) then raise exception 'automatic advisory authority unavailable';end if;
 else
  if not exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=(r.context->>'requested_by')::uuid and role in('owner','security_admin','analyst','auditor')) then raise exception 'requester no longer authorized';end if;
 end if;
 if not exists(select 1 from public.agents where workspace_id=r.workspace_id and id=s.agent_id and status='active') then raise exception 'specialist identity unavailable';end if;$body$);
 execute d;
 d:=pg_get_functiondef('public.complete_specialist_analysis(uuid,uuid,jsonb)'::regprocedure);
 d:=replace(d,'evidence_ids,requested_by)','evidence_ids,requested_by,request_origin)');
 d:=replace(d,'v_ids,(r.context->>''requested_by'')::uuid)','v_ids,(r.context->>''requested_by'')::uuid,coalesce(r.context->>''request_origin'',''manual''))');
 execute d;
end $$;

-- Every authoritative SQL handler must roll back its effects if final lease completion fails.
do $$ declare fn text;d text;match text[];expression text;begin
 foreach fn in array array['wf_approval_remind(uuid,uuid)','wf_approval_escalate(uuid,uuid)','wf_approval_settle(uuid,uuid)',
  'wf_security_assess(uuid,uuid)','wf_incident_contain(uuid,uuid)','wf_emergency_postreview(uuid,uuid)',
  'wf_project_external_lifecycle(uuid,uuid)','wf_observation_freshness(uuid,uuid)',
  'complete_specialist_analysis(uuid,uuid,jsonb)','prepare_incident_fence(uuid,uuid)','record_incident_fence_ack(uuid,uuid,uuid,jsonb)'] loop
  d:=pg_get_functiondef(('public.'||fn)::regprocedure);
  d:=regexp_replace(d,'perform app\.wf_finish_step\(([^;]+)\);',E'if not app.wf_finish_step(\\1) then raise exception ''workflow lease expired before atomic completion'' using errcode=''40001'';end if;','g');
  if fn='wf_approval_settle(uuid,uuid)' then
   d:=replace(d,'return jsonb_build_object(''rescheduled'', req.expires_at);','return jsonb_build_object(''rescheduled'',true,''next_due_at'',req.expires_at);');
   d:=replace(d,'where id = s.id;','where id = s.id and lease=p_lease and lease_until>clock_timestamp(); if not found then raise exception ''workflow lease expired before reschedule'' using errcode=''40001'';end if;');
  end if;
  if fn not in('prepare_incident_fence(uuid,uuid)','record_incident_fence_ack(uuid,uuid,uuid,jsonb)') then
   for match in select regexp_matches(d,'return ([^;]+);','g') loop
    expression:=match[1];
    if strpos(expression,'''fenced''')=0 and strpos(expression,'''rescheduled''')=0 then
     d:=replace(d,'return '||expression||';','return ('||expression||')||jsonb_build_object(''completed'',true);');
    end if;
   end loop;
  end if;
  if fn='wf_security_assess(uuid,uuid)' then
   d:=replace(d,'return (jsonb_build_object(''assessment_id'',v_id,''classification'',v_class))',
    'perform app.route_security_assessment(v_id,r.id); return (jsonb_build_object(''assessment_id'',v_id,''classification'',v_class))');
   if strpos(d,'perform app.route_security_assessment(v_id,r.id)')=0 then raise exception 'assessment routing extension marker missing';end if;
  end if;
  execute d;
 end loop;
end $$;

-- Only actual domain dependencies are supported; no caller-programmable DAG or second queue.
do $$ declare d text;marker text;begin
 d:=pg_get_functiondef('public.claim_workflow_steps(integer)'::regprocedure);
 marker:='where s.status=''scheduled'' and s.due_at<=now_at and r.status=''running''';
 if strpos(d,marker)=0 then raise exception 'workflow dependency eligibility marker missing';end if;
 d:=replace(d,marker,marker||' and (r.depends_on_run_id is null or exists(select 1 from public.workflow_runs dependency where dependency.workspace_id=r.workspace_id and dependency.id=r.depends_on_run_id and dependency.status=''completed''))');
 execute d;
end $$;
