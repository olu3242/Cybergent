-- B26–B30/B35: logical duties, governed collaboration and bounded provider
-- receipts extend the existing six identities and specialist_analysis queue.
-- No model output is policy, approval, execution authority or a release ACK.
alter table public.specialist_analyses add constraint specialist_analyses_ws_id_key unique(workspace_id,id);
create table public.workforce_responsibilities(
 workspace_id uuid not null references public.workspaces,code text not null,
 specialist_id uuid not null,purpose text not null,
 primary key(workspace_id,code),foreign key(workspace_id,specialist_id) references public.security_specialists(workspace_id,id),
 check(code in('ONBOARD','CONNECT','SCOUT','IDENTITY','RISK','POLICY','GATEKEEPER','TRUST','SENTINEL','RESPONDER','ASSURANCE','EVOLVE'))
);
create table public.workforce_controls(
 workspace_id uuid primary key references public.workspaces,revision int not null default 1,
 automatic_handoffs boolean not null default false,quarantine_invalid boolean not null default false,
 provider_enabled boolean not null default false,provider_id text not null default 'unconfigured',model_id text not null default 'unconfigured',
 max_tokens_per_call int not null default 4096 check(max_tokens_per_call between 1024 and 32768),
 max_cost_micros_per_call bigint not null default 0 check(max_cost_micros_per_call between 0 and 100000000),
 daily_token_budget bigint not null default 100000 check(daily_token_budget between 1024 and 10000000),
 daily_cost_budget_micros bigint not null default 0 check(daily_cost_budget_micros between 0 and 1000000000),
 timeout_ms int not null default 10000 check(timeout_ms between 100 and 10000),
 enabled_until timestamptz not null,authorized_by uuid not null references auth.users,authorized_at timestamptz not null default clock_timestamp(),
 check(provider_id~'^[A-Za-z0-9_.:-]{1,100}$' and model_id~'^[A-Za-z0-9_.:-]{1,100}$'),
 check(max_tokens_per_call<=daily_token_budget and max_cost_micros_per_call<=daily_cost_budget_micros)
);
-- Task identity/input/lineage only. Execution state is always the existing
-- workflow_runs/workflow_steps state, never a second queue or state machine.
create table public.workforce_tasks(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 run_id uuid not null unique,specialist_id uuid not null,responsibility text not null,
 parent_task_id uuid,depth int not null default 0 check(depth between 0 and 3),
 origin text not null check(origin in('manual','automatic_security_event','automatic_workforce_handoff')),
 evidence_ids bigint[] not null,requested_by uuid references auth.users,
 idempotency_key text not null,request_digest text not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,id),unique(workspace_id,idempotency_key),
 foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id),
 foreign key(workspace_id,specialist_id) references public.security_specialists(workspace_id,id),
 foreign key(workspace_id,responsibility) references public.workforce_responsibilities(workspace_id,code),
 foreign key(workspace_id,parent_task_id) references public.workforce_tasks(workspace_id,id),
 check(parent_task_id is distinct from id),check(cardinality(evidence_ids) between 1 and 50)
);
create table public.workforce_health(
 workspace_id uuid not null,specialist_id uuid not null,consecutive_invalid int not null default 0,
 quarantined boolean not null default false,last_failure text,last_analysis_at timestamptz,revision int not null default 1,
 primary key(workspace_id,specialist_id),foreign key(workspace_id,specialist_id) references public.security_specialists(workspace_id,id),
 check(last_failure is null or last_failure in('invalid_output','suspicious_output'))
);
create table public.workforce_feedback(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,analysis_id uuid not null,
 version int not null,assessment text not null check(assessment in('supported','needs_review','unsupported')),
 comment text not null check(length(comment) between 1 and 1000),analysis_digest text not null,
 reviewed_by uuid not null references auth.users,recorded_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,analysis_id,version),foreign key(workspace_id,analysis_id) references public.specialist_analyses(workspace_id,id)
);
create table public.workforce_policy_proposals(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,analysis_id uuid not null unique,
 source_policy_id uuid,source_policy_version int,proposal jsonb not null,proposal_digest text not null,
 status text not null default 'proposed' check(status in('proposed','reviewed','rejected','superseded')),
 reviewed_by uuid references auth.users,reviewed_at timestamptz,review_reason text,
 created_at timestamptz not null default clock_timestamp(),unique(workspace_id,id),
 foreign key(workspace_id,analysis_id) references public.specialist_analyses(workspace_id,id),
 foreign key(workspace_id,source_policy_id) references public.policies(workspace_id,id)
);
create table app.workforce_provider_health(
 workspace_id uuid primary key references public.workspaces,consecutive_failures int not null default 0,
 open_until timestamptz,probe_call_id uuid,updated_at timestamptz not null default clock_timestamp()
);
create table app.workforce_provider_calls(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,run_id uuid not null unique,
 step_id uuid not null references public.workflow_steps,lease_hash text not null,
 provider_id text not null,model_id text not null,adapter_version text not null,
 transport text not null check(transport in('controlled_fixture','provider_transport')),policy_revision int not null,
 max_tokens int not null,max_cost_micros bigint not null,
 status text not null default 'reserved' check(status in('reserved','accepted','rejected','uncertain','not_dispatched','reconciled')),
 usage jsonb,analysis_digest text,recorded_at timestamptz not null default clock_timestamp(),finished_at timestamptz,
 reconciled_by uuid references auth.users,reconciliation_reason text,
 foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
create table app.workforce_handoffs(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,parent_analysis_id uuid not null unique,
 parent_task_id uuid not null,target_task_id uuid,target_specialist_id uuid not null,
 controls_revision int not null,advisory_revision bigint not null,evidence_ids bigint[] not null,
 disposition text not null default 'pending' check(disposition in('pending','queued','blocked')),blocked_reason text,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,parent_task_id) references public.workforce_tasks(workspace_id,id),
 foreign key(workspace_id,target_task_id) references public.workforce_tasks(workspace_id,id),
 foreign key(workspace_id,target_specialist_id) references public.security_specialists(workspace_id,id),
 foreign key(workspace_id,parent_analysis_id) references public.specialist_analyses(workspace_id,id)
);

-- The existing analyses are already immutable, scoped evidence. This composite
-- key supports tenant-bound joins without another copy of analysis state.
alter table public.specialist_analyses drop constraint specialist_analyses_request_origin_check;
alter table public.specialist_analyses add check(request_origin in('manual','automatic_security_event','automatic_workforce_handoff'));

do $$ declare relation text;begin
 foreach relation in array array['workforce_responsibilities','workforce_controls','workforce_tasks','workforce_health','workforce_feedback','workforce_policy_proposals'] loop
  execute format('alter table public.%I enable row level security',relation);
  execute format('create policy workforce_staff_read on public.%I for select to authenticated using(app.is_staff(workspace_id))',relation);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',relation);
  execute format('grant select on public.%I to authenticated',relation);
 end loop;
 foreach relation in array array['workforce_provider_health','workforce_provider_calls','workforce_handoffs'] loop
  execute format('alter table app.%I enable row level security',relation);
  execute format('revoke all on app.%I from public,anon,authenticated,service_role',relation);
 end loop;
