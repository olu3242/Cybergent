-- RC1/T35: current cached posture does not prove mandatory incident-state availability.
-- This read is only an availability gate. It neither assesses risk nor clears a hold.
create function app.require_incident_source(p_workspace uuid) returns void
language plpgsql volatile security definer set search_path='' as $$
begin
  perform i.id from public.incidents i where i.workspace_id=p_workspace limit 1;
exception when others then
  raise exception 'Mandatory incident state source unavailable; governed dispatch is held' using errcode='P0001';
end $$;
revoke all on function app.require_incident_source(uuid) from public,anon,authenticated,service_role;

-- Preserve the existing context contract and query; add availability before returning it.
create or replace function public.gateway_context(p_workspace uuid,p_connection uuid,p_agent_stable_id text,p_fingerprint text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
begin
  perform app.require_incident_source(p_workspace);
  return (
    with a as (select * from public.agents where workspace_id=p_workspace and stable_id=p_agent_stable_id)
    select jsonb_build_object(
      'connection',(select jsonb_build_object('id',id,'can_enforce',can_enforce,'status',status) from public.connections where id=p_connection and workspace_id=p_workspace),
      'policy',(select jsonb_build_object('version',p.version,'rules',
        coalesce((select jsonb_agg(jsonb_build_object(
          'id',r.id,'name',r.name,'priority',r.priority,'match',r.match,'response',r.response,
          'required_approvals',r.required_approvals,'approver_roles',r.approver_roles) order by r.priority)
          from public.policy_rules r where r.policy_id=p.id),'[]'::jsonb))
        from public.policies p where p.workspace_id=p_workspace and p.status='active'),
      'agent',(select to_jsonb(a) from a),
      'credential',(select jsonb_build_object('scope',c.scope,'expires_at',c.expires_at,'revoked_at',c.revoked_at)
        from public.agent_credentials c join a on a.id=c.agent_id where c.workspace_id=p_workspace and c.fingerprint=p_fingerprint),
      'delegations',coalesce((select jsonb_agg(jsonb_build_object(
        'id',d.id,'actions',d.actions,'resources',d.resources,'expires_at',d.expires_at,'revoked_at',d.revoked_at,
        'financial_limit',d.financial_limit,'destination_restrictions',d.destination_restrictions,
        'sensitivity_restrictions',d.sensitivity_restrictions,'parent_delegation_id',d.parent_delegation_id,
        'chain_verified_at',d.chain_verified_at)) from public.delegations d join a on a.id=d.agent_id where d.workspace_id=p_workspace),'[]'::jsonb)
    )
  );
end $$;
revoke all on function public.gateway_context(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.gateway_context(uuid,uuid,text,text) to service_role;

-- An issuer using a previously fetched context must also fail closed at insertion.
-- UPDATE reconciliation of an existing attempt is deliberately unaffected.
create function app.execution_requires_incident_source() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_workspace uuid;
begin
  select workspace_id into v_workspace from public.action_requests where id=new.request_id;
  if not found then raise exception 'Execution request not found' using errcode='P0002';end if;
  perform app.require_incident_source(v_workspace);
  return new;
end $$;
revoke all on function app.execution_requires_incident_source() from public,anon,authenticated,service_role;
create trigger execution_incident_source_available before insert on app.execution_attempts
  for each row execute function app.execution_requires_incident_source();
