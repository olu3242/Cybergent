-- NULL preserves the authority explicitly granted to the pre-expiry key inventory.
alter table public.api_keys add column expires_at timestamptz
  check (expires_at is null or isfinite(expires_at));
grant select(expires_at) on public.api_keys to authenticated;

-- Keep one issuer and the existing atomic rotation, binding and audit logic.
-- Old six/eight-argument integrations reach the same nine-argument implementation.
do $migration$
declare
  body text;
begin
  select prosrc into strict body from pg_proc where oid='public.admin_issue_api_key(uuid,text,text,text,text[],uuid,uuid,boolean)'::regprocedure;
  if strpos(body,'if p_connection is not null then')=0
    or strpos(body,'rotated_from,connection_id)')=0
    or strpos(body,'previous.id,p_connection) returning')=0 then
    raise exception 'gateway issuance contract changed';
  end if;
  body := replace(body,'if p_connection is not null then',$patch$
    if previous.id is not null then
      if p_expires_at is not null and p_expires_at is distinct from previous.expires_at then
        raise exception 'rotation must retain the original expiration' using errcode='22023';
      end if;
      p_expires_at := previous.expires_at;
    end if;
    if p_expires_at is not null and (not isfinite(p_expires_at) or p_expires_at <= clock_timestamp()) then
      raise exception 'gateway key expiration must be in the future' using errcode='22023';
    end if;
    if p_connection is not null then$patch$);
  body := replace(body,'rotated_from,connection_id)','rotated_from,connection_id,expires_at)');
  body := replace(body,'previous.id,p_connection) returning','previous.id,p_connection,p_expires_at) returning');
  body := replace(body,'''broad_compatibility'',v.connection_id is null','''expires_at'',v.expires_at,''broad_compatibility'',v.connection_id is null');
  execute format('create function public.admin_issue_api_key(p_workspace uuid,p_name text,p_prefix text,p_hash text,p_scopes text[],p_rotate_from uuid,p_connection uuid,p_allow_broad boolean,p_expires_at timestamptz) returns jsonb language plpgsql security definer set search_path='''' as %L', body);
end $migration$;
revoke all on function public.admin_issue_api_key(uuid,text,text,text,text[],uuid,uuid,boolean,timestamptz) from public,anon,service_role;
grant execute on function public.admin_issue_api_key(uuid,text,text,text,text[],uuid,uuid,boolean,timestamptz) to authenticated;

create or replace function public.admin_issue_api_key(p_workspace uuid,p_name text,p_prefix text,p_hash text,p_scopes text[],p_rotate_from uuid,p_connection uuid,p_allow_broad boolean default false)
returns jsonb language sql security definer set search_path='' as $$
  select public.admin_issue_api_key(p_workspace,p_name,p_prefix,p_hash,p_scopes,p_rotate_from,p_connection,p_allow_broad,null)
$$;

create or replace function public.gateway_key(p_prefix text) returns jsonb
language sql volatile security definer set search_path='' as $$
  select jsonb_build_object('id',id,'workspace_id',workspace_id,'key_hash',key_hash,'scopes',scopes,
    'connection_id',connection_id,'binding_version',1,'expires_at',expires_at)
  from public.api_keys where prefix=p_prefix and revoked_at is null
    and (expires_at is null or expires_at>clock_timestamp())
$$;

create or replace function app.require_gateway_connection(p_workspace uuid,p_key uuid,p_connection uuid,p_scope text)
returns void language plpgsql security definer set search_path='' as $$
declare k public.api_keys;
begin
  select * into k from public.api_keys where workspace_id=p_workspace and id=p_key;
  if k.id is null or k.revoked_at is not null or k.expires_at <= clock_timestamp()
    or not (p_scope=any(k.scopes)) or (k.connection_id is not null and k.connection_id is distinct from p_connection) then
    raise exception 'gateway key is not authorized for this connection' using errcode='42501';
  end if;
end $$;

-- Extend the active, reviewed SQL functions in place. Match the exact key
-- predicate, preserving distinct checks for agent credentials and delegations.
do $migration$
declare
  target record;
  definition text;
begin
  for target in select * from (values
    ('public.admit_gateway_execution(uuid,text,uuid,uuid,text,uuid,text,uuid,jsonb,text)', 'id=p_key and revoked_at is null','expires_at'),
    ('public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb)', 'id = p_key and revoked_at is null','expires_at'),
    ('public.ingest_discovery_event(uuid,uuid,text,jsonb)', 'revoked_at is null and ''discovery:write''=any(scopes)','expires_at'),
    ('public.ingest_external_lifecycle_event(uuid,uuid,uuid,jsonb)', 'revoked_at is null and ''discovery:write''=any(scopes)','expires_at'),
    ('public.configure_independent_outcome_verifier(uuid,uuid,uuid,text,text)', 'k.revoked_at is null','k.expires_at'),
    ('public.record_independent_no_effect(uuid,uuid,uuid,uuid,uuid,text,text,text,text,timestamptz,timestamptz,text)', 'k.revoked_at is null','k.expires_at'),
    ('public.reconcile_assignment_reservation(uuid,uuid,bigint)', 'k.revoked_at is null','k.expires_at')
  ) as targets(signature, marker, expiry) loop
    definition := pg_get_functiondef(target.signature::regprocedure);
    if strpos(definition,target.marker)=0 then raise exception 'gateway key predicate missing in %',target.signature; end if;
    execute replace(definition,target.marker,target.marker||format(' and (%s is null or %s>clock_timestamp())',target.expiry,target.expiry));
  end loop;

  -- Recheck after waiting for the protected admission lock as well as at first entry.
  definition := pg_get_functiondef('public.record_gateway_decision(uuid,uuid,jsonb)'::regprocedure);
  if strpos(definition,'result := public.record_decision')=0 then raise exception 'decision persistence marker missing'; end if;
  execute replace(definition,'result := public.record_decision',
    'perform app.require_gateway_connection(p_workspace,p_key,nullif(p->>''connection_id'','''')::uuid,''decisions:write'');'||chr(10)||'  result := public.record_decision');

  -- A persisted grant must never outlive the key that authorized it, even if the
  -- caller waits until the last instant to dispatch. PostgreSQL LEAST ignores
  -- the NULL expiration of legacy keys.
  for target in select * from (values
    ('public.admit_gateway_execution(uuid,text,uuid,uuid,text,uuid,text,uuid,jsonb,text)', 'least(attempt.valid_until,'),
    ('public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb)', 'least(r.expires_at,')
  ) as limits(signature, marker) loop
    definition := pg_get_functiondef(target.signature::regprocedure);
    if strpos(definition,target.marker)=0 then raise exception 'grant deadline missing in %',target.signature; end if;
    execute replace(definition,target.marker,target.marker||'(select k.expires_at from public.api_keys k where k.id=p_key and k.workspace_id=p_workspace),');
  end loop;

  -- Waits for request, connector or assignment locks may cross the deadline.
  -- A late success raises in the same transaction, rolling back its writes.
  for target in select * from (values
    ('public.record_gateway_decision(uuid,uuid,jsonb)', 'return result;', 'p_key,r.connection_id,''decisions:write'''),
    ('public.admit_gateway_execution(uuid,text,uuid,uuid,text,uuid,text,uuid,jsonb,text)', 'return jsonb_build_object(''status'',''admission_granted''', 'p_key,p_connection,''decisions:write'''),
    ('public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb)', 'return jsonb_build_object(''status'',''dispatch_granted''', 'p_key,p_connection,''decisions:write'''),
    ('public.gateway_check_connection(uuid,uuid,uuid)', 'return jsonb_build_object(''connection_id''', 'p_key,p_connection,''decisions:write'''),
    ('public.ingest_discovery_event(uuid,uuid,text,jsonb)', 'return jsonb_build_object(', 'p_key::uuid,p_connection,''discovery:write'''),
    ('public.ingest_external_lifecycle_event(uuid,uuid,uuid,jsonb)', 'return jsonb_build_object(', 'p_key,p_connection,''discovery:write'''),
    ('public.configure_independent_outcome_verifier(uuid,uuid,uuid,text,text)', 'return to_jsonb(v);', 'p_key,p_connection,''outcomes:write'''),
    ('public.record_independent_no_effect(uuid,uuid,uuid,uuid,uuid,text,text,text,text,timestamptz,timestamptz,text)', 'return jsonb_build_object(''attestation_id''', 'p_authenticated_key,verifier.connection_id,''outcomes:write'''),
    ('public.reconcile_assignment_reservation(uuid,uuid,bigint)', 'return jsonb_build_object(''released'',true', 'verifier.api_key_id,verifier.connection_id,''outcomes:write''')
  ) as checks(signature, marker, arguments) loop
    definition := pg_get_functiondef(target.signature::regprocedure);
    if strpos(definition,target.marker)=0 then raise exception 'final key check missing in %',target.signature; end if;
    execute replace(definition,target.marker,'perform app.require_gateway_connection(p_workspace,'||target.arguments||'); '||target.marker);
  end loop;
end $migration$;

-- The bearer credential comes from the authenticated route. Service-only
-- imports keep their original functions. Each bearer operation rechecks
-- the key after domain processing so expiry cancels the whole write.
create function public.record_external_handshake(
  p_workspace uuid,p_issuer uuid,p_subject text,p_audience text,p_jti text,p_fingerprint text,
  p_expires_at timestamptz,p_stable_id text,p_name text,p_delegation jsonb,p_verification jsonb,p_key uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  connection_id uuid := (p_verification->>'source_connection_id')::uuid;
  result jsonb;
begin
  perform app.require_gateway_connection(p_workspace,p_key,connection_id,'handshake:write');
  result := public.record_external_handshake(p_workspace,p_issuer,p_subject,p_audience,p_jti,p_fingerprint,
    p_expires_at,p_stable_id,p_name,p_delegation,p_verification);
  perform app.require_gateway_connection(p_workspace,p_key,connection_id,'handshake:write');
  return result;
end $$;

create function public.report_authenticated_gateway_outcome(
  p_workspace uuid,p_request uuid,p_binding text,p_confirmed boolean,p_receipt jsonb,p_key uuid,p_attempt uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare bound_connection uuid; result jsonb;
begin
  select connection_id into bound_connection from public.action_requests where workspace_id=p_workspace and id=p_request for update;
  if not found then raise exception 'request not found' using errcode='P0002'; end if;
  perform app.require_gateway_connection(p_workspace,p_key,bound_connection,'outcomes:write');
  if p_attempt is null then
    result := public.report_outcome(p_workspace,p_request,p_binding,p_confirmed,p_receipt);
  else
    result := public.report_gateway_resume_outcome(p_workspace,p_request,p_binding,p_attempt,p_confirmed,p_receipt);
  end if;
  perform app.require_gateway_connection(p_workspace,p_key,bound_connection,'outcomes:write');
  return result;
end $$;

revoke all on function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb,jsonb,uuid),
  public.report_authenticated_gateway_outcome(uuid,uuid,text,boolean,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb,jsonb,uuid),
  public.report_authenticated_gateway_outcome(uuid,uuid,text,boolean,jsonb,uuid,uuid) to service_role;
