-- T04: source-reported lifecycle is an observation projection, never execution authority.
-- Events and projection receipts are immutable; the existing Workflow OS owns delivery/retry.
create table public.external_lifecycle_runs (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces,
 connection_id uuid not null references public.connections,
 external_run_id text not null check(length(external_run_id) between 1 and 200),
 agent_id text not null check(length(agent_id) between 1 and 100),
 state text not null default 'pending' check(state in ('pending','running','waiting','completed','failed','cancelled')),
 terminal boolean not null default false,
 terminal_event_id uuid,
 latest_occurred_at timestamptz,
 latest_known_at timestamptz,
 projected_at timestamptz,
 event_count int not null default 0,
 unique(workspace_id,connection_id,external_run_id),
 unique(workspace_id,id),
 unique(workspace_id,connection_id,id),
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),
 check(terminal=(state in ('completed','failed','cancelled')))
);
create table public.external_lifecycle_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces,
 connection_id uuid not null references public.connections,
 run_id uuid not null,
 source_event_id text not null check(length(source_event_id) between 8 and 200),
 source_key_id uuid not null references public.api_keys,
 accepted_sequence bigint generated always as identity unique,
 event_type text not null check(event_type in ('run.started','run.step','run.waiting','run.closed')),
 terminal_state text check(terminal_state in ('completed','failed','cancelled')),
 occurred_at timestamptz,
 known_at timestamptz not null default clock_timestamp(),
 payload jsonb not null,
 unique(workspace_id,connection_id,source_event_id),
 unique(workspace_id,id),
 foreign key(workspace_id,connection_id,run_id) references public.external_lifecycle_runs(workspace_id,connection_id,id),
 check((event_type='run.closed')=(terminal_state is not null))
);
alter table public.external_lifecycle_runs add foreign key(workspace_id,terminal_event_id)
 references public.external_lifecycle_events(workspace_id,id);
create index external_lifecycle_history_idx on public.external_lifecycle_events(workspace_id,run_id,known_at,id);
create index external_lifecycle_occurrence_idx on public.external_lifecycle_events(workspace_id,occurred_at,known_at);
create table app.external_lifecycle_projections (
 event_id uuid primary key references public.external_lifecycle_events,
 disposition text not null check(disposition in ('applied','historical','terminal_preserved','conflicting_terminal')),
 projected_at timestamptz not null default clock_timestamp(),
 workflow_run_id uuid not null references public.workflow_runs,
 state_after text not null
);
alter table public.external_lifecycle_runs enable row level security;
alter table public.external_lifecycle_events enable row level security;
alter table app.external_lifecycle_projections enable row level security;
create policy external_runs_staff_read on public.external_lifecycle_runs for select to authenticated using(app.is_staff(workspace_id));
create policy external_events_staff_read on public.external_lifecycle_events for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.external_lifecycle_runs,public.external_lifecycle_events,app.external_lifecycle_projections from public,anon,authenticated,service_role;
revoke all on sequence public.external_lifecycle_events_accepted_sequence_seq from public,anon,authenticated,service_role;
grant select on public.external_lifecycle_runs,public.external_lifecycle_events to authenticated;
create trigger external_events_immutable before update or delete on public.external_lifecycle_events for each row execute function app.append_only();
create trigger external_projection_immutable before update or delete on app.external_lifecycle_projections for each row execute function app.append_only();

insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('external_lifecycle_projection',1,'External lifecycle projection',
 'Project authenticated source-reported external run observations. Never authorizes a governed action.',
 'An immutable external lifecycle event is accepted','{project}','active');

