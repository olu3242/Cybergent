-- B31/B32/B36-B40: versioned read-only provider observation on the existing queue.
create function app.connector_pack(p_values text[]) returns text language sql immutable set search_path='' as $$
 select coalesce(string_agg(octet_length(value)::text||':'||value,'|' order by value collate "C"),'') from(select distinct unnest(p_values) value) valueset
$$;
create function app.connector_manifest_digest(p_id text,p_version integer,p_auth text,p_contract integer,p_capabilities text[],p_scopes text[],p_routes text[]) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to('CG-CONNECTOR-MANIFEST/1'||E'\n'||p_id||E'\n'||p_version::text||E'\n'||p_auth||E'\n'||p_contract::text||E'\n'||app.connector_pack(p_capabilities)||E'\n'||app.connector_pack(p_scopes)||E'\n'||app.connector_pack(p_routes),'UTF8')),'hex')
$$;
create function app.connector_routes_digest(p_routes text[]) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to('CG-CONNECTOR-ROUTES/1'||E'\n'||app.connector_pack(p_routes),'UTF8')),'hex')
$$;
revoke all on function app.connector_pack(text[]),app.connector_manifest_digest(text,integer,text,integer,text[],text[],text[]),app.connector_routes_digest(text[]) from public,anon,authenticated,service_role;
create table public.connector_manifests(
 manifest_id text not null,version integer not null,execution_contract integer not null check(execution_contract=3),auth text not null check(auth in('oauth_bearer','gateway_key')),name text not null,
 capabilities text[] not null,required_scopes text[] not null,routes text[] not null,limitation text not null,documentation text[] not null,
 manifest_digest text generated always as(app.connector_manifest_digest(manifest_id,version,auth,execution_contract,capabilities,required_scopes,routes)) stored,
 routes_digest text generated always as(app.connector_routes_digest(routes)) stored,
 verification text not null default 'local_fixture_only' check(verification='local_fixture_only'),primary key(manifest_id,version)
);
alter table public.connector_manifests enable row level security;
revoke all on public.connector_manifests from public,anon,authenticated,service_role;
grant select on public.connector_manifests to authenticated;
create policy connector_manifest_read on public.connector_manifests for select to authenticated using(true);
create trigger connector_manifest_immutable before update or delete on public.connector_manifests for each row execute function app.append_only();
insert into public.connector_manifests(manifest_id,version,execution_contract,auth,name,capabilities,required_scopes,routes,limitation,documentation) values
('microsoft365',1,3,'oauth_bearer','Microsoft 365 workload inventory',ARRAY['provider_identity_read','workload_candidates_read']::text[],ARRAY['Application.Read.All','Organization.Read.All']::text[],ARRAY['GET /v1.0/organization','GET /v1.0/servicePrincipals']::text[],'Service principals are workload candidates, not proof that an AI agent exists or a business route is protected.',ARRAY['https://learn.microsoft.com/en-us/graph/api/serviceprincipal-list?view=graph-rest-1.0','https://learn.microsoft.com/en-us/graph/api/organization-list?view=graph-rest-1.0']::text[]),
('google_workspace',1,3,'oauth_bearer','Google Workspace application grants',ARRAY['provider_identity_read','workload_candidates_read']::text[],ARRAY['https://www.googleapis.com/auth/admin.directory.customer.readonly','https://www.googleapis.com/auth/admin.directory.user.security']::text[],ARRAY['GET /admin/directory/v1/customers/my_customer','GET /admin/directory/v1/users/{approvedUserId}/tokens']::text[],'Only explicitly approved user IDs are inspected. OAuth client grants are candidates, not verified AI identities. The security scope can authorize provider writes; this adapter implements GET only.',ARRAY['https://developers.google.com/workspace/admin/directory/reference/rest/v1/customers/get','https://developers.google.com/workspace/admin/directory/reference/rest/v1/tokens/list','https://developers.google.com/workspace/admin/directory/reference/rest/v1/tokens']::text[]),
('quickbooks',1,3,'oauth_bearer','QuickBooks company connectivity',ARRAY['provider_identity_read']::text[],ARRAY['com.intuit.quickbooks.accounting']::text[],ARRAY['GET /v3/company/{approvedRealmId}/companyinfo/{approvedRealmId}']::text[],'CompanyInfo proves only an authenticated resource read. No agent inventory, invoice mutation, payment control or enforcement is implemented. Accounting scope is broader than this GET-only adapter.',ARRAY['https://developer.intuit.com/docs/api/accounting/CompanyInfo','https://static.developer.intuit.com/output_html/qbo/docs/learn/scopes.html']::text[]),
('salesforce',1,3,'oauth_bearer','Salesforce identity connectivity',ARRAY['provider_identity_read']::text[],ARRAY['openid']::text[],ARRAY['GET /services/oauth2/userinfo']::text[],'The response concerns the current subject and organization only. No organization-wide application inventory, CRM mutation or enforcement is implemented.',ARRAY['https://help.salesforce.com/s/articleView?id=remoteaccess_using_userinfo_endpoint.htm&type=0','https://help.salesforce.com/s/articleView?id=remoteaccess_oauth_endpoints.htm&language=en_US&type=5']::text[]),
('iway',1,3,'gateway_key','I-WAY protected load assignment',ARRAY['authenticated_agent_telemetry','execution_contract3','signed_fencing_ack','business_receipt']::text[],ARRAY['decisions:write','outcomes:write','discovery:write']::text[],ARRAY['load.assign:loads']::text[],'Requires the pinned installed application gate, scoped credential, current one-use final admission and independent conformance evidence. No hosted protection is inferred.',ARRAY['docs/rc1/RC04_COMPATIBILITY_AND_SEQUENCE.md']::text[]),
('reference_ledger',1,3,'gateway_key','Independent reference ledger',ARRAY['execution_contract3','signed_fencing_ack','business_receipt']::text[],ARRAY['decisions:write','outcomes:write','discovery:write']::text[],ARRAY['ledger.credit:accounts']::text[],'The synthetic SQLite reference is separate from I-WAY. Reopening its store holds execution; approved recovery remains required. This is not a deployed customer application.',ARRAY['examples/reference-ledger.ts','tests/reference-fencing.test.ts']::text[]),
('agent_runtime',1,3,'gateway_key','Agent runtime telemetry',ARRAY['authenticated_agent_telemetry']::text[],ARRAY['discovery:write']::text[],ARRAY['POST /api/v1/discovery/events']::text[],'Authenticated runtime telemetry never grants tool authority. Protecting tools requires a separately installed mutation gate and route-specific conformance.',ARRAY['lib/integrations/installation.ts']::text[]);

