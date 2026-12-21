-- W08/W09: immutable per-connection gateway credentials; existing broad keys
-- remain explicitly identifiable compatibility credentials, never new defaults.
alter table public.api_keys add column connection_id uuid,
 add constraint api_key_connection_same_ws foreign key(workspace_id,connection_id) references public.connections(workspace_id,id);
grant select(connection_id) on public.api_keys to authenticated;
create function app.immutable_gateway_key_binding() returns trigger language plpgsql set search_path='' as $$
begin
 if new.workspace_id is distinct from old.workspace_id or new.connection_id is distinct from old.connection_id then
  raise exception 'gateway key tenant and connection bindings are immutable; issue a new key' using errcode='42501';end if;
 return new;
end $$;
create trigger api_key_binding_immutable before update on public.api_keys for each row execute function app.immutable_gateway_key_binding();

create function public.admin_issue_api_key(p_workspace uuid,p_name text,p_prefix text,p_hash text,p_scopes text[],p_rotate_from uuid,p_connection uuid,p_allow_broad boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.api_keys;previous public.api_keys;label text:=btrim(coalesce(p_name,''));
begin
 perform app.require_role(p_workspace,'{owner,integration_admin}');
 if coalesce(p_prefix,'')!~'^[a-z0-9]{8}$' or coalesce(p_hash,'')!~'^[0-9a-f]{64}$' then perform app.invalid('malformed key material');end if;
 if p_rotate_from is not null then
  select * into previous from public.api_keys where workspace_id=p_workspace and id=p_rotate_from for update;
  if not found then raise exception 'key not found' using errcode='P0002';end if;
  if previous.revoked_at is not null then raise exception 'key is already revoked or rotated' using errcode='P0001';end if;
  if p_connection is not null and p_connection is distinct from previous.connection_id then raise exception 'rotation cannot change the key connection binding' using errcode='42501';end if;
  p_connection:=previous.connection_id;p_scopes:=coalesce(p_scopes,previous.scopes);label:=coalesce(nullif(label,''),previous.name);
 elsif p_connection is null and not coalesce(p_allow_broad,false) then
  raise exception 'select an active connector or explicitly request a broad compatibility key' using errcode='22023';
 end if;
 if p_connection is not null then
  perform id from public.connections where workspace_id=p_workspace and id=p_connection and status='active' for share;
  if not found then raise exception 'active tenant connection required' using errcode='42501';end if;
 end if;
 if length(label) not between 1 and 80 then perform app.invalid('name is required (1-80 characters)');end if;
 if previous.id is not null then update public.api_keys set revoked_at=clock_timestamp(),revoked_by=auth.uid() where id=previous.id;end if;
 insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes,created_by,rotated_from,connection_id)
  values(p_workspace,label,p_prefix,p_hash,coalesce(p_scopes,'{decisions:write,outcomes:write}'),auth.uid(),previous.id,p_connection) returning * into v;
 perform app.audit(p_workspace,case when previous.id is null then 'admin.api_key.issued' else 'admin.api_key.rotated' end,'api_key',v.id::text,'Gateway credential issued with explicit connection scope',
  jsonb_build_object('prefix',v.prefix,'scopes',v.scopes,'connection_id',v.connection_id,'broad_compatibility',v.connection_id is null,'rotated_from_prefix',previous.prefix),previous.id is not null);
 return jsonb_build_object('id',v.id,'name',v.name,'prefix',v.prefix,'scopes',v.scopes,'connection_id',v.connection_id,'broad_compatibility',v.connection_id is null,
  'created_at',v.created_at,'rotated_from',previous.id,'revoked_prefix',previous.prefix);
end $$;
revoke all on function public.admin_issue_api_key(uuid,text,text,text,text[],uuid,uuid,boolean) from public,anon,service_role;
grant execute on function public.admin_issue_api_key(uuid,text,text,text,text[],uuid,uuid,boolean) to authenticated;

