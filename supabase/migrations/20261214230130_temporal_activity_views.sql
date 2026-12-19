-- R08: preserve occurrence and knowledge time without inventing knowledge time for legacy events.
alter table public.events add column received_at timestamptz;
alter table public.events alter column received_at set default clock_timestamp();
alter table public.discovery_events alter column created_at set default clock_timestamp();
create index events_ws_received_idx on public.events(workspace_id,received_at desc) where received_at is not null;
create index discovery_ws_received_idx on public.discovery_events(workspace_id,created_at desc);

create function public.activity_as_of(p_workspace uuid,p_occurred_before timestamptz default null,p_known_before timestamptz default null,p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;unknown_count int;
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 if p_limit is null or p_limit<1 or p_limit>200 then raise exception 'activity limit must be1–200' using errcode='22023';end if;
 select count(*)::int into unknown_count from public.events where workspace_id=p_workspace and received_at is null
  and (p_occurred_before is null or occurred_at<=p_occurred_before);
 with observations as(
  select 'event:'||e.id::text id,'operational_event' source_kind,e.type,e.summary,e.outcome::text outcome,
   e.occurred_at occurred_at,e.received_at known_at,e.actor_type source,e.subject_type,e.subject_id
  from public.events e where e.workspace_id=p_workspace and (p_occurred_before is null or e.occurred_at<=p_occurred_before)
   and (p_known_before is null or (e.received_at is not null and e.received_at<=p_known_before))
  union all
  select 'discovery:'||d.id::text,'discovery_observation','agent.observed','Authenticated source observed '||d.stable_id,
   null::text,d.observed_at,d.created_at,d.connection_id::text,'agent',d.stable_id
  from public.discovery_events d where d.workspace_id=p_workspace and (p_occurred_before is null or d.observed_at<=p_occurred_before)
   and (p_known_before is null or d.created_at<=p_known_before)
 ), limited as(select * from observations order by occurred_at desc,known_at desc nulls last,id limit p_limit)
 select coalesce(jsonb_agg(to_jsonb(limited) order by occurred_at desc,known_at desc nulls last,id),'[]'::jsonb) into result from limited;
 return jsonb_build_object('records',result,'occurredBefore',p_occurred_before,'knownBefore',p_known_before,'limit',p_limit,
  'legacyUnknownKnowledgeRecords',unknown_count,'unknownKnowledgeExcluded',p_known_before is not null,
  'limitations',jsonb_build_array('This is a bounded view of recorded observations, not a claim that every external event was observed.',
   'A late observation can refine event history without replacing current authoritative lifecycle or execution state.',
   'Legacy operational events with unknown receipt time are excluded from knowledge-time queries; no receipt time was fabricated.'));
end $$;
revoke all on function public.activity_as_of(uuid,timestamptz,timestamptz,int) from public,anon,service_role;
grant execute on function public.activity_as_of(uuid,timestamptz,timestamptz,int) to authenticated;