create table public.connector_installations(
 connection_id uuid primary key,workspace_id uuid not null,manifest_id text not null,manifest_version integer not null,
 manifest_digest text not null,routes_digest text not null,revision bigint not null default 1,credential_ref text not null,
 expected_tenant text not null,approved_scopes text[] not null,approved_user_ids text[] not null default '{}',
 enabled boolean not null,enabled_until timestamptz not null,poll_seconds integer not null check(poll_seconds between 60 and 86400),
 authorized_by uuid not null references auth.users,authorized_at timestamptz not null default clock_timestamp(),
 last_status text not null default 'configured',last_success_at timestamptz,last_attempt_at timestamptz,next_poll_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),foreign key(manifest_id,manifest_version) references public.connector_manifests,
 unique(workspace_id,connection_id)
);
alter table public.connector_installations enable row level security;
revoke all on public.connector_installations from public,anon,authenticated,service_role;
grant select on public.connector_installations to authenticated;
create policy connector_installation_read on public.connector_installations for select to authenticated using(app.is_staff(workspace_id));
create table app.connector_sync_requests(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,connection_id uuid not null,revision bigint not null,bucket bigint not null,
 run_id uuid,requested_at timestamptz not null default clock_timestamp(),unique(connection_id,revision,bucket),
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
alter table app.connector_sync_requests enable row level security;
revoke all on app.connector_sync_requests from public,anon,authenticated,service_role;
create table public.connector_sync_receipts(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,connection_id uuid not null,revision bigint not null,run_id uuid not null,
 snapshot jsonb not null,snapshot_digest text not null,recorded_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
create index connector_receipts_recent on public.connector_sync_receipts(workspace_id,connection_id,recorded_at desc);
alter table public.connector_sync_receipts enable row level security;
revoke all on public.connector_sync_receipts from public,anon,authenticated,service_role;
grant select on public.connector_sync_receipts to authenticated;
create policy connector_receipt_read on public.connector_sync_receipts for select to authenticated using(app.is_staff(workspace_id));
create trigger connector_receipt_immutable before update or delete on public.connector_sync_receipts for each row execute function app.append_only();
create table public.connector_candidates(
 workspace_id uuid not null,connection_id uuid not null,external_id text not null,name text not null,kind text not null,
 declared_permissions text[] not null,provider_enabled boolean,presence text not null default 'observed' check(presence in('observed','not_observed')),
 first_seen_at timestamptz not null default clock_timestamp(),last_seen_at timestamptz not null default clock_timestamp(),
 last_snapshot_id uuid not null references public.connector_sync_receipts,linked_agent_id uuid,
 primary key(connection_id,external_id),foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),foreign key(workspace_id,linked_agent_id) references public.agents(workspace_id,id)
);
alter table public.connector_candidates enable row level security;
revoke all on public.connector_candidates from public,anon,authenticated,service_role;
grant select on public.connector_candidates to authenticated;
create policy connector_candidate_read on public.connector_candidates for select to authenticated using(app.is_staff(workspace_id));
-- Preserve independent source claims instead of overwriting telemetry's findings.
alter table public.security_findings drop constraint security_findings_kind_check;
alter table public.security_findings add constraint security_findings_kind_check check(kind in(
 'shadow_ai','unmanaged_agent','dormant_privileged','excessive_permissions','stale_credential','missing_telemetry',
 'supply_chain_vulnerability','provider_risk','unauthorized_destination','behavioral_anomaly','repeated_violation',
 'provider_permission_drift','provider_source_unavailable'));

create function public.connector_manifest(p_manifest_id text) returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(m) from public.connector_manifests m where manifest_id=p_manifest_id order by version desc limit 1
$$;
revoke all on function public.connector_manifest(text) from public,anon,service_role;
grant execute on function public.connector_manifest(text) to authenticated;

create function app.connector_installation_authorized(p_installation public.connector_installations) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(p_installation.enabled and p_installation.enabled_until>clock_timestamp()
  and exists(select 1 from public.memberships where workspace_id=p_installation.workspace_id and user_id=p_installation.authorized_by and role in('owner','integration_admin'))
  and app.has_entitlement(p_installation.workspace_id,'connector.reconnect'),false)
$$;
revoke all on function app.connector_installation_authorized(public.connector_installations) from public,anon,authenticated,service_role;

create function app.queue_connector_sync(p_workspace uuid,p_connection uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare c public.connections;i public.connector_installations;m public.connector_manifests;q app.connector_sync_requests;run uuid;b bigint;
begin
 -- This hook may run after an assessment scheduler acquired agent locks. Never
 -- wait on connection/configuration writers that can invalidate those agents.
 select * into c from public.connections where workspace_id=p_workspace and id=p_connection for share skip locked;
 select * into i from public.connector_installations where workspace_id=p_workspace and connection_id=p_connection for update skip locked;
 if c.id is null or c.status<>'active' or i.connection_id is null or not app.connector_installation_authorized(i) then return null;end if;
 select * into m from public.connector_manifests where manifest_id=i.manifest_id and version=i.manifest_version;
 if m.auth<>'oauth_bearer' then return null;end if;
 if not pg_try_advisory_xact_lock(hashtextextended('connector-sync-quota:'||p_workspace::text,0)) then return null;end if;
 if (select count(*) from app.connector_sync_requests where workspace_id=p_workspace and requested_at>clock_timestamp()-interval '1 day')>=1000 then
  update public.connector_installations set last_status='quota_blocked' where connection_id=p_connection;return null;end if;
 if exists(select 1 from app.connector_sync_requests request join public.workflow_runs workflow on workflow.id=request.run_id where request.connection_id=p_connection and request.revision=i.revision and workflow.status='running') then return null;end if;
 b:=floor(extract(epoch from clock_timestamp())/i.poll_seconds)::bigint;
 insert into app.connector_sync_requests(workspace_id,connection_id,revision,bucket) values(p_workspace,p_connection,i.revision,b) on conflict do nothing returning * into q;
 if q.id is null then return null;end if;
 run:=app.wf_start(p_workspace,'connector_sync','connector_sync_request',q.id,m.name,
  jsonb_build_object('connection_id',p_connection,'revision',i.revision),jsonb_build_array(jsonb_build_object('key','sync','due_at',clock_timestamp())));
 update app.connector_sync_requests set run_id=run where id=q.id;
 update public.connector_installations set next_poll_at=clock_timestamp()+make_interval(secs=>poll_seconds) where connection_id=p_connection;
 return run;
end $$;
revoke all on function app.queue_connector_sync(uuid,uuid) from public,anon,authenticated,service_role;
insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values('connector_sync',1,'Connector provider observation','Bounded approved provider reads; candidate inventory grants no agent identity or business authority.','Current configured installation and authenticated scheduler','{sync}','active');

create function public.configure_connector_installation(p_workspace uuid,p_connection uuid,p_manifest_id text,p_credential_ref text,p_expected_tenant text,p_scopes text[],p_enabled_until timestamptz,p_poll_seconds integer,p_user_ids text[] default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.connections;m public.connector_manifests;i public.connector_installations;
begin
 perform app.require_role(p_workspace,'{owner,integration_admin}');if not app.mfa_fresh() then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 if not app.has_entitlement(p_workspace,'connector.reconnect') then raise exception 'optional source service unavailable; mandatory enforcement remains active' using errcode='42501';end if;
 select * into c from public.connections where workspace_id=p_workspace and id=p_connection for update;
 if c.id is null or c.status<>'active' then raise exception 'active owned connection required' using errcode='42501';end if;
 select * into m from public.connector_manifests where manifest_id=p_manifest_id order by version desc limit 1;
 if m.manifest_id is null then raise exception 'unsupported connector manifest' using errcode='22023';end if;
 if p_credential_ref is null or p_credential_ref!~'^[A-Z][A-Z0-9_]{2,63}$' or p_expected_tenant is null or p_expected_tenant!~'^[A-Za-z0-9_-]{3,120}$'
  or p_enabled_until is null or p_enabled_until<=clock_timestamp() or p_enabled_until>clock_timestamp()+interval '30 days'
  or p_poll_seconds is null or p_poll_seconds not between 60 and 86400 or p_scopes is null or cardinality(p_scopes) not between 1 and 100 or array_position(p_scopes,null) is not null
  or not(m.required_scopes<@p_scopes) or exists(select 1 from unnest(p_scopes) scope where length(scope) not between 1 and 200 or scope~'[[:cntrl:]]')
  or p_user_ids is null or cardinality(p_user_ids)>25 or array_position(p_user_ids,null) is not null or exists(select 1 from unnest(p_user_ids) item where item!~'^[A-Za-z0-9_-]{1,100}$')
  or (p_manifest_id='google_workspace' and cardinality(p_user_ids)=0) then raise exception 'bounded scoped connector configuration required' using errcode='22023';end if;
 perform app.require_governance_metadata(jsonb_build_object('credential_ref',p_credential_ref,'provider_tenant',p_expected_tenant,'scopes',p_scopes,'users',p_user_ids));
 insert into public.connector_installations(connection_id,workspace_id,manifest_id,manifest_version,manifest_digest,routes_digest,credential_ref,expected_tenant,approved_scopes,approved_user_ids,enabled,enabled_until,poll_seconds,authorized_by)
 values(c.id,p_workspace,m.manifest_id,m.version,m.manifest_digest,m.routes_digest,p_credential_ref,p_expected_tenant,p_scopes,p_user_ids,true,p_enabled_until,p_poll_seconds,auth.uid())
 on conflict(connection_id) do update set manifest_id=excluded.manifest_id,manifest_version=excluded.manifest_version,manifest_digest=excluded.manifest_digest,routes_digest=excluded.routes_digest,
  credential_ref=excluded.credential_ref,expected_tenant=excluded.expected_tenant,approved_scopes=excluded.approved_scopes,approved_user_ids=excluded.approved_user_ids,enabled=true,enabled_until=excluded.enabled_until,
  poll_seconds=excluded.poll_seconds,revision=public.connector_installations.revision+1,authorized_by=auth.uid(),authorized_at=clock_timestamp(),last_status='configured',last_success_at=null,next_poll_at=clock_timestamp() returning * into i;
 perform app.audit(p_workspace,'connector.configured','connection',c.id::text,'Scoped connector configuration approved',jsonb_build_object('manifest_id',i.manifest_id,'manifest_digest',i.manifest_digest,'routes_digest',i.routes_digest,'revision',i.revision,'enabled_until',i.enabled_until,'enforcement_unchanged',true),true);
 perform app.queue_connector_sync(p_workspace,p_connection);return to_jsonb(i);
end $$;
revoke all on function public.configure_connector_installation(uuid,uuid,text,text,text,text[],timestamptz,integer,text[]) from public,anon,service_role;
grant execute on function public.configure_connector_installation(uuid,uuid,text,text,text,text[],timestamptz,integer,text[]) to authenticated;

create function public.request_connector_sync(p_workspace uuid,p_connection uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare run uuid;begin perform app.require_role(p_workspace,'{owner,integration_admin}');run:=app.queue_connector_sync(p_workspace,p_connection);
 perform app.audit(p_workspace,'connector.sync_requested','connection',p_connection::text,'Provider synchronization requested',jsonb_build_object('run_id',run,'authority','none'));
 return jsonb_build_object('run_id',run,'queued',run is not null,'authority','none');end $$;
revoke all on function public.request_connector_sync(uuid,uuid) from public,anon,service_role;
grant execute on function public.request_connector_sync(uuid,uuid) to authenticated;

create function app.schedule_connector_syncs(p_limit integer) returns void language plpgsql security definer set search_path='' as $$
declare i record;begin
 -- A partial but successful provider read never refreshes an unseen mapped
 -- workload. Restrict only the affected agents, not unrelated fresh candidates.
 insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence)
 select distinct candidate.workspace_id,agent.id,agent.stable_id,'provider_source_unavailable','high',jsonb_build_object('source','connector_dependency_unavailable','connection_id',candidate.connection_id,'reason','mapped_workload_stale','provider_revocation','unverified')
 from public.connector_candidates candidate join public.agents agent on agent.id=candidate.linked_agent_id and agent.workspace_id=candidate.workspace_id
 join public.connector_installations installation on installation.connection_id=candidate.connection_id join public.connections connection on connection.id=candidate.connection_id
 where installation.enabled and installation.enabled_until>clock_timestamp() and connection.status='active' and candidate.last_seen_at<clock_timestamp()-make_interval(secs=>greatest(installation.poll_seconds*2,connection.observation_timeout_seconds))
 on conflict(workspace_id,stable_id,kind) do update set status='open',severity='high',last_seen_at=clock_timestamp(),evidence=excluded.evidence,resolved_at=null
 where public.security_findings.status not in('open','reviewing') or public.security_findings.evidence->>'reason' is distinct from 'mapped_workload_stale';
 for i in select installation.workspace_id,installation.connection_id,
  case when connection.status<>'active' then 'disconnected' when not installation.enabled then 'disabled' when installation.enabled_until<=clock_timestamp() then 'authorization_expired' when not app.connector_installation_authorized(installation) then 'installer_or_service_authority_unavailable' else 'stale' end reason
  from public.connector_installations installation join public.connections connection on connection.id=installation.connection_id
  join public.connector_manifests manifest on manifest.manifest_id=installation.manifest_id and manifest.version=installation.manifest_version
  where manifest.auth='oauth_bearer' and (connection.status<>'active' or not app.connector_installation_authorized(installation)
   or coalesce(installation.last_success_at,installation.authorized_at)<clock_timestamp()-make_interval(secs=>greatest(installation.poll_seconds*2,connection.observation_timeout_seconds)))
  order by installation.connection_id limit greatest(1,least(coalesce(p_limit,50),100))
 loop perform app.restrict_connector_candidates(i.workspace_id,i.connection_id,i.reason);end loop;
 for i in select workspace_id,connection_id from public.connector_installations where enabled and enabled_until>clock_timestamp() and next_poll_at<=clock_timestamp() order by next_poll_at,connection_id limit greatest(1,least(coalesce(p_limit,50),100)) loop perform app.queue_connector_sync(i.workspace_id,i.connection_id);end loop;
end $$;
revoke all on function app.schedule_connector_syncs(integer) from public,anon,authenticated,service_role;
do $$ declare definition text;begin
 definition:=pg_get_functiondef('public.schedule_security_assessments(integer)'::regprocedure);
 if strpos(definition,'return n;')=0 then raise exception 'existing assessment scheduler hook missing';end if;
 execute replace(definition,'return n;','perform app.schedule_connector_syncs(p_limit);return n;');
end $$;

create function public.connector_sync_context(p_step uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;i public.connector_installations;c public.connections;
begin
 s:=app.wf_leased(p_step,p_lease,'sync');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and definition_key='connector_sync';
 if r.id is null or r.status<>'running' then return jsonb_build_object('fenced',true);end if;
 select * into c from public.connections where workspace_id=r.workspace_id and id=(r.context->>'connection_id')::uuid for share;
 select * into i from public.connector_installations where workspace_id=r.workspace_id and connection_id=c.id for share;
 if c.id is null or c.status<>'active' or i.connection_id is null or not app.connector_installation_authorized(i) or i.revision::text is distinct from r.context->>'revision' then
  if not app.wf_finish_step(s.id,p_lease,'skipped','{"reason":"connector_authority_changed"}') then raise exception 'workflow lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'skipped',true);
 end if;
 return jsonb_build_object('workspaceId',i.workspace_id,'connectionId',i.connection_id,'provider',i.manifest_id,'expectedTenant',i.expected_tenant,'credentialRef',i.credential_ref,'approvedScopes',i.approved_scopes,'approvedUserIds',i.approved_user_ids);
end $$;
revoke all on function public.connector_sync_context(uuid,uuid) from public,anon,authenticated;
grant execute on function public.connector_sync_context(uuid,uuid) to service_role;

create function public.complete_connector_sync(p_step uuid,p_lease uuid,p_result jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;i public.connector_installations;c public.connections;item jsonb;old public.connector_candidates;receipt uuid;permissions text[];v_event bigint;ok boolean;duplicate_count integer;
begin
 s:=app.wf_leased(p_step,p_lease,'sync');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and definition_key='connector_sync';
 if r.id is null or r.status<>'running' then return jsonb_build_object('fenced',true);end if;
 select * into c from public.connections where workspace_id=r.workspace_id and id=(r.context->>'connection_id')::uuid for share;
 select * into i from public.connector_installations where workspace_id=r.workspace_id and connection_id=c.id for update;
 if c.id is null or c.status<>'active' or i.connection_id is null or not app.connector_installation_authorized(i) or i.revision::text is distinct from r.context->>'revision' then
  if not app.wf_finish_step(s.id,p_lease,'skipped','{"reason":"connector_authority_changed"}') then raise exception 'workflow lease expired' using errcode='40001';end if;return jsonb_build_object('completed',true,'skipped',true);
 end if;
 perform app.require_governance_metadata(p_result);
 if jsonb_typeof(p_result) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_result) key where key not in('status','observedAt','provider','providerTenant','grantedScopes','candidates','complete','mode','providerRevocation'))
  or coalesce(p_result->>'status','') not in('observed','credential_unavailable','credential_expired','permission_drift','provider_unavailable','invalid_response','tenant_mismatch')
  or p_result->>'provider' is distinct from i.manifest_id or p_result->>'providerTenant' is distinct from i.expected_tenant
  or p_result->>'mode' is distinct from 'monitor_only' or p_result->>'providerRevocation' is distinct from 'unverified'
  or jsonb_typeof(p_result->'complete') is distinct from 'boolean' or jsonb_typeof(p_result->'candidates') is distinct from 'array' or jsonb_array_length(p_result->'candidates')>500
  or jsonb_typeof(p_result->'grantedScopes') is distinct from 'array' or jsonb_array_length(p_result->'grantedScopes')>100
  or exists(select 1 from jsonb_array_elements(p_result->'grantedScopes') v where jsonb_typeof(v)<>'string' or length(v#>>'{}') not between 1 and 200)
  or jsonb_typeof(p_result->'observedAt') is distinct from 'string' or coalesce(length(p_result->>'observedAt'),0) not between 20 and 40
  or (p_result->>'observedAt')::timestamptz>clock_timestamp()+interval '5 minutes' or (p_result->>'observedAt')::timestamptz<clock_timestamp()-interval '5 minutes'
  then raise exception 'bounded attributed provider snapshot required' using errcode='22023';end if;
 if p_result->>'status'='observed' and (not app.text_array(p_result->'grantedScopes')<@i.approved_scopes or not(select required_scopes from public.connector_manifests where manifest_id=i.manifest_id and version=i.manifest_version)<@app.text_array(p_result->'grantedScopes')) then raise exception 'provider scope drift refused' using errcode='42501';end if;
 if p_result->>'status'<>'observed' and (jsonb_array_length(p_result->'candidates')<>0 or (p_result->>'complete')::boolean) then raise exception 'failed observation cannot publish candidates' using errcode='22023';end if;
 select count(*)-count(distinct value->>'externalId') into duplicate_count from jsonb_array_elements(p_result->'candidates');
 if duplicate_count<>0 then raise exception 'duplicate provider candidate refused' using errcode='22023';end if;
 for item in select value from jsonb_array_elements(p_result->'candidates') loop
  if jsonb_typeof(item) is distinct from 'object' or exists(select 1 from jsonb_object_keys(item) key where key not in('externalId','name','kind','declaredPermissions','enabled'))
   or jsonb_typeof(item->'externalId') is distinct from 'string' or jsonb_typeof(item->'name') is distinct from 'string'
   or coalesce(length(item->>'externalId'),0) not between 1 and 200 or coalesce(length(item->>'name'),0) not between 1 and 200
   or coalesce(item->>'kind','') not in('workload_candidate','application_grant') or jsonb_typeof(item->'declaredPermissions') is distinct from 'array' or jsonb_array_length(item->'declaredPermissions')>100
   or exists(select 1 from jsonb_array_elements(item->'declaredPermissions') v where jsonb_typeof(v)<>'string' or length(v#>>'{}') not between 1 and 200)
   or jsonb_typeof(item->'enabled') is null or jsonb_typeof(item->'enabled') not in('boolean','null') then raise exception 'bounded workload candidate required' using errcode='22023';end if;
 end loop;
 insert into public.connector_sync_receipts(workspace_id,connection_id,revision,run_id,snapshot,snapshot_digest) values(i.workspace_id,i.connection_id,i.revision,r.id,p_result,encode(sha256(convert_to(p_result::text,'UTF8')),'hex')) returning id into receipt;
 if p_result->>'status'='observed' then
  for item in select value from jsonb_array_elements(p_result->'candidates') loop
   select * into old from public.connector_candidates where connection_id=i.connection_id and external_id=item->>'externalId' for update;
   permissions:=coalesce(app.text_array(item->'declaredPermissions'),'{}');
   insert into public.connector_candidates(workspace_id,connection_id,external_id,name,kind,declared_permissions,provider_enabled,last_snapshot_id)
    values(i.workspace_id,i.connection_id,item->>'externalId',item->>'name',item->>'kind',permissions,(item->>'enabled')::boolean,receipt)
   on conflict(connection_id,external_id) do update set name=excluded.name,kind=excluded.kind,declared_permissions=excluded.declared_permissions,provider_enabled=excluded.provider_enabled,presence='observed',last_seen_at=clock_timestamp(),last_snapshot_id=receipt;
   if old.external_id is null then
    v_event:=app.wf_event(r.workspace_id,'connector.candidate.discovered',r,'Unclassified provider workload candidate discovered','investigation_required',jsonb_build_object('connection_id',i.connection_id,'candidate_id',item->>'externalId','identity_assurance','unverified','security_authority','none'));
    insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key) values(r.workspace_id,v_event,'Provider workload needs ownership investigation','security_admin','connector-candidate:'||i.connection_id||':'||encode(sha256(convert_to(item->>'externalId','UTF8')),'hex')) on conflict do nothing;
   elsif old.linked_agent_id is not null and not(permissions<@old.declared_permissions) then
    insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence)
     select i.workspace_id,a.id,a.stable_id,'provider_permission_drift','high',jsonb_build_object('source','connector_provider_grant_drift','connection_id',i.connection_id,'snapshot_id',receipt,'candidate_id',old.external_id,'previous',old.declared_permissions,'current',permissions,'provider_revocation','unverified') from public.agents a where a.id=old.linked_agent_id and a.workspace_id=i.workspace_id
     on conflict(workspace_id,stable_id,kind) do update set status='open',severity='high',last_seen_at=clock_timestamp(),evidence=excluded.evidence,resolved_at=null;
   end if;
  end loop;
  if (p_result->>'complete')::boolean then update public.connector_candidates set presence='not_observed' where connection_id=i.connection_id and last_snapshot_id<>receipt;end if;
  -- Clear only this connection's unavailable-source claim for actually observed
  -- mapped candidates. Permission drift and unrelated sources require review.
  update public.security_findings finding set status='resolved',resolved_at=clock_timestamp(),last_seen_at=clock_timestamp()
   where finding.workspace_id=i.workspace_id and finding.kind='provider_source_unavailable' and finding.evidence->>'connection_id'=i.connection_id::text
   and finding.status in('open','reviewing') and exists(select 1 from public.connector_candidates candidate where candidate.connection_id=i.connection_id and candidate.linked_agent_id=finding.agent_id and candidate.last_snapshot_id=receipt and candidate.provider_enabled is distinct from false)
   and not exists(select 1 from public.connector_candidates candidate where candidate.connection_id=i.connection_id and candidate.linked_agent_id=finding.agent_id and (candidate.provider_enabled=false or candidate.presence='not_observed' or candidate.last_seen_at<clock_timestamp()-make_interval(secs=>greatest(i.poll_seconds*2,c.observation_timeout_seconds))));
 end if;
 -- Failure, a disabled provider workload, or a genuinely complete missing
 -- mapped workload invalidates posture through the existing finding trigger.
 insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence)
  select distinct i.workspace_id,a.id,a.stable_id,'provider_source_unavailable','high',jsonb_build_object('source','connector_dependency_unavailable','connection_id',i.connection_id,'snapshot_id',receipt,'reason',case when p_result->>'status'<>'observed' then p_result->>'status' else 'mapped_workload_unavailable' end,'provider_revocation','unverified')
  from public.connector_candidates candidate join public.agents a on a.id=candidate.linked_agent_id and a.workspace_id=candidate.workspace_id
  where candidate.connection_id=i.connection_id and candidate.workspace_id=i.workspace_id and (p_result->>'status'<>'observed' or candidate.provider_enabled=false or ((p_result->>'complete')::boolean and candidate.presence='not_observed'))
  on conflict(workspace_id,stable_id,kind) do update set status='open',severity='high',last_seen_at=clock_timestamp(),evidence=excluded.evidence,resolved_at=null;
 update public.connector_installations set last_status=case when p_result->>'status'='observed' and not(p_result->>'complete')::boolean then 'observed_partial' else p_result->>'status' end,last_attempt_at=clock_timestamp(),last_success_at=case when p_result->>'status'='observed' then clock_timestamp() else last_success_at end where connection_id=i.connection_id;
 perform app.wf_event(r.workspace_id,'connector.sync.'||(p_result->>'status'),r,'Provider observation recorded',p_result->>'status',jsonb_build_object('receipt_id',receipt,'candidate_count',jsonb_array_length(p_result->'candidates'),'complete',p_result->'complete','enforcement_verified',false));
 ok:=public.complete_workflow_step(s.id,p_lease,case when p_result->>'status'='observed' then 'done' else 'retry' end,jsonb_build_object('receipt_id',receipt,'status',p_result->>'status','enforcement_verified',false),case when p_result->>'status'='observed' then null else 'connector_dependency_unavailable' end);
 if not ok then raise exception 'workflow lease expired before atomic observation completion' using errcode='40001';end if;
 select * into s from public.workflow_steps where id=s.id;
 return jsonb_build_object('completed',true,'receipt_id',receipt,'status',p_result->>'status','retry_scheduled',s.status='scheduled','retry_exhausted',s.status='failed');
end $$;
revoke all on function public.complete_connector_sync(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.complete_connector_sync(uuid,uuid,jsonb) to service_role;

create function public.link_connector_candidate(p_workspace uuid,p_connection uuid,p_external_id text,p_agent uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.agents;item public.connector_candidates;begin
 perform app.require_role(p_workspace,'{owner,security_admin}');if not app.mfa_fresh() then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent and connection_id=p_connection for share;
 if a.id is null then raise exception 'current same-source agent required' using errcode='42501';end if;
 update public.connector_candidates set linked_agent_id=a.id where workspace_id=p_workspace and connection_id=p_connection and external_id=p_external_id returning * into item;
 if item.external_id is null then raise exception 'candidate unavailable' using errcode='P0002';end if;
 perform app.audit(p_workspace,'connector.candidate_linked','agent',a.id::text,'Provider candidate linked for investigation; no identity or execution authority granted',jsonb_build_object('candidate_id',p_external_id,'connection_id',p_connection,'identity_unchanged',true,'authority','none'),true);return to_jsonb(item);
end $$;
revoke all on function public.link_connector_candidate(uuid,uuid,text,uuid) from public,anon,service_role;
grant execute on function public.link_connector_candidate(uuid,uuid,text,uuid) to authenticated;

create function app.restrict_connector_candidates(p_workspace uuid,p_connection uuid,p_reason text) returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence)
 select distinct candidate.workspace_id,agent.id,agent.stable_id,'provider_source_unavailable','high',jsonb_build_object('source','connector_dependency_unavailable','connection_id',p_connection,'reason',p_reason,'provider_revocation','unverified')
 from public.connector_candidates candidate join public.agents agent on agent.id=candidate.linked_agent_id and agent.workspace_id=candidate.workspace_id
 where candidate.workspace_id=p_workspace and candidate.connection_id=p_connection
 on conflict(workspace_id,stable_id,kind) do update set status='open',severity='high',last_seen_at=clock_timestamp(),evidence=excluded.evidence,resolved_at=null
 where public.security_findings.status not in('open','reviewing') or public.security_findings.evidence->>'reason' is distinct from p_reason;
end $$;
revoke all on function app.restrict_connector_candidates(uuid,uuid,text) from public,anon,authenticated,service_role;
create function app.connector_configuration_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.revision is distinct from new.revision then perform app.restrict_connector_candidates(new.workspace_id,new.connection_id,case when new.enabled then 'reauthorization_requires_observation' else 'disabled' end);end if;
 return new;
end $$;
revoke all on function app.connector_configuration_changed() from public,anon,authenticated,service_role;
create trigger connector_configuration_changed after update of revision on public.connector_installations for each row execute function app.connector_configuration_changed();

create function public.pause_connector_installation(p_workspace uuid,p_connection uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.connector_installations;begin
 perform app.require_role(p_workspace,'{owner,integration_admin}');if not app.mfa_fresh() then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 -- Same connection/configuration lock order as completion and reconfiguration.
 perform 1 from public.connections where workspace_id=p_workspace and id=p_connection for update;
 update public.connector_installations set enabled=false,revision=revision+1,last_status='disabled' where workspace_id=p_workspace and connection_id=p_connection returning * into i;
 if i.connection_id is null then raise exception 'connector installation not found' using errcode='P0002';end if;
 perform app.audit(p_workspace,'connector.paused','connection',p_connection::text,'Provider observation paused; mandatory enforcement and provider credentials unchanged',jsonb_build_object('revision',i.revision,'provider_revocation','unverified','enforcement_unchanged',true),true);
 return to_jsonb(i);
end $$;
revoke all on function public.pause_connector_installation(uuid,uuid) from public,anon,service_role;
grant execute on function public.pause_connector_installation(uuid,uuid) to authenticated;

create function app.connector_connection_state() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status is distinct from new.status then
  update public.connector_installations set enabled=false,revision=revision+1,last_status=case when new.status='active' then 'reauthorization_required' else 'disconnected' end where connection_id=new.id;
 end if;return new;
end $$;
revoke all on function app.connector_connection_state() from public,anon,authenticated,service_role;
create trigger connector_connection_state after update of status on public.connections for each row execute function app.connector_connection_state();

create function app.connector_installer_revoked() returns trigger language plpgsql security definer set search_path='' as $$
declare installation record;
begin
 if old.role in('owner','integration_admin') and (tg_op='DELETE' or row(old.workspace_id,old.user_id,old.role) is distinct from row(new.workspace_id,new.user_id,new.role)) then
  for installation in select workspace_id,connection_id from public.connector_installations where workspace_id=old.workspace_id and authorized_by=old.user_id and enabled order by connection_id loop
   perform 1 from public.connections where workspace_id=installation.workspace_id and id=installation.connection_id for update;
   update public.connector_installations set enabled=false,revision=revision+1,last_status='installer_authority_revoked' where workspace_id=installation.workspace_id and connection_id=installation.connection_id and authorized_by=old.user_id and enabled;
  end loop;
 end if;return coalesce(new,old);
end $$;
revoke all on function app.connector_installer_revoked() from public,anon,authenticated,service_role;
-- Recovery-authority expiration locks proposals first. Run after that trigger,
-- then consistently lock connection -> installation -> affected agents.
create trigger zz_connector_installer_revocation after delete or update on public.memberships for each row execute function app.connector_installer_revoked();
create function app.connector_optional_service_offboarded() returns trigger language plpgsql security definer set search_path='' as $$
declare installation record;
begin
 -- Read NEW directly: a STABLE entitlement lookup in an AFTER trigger must not
 -- accidentally authorize from the statement's pre-update snapshot.
 if new.status not in('active','trial') or (new.status='trial' and new.trial_expires_at<=clock_timestamp())
  or (new.status='active' and (new.current_period_end is null or new.current_period_end<=clock_timestamp())) then
  for installation in select i.workspace_id,i.connection_id from public.connector_installations i join public.connector_manifests m on m.manifest_id=i.manifest_id and m.version=i.manifest_version where i.workspace_id=new.workspace_id and i.enabled and m.auth='oauth_bearer' order by i.connection_id loop
   perform 1 from public.connections where workspace_id=installation.workspace_id and id=installation.connection_id for update;
   update public.connector_installations set enabled=false,revision=revision+1,last_status='optional_service_offboarded' where workspace_id=installation.workspace_id and connection_id=installation.connection_id and enabled;
  end loop;
 end if;return new;
end $$;
revoke all on function app.connector_optional_service_offboarded() from public,anon,authenticated,service_role;
create trigger zz_connector_optional_service_offboarding after update on public.tenant_subscriptions for each row execute function app.connector_optional_service_offboarded();

create function public.connector_lifecycle_state(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 return jsonb_build_object('can_link_candidates',app.has_role(p_workspace,'{owner,security_admin}'),'linkable_agents',coalesce((select jsonb_agg(jsonb_build_object('id',agent.id,'name',agent.name,'stable_id',agent.stable_id,'connection_id',agent.connection_id)) from(select * from public.agents where workspace_id=p_workspace order by stable_id limit 500) agent),'[]'::jsonb),
  'installations',coalesce((select jsonb_agg(to_jsonb(i)||jsonb_build_object('health',case when c.status<>'active' then 'disconnected' when not i.enabled then 'disabled' when i.enabled_until<=clock_timestamp() then 'authorization_expired' when i.last_success_at is not null and i.last_success_at<clock_timestamp()-make_interval(secs=>greatest(i.poll_seconds*2,c.observation_timeout_seconds)) then 'stale' else i.last_status end,'enforcement_verified',false,'scoped_conformance',app.current_connector_conformance(i.workspace_id,i.connection_id)) order by c.name) from public.connector_installations i join public.connections c on c.id=i.connection_id and c.workspace_id=i.workspace_id where i.workspace_id=p_workspace),'[]'::jsonb),
  'candidates',coalesce((select jsonb_agg(to_jsonb(candidate)) from(select * from public.connector_candidates where workspace_id=p_workspace order by last_seen_at desc limit 500) candidate),'[]'::jsonb),
  'receipts',coalesce((select jsonb_agg(jsonb_build_object('id',receipt.id,'connection_id',receipt.connection_id,'revision',receipt.revision,'status',receipt.snapshot->>'status','snapshot_digest',receipt.snapshot_digest,'recorded_at',receipt.recorded_at)) from(select * from public.connector_sync_receipts where workspace_id=p_workspace order by recorded_at desc limit 50) receipt),'[]'::jsonb),
  'limitations',jsonb_build_array('Provider transport is not live-verified. Default credential resolver is unavailable until separately approved.','Workload candidates are not verified AI identities. Health and telemetry do not prove route enforcement.','Candidate and receipt windows are bounded; mandatory protected-action gates remain independent.'));
end $$;
revoke all on function public.connector_lifecycle_state(uuid) from public,anon,service_role;
grant execute on function public.connector_lifecycle_state(uuid) to authenticated;
