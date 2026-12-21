-- W07: six persistent tenant-governed advisory identities on the existing Workflow OS.
-- They have no approval, execution, revocation or evidence deletion tools.
create table public.security_specialists (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 agent_id uuid not null, code text not null check(code in ('SENTINEL','VERITAS','GUARDIAN','TRACE','AUDITOR','ORACLE')),
 responsibilities text not null, status text not null default 'active' check(status in ('active','paused','retired')),
 allowed_tools text[] not null default '{evidence.read,assessment.read}' check(allowed_tools <@ array['evidence.read','assessment.read']::text[]),
 revision int not null default 1, created_at timestamptz not null default now(),
 unique(workspace_id,code),unique(workspace_id,id),foreign key(workspace_id,agent_id) references public.agents(workspace_id,id)
);
create table public.specialist_analyses (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 specialist_id uuid not null,run_id uuid not null unique references public.workflow_runs,
 mode text not null check(mode in ('ai_analysis','deterministic_fallback')),output jsonb not null,evidence_ids bigint[] not null,
 requested_by uuid not null references auth.users,recorded_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,specialist_id) references public.security_specialists(workspace_id,id),
 foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
alter table public.security_specialists enable row level security;
alter table public.specialist_analyses enable row level security;
create policy specialists_read on public.security_specialists for select to authenticated using(app.is_staff(workspace_id));
create policy specialist_analyses_read on public.specialist_analyses for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.security_specialists,public.specialist_analyses from public,anon,authenticated;
grant select on public.security_specialists,public.specialist_analyses to authenticated;
grant all on public.security_specialists to service_role;
grant select,insert on public.specialist_analyses to service_role;
create trigger specialist_analyses_immutable before update or delete on public.specialist_analyses for each row execute function app.append_only();
create index specialist_history on public.specialist_analyses(workspace_id,recorded_at desc);

insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('specialist_analysis',1,'Governed security specialist analysis','Bounded evidence-attributed advisory analysis. Deterministic fallback is the configured mode; no autonomous protected tools.','An authorized workspace reviewer requests evidence analysis','{analyze}','active');

create function app.install_security_specialists(p_workspace uuid) returns void language plpgsql security definer set search_path='' as $$
declare item record; a uuid;
begin
 for item in select * from (values
 ('SENTINEL','Threat monitoring and behavioral analysis'),('VERITAS','Identity evidence and security posture analysis'),
 ('GUARDIAN','Policy drafting and response recommendations'),('TRACE','Incident investigation and forensic summarization'),
 ('AUDITOR','Continuous cybersecurity assessment and audit preparation'),('ORACLE','Threat intelligence, supply-chain analysis and remediation recommendations')) t(code,responsibilities)
 loop
  if not exists(select 1 from public.security_specialists where workspace_id=p_workspace and code=item.code) then
   insert into public.agents(workspace_id,stable_id,name,origin,identity,posture,owner,operator_verified,runtime_binding)
    values(p_workspace,'CYBERGENTS-'||item.code,item.code,'internal','unverified','insufficient_evidence','Workspace security team',null,'cybergents-specialist-advisory-v1') returning id into a;
   insert into public.security_specialists(workspace_id,agent_id,code,responsibilities) values(p_workspace,a,item.code,item.responsibilities);
  end if;
 end loop;
end $$;
create function app.provision_security_specialists() returns trigger language plpgsql security definer set search_path='' as $$
begin perform app.install_security_specialists(new.id);return new;end $$;
create trigger workspaces_install_specialists after insert on public.workspaces for each row execute function app.provision_security_specialists();
do $$ declare w record;begin for w in select id from public.workspaces loop perform app.install_security_specialists(w.id);end loop;end $$;

