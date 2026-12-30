-- B36/B40: trusted signed proof dispatch. Client requests never supply predicates,
-- proof uploads, endpoint URLs or credentials. Uses the one existing PG queue.
create table app.connector_conformance_requests(
 id uuid primary key default gen_random_uuid(),nonce uuid not null unique default gen_random_uuid(),
 workspace_id uuid not null,connection_id uuid not null,requester uuid not null references auth.users,
 binding_id text not null,manifest_digest text not null,routes_digest text not null,routes text[] not null,
 environment text not null check(environment in('controlled_local','isolated_staging')),
 authority_until timestamptz not null,requested_at timestamptz not null default clock_timestamp(),run_id uuid,
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),
 foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
alter table app.connector_conformance_requests enable row level security;
revoke all on app.connector_conformance_requests from public,anon,authenticated,service_role;
insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values('connector_conformance',1,'Scoped connector boundary conformance','Dispatch to a trusted pinned verifier; verified predicates are scoped evidence, never formal acceptance.','Fresh MFA installation owner request','{verify}','active');

create function public.request_connector_conformance(p_workspace uuid,p_connection uuid,p_environment text) returns jsonb language plpgsql security definer set search_path='' as $$
declare facts jsonb;m public.connector_manifests;q app.connector_conformance_requests;run uuid;mfa timestamptz;
begin
 perform app.require_role(p_workspace,'{owner,integration_admin}');if not app.mfa_fresh() then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 if p_environment is null or p_environment not in('controlled_local','isolated_staging') then raise exception 'explicit bounded proof environment required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtext('request-connector-conformance:'||p_workspace::text||':'||p_connection::text));
 facts:=app.connector_conformance_facts(p_workspace,p_connection);
 if facts is null then raise exception 'current protected installation required' using errcode='42501';end if;
 select manifest.* into m from public.connector_manifests manifest join public.connector_installations installation on installation.manifest_id=manifest.manifest_id and installation.manifest_version=manifest.version
  where installation.workspace_id=p_workspace and installation.connection_id=p_connection;
 if m.auth is distinct from 'gateway_key' or not(array['execution_contract3','signed_fencing_ack','business_receipt']::text[]<@m.capabilities) or cardinality(m.routes) not between 1 and 64 then raise exception 'protected business manifest required; telemetry and SaaS reads do not qualify' using errcode='42501';end if;
 if exists(select 1 from app.connector_conformance_requests request join public.workflow_runs workflow on workflow.id=request.run_id where request.workspace_id=p_workspace and request.connection_id=p_connection and workflow.status='running' and request.authority_until>clock_timestamp()) then raise exception 'a current conformance request is already pending' using errcode='P0001';end if;
 if(select count(*) from app.connector_conformance_requests where workspace_id=p_workspace and requested_at>clock_timestamp()-interval '1 day')>=100 then raise exception 'daily conformance request budget exhausted' using errcode='P0001';end if;
 select max(to_timestamp((value->>'timestamp')::bigint)) into mfa from jsonb_array_elements(auth.jwt()->'amr') where value->>'method' in('totp','phone','webauthn') and (value->>'timestamp')~'^[0-9]{1,12}$' and to_timestamp((value->>'timestamp')::bigint)<=clock_timestamp();
 insert into app.connector_conformance_requests(workspace_id,connection_id,requester,binding_id,manifest_digest,routes_digest,routes,environment,authority_until)
 values(p_workspace,p_connection,auth.uid(),encode(sha256(convert_to(facts::text,'UTF8')),'hex'),facts->'installation'->>'manifest_digest',facts->'installation'->>'routes_digest',m.routes,p_environment,least(clock_timestamp()+interval '5 minutes',mfa+interval '10 minutes')) returning * into q;
 run:=app.wf_start(p_workspace,'connector_conformance','connector_conformance_request',q.id,m.name,jsonb_build_object('request_id',q.id),jsonb_build_array(jsonb_build_object('key','verify','due_at',clock_timestamp())));
 update app.connector_conformance_requests set run_id=run where id=q.id;
 perform app.audit(p_workspace,'connector.conformance_requested','connection',p_connection::text,'Scoped trusted conformance requested; no protection or acceptance granted',jsonb_build_object('request_id',q.id,'binding_id',q.binding_id,'environment',q.environment,'authority_until',q.authority_until),true);
 return jsonb_build_object('request_id',q.id,'run_id',run,'authority_until',q.authority_until,'qualified',false,'formal_acceptance','not_granted');
end $$;
revoke all on function public.request_connector_conformance(uuid,uuid,text) from public,anon,service_role;
grant execute on function public.request_connector_conformance(uuid,uuid,text) to authenticated;

create function app.conformance_request_current(p_request app.connector_conformance_requests) returns boolean language plpgsql stable security definer set search_path='' as $$
declare facts jsonb;
begin
 if p_request.id is null or p_request.authority_until<=clock_timestamp() or not exists(select 1 from public.memberships where workspace_id=p_request.workspace_id and user_id=p_request.requester and role in('owner','integration_admin')) then return false;end if;
 facts:=app.connector_conformance_facts(p_request.workspace_id,p_request.connection_id);
 return facts is not null and p_request.binding_id=encode(sha256(convert_to(facts::text,'UTF8')),'hex');