create function public.ingest_external_lifecycle_event(p_workspace uuid,p_connection uuid,p_key uuid,p_event jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.external_lifecycle_runs;e public.external_lifecycle_events;v_occurred timestamptz;
begin
 -- Broad compatibility keys are deliberately insufficient for lifecycle attribution.
 perform id from public.api_keys where workspace_id=p_workspace and id=p_key and connection_id=p_connection
  and revoked_at is null and 'discovery:write'=any(scopes) for share;
 if not found then raise exception 'connection-bound lifecycle source key required' using errcode='42501';end if;
 perform id from public.connections where workspace_id=p_workspace and id=p_connection and status='active' and can_discover for share;
 if not found then raise exception 'active lifecycle source connection required' using errcode='42501';end if;
 if jsonb_typeof(p_event) is distinct from 'object' or octet_length(p_event::text)>65536
  or length(coalesce(p_event->>'external_run_id','')) not between 1 and 200
  or length(coalesce(p_event->>'agent_id','')) not between 1 and 100
  or length(coalesce(p_event->>'source_event_id','')) not between 8 and 200
  or coalesce(p_event->>'event_type','') not in ('run.started','run.step','run.waiting','run.closed')
  or not(p_event ? 'occurred_at')
  or ((p_event->>'event_type'='run.closed') is distinct from (p_event->>'terminal_state' is not null))
  or (p_event->>'terminal_state' is not null and p_event->>'terminal_state' not in ('completed','failed','cancelled'))
  or jsonb_typeof(p_event->'metadata') is distinct from 'object' then
  raise exception 'invalid external lifecycle event' using errcode='22023';end if;
 v_occurred:=(p_event->>'occurred_at')::timestamptz;
 if v_occurred is not null and (not isfinite(v_occurred) or v_occurred>clock_timestamp()+interval '5 minutes') then
  raise exception 'invalid lifecycle source occurrence clock' using errcode='22023';end if;
 if exists(select 1 from public.agents where workspace_id=p_workspace and stable_id=p_event->>'agent_id'
  and connection_id is distinct from p_connection) then
  raise exception 'source agent belongs to a different connection' using errcode='42501';end if;
 -- One source lock orders acceptance and projection, including concurrent duplicate IDs.
 perform pg_advisory_xact_lock(hashtextextended('external-lifecycle:'||p_workspace::text||':'||p_connection::text,0));
 select * into e from public.external_lifecycle_events where workspace_id=p_workspace and connection_id=p_connection
  and source_event_id=p_event->>'source_event_id';
 if found then
  if e.payload is distinct from p_event then raise exception 'lifecycle source event ID reused with conflicting content' using errcode='P0001';end if;
  return jsonb_build_object('replay',true,'eventId',e.id,'runId',e.run_id,'knownAt',e.known_at,'sourceReported',true,'grantsExecutionAuthority',false);
 end if;
 insert into public.external_lifecycle_runs(workspace_id,connection_id,external_run_id,agent_id)
 values(p_workspace,p_connection,p_event->>'external_run_id',p_event->>'agent_id')
 on conflict(workspace_id,connection_id,external_run_id) do nothing;
 select * into r from public.external_lifecycle_runs where workspace_id=p_workspace and connection_id=p_connection
  and external_run_id=p_event->>'external_run_id' for update;
 if r.agent_id is distinct from p_event->>'agent_id' then raise exception 'external run source agent binding is immutable' using errcode='P0001';end if;
 insert into public.external_lifecycle_events(workspace_id,connection_id,run_id,source_event_id,source_key_id,event_type,terminal_state,occurred_at,payload)
 values(p_workspace,p_connection,r.id,p_event->>'source_event_id',p_key,p_event->>'event_type',p_event->>'terminal_state',v_occurred,p_event) returning * into e;
 perform app.wf_start(p_workspace,'external_lifecycle_projection','external_lifecycle_event',e.id,r.external_run_id,
  jsonb_build_object('external_run_id',r.id,'event_id',e.id),jsonb_build_array(jsonb_build_object('key','project','due_at',clock_timestamp())));
 return jsonb_build_object('replay',false,'eventId',e.id,'runId',r.id,'knownAt',e.known_at,'sourceReported',true,'grantsExecutionAuthority',false);
end $$;
revoke all on function public.ingest_external_lifecycle_event(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ingest_external_lifecycle_event(uuid,uuid,uuid,jsonb) to service_role;

create function public.wf_project_external_lifecycle(p_step uuid,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;w public.workflow_runs;r public.external_lifecycle_runs;e public.external_lifecycle_events;
 d text;n int:=0;v_state text;
begin
 s:=app.wf_leased(p_step,p_lease,'project');
 if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into w from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='external_lifecycle_projection';
 if not found then raise exception 'lifecycle projection workflow binding required' using errcode='42501';end if;
 select * into r from public.external_lifecycle_runs where workspace_id=w.workspace_id and id=(w.context->>'external_run_id')::uuid;
 if not found then raise exception 'external lifecycle run missing' using errcode='P0002';end if;
 perform pg_advisory_xact_lock(hashtextextended('external-lifecycle:'||r.workspace_id::text||':'||r.connection_id::text,0));
 select * into r from public.external_lifecycle_runs where id=r.id for update;
 -- Drain accepted events in durable knowledge order, regardless of worker claim order.
 for e in select event.* from public.external_lifecycle_events event where event.run_id=r.id
  and not exists(select 1 from app.external_lifecycle_projections p where p.event_id=event.id)
  order by event.accepted_sequence loop
  d:='applied';
  if r.terminal then
   d:=case when e.event_type='run.closed' and e.terminal_state<>r.state then 'conflicting_terminal'
    when e.occurred_at is not null and e.occurred_at<=(select occurred_at from public.external_lifecycle_events where id=r.terminal_event_id) then 'historical'
    else 'terminal_preserved' end;
  elsif e.event_type='run.closed' then
   r.state:=e.terminal_state;r.terminal:=true;r.terminal_event_id:=e.id;
  elsif r.latest_occurred_at is not null and (e.occurred_at is null or e.occurred_at<r.latest_occurred_at) then d:='historical';
  else r.state:=case when e.event_type='run.waiting' then 'waiting' else 'running' end;
  end if;
  r.latest_occurred_at:=greatest(r.latest_occurred_at,e.occurred_at);
  r.latest_known_at:=greatest(r.latest_known_at,e.known_at);r.event_count:=r.event_count+1;r.projected_at:=clock_timestamp();
  insert into app.external_lifecycle_projections(event_id,disposition,workflow_run_id,state_after)
   values(e.id,d,w.id,r.state);
  n:=n+1;
 end loop;
 update public.external_lifecycle_runs set state=r.state,terminal=r.terminal,terminal_event_id=r.terminal_event_id,
  latest_occurred_at=r.latest_occurred_at,latest_known_at=r.latest_known_at,projected_at=r.projected_at,event_count=r.event_count where id=r.id;
 v_state:=r.state;
 if not app.wf_finish_step(p_step,p_lease,'done',jsonb_build_object('projectedEvents',n,'externalRunId',r.external_run_id,
  'state',v_state,'sourceReported',true,'grantsExecutionAuthority',false)) then
  raise exception 'lifecycle projection lease expired' using errcode='40001';end if;
 return jsonb_build_object('projectedEvents',n,'state',v_state,'sourceReported',true,'grantsExecutionAuthority',false);
end $$;
revoke all on function public.wf_project_external_lifecycle(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_project_external_lifecycle(uuid,uuid) to service_role;

create function public.external_lifecycle_history(p_workspace uuid,p_connection uuid default null,p_external_run text default null,
 p_occurred_before timestamptz default null,p_known_before timestamptz default null,p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare records jsonb;runs jsonb;unknown_count int;
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 200 then raise exception 'lifecycle history limit must be1–200' using errcode='22023';end if;
 select count(*)::int into unknown_count from public.external_lifecycle_events e join public.external_lifecycle_runs r on r.id=e.run_id
  where e.workspace_id=p_workspace and e.occurred_at is null and (p_connection is null or r.connection_id=p_connection)
  and (p_external_run is null or r.external_run_id=p_external_run) and (p_known_before is null or e.known_at<=p_known_before);
 with filtered as (
  select e.*,r.external_run_id,r.agent_id,p.disposition,p.projected_at from public.external_lifecycle_events e
  join public.external_lifecycle_runs r on r.id=e.run_id left join app.external_lifecycle_projections p on p.event_id=e.id
  where e.workspace_id=p_workspace and (p_connection is null or e.connection_id=p_connection)
   and (p_external_run is null or r.external_run_id=p_external_run)
   and (p_occurred_before is null or e.occurred_at<=p_occurred_before) and (p_known_before is null or e.known_at<=p_known_before)
 ), limited as(select * from filtered order by occurred_at desc nulls last,known_at desc,accepted_sequence desc limit p_limit)
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'runId',run_id,'connectionId',connection_id,'externalRunId',external_run_id,
  'agentId',agent_id,'sourceEventId',source_event_id,'sourceSequence',accepted_sequence::text,'eventType',event_type,'terminalState',terminal_state,
  'occurredAt',occurred_at,'knownAt',known_at,'clockStatus',case when occurred_at is null then 'source_clock_unknown' else 'source_reported' end,
  'projectionDisposition',coalesce(disposition,'pending'),'projectedAt',projected_at)
  order by occurred_at desc nulls last,known_at desc,accepted_sequence desc),'[]') into records from limited;
 -- Reconstruct each historical state from all qualifying projected events, independent of display limit.
 with filtered as (
  select e.*,r.external_run_id,r.agent_id,p.disposition,p.projected_at from public.external_lifecycle_events e
  join public.external_lifecycle_runs r on r.id=e.run_id left join app.external_lifecycle_projections p on p.event_id=e.id
  where e.workspace_id=p_workspace and (p_connection is null or e.connection_id=p_connection)
   and (p_external_run is null or r.external_run_id=p_external_run)
   and (p_occurred_before is null or e.occurred_at<=p_occurred_before) and (p_known_before is null or e.known_at<=p_known_before)
 ), states as (
  select run_id,connection_id,external_run_id,agent_id,count(*)::int event_count,max(known_at) latest_known_at,max(projected_at) projected_at,
   coalesce((array_agg(terminal_state order by accepted_sequence) filter(where terminal_state is not null and disposition is not null and disposition<>'conflicting_terminal'))[1],
    (array_agg(case when event_type='run.waiting' then 'waiting' else 'running' end order by occurred_at desc nulls last,known_at desc,accepted_sequence desc)
     filter(where event_type<>'run.closed' and disposition is not null and disposition<>'terminal_preserved'))[1],'pending') state
  from filtered group by run_id,connection_id,external_run_id,agent_id
 ), limited as(select * from states order by latest_known_at desc,run_id limit p_limit)
 select coalesce(jsonb_agg(jsonb_build_object('id',run_id,'connectionId',connection_id,'externalRunId',external_run_id,'agentId',agent_id,
  'state',state,'terminal',state in ('completed','failed','cancelled'),'eventCount',event_count,'latestKnownAt',latest_known_at,
  'projectedAt',projected_at,'sourceReported',true,'grantsExecutionAuthority',false) order by latest_known_at desc,run_id),'[]') into runs from limited;
 return jsonb_build_object('runs',runs,'records',records,'occurredBefore',p_occurred_before,'knownBefore',p_known_before,'limit',p_limit,
  'unknownOccurrenceRecords',unknown_count,'unknownOccurrenceExcluded',p_occurred_before is not null,
  'sourceReported',true,'grantsExecutionAuthority',false);
end $$;
revoke all on function public.external_lifecycle_history(uuid,uuid,text,timestamptz,timestamptz,int) from public,anon,service_role;
grant execute on function public.external_lifecycle_history(uuid,uuid,text,timestamptz,timestamptz,int) to authenticated;