create function public.manage_security_specialist(p_workspace uuid,p_specialist uuid,p_status text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.security_specialists;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');
 if p_status is null or p_status not in ('active','paused','retired') then raise exception 'invalid specialist state' using errcode='22023';end if;
 select * into s from public.security_specialists where id=p_specialist and workspace_id=p_workspace for update;
 if s.id is null then raise exception 'specialist not found' using errcode='P0002';end if;
 if s.status='retired' and p_status<>'retired' then raise exception 'retired identity cannot be reactivated' using errcode='P0001';end if;
 update public.security_specialists set status=p_status,revision=revision+1 where id=s.id returning * into s;
 update public.agents set status=case p_status when 'active' then 'active' when 'retired' then 'retired' else 'suspended' end where id=s.agent_id;
 perform app.audit(p_workspace,'specialist.lifecycle','specialist',s.id::text,s.code||' lifecycle updated',jsonb_build_object('status',p_status,'revision',s.revision));
 return to_jsonb(s);
end $$;

create function public.request_specialist_analysis(p_workspace uuid,p_code text,p_evidence_ids bigint[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.security_specialists;r uuid;v_subject uuid:=gen_random_uuid();
begin
 perform app.require_role(p_workspace,'{owner,security_admin,analyst,auditor}');
 perform id from public.workspaces where id=p_workspace for update;
 if p_evidence_ids is null or cardinality(p_evidence_ids) not between 1 and 50 or array_position(p_evidence_ids,null) is not null then raise exception 'select 1-50 evidence records' using errcode='22023';end if;
 if exists(select 1 from unnest(p_evidence_ids) selected(evidence_id) where not exists(select 1 from public.evidence e where e.id=selected.evidence_id and e.workspace_id=p_workspace)) then
  raise exception 'evidence unavailable in this workspace' using errcode='42501';end if;
 select * into s from public.security_specialists where workspace_id=p_workspace and code=p_code and status='active' for share;
 if s.id is null or not ('evidence.read'=any(s.allowed_tools)) then raise exception 'specialist unavailable or tool denied' using errcode='P0001';end if;
 if (select count(*) from public.workflow_runs where workspace_id=p_workspace and definition_key='specialist_analysis' and status='running')>=10
  or (select count(*) from public.workflow_runs where workspace_id=p_workspace and definition_key='specialist_analysis' and started_at>clock_timestamp()-interval '1 day')>=100 then
  raise exception 'specialist execution quota reached' using errcode='P0001';end if;
 r:=app.wf_start(p_workspace,'specialist_analysis','specialist_analysis',v_subject,s.code,
  jsonb_build_object('specialist_id',s.id,'revision',s.revision,'requested_by',auth.uid(),'evidence_ids',to_jsonb(p_evidence_ids)),
  jsonb_build_array(jsonb_build_object('key','analyze','due_at',clock_timestamp())));
 perform app.audit(p_workspace,'specialist.requested','specialist',s.id::text,s.code||' advisory analysis requested',jsonb_build_object('run_id',r,'evidence_count',cardinality(p_evidence_ids)));
 return jsonb_build_object('run_id',r,'status','queued','mode','deterministic_fallback');
end $$;

create function public.specialist_execution_context(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;r public.workflow_runs;s public.security_specialists;e jsonb;
begin
 step:=app.wf_leased(p_step,p_lease,'analyze');if step.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=step.run_id and definition_key='specialist_analysis';
 if r.id is null then raise exception 'wrong workflow definition';end if;
 select * into s from public.security_specialists where workspace_id=r.workspace_id and id=(r.context->>'specialist_id')::uuid for share;
 if s.status is distinct from 'active' or s.revision is distinct from (r.context->>'revision')::int or not ('evidence.read'=any(s.allowed_tools)) then raise exception 'specialist authorization changed';end if;
 if not exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=(r.context->>'requested_by')::uuid and role in ('owner','security_admin','analyst','auditor')) then raise exception 'requester no longer authorized';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'subject',left(subject,500),'source',left(source,200),'assurance',assurance,'payload',left(payload::text,4000)) order by id),'[]') into e
  from public.evidence where workspace_id=r.workspace_id and id in(select value::bigint from jsonb_array_elements_text(r.context->'evidence_ids'));
 return jsonb_build_object('specialist',s.code,'evidence',e);
