-- B55: optional, finite M365 permission observations on the existing connector queue.
-- The unchanged v1 manifest remains the default. No Microsoft mutation is supported.
alter table public.connector_installations add column permission_inventory jsonb,
 add column permission_authorized_by uuid references auth.users,
 add column permission_authorized_at timestamptz;

create function app.microsoft365_permission_authorized(i public.connector_installations) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(i.manifest_id='microsoft365' and app.connector_installation_authorized(i)
  and i.permission_inventory->>'installationRevision'=i.revision::text
  and (i.permission_inventory->>'approvedUntil')::timestamptz>clock_timestamp()
  and app.recovery_account_current(i.permission_authorized_by)
  and exists(select 1 from public.memberships where workspace_id=i.workspace_id and user_id=i.permission_authorized_by and role='owner'),false)
$$;
revoke all on function app.microsoft365_permission_authorized(public.connector_installations) from public,anon,authenticated,service_role;

create function public.configure_microsoft365_permission_inventory(p_workspace uuid,p_connection uuid,p_revision bigint,p_principals uuid[],p_delegated boolean,p_until timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i public.connector_installations;next_revision bigint;
begin
 perform app.require_role(p_workspace,'{owner}');perform app.require_fresh_approval_mfa();perform app.recovery_actor_current();
 perform 1 from public.connections where workspace_id=p_workspace and id=p_connection and status='active' for update;
 if not found then raise exception 'Active owned connection required' using errcode='42501';end if;
 select * into i from public.connector_installations where workspace_id=p_workspace and connection_id=p_connection for update;
 if i.connection_id is null or i.manifest_id<>'microsoft365' or not app.connector_installation_authorized(i) or i.revision is distinct from p_revision then raise exception 'Current Microsoft installation revision required' using errcode='42501';end if;
 if p_principals is null or cardinality(p_principals)>5 or array_position(p_principals,null) is not null
  or cardinality(p_principals)<>(select count(distinct x) from unnest(p_principals) x) or p_delegated is null
  or (cardinality(p_principals)>0 and (p_until is null or p_until<=clock_timestamp() or p_until>least(i.enabled_until,clock_timestamp()+interval '7 days')))
  or (p_delegated and not 'Directory.Read.All'=any(i.approved_scopes)) then raise exception 'Bounded explicit read targets, expiry and separately approved directory scope required' using errcode='22023';end if;
 if exists(select 1 from unnest(p_principals) target where not exists(select 1 from public.connector_candidates candidate join public.connector_sync_receipts receipt on receipt.id=candidate.last_snapshot_id
  where candidate.workspace_id=p_workspace and candidate.connection_id=p_connection and candidate.external_id=target::text and candidate.kind='workload_candidate' and candidate.presence='observed'
  and receipt.revision=i.revision and receipt.snapshot->>'providerTenant'=i.expected_tenant and receipt.snapshot->>'status'='observed' and candidate.last_seen_at>clock_timestamp()-make_interval(secs=>i.poll_seconds*2)))
 then raise exception 'Fresh current-installation observed service principals required' using errcode='42501';end if;
 next_revision:=i.revision+1;
 update public.connector_installations set revision=next_revision,
  permission_inventory=case when cardinality(p_principals)=0 then null else jsonb_build_object('servicePrincipalIds',p_principals,'includeDelegatedGrants',p_delegated,'approvedUntil',to_char(p_until at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'installationRevision',next_revision) end,
  permission_authorized_by=case when cardinality(p_principals)=0 then null else auth.uid() end,
  permission_authorized_at=case when cardinality(p_principals)=0 then null else clock_timestamp() end,
  last_status='configured',last_success_at=null,next_poll_at=clock_timestamp()
 where connection_id=p_connection returning * into i;
 perform app.audit(p_workspace,'connector.microsoft_permissions_configured','connection',p_connection::text,'Optional Microsoft permission candidate reads explicitly configured; no agent or business authority',
  jsonb_build_object('revision',i.revision,'permission_inventory',i.permission_inventory,'authorizer',i.permission_authorized_by,'read_routes',case when cardinality(p_principals)=0 then '[]'::jsonb when p_delegated then '["GET /v1.0/servicePrincipals/{approvedId}/appRoleAssignments","GET /v1.0/servicePrincipals/{approvedId}/oauth2PermissionGrants"]'::jsonb else '["GET /v1.0/servicePrincipals/{approvedId}/appRoleAssignments"]'::jsonb end,'provider_revocation','unverified','authority','none'),true);
 perform app.queue_connector_sync(p_workspace,p_connection);return to_jsonb(i);
end $$;
revoke all on function public.configure_microsoft365_permission_inventory(uuid,uuid,bigint,uuid[],boolean,timestamptz) from public,anon,service_role;
grant execute on function public.configure_microsoft365_permission_inventory(uuid,uuid,bigint,uuid[],boolean,timestamptz) to authenticated;

-- Any ordinary installation revision change clears this separately approved option.
-- The dedicated RPC atomically binds its replacement policy to the new revision.
create function app.microsoft_permission_configuration_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.revision is distinct from new.revision and new.permission_inventory->>'installationRevision' is distinct from new.revision::text then
  new.permission_inventory:=null;new.permission_authorized_by:=null;new.permission_authorized_at:=null;
 end if;return new;
end $$;
create trigger microsoft_permission_configuration_changed before update on public.connector_installations for each row execute function app.microsoft_permission_configuration_changed();

-- Permanently expire the option when its distinct owner loses role, enrolled MFA,
-- or account assurance. Regranting a role/factor/account cannot resurrect it.
create function app.expire_microsoft_permission_owner(p_user uuid,p_workspace uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare target record;
begin
 for target in select workspace_id,connection_id from public.connector_installations where permission_authorized_by=p_user and permission_inventory is not null and (p_workspace is null or workspace_id=p_workspace) order by connection_id loop
  perform 1 from public.connections where workspace_id=target.workspace_id and id=target.connection_id for update;
  update public.connector_installations set revision=revision+1,last_status='permission_owner_reauthorization_required' where connection_id=target.connection_id and permission_authorized_by=p_user;
 end loop;
end $$;
create function app.microsoft_permission_membership_revoked() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='DELETE' or row(old.workspace_id,old.user_id,old.role) is distinct from row(new.workspace_id,new.user_id,new.role) then perform app.expire_microsoft_permission_owner(old.user_id,old.workspace_id);end if;return coalesce(new,old);end $$;
create function app.microsoft_permission_factor_revoked() returns trigger language plpgsql security definer set search_path='' as $$
begin if old.status='verified' and (tg_op='DELETE' or row(old.user_id,old.status) is distinct from row(new.user_id,new.status)) then perform app.expire_microsoft_permission_owner(old.user_id);end if;return coalesce(new,old);end $$;
create function app.microsoft_permission_account_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin if row(old.email,old.email_confirmed_at,to_jsonb(old)->>'banned_until',to_jsonb(old)->>'deleted_at') is distinct from row(new.email,new.email_confirmed_at,to_jsonb(new)->>'banned_until',to_jsonb(new)->>'deleted_at') then perform app.expire_microsoft_permission_owner(old.id);end if;return new;end $$;
revoke all on function app.microsoft_permission_configuration_changed(),app.expire_microsoft_permission_owner(uuid,uuid),app.microsoft_permission_membership_revoked(),app.microsoft_permission_factor_revoked(),app.microsoft_permission_account_changed() from public,anon,authenticated,service_role;
create trigger microsoft_permission_membership_revocation after delete or update on public.memberships for each row execute function app.microsoft_permission_membership_revoked();
create trigger microsoft_permission_factor_revocation after delete or update on auth.mfa_factors for each row execute function app.microsoft_permission_factor_revoked();
create trigger microsoft_permission_account_revocation after update on auth.users for each row execute function app.microsoft_permission_account_changed();

-- Extend the existing leased worker context and atomic receipt validator. Exact
-- anchors fail migration rather than silently losing existing authority checks.
do $$declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.connector_sync_context(uuid,uuid)'::regprocedure);
 marker:='return jsonb_build_object(''workspaceId'',i.workspace_id';
 if strpos(definition,marker)=0 then raise exception 'Connector context extension point unavailable';end if;
 definition:=replace(definition,marker,E'if i.permission_inventory is not null and not app.microsoft365_permission_authorized(i) then\n if not app.wf_finish_step(s.id,p_lease,''skipped'',''{"reason":"permission_inventory_authority_expired"}'') then raise exception ''workflow lease expired'' using errcode=''40001'';end if;return jsonb_build_object(''completed'',true,''skipped'',true);end if;\n'||marker);
 marker:='''approvedUserIds'',i.approved_user_ids);';
 if strpos(definition,marker)=0 then raise exception 'Connector optional context field unavailable';end if;
 definition:=replace(definition,marker,'''approvedUserIds'',i.approved_user_ids,''installationRevision'',i.revision)||case when i.permission_inventory is null then ''{}''::jsonb else jsonb_build_object(''permissionInventory'',i.permission_inventory) end;');
 execute definition;

 definition:=pg_get_functiondef('public.complete_connector_sync(uuid,uuid,jsonb)'::regprocedure);
 marker:='''complete'',''mode'',''providerRevocation''';
 if strpos(definition,marker)=0 then raise exception 'Connector receipt whitelist unavailable';end if;
 definition:=replace(definition,marker,marker||',''permissionInventory''');
 marker:='perform app.require_governance_metadata(p_result);';
 if strpos(definition,marker)=0 then raise exception 'Connector receipt authority boundary unavailable';end if;
 definition:=replace(definition,marker,$guard$
 if p_result ? 'permissionInventory' and (p_result->>'status'<>'observed' or i.manifest_id<>'microsoft365' or not app.microsoft365_permission_authorized(i)
  or p_result->'permissionInventory' is distinct from ((i.permission_inventory-'approvedUntil')||jsonb_build_object('coverage','complete_for_approved_targets')))
 then raise exception 'Current exact permission inventory receipt required' using errcode='42501';end if;
 if p_result->>'status'='observed' and i.permission_inventory is not null and (not app.microsoft365_permission_authorized(i) or not(p_result ? 'permissionInventory')) then raise exception 'Permission observation incomplete or authority expired' using errcode='42501';end if;
 if p_result ? 'permissionInventory' and exists(select 1 from jsonb_array_elements_text(i.permission_inventory->'servicePrincipalIds') target where not exists(select 1 from jsonb_array_elements(p_result->'candidates') candidate where candidate->>'externalId'=target)) then raise exception 'Approved permission targets missing from observation' using errcode='22023';end if;
 $guard$||marker);
 execute definition;
end $$;

do $$declare definition text;marker text:='''can_link_candidates'',app.has_role(p_workspace,''{owner,security_admin}'')';begin
 definition:=pg_get_functiondef('public.connector_lifecycle_state(uuid)'::regprocedure);
 if strpos(definition,marker)=0 then raise exception 'Connector owner option visibility point unavailable';end if;
 execute replace(definition,marker,marker||',''can_configure_microsoft_permissions'',app.has_role(p_workspace,''{owner}'')');
end $$;