-- Existing six-argument integrations are an explicit legacy/broad compatibility
-- entry point. New installation UI/API always uses the connection-aware contract.
create or replace function public.admin_issue_api_key(p_workspace uuid,p_name text,p_prefix text,p_hash text,p_scopes text[] default null,p_rotate_from uuid default null)
returns jsonb language sql security definer set search_path='' as $$
 select public.admin_issue_api_key(p_workspace,p_name,p_prefix,p_hash,p_scopes,p_rotate_from,null,true)
$$;
create or replace function public.gateway_key(p_prefix text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'workspace_id',workspace_id,'key_hash',key_hash,'scopes',scopes,'connection_id',connection_id,'binding_version',1)
 from public.api_keys where prefix=p_prefix and revoked_at is null
$$;

create function app.require_gateway_connection(p_workspace uuid,p_key uuid,p_connection uuid,p_scope text) returns void language plpgsql security definer set search_path='' as $$
declare k public.api_keys;
begin
 select * into k from public.api_keys where workspace_id=p_workspace and id=p_key and revoked_at is null and p_scope=any(scopes);
 if not found or (k.connection_id is not null and k.connection_id is distinct from p_connection) then
  raise exception 'gateway key is not authorized for this connection' using errcode='42501';end if;
end $$;
revoke all on function app.require_gateway_connection(uuid,uuid,uuid,text),app.immutable_gateway_key_binding() from public,anon,authenticated;

-- Keep each existing engine authoritative; extend its admission checks in place.
do $$ declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.record_gateway_decision(uuid,uuid,jsonb)'::regprocedure);
 marker:='  perform pg_advisory_xact_lock(hashtext(''protected-admission:''||p_workspace::text));';
 if strpos(definition,marker)=0 then raise exception 'decision connection binding extension marker missing';end if;
 definition:=replace(definition,marker,'  perform app.require_gateway_connection(p_workspace,p_key,nullif(p->>''connection_id'','''')::uuid,''decisions:write'');'||chr(10)||marker);execute definition;
 definition:=pg_get_functiondef('public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb)'::regprocedure);
 if strpos(definition,marker)=0 then raise exception 'claim connection binding extension marker missing';end if;
 definition:=replace(definition,marker,'  perform app.require_gateway_connection(p_workspace,p_key,p_connection,''decisions:write'');'||chr(10)||marker);execute definition;
 definition:=pg_get_functiondef('public.ingest_discovery_event(uuid,uuid,text,jsonb)'::regprocedure);
 marker:='  perform id from public.api_keys';
 if strpos(definition,marker)=0 then raise exception 'discovery connection binding extension marker missing';end if;
 definition:=replace(definition,marker,'  perform app.require_gateway_connection(p_workspace,p_key::uuid,p_connection,''discovery:write'');'||chr(10)||marker);execute definition;
 definition:=pg_get_functiondef('public.gateway_check_connection(uuid,uuid,uuid)'::regprocedure);
 marker:='  select * into v from connections';
 if strpos(definition,marker)=0 then raise exception 'check connection binding extension marker missing';end if;
 definition:=replace(definition,marker,'  perform app.require_gateway_connection(p_workspace,p_key,p_connection,''decisions:write'');'||chr(10)||marker);execute definition;
 definition:=pg_get_functiondef('public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb,jsonb)'::regprocedure);
 marker:='  v_actions:=coalesce(app.text_array';
 if strpos(definition,marker)=0 then raise exception 'handshake source binding extension marker missing';end if;
 definition:=replace(definition,marker,
  '  if nullif(p_verification->>''source_connection_id'','''') is not null then'||chr(10)||
  '    perform id from public.connections where workspace_id=p_workspace and id=(p_verification->>''source_connection_id'')::uuid and status=''active'' and can_verify for share;'||chr(10)||
  '    if not found or (v_agent.connection_id is not null and v_agent.connection_id is distinct from (p_verification->>''source_connection_id'')::uuid) then raise exception ''external identity source binding unavailable or mismatched'' using errcode=''28000'';end if;'||chr(10)||
  '    if v_agent.connection_id is null then update public.agents set connection_id=(p_verification->>''source_connection_id'')::uuid where workspace_id=p_workspace and id=v_agent.id;end if;'||chr(10)||
  '  end if;'||chr(10)||marker);execute definition;
end $$;