end $$;

create function public.complete_specialist_analysis(p_step uuid,p_lease uuid,p_output jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;r public.workflow_runs;s public.security_specialists;v_id uuid;v_ids bigint[];item jsonb;k text;
begin
 step:=app.wf_leased(p_step,p_lease,'analyze');if step.id is null then return jsonb_build_object('fenced',true);end if;
 -- Recheck lifecycle, scope revision, requester membership and lease after any provider call.
 perform public.specialist_execution_context(p_step,p_lease);
 select * into r from public.workflow_runs where id=step.run_id;
 select * into s from public.security_specialists where workspace_id=r.workspace_id and id=(r.context->>'specialist_id')::uuid;
 v_ids:=array(select value::bigint from jsonb_array_elements_text(r.context->'evidence_ids'));
 if p_output->>'mode' not in ('ai_analysis','deterministic_fallback') or octet_length(p_output::text)>60000
  or length(p_output->'analysis'->>'summary') not between 1 and 4000
  or jsonb_typeof(p_output->'analysis'->'findings') is distinct from 'array' or jsonb_array_length(p_output->'analysis'->'findings')>20
  or jsonb_typeof(p_output->'analysis'->'recommendations') is distinct from 'array' or jsonb_array_length(p_output->'analysis'->'recommendations')>20 then raise exception 'invalid specialist output';end if;
 for k in select jsonb_object_keys(p_output->'analysis') loop
  if k not in ('summary','findings','recommendations') then raise exception 'unauthorized specialist output tool';end if;
 end loop;
 for item in select value from jsonb_array_elements((p_output->'analysis'->'findings')||(p_output->'analysis'->'recommendations')) loop
  if jsonb_typeof(item->'evidenceIds') is distinct from 'array' or jsonb_array_length(item->'evidenceIds')=0
   or exists(select 1 from jsonb_array_elements_text(item->'evidenceIds') x where not (x::bigint=any(v_ids))) then raise exception 'unsupported specialist evidence attribution';end if;
  for k in select jsonb_object_keys(item) loop if k not in ('observation','recommendation','category','evidenceIds') then raise exception 'unauthorized specialist output tool';end if;end loop;
 end loop;
 insert into public.specialist_analyses(workspace_id,specialist_id,run_id,mode,output,evidence_ids,requested_by)
 values(r.workspace_id,s.id,r.id,p_output->>'mode',p_output,v_ids,(r.context->>'requested_by')::uuid) returning id into v_id;
 insert into public.evidence(workspace_id,subject,source,assurance,payload)
 values(r.workspace_id,s.code||' advisory analysis','Governed security specialist','reported',
  jsonb_build_object('analysis_id',v_id,'specialist_id',s.id,'agent_id',s.agent_id,'mode',p_output->>'mode','evidence_ids',v_ids,
  'security_authority','none','model_output_rejected',p_output->>'fallbackReason'='invalid_output'));
 perform app.wf_finish_step(step.id,p_lease,'done',jsonb_build_object('analysis_id',v_id,'mode',p_output->>'mode'));
 return jsonb_build_object('analysis_id',v_id,'mode',p_output->>'mode');
end $$;
revoke all on function app.install_security_specialists(uuid),app.provision_security_specialists() from public,anon,authenticated;
revoke all on function public.manage_security_specialist(uuid,uuid,text),public.request_specialist_analysis(uuid,text,bigint[]) from public,anon;
grant execute on function public.manage_security_specialist(uuid,uuid,text),public.request_specialist_analysis(uuid,text,bigint[]) to authenticated;
revoke all on function public.specialist_execution_context(uuid,uuid),public.complete_specialist_analysis(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.specialist_execution_context(uuid,uuid),public.complete_specialist_analysis(uuid,uuid,jsonb) to service_role;