end $$;
create trigger workforce_feedback_immutable before update or delete on public.workforce_feedback for each row execute function app.append_only();
create trigger workforce_handoffs_immutable before delete on app.workforce_handoffs for each row execute function app.append_only();
create index workforce_tasks_recent on public.workforce_tasks(workspace_id,created_at desc);
create index workforce_provider_budget on app.workforce_provider_calls(workspace_id,recorded_at,status);

create function app.assign_workforce_responsibilities() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.workforce_responsibilities(workspace_id,code,specialist_id,purpose)
 select new.workspace_id,item.code,new.id,item.purpose from(values
  ('ONBOARD','AUDITOR','Review onboarding evidence and missing setup prerequisites'),
  ('CONNECT','TRACE','Investigate scoped connector diagnostics and installation evidence'),
  ('SCOUT','SENTINEL','Review discovery coverage and unexplained observations'),
  ('IDENTITY','VERITAS','Assess source-attributed identity assertions without granting trust'),
  ('RISK','ORACLE','Review material risk, supply-chain and posture evidence'),
  ('POLICY','GUARDIAN','Prepare review-only policy-change recommendations'),
  ('GATEKEEPER','GUARDIAN','Explain deterministic admission decisions; never issue authority'),
  ('TRUST','VERITAS','Review issuer and delegated evidence without widening scope'),
  ('SENTINEL','SENTINEL','Monitor attributed threats and behavioral evidence'),
  ('RESPONDER','TRACE','Investigate incidents and containment receipts; recommend a governed response'),
  ('ASSURANCE','AUDITOR','Review audit coverage and attributable control evidence'),
  ('EVOLVE','ORACLE','Collect versioned feedback and improvement recommendations')) item(code,specialist,purpose)
 where item.specialist=new.code on conflict do nothing;
 return new;
end $$;
create trigger workforce_responsibilities_install after insert on public.security_specialists for each row execute function app.assign_workforce_responsibilities();
-- Reuse the trigger's exact mapping for pre-existing identities.
create trigger workforce_responsibilities_backfill after update of responsibilities on public.security_specialists for each row execute function app.assign_workforce_responsibilities();
update public.security_specialists set responsibilities=responsibilities;
drop trigger workforce_responsibilities_backfill on public.security_specialists;

