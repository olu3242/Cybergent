-- W03/W09: attempted decisions are activity, never substitute discovery evidence.
create function app.authenticated_telemetry_at(p_workspace uuid,p_agent uuid) returns timestamptz language sql stable security definer set search_path='' as $$
 select max(e.observed_at) from public.agents a join public.connections c on c.workspace_id=a.workspace_id and c.id=a.connection_id
 join public.discovery_events e on e.workspace_id=a.workspace_id and e.connection_id=c.id and e.stable_id=a.stable_id
 where a.workspace_id=p_workspace and a.id=p_agent and c.status='active' and c.can_discover
$$;
revoke all on function app.authenticated_telemetry_at(uuid,uuid) from public,anon,authenticated;
do $$ declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.wf_security_assess(uuid,uuid)'::regprocedure);
 marker:='a.last_observed_at is null or a.last_observed_at<v_now-interval ''24 hours''';
 if strpos(definition,marker)=0 then raise exception 'authenticated telemetry freshness extension marker missing';end if;
 definition:=replace(definition,marker,'app.authenticated_telemetry_at(a.workspace_id,a.id) is null or app.authenticated_telemetry_at(a.workspace_id,a.id)<v_now-interval ''24 hours''');
 definition:=replace(definition,'if a.last_observed_at<v_now-interval ''7 days'' and v_delegate','if app.authenticated_telemetry_at(a.workspace_id,a.id)<v_now-interval ''7 days'' and v_delegate');
 definition:=replace(definition,'''last_observed_at'',a.last_observed_at','''last_activity_at'',a.last_observed_at,''last_authenticated_telemetry_at'',app.authenticated_telemetry_at(a.workspace_id,a.id)');
 execute definition;
 definition:=pg_get_functiondef('public.ingest_discovery_event(uuid,uuid,text,jsonb)'::regprocedure);
 marker:='if found and v_agent.last_observed_at is not null and v_agent.last_observed_at>=v_observed then';
 if strpos(definition,marker)=0 then raise exception 'discovery observation ordering extension marker missing';end if;
 definition:=replace(definition,marker,'if found and exists(select 1 from public.discovery_events prior where prior.workspace_id=p_workspace and prior.stable_id=v_stable and prior.id<>v_event.id and prior.observed_at>=v_observed) then');
 definition:=replace(definition,'update public.agents set last_observed_at=v_observed,observed_owner=v_owner','update public.agents set last_observed_at=greatest(last_observed_at,v_observed),observed_owner=v_owner');
 execute definition;
end $$;
create trigger agent_source_security_change after update of connection_id on public.agents for each row
 when(old.connection_id is distinct from new.connection_id) execute function app.invalidate_agent_security();

-- Freshness itself is material evidence even when the observed tool/permission
-- inventory is unchanged. Duplicate, older and equal-time source events do not
-- create another freshness reassessment.
create function app.discovery_refreshes_security() returns trigger language plpgsql security definer set search_path='' as $$
declare agent uuid;
begin
 select id into agent from public.agents where workspace_id=new.workspace_id and stable_id=new.stable_id and connection_id=new.connection_id;
 if agent is not null and not exists(select 1 from public.discovery_events prior where prior.workspace_id=new.workspace_id and prior.connection_id=new.connection_id
   and prior.stable_id=new.stable_id and prior.id<>new.id and prior.observed_at>=new.observed_at) then
  perform app.queue_security_assessment(new.workspace_id,agent);
 end if;
 return new;
end $$;
create trigger discovery_freshness_security after insert on public.discovery_events for each row execute function app.discovery_refreshes_security();
revoke all on function app.discovery_refreshes_security() from public,anon,authenticated;
