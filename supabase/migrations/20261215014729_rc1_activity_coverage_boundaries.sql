-- Existing temporal API: disclose the actual retained observation boundary.
-- These bounds do not claim complete collection or a verified purge horizon.
create or replace function public.activity_as_of(p_workspace uuid,p_occurred_before timestamptz default null,p_known_before timestamptz default null,p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;unknown_count int;coverage jsonb;
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 if p_limit is null or p_limit<1 or p_limit>200 then raise exception 'activity limit must be1–200' using errcode='22023';end if;
 select count(*)::int into unknown_count from public.events where workspace_id=p_workspace and received_at is null
  and (p_occurred_before is null or occurred_at<=p_occurred_before);
 with retained as (
  select occurred_at,received_at known_at from public.events where workspace_id=p_workspace
  union all select observed_at,created_at from public.discovery_events where workspace_id=p_workspace
 ) select jsonb_build_object('basis','retained_recorded_observations',
  'earliestOccurredAt',min(occurred_at),'latestOccurredAt',max(occurred_at),'earliestKnownAt',min(known_at),'latestKnownAt',max(known_at),
  'recordedCount',count(*),'unknownKnowledgeRecords',count(*) filter(where known_at is null),'emptyHistory',count(*)=0,
  'requestedBeforeObservedHistory',coalesce(p_occurred_before<min(occurred_at),false) or coalesce(p_known_before<min(known_at),false),
  'completeHistory',false,'purgeBoundaryVerified',false) into coverage from retained;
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
 return jsonb_build_object('records',result,'occurredBefore',p_occurred_before,'knownBefore',p_known_before,'limit',p_limit,'coverage',coverage,
  'legacyUnknownKnowledgeRecords',unknown_count,'unknownKnowledgeExcluded',p_known_before is not null,
  'limitations',jsonb_build_array('This is a bounded view of recorded observations, not a claim that every external event was observed.',
   'A late observation can refine event history without replacing current authoritative lifecycle or execution state.',
   'Legacy operational events with unknown receipt time are excluded from knowledge-time queries; no receipt time was fabricated.',
   'Coverage bounds describe currently retained observations; they do not verify complete collection or a physical retention purge boundary.'));
end $$;
revoke all on function public.activity_as_of(uuid,timestamptz,timestamptz,int) from public,anon,service_role;
grant execute on function public.activity_as_of(uuid,timestamptz,timestamptz,int) to authenticated;