create function public.configure_workforce_controls(p_workspace uuid,p_settings jsonb,p_until timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.workforce_controls;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform app.require_governance_metadata(p_settings);
 if p_until is null or p_until<=clock_timestamp() or p_until>clock_timestamp()+interval '30 days'
  or jsonb_typeof(p_settings) is distinct from 'object'
  or exists(select 1 from jsonb_object_keys(p_settings) key where key not in('automatic_handoffs','quarantine_invalid','provider_enabled','provider_id','model_id','max_tokens_per_call','max_cost_micros_per_call','daily_token_budget','daily_cost_budget_micros','timeout_ms')) then
  raise exception 'bounded workforce settings and expiry within30days required' using errcode='22023';end if;
 insert into public.workforce_controls(workspace_id,automatic_handoffs,quarantine_invalid,provider_enabled,provider_id,model_id,
  max_tokens_per_call,max_cost_micros_per_call,daily_token_budget,daily_cost_budget_micros,timeout_ms,enabled_until,authorized_by)
 values(p_workspace,coalesce((p_settings->>'automatic_handoffs')::boolean,false),coalesce((p_settings->>'quarantine_invalid')::boolean,false),
  coalesce((p_settings->>'provider_enabled')::boolean,false),coalesce(p_settings->>'provider_id','unconfigured'),coalesce(p_settings->>'model_id','unconfigured'),
  coalesce((p_settings->>'max_tokens_per_call')::int,4096),coalesce((p_settings->>'max_cost_micros_per_call')::bigint,0),
  coalesce((p_settings->>'daily_token_budget')::bigint,100000),coalesce((p_settings->>'daily_cost_budget_micros')::bigint,0),
  coalesce((p_settings->>'timeout_ms')::int,10000),p_until,auth.uid())
 on conflict(workspace_id) do update set automatic_handoffs=excluded.automatic_handoffs,quarantine_invalid=excluded.quarantine_invalid,
  provider_enabled=excluded.provider_enabled,provider_id=excluded.provider_id,model_id=excluded.model_id,max_tokens_per_call=excluded.max_tokens_per_call,
  max_cost_micros_per_call=excluded.max_cost_micros_per_call,daily_token_budget=excluded.daily_token_budget,daily_cost_budget_micros=excluded.daily_cost_budget_micros,
  timeout_ms=excluded.timeout_ms,enabled_until=excluded.enabled_until,authorized_by=auth.uid(),authorized_at=clock_timestamp(),revision=public.workforce_controls.revision+1 returning * into c;
 perform app.audit(p_workspace,'workforce.controls','workspace',p_workspace::text,'Expiring workforce controls reviewed',to_jsonb(c)||jsonb_build_object('live_provider','not_activated','security_authority','none'));
 return to_jsonb(c)||jsonb_build_object('live_provider','unverified','adapter','must be explicitly injected server-side; no key or provider activation is implied');
end $$;

create function public.reserve_workforce_provider_call(p_step uuid,p_lease uuid,p_provider text,p_model text,p_adapter_version text,p_transport text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;r public.workflow_runs;c public.workforce_controls;health app.workforce_provider_health;
 call app.workforce_provider_calls;tokens bigint;cost bigint;
begin
 step:=app.wf_leased(p_step,p_lease,'analyze');if step.id is null then return jsonb_build_object('dispatch',false,'reason','lease_fenced');end if;
 perform public.specialist_execution_context(p_step,p_lease);
 select * into r from public.workflow_runs where id=step.run_id;
 select * into c from public.workforce_controls where workspace_id=r.workspace_id for share;
 if not found or not c.provider_enabled or c.enabled_until<=clock_timestamp() or c.provider_id<>p_provider or c.model_id<>p_model
  or not exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=c.authorized_by and role in('owner','security_admin')) then
  return jsonb_build_object('dispatch',false,'reason','provider_policy_unavailable');end if;
 if p_adapter_version!~'^[A-Za-z0-9_.:-]{1,100}$' or p_transport not in('controlled_fixture','provider_transport') then raise exception 'reviewed adapter identity required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('workforce-provider-budget:'||r.workspace_id::text,0));
 select * into call from app.workforce_provider_calls where run_id=r.id;
 if found then return jsonb_build_object('dispatch',false,'call_id',call.id,'reason','existing_call_requires_reconciliation','status',call.status);end if;
 insert into app.workforce_provider_health(workspace_id) values(r.workspace_id) on conflict do nothing;
 select * into health from app.workforce_provider_health where workspace_id=r.workspace_id for update;
 if health.open_until>clock_timestamp() or(health.consecutive_failures>=3 and health.probe_call_id is not null) then
  return jsonb_build_object('dispatch',false,'reason','circuit_open');end if;
 -- Uncertain/reserved calls remain charged across calendar and policy revisions.
 select coalesce(sum(case when status in('reserved','uncertain') then max_tokens else (usage->>'input_tokens')::bigint+(usage->>'output_tokens')::bigint end),0),
  coalesce(sum(case when status in('reserved','uncertain') then max_cost_micros else (usage->>'cost_micros')::bigint end),0)
 into tokens,cost from app.workforce_provider_calls where workspace_id=r.workspace_id
  and(status in('reserved','uncertain') or recorded_at>=date_trunc('day',clock_timestamp()));
 if tokens+c.max_tokens_per_call>c.daily_token_budget or cost+c.max_cost_micros_per_call>c.daily_cost_budget_micros then
  return jsonb_build_object('dispatch',false,'reason','provider_budget_exhausted');end if;
 insert into app.workforce_provider_calls(workspace_id,run_id,step_id,lease_hash,provider_id,model_id,adapter_version,transport,policy_revision,max_tokens,max_cost_micros)
 values(r.workspace_id,r.id,step.id,encode(sha256(convert_to(p_lease::text,'UTF8')),'hex'),p_provider,p_model,p_adapter_version,p_transport,c.revision,c.max_tokens_per_call,c.max_cost_micros_per_call) returning * into call;
 if health.consecutive_failures>=3 then update app.workforce_provider_health set probe_call_id=call.id where workspace_id=r.workspace_id;end if;
 return jsonb_build_object('dispatch',true,'call_id',call.id,'max_tokens',call.max_tokens,'max_cost_micros',call.max_cost_micros,'timeout_ms',c.timeout_ms);
end $$;

create function public.record_workforce_provider_result(p_step uuid,p_lease uuid,p_call uuid,p_result text,p_usage jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;call app.workforce_provider_calls;failure boolean;
begin
 step:=app.wf_leased(p_step,p_lease,'analyze');if step.id is null then return jsonb_build_object('recorded',false,'fenced',true);end if;
 select * into call from app.workforce_provider_calls where id=p_call and run_id=step.run_id and step_id=step.id and lease_hash=encode(sha256(convert_to(p_lease::text,'UTF8')),'hex') for update;
 if call.id is null then raise exception 'provider call is not bound to this lease' using errcode='42501';end if;
 if call.status<>'reserved' then return jsonb_build_object('recorded',true,'status',call.status);end if;
 if p_result is null or p_result not in('accepted','rejected','uncertain','not_dispatched') then raise exception 'invalid provider disposition' using errcode='22023';end if;
 if p_result<>'uncertain' then
  perform app.require_governance_metadata(p_usage);
  if jsonb_typeof(p_usage) is distinct from 'object' or not(p_usage ?& array['input_tokens','output_tokens','cost_micros','request_id'])
   or exists(select 1 from jsonb_object_keys(p_usage) key where key not in('input_tokens','output_tokens','cost_micros','request_id','analysis'))
   or coalesce(p_usage->>'input_tokens','')!~'^[0-9]{1,8}$' or coalesce(p_usage->>'output_tokens','')!~'^[0-9]{1,8}$'
   or coalesce(p_usage->>'cost_micros','')!~'^[0-9]{1,10}$' or coalesce(p_usage->>'request_id','')!~'^[A-Za-z0-9_.:-]{1,200}$'
   or (p_usage->>'input_tokens')::bigint+(p_usage->>'output_tokens')::bigint>call.max_tokens
   or (p_usage->>'cost_micros')::bigint>call.max_cost_micros then raise exception 'bounded reported provider usage required' using errcode='22023';end if;
  if p_result='not_dispatched' and((p_usage->>'input_tokens')::bigint+(p_usage->>'output_tokens')::bigint+(p_usage->>'cost_micros')::bigint)<>0 then raise exception 'undispatched call cannot claim usage' using errcode='22023';end if;
  if p_result in('accepted','rejected') and(jsonb_typeof(p_usage->'analysis') is distinct from 'object' or octet_length((p_usage->'analysis')::text)>50000) then raise exception 'exact bounded interpreted result required' using errcode='22023';end if;
 end if;
 update app.workforce_provider_calls set status=p_result,usage=case when p_result='uncertain' then null else p_usage-'analysis' end,
  analysis_digest=case when p_usage?'analysis' then encode(sha256(convert_to((p_usage->'analysis')::text,'UTF8')),'hex') end,finished_at=clock_timestamp() where id=call.id;
 failure:=p_result in('rejected','uncertain');
 update app.workforce_provider_health set consecutive_failures=case when failure then consecutive_failures+1 when p_result='accepted' then 0 else consecutive_failures end,
  open_until=case when failure and consecutive_failures+1>=3 then clock_timestamp()+interval '5 minutes' when p_result='accepted' then null else open_until end,
  probe_call_id=null,updated_at=clock_timestamp() where workspace_id=call.workspace_id;
 insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
 values(call.workspace_id,'workforce.provider_result','system','workflow:specialist_analysis','workflow',call.run_id::text,'Bounded provider invocation recorded',p_result,
  jsonb_build_object('call_id',call.id,'provider_id',call.provider_id,'model_id',call.model_id,'transport',call.transport,'usage_assurance','provider_reported','budget_held',p_result='uncertain','security_authority','none'));
 return jsonb_build_object('recorded',true,'status',p_result);
end $$;

create function public.reconcile_workforce_provider_call(p_workspace uuid,p_call uuid,p_usage jsonb,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare call app.workforce_provider_calls;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform app.require_governance_metadata(p_usage);perform app.require_governance_metadata(to_jsonb(p_reason));
 if length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'attributable reconciliation reason required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('workforce-provider-budget:'||p_workspace::text,0));
 select * into call from app.workforce_provider_calls where workspace_id=p_workspace and id=p_call for update;
 if call.id is null or call.status not in('reserved','uncertain') then raise exception 'no unresolved provider call' using errcode='P0001';end if;
 if jsonb_typeof(p_usage) is distinct from 'object' or not(p_usage ?& array['input_tokens','output_tokens','cost_micros','request_id'])
  or exists(select 1 from jsonb_object_keys(p_usage) key where key not in('input_tokens','output_tokens','cost_micros','request_id'))
  or coalesce(p_usage->>'input_tokens','')!~'^[0-9]{1,8}$' or coalesce(p_usage->>'output_tokens','')!~'^[0-9]{1,8}$'
  or coalesce(p_usage->>'cost_micros','')!~'^[0-9]{1,10}$' or coalesce(p_usage->>'request_id','')!~'^[A-Za-z0-9_.:-]{1,200}$'
  or (p_usage->>'input_tokens')::bigint+(p_usage->>'output_tokens')::bigint>call.max_tokens or (p_usage->>'cost_micros')::bigint>call.max_cost_micros then
  raise exception 'bounded attributable usage reconciliation required' using errcode='22023';end if;
 update app.workforce_provider_calls set status='reconciled',usage=p_usage,finished_at=clock_timestamp(),reconciled_by=auth.uid(),reconciliation_reason=p_reason where id=call.id;
 update app.workforce_provider_health set probe_call_id=null where workspace_id=p_workspace and probe_call_id=call.id;
 perform app.audit(p_workspace,'workforce.provider_reconciled','workflow',call.run_id::text,'Provider outcome manually reconciled',jsonb_build_object('call_id',call.id,'reason',p_reason,'usage_assurance','operator_reported','security_authority','none'));
 return jsonb_build_object('id',call.id,'status','reconciled','assurance','operator_reported','retry_authority','none');
end $$;

revoke all on function app.assign_workforce_responsibilities() from public,anon,authenticated,service_role;
revoke all on function public.configure_workforce_controls(uuid,jsonb,timestamptz),public.reconcile_workforce_provider_call(uuid,uuid,jsonb,text) from public,anon,service_role;
grant execute on function public.configure_workforce_controls(uuid,jsonb,timestamptz),public.reconcile_workforce_provider_call(uuid,uuid,jsonb,text) to authenticated;
revoke all on function public.reserve_workforce_provider_call(uuid,uuid,text,text,text,text),public.record_workforce_provider_result(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_workforce_provider_call(uuid,uuid,text,text,text,text),public.record_workforce_provider_result(uuid,uuid,uuid,text,jsonb) to service_role;

create function app.project_workforce_task() returns trigger language plpgsql security definer set search_path='' as $$
declare specialist public.security_specialists;duty text;ids bigint[];task uuid;
begin
 if new.definition_key<>'specialist_analysis' then return new;end if;
 if exists(select 1 from public.workforce_tasks where run_id=new.id) then return new;end if;
 select * into specialist from public.security_specialists where workspace_id=new.workspace_id and id::text=new.context->>'specialist_id';
 if specialist.id is null then return new;end if;
 duty:=case specialist.code when 'SENTINEL' then 'SENTINEL' when 'VERITAS' then 'IDENTITY' when 'GUARDIAN' then 'POLICY'
  when 'TRACE' then 'RESPONDER' when 'AUDITOR' then 'ASSURANCE' else 'RISK' end;
 ids:=array(select value::bigint from jsonb_array_elements_text(new.context->'evidence_ids'));
 if cardinality(ids) not between 1 and 50 then raise exception 'bounded task evidence required';end if;
 insert into public.workforce_tasks(workspace_id,run_id,specialist_id,responsibility,origin,evidence_ids,requested_by,idempotency_key,request_digest)
 values(new.workspace_id,new.id,specialist.id,duty,coalesce(new.context->>'request_origin','manual'),ids,
  (new.context->>'requested_by')::uuid,'run:'||new.id::text,encode(sha256(convert_to(jsonb_build_object('run_id',new.id,'evidence_ids',ids,'responsibility',duty)::text,'UTF8')),'hex')) returning id into task;
 update public.workflow_runs set context=context||jsonb_build_object('task_id',task) where id=new.id;
 return new;
end $$;
create trigger workforce_task_projection after insert on public.workflow_runs for each row execute function app.project_workforce_task();
create trigger workforce_task_history_backfill after update of context on public.workflow_runs for each row execute function app.project_workforce_task();
update public.workflow_runs set context=context where definition_key='specialist_analysis';
drop trigger workforce_task_history_backfill on public.workflow_runs;

create function public.request_workforce_task(p_workspace uuid,p_responsibility text,p_evidence_ids bigint[],p_idempotency_key text,p_parent_task uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare role public.workforce_responsibilities;parent public.workforce_tasks;task public.workforce_tasks;reply jsonb;digest text;
begin
 perform app.require_role(p_workspace,'{owner,security_admin,analyst,auditor}');
 if p_idempotency_key is null or p_idempotency_key!~'^[A-Za-z0-9_.:-]{8,120}$' or cardinality(p_evidence_ids) not between 1 and 50 then raise exception 'bounded task identity and evidence required' using errcode='22023';end if;
 select * into role from public.workforce_responsibilities where workspace_id=p_workspace and code=p_responsibility;
 if not found then raise exception 'logical responsibility unavailable' using errcode='22023';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('responsibility',p_responsibility,'evidence_ids',p_evidence_ids,'parent_task',p_parent_task)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('workforce-task:'||p_workspace::text||':'||p_idempotency_key,0));
 select * into task from public.workforce_tasks where workspace_id=p_workspace and idempotency_key=p_idempotency_key;
 if found then
  if task.request_digest<>digest then raise exception 'task idempotency key reused with different input' using errcode='P0001';end if;
  return jsonb_build_object('task_id',task.id,'run_id',task.run_id,'replay',true);end if;
 perform pg_advisory_xact_lock(hashtextextended('security-specialist-quota:'||p_workspace::text,0));
 if p_parent_task is not null then
  select * into parent from public.workforce_tasks where workspace_id=p_workspace and id=p_parent_task for share;
  if parent.id is null or parent.depth>=3 or not exists(select 1 from public.workflow_runs where workspace_id=p_workspace and id=parent.run_id and status='completed')
   or not(p_evidence_ids<@parent.evidence_ids) then raise exception 'handoff requires completed bounded parent evidence and depth' using errcode='42501';end if;
  if(select count(*) from public.workforce_tasks where workspace_id=p_workspace and parent_task_id=parent.id)>=3 then raise exception 'bounded parent handoff quota reached' using errcode='P0001';end if;
 end if;
 select public.request_specialist_analysis(p_workspace,specialist.code,p_evidence_ids) into reply from public.security_specialists specialist where workspace_id=p_workspace and id=role.specialist_id;
 select * into task from public.workforce_tasks where workspace_id=p_workspace and run_id=(reply->>'run_id')::uuid;
 if task.id is null then raise exception 'durable task projection unavailable';end if;
 update public.workforce_tasks set responsibility=p_responsibility,parent_task_id=parent.id,depth=coalesce(parent.depth+1,0),idempotency_key=p_idempotency_key,request_digest=digest where id=task.id returning * into task;
 update public.workflow_runs set parent_run_id=parent.run_id,depends_on_run_id=parent.run_id,
  correlation_id=coalesce((select correlation_id from public.workflow_runs where id=parent.run_id),correlation_id),cause_kind='workforce_task',cause_id=task.id::text,
  context=context||jsonb_build_object('responsibility',p_responsibility) where id=task.run_id;
 perform app.audit(p_workspace,'workforce.task_requested','workflow',task.run_id::text,'Bounded read-only workforce task requested',jsonb_build_object('task_id',task.id,'parent_task_id',parent.id,'responsibility',p_responsibility,'security_authority','none'));
 return jsonb_build_object('task_id',task.id,'run_id',task.run_id,'replay',false,'state','queued','security_authority','none');
end $$;

create function public.cancel_workforce_task(p_workspace uuid,p_task uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare task public.workforce_tasks;r public.workflow_runs;
begin
 perform app.require_role(p_workspace,'{owner,security_admin,analyst,auditor}');
 if length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'attributable cancellation reason required' using errcode='22023';end if;
 perform app.require_governance_metadata(to_jsonb(p_reason));
 select * into task from public.workforce_tasks where workspace_id=p_workspace and id=p_task;
 if task.id is null or(task.requested_by is distinct from auth.uid() and not app.has_role(p_workspace,'{owner,security_admin}')) then raise exception 'task cancellation requires its requester or security owner' using errcode='42501';end if;
 -- Same step -> run ordering as the existing atomic completion path.
 perform id from public.workflow_steps where workspace_id=p_workspace and run_id=task.run_id order by id for update;
 select * into r from public.workflow_runs where workspace_id=p_workspace and id=task.run_id for update;
 if r.status<>'running' then return jsonb_build_object('task_id',task.id,'state',r.status,'cancelled',false);end if;
 update public.workflow_steps set status='cancelled',lease=null,lease_until=null,finished_at=clock_timestamp() where run_id=r.id and status in('scheduled','leased');
 update public.workflow_runs set status='cancelled',finished_at=clock_timestamp() where id=r.id returning * into r;
 perform app.wf_event(p_workspace,'workforce.task_cancelled',r,'Workforce task cancelled','cancelled',jsonb_build_object('task_id',task.id,'reason',p_reason,'provider_outcome','reconcile unresolved calls; cancellation is not a refund'));
 return jsonb_build_object('task_id',task.id,'state','cancelled','cancelled',true);
end $$;

-- Keep the old authoritative validation/atomic finish, adding a strict envelope
-- and supervision around it. The legacy function is no longer directly callable.
alter function public.complete_specialist_analysis(uuid,uuid,jsonb) set schema app;
alter function app.complete_specialist_analysis(uuid,uuid,jsonb) rename to complete_specialist_analysis_before_b26;
revoke all on function app.complete_specialist_analysis_before_b26(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.complete_specialist_analysis(p_step uuid,p_lease uuid,p_output jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;r public.workflow_runs;s public.security_specialists;item jsonb;reply jsonb;health public.workforce_health;c public.workforce_controls;bad boolean;
begin
 step:=app.wf_leased(p_step,p_lease,'analyze');if step.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=step.run_id;
 select * into s from public.security_specialists where workspace_id=r.workspace_id and id::text=r.context->>'specialist_id';
 if jsonb_typeof(p_output) is distinct from 'object' or octet_length(p_output::text)>60000
  or exists(select 1 from jsonb_object_keys(p_output) key where key not in('mode','analysis','fallbackReason','provenance','usage','providerCallId','taskContext'))
  or coalesce(p_output->>'mode','') not in('ai_analysis','deterministic_fallback')
  or jsonb_typeof(p_output->'analysis') is distinct from 'object' or length(coalesce(p_output->'analysis'->>'summary','')) not between 1 and 4000
  or jsonb_typeof(p_output->'analysis'->'findings') is distinct from 'array' or jsonb_typeof(p_output->'analysis'->'recommendations') is distinct from 'array'
  or jsonb_array_length(p_output->'analysis'->'findings')>20 or jsonb_array_length(p_output->'analysis'->'recommendations')>20 then
  raise exception 'strict bounded specialist output required' using errcode='22023';end if;
 perform app.require_governance_metadata(p_output);
 if not exists(select 1 from public.workforce_tasks task where task.workspace_id=r.workspace_id and task.run_id=r.id and task.id::text=p_output->'taskContext'->>'taskId'
   and task.responsibility=p_output->'taskContext'->>'responsibility' and task.specialist_id=s.id) then raise exception 'exact current logical task context required' using errcode='42501';end if;
 for item in select value from jsonb_array_elements(p_output->'analysis'->'findings') loop
  if length(coalesce(item->>'observation','')) not between 1 and 1500 or item?'recommendation' or item?'category' then raise exception 'invalid advisory finding' using errcode='22023';end if;
 end loop;
 for item in select value from jsonb_array_elements(p_output->'analysis'->'recommendations') loop
  if length(coalesce(item->>'recommendation','')) not between 1 and 1500 or coalesce(item->>'category','') not in('observe','review','investigate','remediate') or item?'observation' then raise exception 'invalid advisory recommendation' using errcode='22023';end if;
 end loop;
 if p_output->>'mode'='ai_analysis' and not exists(select 1 from app.workforce_provider_calls call join public.workforce_controls controls on controls.workspace_id=call.workspace_id
  where call.id::text=p_output->>'providerCallId' and call.run_id=r.id and call.workspace_id=r.workspace_id and call.status='accepted'
   and call.analysis_digest=encode(sha256(convert_to((p_output->'analysis')::text,'UTF8')),'hex')
   and controls.provider_enabled and controls.enabled_until>clock_timestamp() and controls.revision=call.policy_revision
   and exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=controls.authorized_by and role in('owner','security_admin'))
   and p_output->'provenance'->>'providerId'=call.provider_id and p_output->'provenance'->>'modelId'=call.model_id
   and p_output->'provenance'->>'adapterVersion'=call.adapter_version and p_output->'provenance'->>'transport'=call.transport
   and (p_output->'usage'->>'inputTokens')::bigint=(call.usage->>'input_tokens')::bigint
   and (p_output->'usage'->>'outputTokens')::bigint=(call.usage->>'output_tokens')::bigint
   and (p_output->'usage'->>'costMicros')::bigint=(call.usage->>'cost_micros')::bigint) then
  raise exception 'provider analysis requires its bounded persisted receipt' using errcode='42501';end if;
 reply:=app.complete_specialist_analysis_before_b26(p_step,p_lease,p_output);
 bad:=coalesce(p_output->>'fallbackReason','') in('invalid_output','suspicious_output');
 insert into public.workforce_health(workspace_id,specialist_id,consecutive_invalid,last_failure,last_analysis_at)
 values(r.workspace_id,s.id,case when bad then 1 else 0 end,case when bad then p_output->>'fallbackReason' end,clock_timestamp())
 on conflict(workspace_id,specialist_id) do update set consecutive_invalid=case when bad then public.workforce_health.consecutive_invalid+1 else 0 end,
  last_failure=case when bad then p_output->>'fallbackReason' end,last_analysis_at=clock_timestamp(),revision=public.workforce_health.revision+1 returning * into health;
 select * into c from public.workforce_controls where workspace_id=r.workspace_id;
 if bad and health.consecutive_invalid>=3 and not health.quarantined and c.quarantine_invalid and c.enabled_until>clock_timestamp()
  and exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=c.authorized_by and role in('owner','security_admin')) then
  update public.workforce_health set quarantined=true where workspace_id=r.workspace_id and specialist_id=s.id;
  update public.security_specialists set status='paused',revision=revision+1 where id=s.id;
  update public.agents set status='suspended' where workspace_id=r.workspace_id and id=s.agent_id;
  perform app.audit(r.workspace_id,'workforce.quarantined','specialist',s.id::text,'Repeated invalid output paused a governed specialist',jsonb_build_object('analysis_id',reply->>'analysis_id','reason','repeated_invalid_output','authority','current_expiring_workforce_policy','provider_revoked',false));
 end if;
 return reply;
end $$;

create function public.resume_workforce_specialist(p_workspace uuid,p_specialist uuid,p_health_revision int,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare h public.workforce_health;s public.security_specialists;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform app.require_governance_metadata(to_jsonb(p_reason));
 if length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'reviewed recovery reason required' using errcode='22023';end if;
 select * into h from public.workforce_health where workspace_id=p_workspace and specialist_id=p_specialist for update;
 select * into s from public.security_specialists where workspace_id=p_workspace and id=p_specialist for update;
 if h.specialist_id is null or s.id is null or h.quarantined is distinct from true or h.revision is distinct from p_health_revision or s.status is distinct from 'paused' then raise exception 'current quarantined specialist review required' using errcode='P0001';end if;
 update public.workforce_health set quarantined=false,consecutive_invalid=0,revision=revision+1 where workspace_id=p_workspace and specialist_id=s.id;
 update public.security_specialists set status='active',revision=revision+1 where id=s.id;
 update public.agents set status='active' where workspace_id=p_workspace and id=s.agent_id;
 perform app.audit(p_workspace,'workforce.reinstated','specialist',s.id::text,'Specialist reinstated after fresh human review',jsonb_build_object('health_revision',p_health_revision,'reason',p_reason,'old_queued_work','still fenced by previous specialist revision','security_authority','none'));
 return jsonb_build_object('id',s.id,'status','active','old_work_resumed',false);
end $$;
do $$ declare definition text;begin
 definition:=pg_get_functiondef('public.manage_security_specialist(uuid,uuid,text)'::regprocedure);
 definition:=replace(definition,'perform app.require_role(p_workspace,''{owner,security_admin}'');',
  'perform app.require_role(p_workspace,''{owner,security_admin}''); if p_status=''active'' and exists(select 1 from public.workforce_health where workspace_id=p_workspace and specialist_id=p_specialist and quarantined) then raise exception ''quarantined specialist requires fresh governed recovery review'' using errcode=''42501'';end if;');
 execute definition;
end $$;

create function app.propose_workforce_policy_review() returns trigger language plpgsql security definer set search_path='' as $$
declare analysis public.specialist_analyses;specialist public.security_specialists;policy public.policies;proposal jsonb;digest text;
begin
 if new.source<>'Governed security specialist' or not(new.payload?'analysis_id') then return new;end if;
 select * into analysis from public.specialist_analyses where workspace_id=new.workspace_id and id::text=new.payload->>'analysis_id';
 select * into specialist from public.security_specialists where workspace_id=new.workspace_id and id=analysis.specialist_id;
 if specialist.code not in('GUARDIAN','ORACLE') or jsonb_array_length(analysis.output->'analysis'->'recommendations')=0 then return new;end if;
 select * into policy from public.policies where workspace_id=new.workspace_id and status='active';
 proposal:=jsonb_build_object('kind','review_only','analysis_id',analysis.id,'evidence_ids',analysis.evidence_ids,
  'recommendations',analysis.output->'analysis'->'recommendations','source_policy_id',policy.id,'source_policy_version',policy.version,
  'effect','No policy or enforcement change. A current authorized human must independently edit and publish through the existing policy workflow.','security_authority','none');
 digest:=encode(sha256(convert_to(proposal::text,'UTF8')),'hex');
 insert into public.workforce_policy_proposals(workspace_id,analysis_id,source_policy_id,source_policy_version,proposal,proposal_digest)
 values(new.workspace_id,analysis.id,policy.id,policy.version,proposal,digest) on conflict do nothing;
 return new;
end $$;
create trigger workforce_policy_recommendation after insert on public.evidence for each row execute function app.propose_workforce_policy_review();

create function public.review_workforce_policy_proposal(p_workspace uuid,p_proposal uuid,p_digest text,p_decision text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare proposal public.workforce_policy_proposals;current_policy uuid;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform app.require_governance_metadata(to_jsonb(p_reason));
 if p_decision not in('reviewed','rejected') or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'review decision and accountable reason required' using errcode='22023';end if;
 select * into proposal from public.workforce_policy_proposals where workspace_id=p_workspace and id=p_proposal for update;
 if proposal.id is null or proposal.proposal_digest is distinct from p_digest or proposal.status<>'proposed' then raise exception 'current exact proposal required' using errcode='P0001';end if;
 select id into current_policy from public.policies where workspace_id=p_workspace and status='active';
 if current_policy is distinct from proposal.source_policy_id then raise exception 'policy changed; request a fresh advisory proposal' using errcode='P0001';end if;
 update public.workforce_policy_proposals set status=p_decision,reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),review_reason=p_reason where id=proposal.id;
 perform app.audit(p_workspace,'workforce.policy_reviewed','policy_proposal',proposal.id::text,'Read-only policy recommendation reviewed',jsonb_build_object('proposal_digest',p_digest,'decision',p_decision,'reason',p_reason,'policy_changed',false));
 return jsonb_build_object('id',proposal.id,'status',p_decision,'policy_changed',false,'next_step','Existing human policy drafting/publication workflow; no authority inferred');
end $$;

create function public.record_workforce_feedback(p_workspace uuid,p_analysis uuid,p_digest text,p_assessment text,p_comment text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare analysis public.specialist_analyses;version int;feedback uuid;digest text;
begin
 perform app.require_role(p_workspace,'{owner,security_admin,analyst,auditor}');perform app.require_governance_metadata(to_jsonb(p_comment));
 if p_assessment not in('supported','needs_review','unsupported') or length(btrim(coalesce(p_comment,''))) not between 1 and 1000 then raise exception 'bounded attributed feedback required' using errcode='22023';end if;
 select * into analysis from public.specialist_analyses where workspace_id=p_workspace and id=p_analysis;
 digest:=encode(sha256(convert_to(analysis.output::text,'UTF8')),'hex');
 if analysis.id is null or digest is distinct from p_digest then raise exception 'exact current analysis required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('workforce-feedback:'||analysis.id::text,0));
 select coalesce(max(f.version),0)+1 into version from public.workforce_feedback f where f.workspace_id=p_workspace and f.analysis_id=analysis.id;
 insert into public.workforce_feedback(workspace_id,analysis_id,version,assessment,comment,analysis_digest,reviewed_by)
 values(p_workspace,analysis.id,version,p_assessment,p_comment,digest,auth.uid()) returning id into feedback;
 perform app.audit(p_workspace,'workforce.feedback','analysis',analysis.id::text,'Versioned advisory quality feedback recorded',jsonb_build_object('feedback_id',feedback,'version',version,'assessment',p_assessment,'security_authority','none'));
 return jsonb_build_object('id',feedback,'version',version,'assessment',p_assessment);
end $$;

revoke all on function app.project_workforce_task(),app.propose_workforce_policy_review() from public,anon,authenticated,service_role;
revoke all on function public.request_workforce_task(uuid,text,bigint[],text,uuid),public.cancel_workforce_task(uuid,uuid,text),public.resume_workforce_specialist(uuid,uuid,int,text),
 public.review_workforce_policy_proposal(uuid,uuid,text,text,text),public.record_workforce_feedback(uuid,uuid,text,text,text) from public,anon,service_role;
grant execute on function public.request_workforce_task(uuid,text,bigint[],text,uuid),public.cancel_workforce_task(uuid,uuid,text),public.resume_workforce_specialist(uuid,uuid,int,text),
 public.review_workforce_policy_proposal(uuid,uuid,text,text,text),public.record_workforce_feedback(uuid,uuid,text,text,text) to authenticated;
revoke all on function public.complete_specialist_analysis(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.complete_specialist_analysis(uuid,uuid,jsonb) to service_role;

create function app.workforce_handoff_current(p_handoff uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from app.workforce_handoffs handoff
  join public.workforce_controls controls on controls.workspace_id=handoff.workspace_id
  join public.security_advisory_policies policy on policy.workspace_id=handoff.workspace_id
  join public.workforce_tasks parent on parent.id=handoff.parent_task_id and parent.workspace_id=handoff.workspace_id
  join public.workflow_runs parent_run on parent_run.id=parent.run_id and parent_run.workspace_id=parent.workspace_id
  join public.security_specialists target on target.id=handoff.target_specialist_id and target.workspace_id=handoff.workspace_id
  join public.agents agent on agent.id=target.agent_id and agent.workspace_id=target.workspace_id
  where handoff.id=p_handoff and controls.automatic_handoffs and controls.enabled_until>statement_timestamp() and controls.revision=handoff.controls_revision
   and policy.enabled and policy.enabled_until>statement_timestamp() and policy.revision=handoff.advisory_revision
   and exists(select 1 from public.memberships where workspace_id=handoff.workspace_id and user_id=controls.authorized_by and role in('owner','security_admin'))
   and exists(select 1 from public.memberships where workspace_id=handoff.workspace_id and user_id=policy.authorized_by and role in('owner','security_admin'))
   and target.status='active' and agent.status='active' and 'evidence.read'=any(target.allowed_tools)
   and parent_run.status='completed' and parent.depth<3
   and((parent.origin='manual' and exists(select 1 from public.memberships where workspace_id=parent.workspace_id and user_id=parent.requested_by and role in('owner','security_admin','analyst','auditor')))
    or(parent.origin='automatic_security_event' and exists(select 1 from app.security_advisory_dispatches source where source.workspace_id=parent.workspace_id and source.run_id=parent.run_id and source.policy_revision=policy.revision and source.disposition='queued'))))
$$;

-- A private handoff is an input/authorization receipt, analogous to existing
-- security_advisory_dispatches. Only the existing specialist_analysis queue
-- executes it. Capacity retries occur on existing workflow completion events.
create function app.dispatch_workforce_handoffs(p_workspace uuid) returns void language plpgsql security definer set search_path='' as $$
declare handoff app.workforce_handoffs;parent public.workforce_tasks;target public.security_specialists;run uuid;task uuid;
begin
 if not exists(select 1 from app.workforce_handoffs where workspace_id=p_workspace and disposition='pending' and target_task_id is null) then return;end if;
 perform pg_advisory_xact_lock(hashtextextended('security-specialist-quota:'||p_workspace::text,0));
 for handoff in select * from app.workforce_handoffs where workspace_id=p_workspace and disposition='pending' and target_task_id is null order by recorded_at,id limit 6 for update skip locked loop
  if not app.workforce_handoff_current(handoff.id) then
   -- The source assessment may still be finishing in the same transaction.
   if exists(select 1 from public.workforce_tasks task join public.workflow_runs r on r.id=task.run_id where task.id=handoff.parent_task_id and r.status='running') then continue;end if;
   update app.workforce_handoffs set disposition='blocked',blocked_reason='current_handoff_authority_unavailable' where id=handoff.id;
   insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
    values(p_workspace,'workforce.handoff_blocked','system','workflow:specialist_analysis','workforce_task',handoff.parent_task_id::text,'Governed handoff is blocked','blocked',jsonb_build_object('handoff_id',handoff.id,'reason','current_handoff_authority_unavailable','security_authority','none'));
   continue;
  end if;
  if(select count(*) from public.workflow_runs where workspace_id=p_workspace and definition_key='specialist_analysis' and status='running')>=10
   or(select count(*) from public.workflow_runs where workspace_id=p_workspace and definition_key='specialist_analysis' and started_at>clock_timestamp()-interval '1 day')>=100 then
   update app.workforce_handoffs set blocked_reason='quota_wait' where id=handoff.id;continue;end if;
  select * into parent from public.workforce_tasks where id=handoff.parent_task_id;
  select * into target from public.security_specialists where id=handoff.target_specialist_id;
  if(select count(*) from public.workforce_tasks where parent_task_id=parent.id)>=3 then
   update app.workforce_handoffs set disposition='blocked',blocked_reason='parent_fanout_limit' where id=handoff.id;continue;end if;
  run:=app.wf_start(p_workspace,'specialist_analysis','automatic_workforce_handoff',handoff.id,target.code,
   jsonb_build_object('specialist_id',target.id,'revision',target.revision,'requested_by',null,'request_origin','automatic_workforce_handoff','handoff_id',handoff.id,'evidence_ids',handoff.evidence_ids),
   jsonb_build_array(jsonb_build_object('key','analyze','due_at',clock_timestamp())));
  select id into task from public.workforce_tasks where run_id=run;
  update public.workforce_tasks set responsibility='ASSURANCE',parent_task_id=parent.id,depth=parent.depth+1 where id=task;
  update public.workflow_runs set parent_run_id=parent.run_id,depends_on_run_id=parent.run_id,
   correlation_id=(select correlation_id from public.workflow_runs where id=parent.run_id),cause_kind='workforce_handoff',cause_id=handoff.id::text,
   context=context||jsonb_build_object('responsibility','ASSURANCE') where id=run;
  update app.workforce_handoffs set target_task_id=task,disposition='queued',blocked_reason=null where id=handoff.id;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
   values(p_workspace,'workforce.handoff_queued','system','workflow:specialist_analysis','workforce_task',task::text,'Policy recommendation handed to independent advisory assurance','queued',
    jsonb_build_object('handoff_id',handoff.id,'parent_task_id',parent.id,'run_id',run,'evidence_ids',handoff.evidence_ids,'security_authority','none'));
 end loop;
end $$;
create function app.plan_workforce_handoff() returns trigger language plpgsql security definer set search_path='' as $$
declare analysis public.specialist_analyses;source public.security_specialists;target public.security_specialists;task public.workforce_tasks;
 c public.workforce_controls;p public.security_advisory_policies;ids bigint[];
begin
 if new.source<>'Governed security specialist' or not(new.payload?'analysis_id') then return new;end if;
 select * into analysis from public.specialist_analyses where workspace_id=new.workspace_id and id::text=new.payload->>'analysis_id';
 select * into source from public.security_specialists where workspace_id=new.workspace_id and id=analysis.specialist_id;
 if source.code<>'GUARDIAN' or coalesce(analysis.output->>'fallbackReason','') in('invalid_output','suspicious_output') then return new;end if;
 select * into task from public.workforce_tasks where run_id=analysis.run_id;
 if task.id is null or task.depth>=3 or task.origin='automatic_workforce_handoff' then return new;end if;
 select * into c from public.workforce_controls where workspace_id=new.workspace_id;
 select * into p from public.security_advisory_policies where workspace_id=new.workspace_id;
 if not coalesce(c.automatic_handoffs,false) or c.enabled_until<=clock_timestamp() or not coalesce(p.enabled,false) or p.enabled_until<=clock_timestamp() then return new;end if;
 select * into target from public.security_specialists where workspace_id=new.workspace_id and code='AUDITOR';
 ids:=array(select distinct value from unnest(analysis.evidence_ids||new.id) value order by value);
 if cardinality(ids)>50 then ids:=analysis.evidence_ids;end if;
 insert into app.workforce_handoffs(workspace_id,parent_analysis_id,parent_task_id,target_specialist_id,controls_revision,advisory_revision,evidence_ids)
 values(new.workspace_id,analysis.id,task.id,target.id,c.revision,p.revision,ids) on conflict do nothing;
 return new;
end $$;
create trigger workforce_review_handoff after insert on public.evidence for each row execute function app.plan_workforce_handoff();
create function app.workforce_completion_handoffs() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='running' and new.status in('completed','failed','cancelled') and new.definition_key in('specialist_analysis','security_assessment') then
  perform app.dispatch_workforce_handoffs(new.workspace_id);
 end if;
 return new;
end $$;
create trigger workforce_completion_handoffs after update of status on public.workflow_runs for each row execute function app.workforce_completion_handoffs();

alter function public.specialist_execution_context(uuid,uuid) set schema app;
alter function app.specialist_execution_context(uuid,uuid) rename to specialist_execution_context_before_b26;
revoke all on function app.specialist_execution_context_before_b26(uuid,uuid) from public,anon,authenticated,service_role;
create function public.specialist_execution_context(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare step public.workflow_steps;r public.workflow_runs;s public.security_specialists;task public.workforce_tasks;context jsonb;e jsonb;
begin
 step:=app.wf_leased(p_step,p_lease,'analyze');if step.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=step.run_id and definition_key='specialist_analysis';
 if r.id is null then raise exception 'wrong workforce workflow' using errcode='42501';end if;
 select * into task from public.workforce_tasks where workspace_id=r.workspace_id and run_id=r.id;
 if task.id is null then raise exception 'durable workforce task missing' using errcode='42501';end if;
 if r.context->>'request_origin'='automatic_workforce_handoff' then
  if not exists(select 1 from app.workforce_handoffs h where h.id::text=r.context->>'handoff_id' and h.workspace_id=r.workspace_id and h.target_task_id=task.id
   and h.target_specialist_id=task.specialist_id and h.disposition='queued' and h.evidence_ids=task.evidence_ids
   and app.workforce_handoff_current(h.id)) then raise exception 'current private workforce handoff required' using errcode='42501';end if;
  select * into s from public.security_specialists where workspace_id=r.workspace_id and id=task.specialist_id for share;
  if s.status<>'active' or s.revision is distinct from(r.context->>'revision')::int or not('evidence.read'=any(s.allowed_tools))
   or not exists(select 1 from public.agents where workspace_id=r.workspace_id and id=s.agent_id and status='active') then raise exception 'specialist authority changed' using errcode='42501';end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'subject',left(subject,500),'source',left(source,200),'assurance',assurance,'payload',left(payload::text,4000)) order by id),'[]') into e
   from public.evidence where workspace_id=r.workspace_id and id=any(task.evidence_ids);
  context:=jsonb_build_object('specialist',s.code,'evidence',e);
 else context:=app.specialist_execution_context_before_b26(p_step,p_lease);end if;
 return context||jsonb_build_object('task_id',task.id,'responsibility',task.responsibility,
  'purpose',(select purpose from public.workforce_responsibilities where workspace_id=r.workspace_id and code=task.responsibility),'security_authority','none');
end $$;

create function public.workforce_state(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare tasks jsonb;responsibilities jsonb;proposals jsonb;feedback jsonb;health jsonb;controls jsonb;budget jsonb;provider_health jsonb;
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(item) order by item.code),'[]') into responsibilities from(select r.code,r.purpose,r.specialist_id,s.code specialist_code,s.agent_id,s.status
  from public.workforce_responsibilities r join public.security_specialists s on s.workspace_id=r.workspace_id and s.id=r.specialist_id where r.workspace_id=p_workspace) item;
 select coalesce(jsonb_agg(to_jsonb(item) order by item.created_at desc),'[]') into tasks from(select task.id,task.run_id,task.responsibility,task.parent_task_id,task.depth,task.origin,task.evidence_ids,task.requested_by,task.created_at,
  run.status workflow_status,case when run.status<>'running' then run.status::text when exists(select 1 from public.workflow_steps step where step.run_id=run.id and status='leased') then 'running'
   when run.depends_on_run_id is not null and not exists(select 1 from public.workflow_runs parent where parent.id=run.depends_on_run_id and parent.status='completed') then 'blocked_dependency' else 'queued' end state,
  run.correlation_id,run.depends_on_run_id,run.finished_at from public.workforce_tasks task join public.workflow_runs run on run.id=task.run_id and run.workspace_id=task.workspace_id
  where task.workspace_id=p_workspace order by task.created_at desc limit 50) item;
 select coalesce(jsonb_agg(to_jsonb(item) order by item.created_at desc),'[]') into proposals from(select id,analysis_id,source_policy_id,source_policy_version,proposal,proposal_digest,status,reviewed_by,reviewed_at,review_reason,created_at
  from public.workforce_policy_proposals where workspace_id=p_workspace order by created_at desc limit 20) item;
 select coalesce(jsonb_agg(to_jsonb(item) order by item.recorded_at desc),'[]') into feedback from(select id,analysis_id,version,assessment,comment,analysis_digest,reviewed_by,recorded_at
  from public.workforce_feedback where workspace_id=p_workspace order by recorded_at desc limit 20) item;
 select coalesce(jsonb_agg(to_jsonb(item)),'[]') into health from(select specialist_id,consecutive_invalid,quarantined,last_failure,last_analysis_at,revision from public.workforce_health where workspace_id=p_workspace) item;
 select to_jsonb(c)||jsonb_build_object('effective',c.enabled_until>statement_timestamp() and exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=c.authorized_by and role in('owner','security_admin'))) into controls from public.workforce_controls c where workspace_id=p_workspace;
 select jsonb_build_object('calls',count(*),'unresolved',count(*) filter(where status in('reserved','uncertain')),
  'held_tokens',coalesce(sum(max_tokens) filter(where status in('reserved','uncertain')),0),'held_cost_micros',coalesce(sum(max_cost_micros) filter(where status in('reserved','uncertain')),0),
  'reported_input_tokens',coalesce(sum((usage->>'input_tokens')::bigint),0),'reported_output_tokens',coalesce(sum((usage->>'output_tokens')::bigint),0),
  'reported_cost_micros',coalesce(sum((usage->>'cost_micros')::bigint),0),'assurance','reported; live provider/billing unverified') into budget from app.workforce_provider_calls where workspace_id=p_workspace;
 select jsonb_build_object('consecutive_failures',consecutive_failures,'open_until',open_until,'probe_pending',probe_call_id is not null) into provider_health from app.workforce_provider_health where workspace_id=p_workspace;
 return jsonb_build_object('responsibilities',responsibilities,'tasks',tasks,'proposals',proposals,'feedback',feedback,'health',health,'controls',controls,'provider_budget',budget,'provider_circuit',provider_health,
  'analysis_digests',(select coalesce(jsonb_agg(to_jsonb(item)),'[]') from(select id,encode(sha256(convert_to(output::text,'UTF8')),'hex') digest from public.specialist_analyses where workspace_id=p_workspace order by recorded_at desc limit 20) item),
  'provider_calls',(select coalesce(jsonb_agg(to_jsonb(item)),'[]') from(select id,run_id,provider_id,model_id,adapter_version,transport,status,max_tokens,max_cost_micros,usage,recorded_at,finished_at from app.workforce_provider_calls where workspace_id=p_workspace order by recorded_at desc limit 20) item),
  'handoffs',(select jsonb_build_object('pending',count(*) filter(where disposition='pending'),'blocked',count(*) filter(where disposition='blocked'),'queued',count(*) filter(where disposition='queued')) from app.workforce_handoffs where workspace_id=p_workspace),
  'execution_infrastructure','Existing specialist_analysis workflow_runs/workflow_steps only','configured_mode','deterministic_fallback',
  'live_provider','UNVERIFIED; no default provider adapter or paid activation','security_authority','none');
end $$;
revoke all on function app.workforce_handoff_current(uuid),app.dispatch_workforce_handoffs(uuid),app.plan_workforce_handoff(),app.workforce_completion_handoffs() from public,anon,authenticated,service_role;
revoke all on function public.specialist_execution_context(uuid,uuid) from public,anon,authenticated;
grant execute on function public.specialist_execution_context(uuid,uuid) to service_role;
revoke all on function public.workforce_state(uuid) from public,anon,service_role;
grant execute on function public.workforce_state(uuid) to authenticated;