end $$;
revoke all on function app.conformance_request_current(app.connector_conformance_requests) from public,anon,authenticated,service_role;
create function app.conformance_request_body(p_request app.connector_conformance_requests) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('protocol',1,'kind','conformance','requestId',p_request.id,'nonce',p_request.nonce,'workspaceId',p_request.workspace_id,'connectionId',p_request.connection_id,
  'bindingId',p_request.binding_id,'manifestDigest',p_request.manifest_digest,'routesDigest',p_request.routes_digest,'routes',p_request.routes,'environment',p_request.environment)
$$;
revoke all on function app.conformance_request_body(app.connector_conformance_requests) from public,anon,authenticated,service_role;
create function public.connector_conformance_context(p_step uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;q app.connector_conformance_requests;
begin
 s:=app.wf_leased(p_step,p_lease,'verify');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and definition_key='connector_conformance' and status='running';if r.id is null then return jsonb_build_object('fenced',true);end if;
 select * into q from app.connector_conformance_requests where id=r.subject_id and workspace_id=r.workspace_id and run_id=r.id;
 if not app.conformance_request_current(q) then
  if not app.wf_finish_step(s.id,p_lease,'skipped','{"reason":"conformance_authority_or_binding_changed"}') then raise exception 'workflow lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'skipped',true);
 end if;
 return jsonb_build_object('request',app.conformance_request_body(q),'authorityUntil',q.authority_until);
end $$;
revoke all on function public.connector_conformance_context(uuid,uuid) from public,anon,authenticated;
grant execute on function public.connector_conformance_context(uuid,uuid) to service_role;

create function public.complete_connector_conformance(p_step uuid,p_lease uuid,p_result jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;q app.connector_conformance_requests;proof jsonb;recorded jsonb;result text;key text;
begin
 s:=app.wf_leased(p_step,p_lease,'verify');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and definition_key='connector_conformance' and status='running';if r.id is null then return jsonb_build_object('fenced',true);end if;
 select * into q from app.connector_conformance_requests where id=r.subject_id and workspace_id=r.workspace_id and run_id=r.id;
 if not app.conformance_request_current(q) then
  if not app.wf_finish_step(s.id,p_lease,'skipped','{"reason":"conformance_authority_or_binding_changed"}') then raise exception 'workflow lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'skipped',true);
 end if;
 perform app.require_governance_metadata(p_result);
 if jsonb_typeof(p_result) is distinct from 'object' or coalesce(p_result->>'status','') not in('verified','verifier_unavailable','invalid_proof') or exists(select 1 from jsonb_object_keys(p_result) k where k not in('status','proof','proofDigest')) then raise exception 'bounded verified dispatcher result required' using errcode='22023';end if;
 if p_result->>'status'='verified' then
  proof:=p_result->'proof';
  if jsonb_typeof(proof) is distinct from 'object' or (select count(*) from jsonb_object_keys(proof))<>15 or coalesce(p_result->>'proofDigest','')!~'^[a-f0-9]{64}$' then raise exception 'strict authenticated proof required' using errcode='22023';end if;
  foreach key in array array['protocol','kind','requestId','nonce','workspaceId','connectionId','bindingId','manifestDigest','routesDigest','routes','environment'] loop
   if proof->key is distinct from app.conformance_request_body(q)->key then raise exception 'conformance nonce or scope mismatch' using errcode='42501';end if;
  end loop;
  if jsonb_typeof(proof->'checks') is distinct from 'object' or(select count(*) from jsonb_object_keys(proof->'checks'))<>9 then raise exception 'strict conformance predicates required' using errcode='22023';end if;
  recorded:=public.record_connector_conformance(q.workspace_id,q.connection_id,q.binding_id,q.manifest_digest,q.routes_digest,q.environment,proof->>'verifierRef',q.id::text,(proof->>'observedAt')::timestamptz,(proof->>'validUntil')::timestamptz,p_result->>'proofDigest',proof->'checks');
  result:='done';
 else
  if p_result?'proof' or p_result?'proofDigest' then raise exception 'failed verifier cannot publish proof' using errcode='22023';end if;result:='retry';
 end if;
 if not public.complete_workflow_step(s.id,p_lease,result,jsonb_build_object('status',p_result->>'status','receipt',recorded,'formal_acceptance','not_granted'),case when result='retry' then 'conformance_verifier_unavailable' else null end) then raise exception 'workflow lease expired before conformance commit' using errcode='40001';end if;
 select * into s from public.workflow_steps where id=s.id;
 perform app.wf_event(r.workspace_id,'connector.conformance.'||(p_result->>'status'),r,'Trusted conformance dispatch result',p_result->>'status',jsonb_build_object('request_id',q.id,'receipt',recorded,'formal_acceptance','not_granted'));
 return jsonb_build_object('completed',true,'status',p_result->>'status','receipt',recorded,'retry_scheduled',s.status='scheduled','retry_exhausted',s.status='failed','formal_acceptance','not_granted');
end $$;
revoke all on function public.complete_connector_conformance(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.complete_connector_conformance(uuid,uuid,jsonb) to service_role;
