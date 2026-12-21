-- These counters are advanced by trusted writers of requests, incidents, events
-- and evidence. End-user reads and incident updates do not require sequence access.
revoke all privileges on sequence
  public.request_ref_seq,
  public.incident_ref_seq,
  public.events_id_seq,
  public.evidence_id_seq,
  public.evidence_access_log_id_seq
from public, anon, authenticated;

-- Installed triggers continue to fire for authorized writes. Only a trusted
-- installer needs to reference these SECURITY DEFINER callbacks directly.
revoke execute on function
  app.guard_connector_installation(),
  app.guard_delegation_chain(),
  app.invalidate_delegation_children(),
  app.meter_security_service(),
  app.record_passport_history_event(),
  app.start_service_trial()
from public, anon, authenticated;

do $guard$
declare
  application_owner oid := (select relowner from pg_catalog.pg_class where oid = 'public.workspaces'::regclass);
begin
  execute format(
    'alter default privileges for role %I in schema public, app revoke all privileges on sequences from public, anon, authenticated',
    pg_get_userbyid(application_owner)
  );

  -- Detect inherited grants and global defaults that a schema-scoped REVOKE
  -- cannot remove. Leave unrelated owners and schemas to their administrators.
  if exists (
    select 1 from pg_catalog.pg_default_acl d
    cross join lateral pg_catalog.aclexplode(d.defaclacl) a
    where d.defaclrole = application_owner and d.defaclobjtype = 'S'
      and d.defaclnamespace in (0, 'app'::regnamespace, 'public'::regnamespace)
      and case when a.grantee = 0 then true else
        pg_has_role('anon', a.grantee, 'USAGE') or pg_has_role('authenticated', a.grantee, 'USAGE') end
  ) then
    raise exception 'Application owner has unresolved end-user sequence default privileges';
  end if;

  if exists (
    select 1 from unnest(array['anon','authenticated']) as r(role_name)
    cross join unnest(array[
      'public.request_ref_seq', 'public.incident_ref_seq', 'public.events_id_seq',
      'public.evidence_id_seq', 'public.evidence_access_log_id_seq'
    ]) as s(sequence_name)
    where has_sequence_privilege(r.role_name, s.sequence_name, 'SELECT, USAGE, UPDATE')
  ) then
    raise exception 'End-user access to an application counter remains';
  end if;

  if exists (
    select 1 from unnest(array['anon','authenticated']) as r(role_name)
    cross join unnest(array[
      'app.guard_connector_installation()', 'app.guard_delegation_chain()', 'app.invalidate_delegation_children()',
      'app.meter_security_service()', 'app.record_passport_history_event()', 'app.start_service_trial()'
    ]) as f(callback)
    where has_function_privilege(r.role_name, f.callback, 'EXECUTE')
  ) then
    raise exception 'End-user access to a trusted trigger callback remains';
  end if;
end
$guard$;
