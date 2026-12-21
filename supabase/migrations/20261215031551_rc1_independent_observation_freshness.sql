-- RC1/T20: business state, review state and authenticated observation age are independent.
-- The configurable deadline can tighten, never widen, the existing 24-hour telemetry limit.
alter table public.connections add column observation_timeout_seconds integer not null default 86400
  check(observation_timeout_seconds between 60 and 86400);

-- Production always uses the database clock. There is no public clock setter, setting,
-- environment override or request parameter. Isolated tests can replace this private
-- function as database owner to advance only the observation clock, then destroy the DB.
create function app.observation_clock() returns timestamptz language sql volatile set search_path='' as $$ select clock_timestamp() $$;
revoke all on function app.observation_clock() from public,anon,authenticated,service_role;

create table app.agent_observation_states(
  workspace_id uuid not null,agent_id uuid primary key,connection_id uuid,
  source_event_id uuid,last_authenticated_at timestamptz,received_at timestamptz,
  status text not null check(status in('fresh','stale','missing','source_unavailable')),
  evaluated_at timestamptz not null,timeout_seconds integer not null,
  foreign key(workspace_id,agent_id) references public.agents(workspace_id,id)
);
alter table app.agent_observation_states enable row level security;
revoke all on app.agent_observation_states from public,anon,authenticated,service_role;

-- This helper never trusts general agent activity, attempted decisions, another connector,
-- or a future source timestamp. Authentication and source attribution originate in ingestion.
create function app.observation_freshness(p_workspace uuid,p_agent uuid,p_observed_at timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.agents;c public.connections;e public.discovery_events;t timestamptz:=coalesce(p_observed_at,app.observation_clock());s text;deadline timestamptz;
begin
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent;
 select * into c from public.connections where workspace_id=p_workspace and id=a.connection_id;
 select * into e from public.discovery_events where workspace_id=p_workspace and connection_id=a.connection_id
   and stable_id=a.stable_id and observed_at<=app.observation_clock() order by observed_at desc,created_at desc,id desc limit 1;
 deadline:=e.observed_at+make_interval(secs=>coalesce(c.observation_timeout_seconds,86400));
 s:=case when c.id is null or c.status<>'active' or not c.can_discover then 'source_unavailable'
   when e.id is null then 'missing' when deadline<=t then 'stale' else 'fresh' end;
 return jsonb_build_object('status',s,'last_authenticated_at',e.observed_at,'received_at',e.created_at,
   'source_event_id',e.id,'source_connection_id',a.connection_id,'threshold_seconds',coalesce(c.observation_timeout_seconds,86400),
   'mandatory',true,'evaluated_at',t,'valid_until',deadline,'freshness_allowed',s='fresh');
end $$;
revoke all on function app.observation_freshness(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

create function app.observation_current(p_workspace uuid,p_agent uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((app.observation_freshness(p_workspace,p_agent)->>'freshness_allowed')::boolean,false)
$$;
create function app.observation_valid_until(p_workspace uuid,p_agent uuid) returns timestamptz
language sql stable security definer set search_path='' as $$
 select (app.observation_freshness(p_workspace,p_agent)->>'valid_until')::timestamptz
$$;
revoke all on function app.observation_current(uuid,uuid),app.observation_valid_until(uuid,uuid) from public,anon,authenticated,service_role;

insert into public.workflow_definitions(key,version,name,description,trigger,steps,status)
values('observation_freshness',1,'Authenticated observation freshness','Record independent telemetry expiry without changing business or review state.','Authenticated source observation or connector freshness configuration','{evaluate}','active');

create function app.refresh_agent_observation(p_workspace uuid,p_agent uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v jsonb;prior app.agent_observation_states;run uuid;a public.agents;future_source public.discovery_events;activation_at timestamptz;
begin
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent for update;
 if a.id is null then return jsonb_build_object('missing',true);end if;
 v:=app.observation_freshness(p_workspace,p_agent);
 select * into prior from app.agent_observation_states where workspace_id=p_workspace and agent_id=p_agent;
 if prior.status is distinct from v->>'status' or prior.connection_id is distinct from a.connection_id then
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
  values(p_workspace,'agent.observation.'||(v->>'status'),'system','workflow:observation_freshness','agent',p_agent::text,
    a.stable_id||' · authenticated observation '||(v->>'status')||'; business and human approval state unchanged',v->>'status',
    v||jsonb_build_object('previous_status',prior.status,'business_state_changed',false,'approval_state_changed',false));
 end if;
 insert into app.agent_observation_states(workspace_id,agent_id,connection_id,source_event_id,last_authenticated_at,received_at,status,evaluated_at,timeout_seconds)
 values(p_workspace,p_agent,a.connection_id,(v->>'source_event_id')::uuid,(v->>'last_authenticated_at')::timestamptz,(v->>'received_at')::timestamptz,v->>'status',clock_timestamp(),(v->>'threshold_seconds')::int)
 on conflict(agent_id) do update set connection_id=excluded.connection_id,source_event_id=excluded.source_event_id,
  last_authenticated_at=excluded.last_authenticated_at,received_at=excluded.received_at,status=excluded.status,
  evaluated_at=excluded.evaluated_at,timeout_seconds=excluded.timeout_seconds;
 if v->>'status'='fresh' and (prior.source_event_id is distinct from (v->>'source_event_id')::uuid
   or prior.timeout_seconds is distinct from (v->>'threshold_seconds')::int or prior.connection_id is distinct from a.connection_id) then
  run:=app.wf_start(p_workspace,'observation_freshness','observation',(v->>'source_event_id')::uuid,a.stable_id,
   jsonb_build_object('agent_id',p_agent,'connection_id',a.connection_id,'source_event_id',v->>'source_event_id'),
   jsonb_build_array(jsonb_build_object('key','evaluate','due_at',v->>'valid_until')));
  -- A threshold change updates the existing durable expiration rather than creating a second scheduler.
  update public.workflow_steps set status='scheduled',due_at=(v->>'valid_until')::timestamptz,finished_at=null,output='{}',last_error=null
    where run_id=run and step_key='evaluate' and status<>'leased';
  update public.workflow_runs set status='running',finished_at=null where id=run and status<>'running';
 end if;
 -- Preserve bounded source-clock tolerance without granting future observations
 -- authority early. Their first eligible observation is a durable activation job,
 -- which will schedule the ordinary expiration using this same Workflow OS.
 select event.* into future_source from public.discovery_events event join public.connections connection
   on connection.id=event.connection_id and connection.workspace_id=event.workspace_id and connection.status='active' and connection.can_discover
   where event.workspace_id=p_workspace and event.connection_id=a.connection_id and event.stable_id=a.stable_id
     and event.observed_at>app.observation_clock() order by event.observed_at,event.created_at,event.id limit 1;
 if future_source.id is not null then
  activation_at:=clock_timestamp()+greatest(interval '0 seconds',future_source.observed_at-app.observation_clock());
  run:=app.wf_start(p_workspace,'observation_freshness','observation',future_source.id,a.stable_id,
   jsonb_build_object('agent_id',p_agent,'connection_id',a.connection_id,'source_event_id',future_source.id),
   jsonb_build_array(jsonb_build_object('key','evaluate','due_at',activation_at)));
  update public.workflow_steps set status='scheduled',due_at=activation_at,finished_at=null,output='{}',last_error=null
    where run_id=run and step_key='evaluate' and status<>'leased';
  update public.workflow_runs set status='running',finished_at=null where id=run and status<>'running';
 end if;
 return v;
end $$;
revoke all on function app.refresh_agent_observation(uuid,uuid) from public,anon,authenticated,service_role;

create function app.discovery_observation_freshness() returns trigger
language plpgsql security definer set search_path='' as $$
declare a public.agents;
begin
 if tg_table_name='agents' then
  perform app.refresh_agent_observation(new.workspace_id,new.id);
 elsif tg_table_name='connections' then
  for a in select * from public.agents where workspace_id=new.workspace_id and connection_id=new.id loop
   perform app.refresh_agent_observation(a.workspace_id,a.id);
  end loop;
 else
  select * into a from public.agents where workspace_id=new.workspace_id and connection_id=new.connection_id and stable_id=new.stable_id;
  if a.id is not null then perform app.refresh_agent_observation(a.workspace_id,a.id);end if;
 end if;
 return new;
end $$;
revoke all on function app.discovery_observation_freshness() from public,anon,authenticated,service_role;
create trigger discovery_observation_freshness after insert on public.discovery_events for each row execute function app.discovery_observation_freshness();
create trigger agent_initial_observation_freshness after insert on public.agents for each row execute function app.discovery_observation_freshness();
create trigger agent_bound_observation_freshness after update of connection_id on public.agents for each row
 when(old.connection_id is distinct from new.connection_id) execute function app.discovery_observation_freshness();
create trigger connection_observation_freshness after update of observation_timeout_seconds,status,can_discover on public.connections for each row
 when(old.observation_timeout_seconds is distinct from new.observation_timeout_seconds or old.status is distinct from new.status or old.can_discover is distinct from new.can_discover)
 execute function app.discovery_observation_freshness();

create function public.configure_observation_freshness(p_workspace uuid,p_connection uuid,p_timeout_seconds integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m timestamptz;c public.connections;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');
 select to_timestamp(max((x->>'timestamp')::bigint)) into m from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) x where x->>'method' in('totp','phone','webauthn');
 if auth.jwt()->>'aal' is distinct from 'aal2' or m is null or m>clock_timestamp() or m<clock_timestamp()-interval '10 minutes' then
  raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 if p_timeout_seconds is null or p_timeout_seconds not between 60 and 86400 then
  raise exception 'observation timeout must be 60–86400 seconds' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 update public.connections set observation_timeout_seconds=p_timeout_seconds where workspace_id=p_workspace and id=p_connection returning * into c;
 if c.id is null then raise exception 'connection not found' using errcode='P0002';end if;
 perform app.audit(p_workspace,'connection.observation_policy','connection',c.id::text,'Mandatory authenticated observation deadline updated',jsonb_build_object('timeout_seconds',p_timeout_seconds,'mandatory',true));
 return jsonb_build_object('connection_id',c.id,'timeout_seconds',c.observation_timeout_seconds,'mandatory',true);
end $$;
revoke all on function public.configure_observation_freshness(uuid,uuid,integer) from public,anon,service_role;
grant execute on function public.configure_observation_freshness(uuid,uuid,integer) to authenticated;

create function public.wf_observation_freshness(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;v jsonb;source_eligible_at timestamptz;next_at timestamptz;prior_status text;
begin
 s:=app.wf_leased(p_step,p_lease,'evaluate');
 if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and definition_key='observation_freshness';
 if r.id is null then raise exception 'wrong workflow definition';end if;
 select status into prior_status from app.agent_observation_states where workspace_id=r.workspace_id and agent_id=(r.context->>'agent_id')::uuid;
 v:=app.refresh_agent_observation(r.workspace_id,(r.context->>'agent_id')::uuid);
 if v->>'status'='fresh' and prior_status is distinct from 'fresh' then
  -- A tolerated future source becomes usable only now; reassess current posture
  -- through the existing engine rather than treating observation as authorization.
  perform app.queue_security_assessment(r.workspace_id,(r.context->>'agent_id')::uuid);
 end if;
 -- A newer authenticated heartbeat supersedes an earlier timer. Its own expiration remains queued.
 v:=v||jsonb_build_object('timer_source_event_id',r.context->>'source_event_id','business_state_changed',false,'approval_state_changed',false);
 select event.observed_at into source_eligible_at from public.discovery_events event join public.agents agent
   on agent.workspace_id=event.workspace_id and agent.connection_id=event.connection_id and agent.stable_id=event.stable_id
   where event.workspace_id=r.workspace_id and event.id=(r.context->>'source_event_id')::uuid and agent.id=(r.context->>'agent_id')::uuid;
 if source_eligible_at>app.observation_clock() then next_at:=source_eligible_at;
 elsif v->>'status'='fresh' and v->>'source_event_id'=r.context->>'source_event_id' then next_at:=(v->>'valid_until')::timestamptz;
 end if;
 if next_at is not null then
  -- A stricter/longer policy update may race this already-leased timer. Preserve its
  -- remaining deadline instead of silently consuming the only current expiration.
  update public.workflow_steps set status='scheduled',due_at=clock_timestamp()+greatest(interval '0 seconds',next_at-app.observation_clock()),
    lease=null,lease_until=null,finished_at=null,output=v,last_error=null
    where id=s.id and lease=p_lease and status='leased' and lease_until>clock_timestamp();
  if not found then raise exception 'observation lease expired before rescheduling' using errcode='40001';end if;
  return v||jsonb_build_object('rescheduled',true);
 end if;
 if not app.wf_finish_step(s.id,p_lease,'done',v) then
  raise exception 'observation lease expired before commit' using errcode='40001';end if;
 return v;
end $$;
revoke all on function public.wf_observation_freshness(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_observation_freshness(uuid,uuid) to service_role;

-- Linking an already-held request to its assignment is a real transition to waiting.
-- The original status-only trigger missed the later assignment_run_id update.
create function app.project_initial_assignment_waiting() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.assignment_run_id is not null and new.status='on_hold' then
  update public.assignment_runs set status='waiting' where workspace_id=new.workspace_id and id=new.assignment_run_id and status in('queued','running');
 end if;
 return new;
end $$;
revoke all on function app.project_initial_assignment_waiting() from public,anon,authenticated,service_role;
create trigger assignment_initial_waiting after insert or update of assignment_run_id on public.action_requests
 for each row execute function app.project_initial_assignment_waiting();
update public.assignment_runs run set status='waiting' where run.status='queued' and exists(
 select 1 from public.action_requests request where request.workspace_id=run.workspace_id and request.assignment_run_id=run.id and request.status='on_hold');

-- Existing posture checks remain. Production admission recomputes independent freshness
-- under the existing locks even if an assessment or expiration worker has not run yet.
do $$ declare definition text;marker text;
begin
 definition:=pg_get_functiondef('public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb)'::regprocedure);
 marker:='checked := clock_timestamp();';
 if strpos(definition,marker)=0 then raise exception 'claim freshness extension marker missing';end if;
 definition:=replace(definition,marker,marker||E'\n  if not app.observation_current(p_workspace,a.id) then return jsonb_build_object(''status'',''observation_stale'',''proceed'',false);end if;');
 definition:=replace(definition,'checked + interval ''30 seconds'', a.posture_valid_until','checked + interval ''30 seconds'', app.observation_valid_until(p_workspace,a.id), a.posture_valid_until');
 execute definition;
 definition:=pg_get_functiondef('public.admit_gateway_execution(uuid,text,uuid,uuid,text,uuid,text,uuid,jsonb,text)'::regprocedure);
 marker:='checked:=clock_timestamp();'||E'\n  if a.posture_valid_until';
 if strpos(definition,marker)=0 then raise exception 'admission freshness extension marker missing';end if;
 definition:=replace(definition,marker,'checked:=clock_timestamp();'||E'\n  if not app.observation_current(p_workspace,a.id) then return jsonb_build_object(''status'',''observation_stale'',''proceed'',false);end if;\n  if a.posture_valid_until');
 definition:=replace(definition,'coalesce(d.expires_at,''infinity''),a.posture_valid_until','coalesce(d.expires_at,''infinity''),app.observation_valid_until(p_workspace,a.id),a.posture_valid_until');
 execute definition;
 definition:=pg_get_functiondef('public.wf_security_assess(uuid,uuid)'::regprocedure);
 marker:='app.authenticated_telemetry_at(a.workspace_id,a.id) is null or app.authenticated_telemetry_at(a.workspace_id,a.id)<v_now-interval ''24 hours''';
 if strpos(definition,marker)=0 then raise exception 'assessment freshness extension marker missing';end if;
 definition:=replace(definition,marker,'not app.observation_current(a.workspace_id,a.id)');
 execute definition;
end $$;

-- Read-only observation-clock override supports explicit controlled-view evaluation.
-- It is not accepted by any production authorization, lease or projection mutation.
create function public.agent_operational_state(p_workspace uuid,p_observed_at timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 with states as(
  select a.*,app.observation_freshness(a.workspace_id,a.id,p_observed_at) observation from public.agents a where a.workspace_id=p_workspace
 ), records as(
  select a.id agent_id,a.stable_id,a.connection_id,a.observation,
   jsonb_build_object('status',coalesce(c.status::text,'unavailable'),'can_discover',coalesce(c.can_discover,false),'can_enforce',coalesce(c.can_enforce,false),'last_seen_at',c.last_seen_at) connector,
   jsonb_build_object('classification',a.posture_classification,'confidence',a.posture_confidence,'valid_until',a.posture_valid_until,'assessment_current',coalesce(a.posture_valid_until>statement_timestamp() and a.posture_assessed_revision=a.security_revision,false)) posture,
   jsonb_build_object('freshness_allowed',(a.observation->>'freshness_allowed')::boolean,'status',case when (a.observation->>'freshness_allowed')::boolean then 'requires_final_admission' else 'blocked_observation' end,'limitations',jsonb_build_array('Observation freshness alone grants no execution authority; exact proposal, approvals, consent, scope, posture, fencing and final admission remain mandatory.')) enforcement,
   coalesce((select jsonb_agg(jsonb_build_object('run_id',run.id,'status',run.status,'human_approval',jsonb_build_object(
    'status',case when exists(select 1 from public.action_requests req where req.workspace_id=p_workspace and req.assignment_run_id=run.id and req.status='on_hold') then 'pending' else 'no_pending_review' end,
    'waiting_requests',(select count(*) from public.action_requests req where req.workspace_id=p_workspace and req.assignment_run_id=run.id and req.status='on_hold'),
    'required_approvals',(select coalesce(max(req.required_approvals),0) from public.action_requests req where req.workspace_id=p_workspace and req.assignment_run_id=run.id and req.status='on_hold'),
    'recorded_approvals',(select count(*) from public.approval_votes vote join public.action_requests req on req.id=vote.request_id and req.workspace_id=vote.workspace_id where req.workspace_id=p_workspace and req.assignment_run_id=run.id and req.status='on_hold' and vote.decision='approve')
   )) order by run.started_at desc,run.id) from public.assignment_runs run join public.governance_assignments assignment on assignment.id=run.assignment_id and assignment.workspace_id=run.workspace_id
   where run.workspace_id=p_workspace and assignment.agent_id=a.id),'[]'::jsonb) business_runs
  from states a left join public.connections c on c.workspace_id=p_workspace and c.id=a.connection_id
 ) select coalesce(jsonb_agg(to_jsonb(records) order by stable_id,agent_id),'[]'::jsonb) into result from records;
 return jsonb_build_object('evaluated_at',coalesce(p_observed_at,app.observation_clock()),'clock',case when p_observed_at is null then 'database_observation_clock' else 'controlled_observation_view' end,'agents',result);
end $$;
revoke all on function public.agent_operational_state(uuid,timestamptz) from public,anon,service_role;
grant execute on function public.agent_operational_state(uuid,timestamptz) to authenticated;

do $$ declare a record;begin
 for a in select workspace_id,id from public.agents loop perform app.refresh_agent_observation(a.workspace_id,a.id);end loop;
end $$;

do $$ declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.ingest_discovery_event(uuid,uuid,text,jsonb)'::regprocedure);
 marker:='v_observed > clock_timestamp()+interval ''5 minutes''';
 if strpos(definition,marker)=0 then raise exception 'authenticated observation clock extension marker missing';end if;
 definition:=replace(definition,marker,'v_observed > app.observation_clock()+interval ''5 minutes''');
 execute definition;
end $$;
