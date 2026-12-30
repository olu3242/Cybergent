-- B23/B25/B36: a trusted verifier records scoped business-boundary evidence.
-- A configured connector, reachable gateway or runtime claim is not conformance.
create table public.connector_conformance_receipts(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 connection_id uuid not null,binding_id text not null check(binding_id~'^[a-f0-9]{64}$'),
 manifest_digest text not null check(manifest_digest~'^[a-f0-9]{64}$'),routes_digest text not null check(routes_digest~'^[a-f0-9]{64}$'),
 environment text not null check(environment in('controlled_local','isolated_staging')),
 verifier_ref text not null,source_event_id text not null,proof_digest text not null check(proof_digest~'^[a-f0-9]{64}$'),
 checks jsonb not null,observed_at timestamptz not null,valid_until timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),evidence_id bigint not null references public.evidence,
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),
 unique(workspace_id,connection_id,source_event_id)
);
alter table public.connector_conformance_receipts enable row level security;
create policy conformance_staff_read on public.connector_conformance_receipts for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.connector_conformance_receipts from public,anon,authenticated,service_role;
grant select on public.connector_conformance_receipts to authenticated;
create trigger conformance_receipts_immutable before update or delete on public.connector_conformance_receipts for each row execute function app.append_only();
create index conformance_current on public.connector_conformance_receipts(workspace_id,connection_id,recorded_at desc);

-- Gate conformance binds actual security material, not the assessment job counter.
-- Reassessing unchanged facts must not require repeated installation engineering.
-- Current risk/freshness and every action's authority are still checked separately.
create function app.connector_agent_conformance_material(a public.agents) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',a.id,'stable_id',a.stable_id,'origin',a.origin,'runtime',a.runtime_binding,
  'external_identity',a.external_identity_ref,'owner',a.owner,'operator_verified',a.operator_verified,'organization_id',a.organization_id,
  'identity',a.identity,'status',a.status,'posture',a.posture_classification,'confidence',a.posture_confidence,
  'epoch',a.enforcement_epoch::text,'hold',a.enforcement_hold,
  'credentials',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'fingerprint_digest',encode(sha256(convert_to(c.fingerprint,'UTF8')),'hex'),
    'kind',c.kind,'scope',c.scope,'expires_at',c.expires_at) order by c.id),'[]'::jsonb)
   from public.agent_credentials c where c.workspace_id=a.workspace_id and c.agent_id=a.id and c.revoked_at is null and c.expires_at>statement_timestamp()),
  'delegations',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'principal',d.principal,'parent',d.parent_delegation_id,
    'actions',d.actions,'resources',d.resources,'financial_limit',d.financial_limit,'destinations',d.destination_restrictions,
    'sensitivities',d.sensitivity_restrictions,'expires_at',d.expires_at) order by d.id),'[]'::jsonb)
   from public.delegations d where d.workspace_id=a.workspace_id and d.agent_id=a.id and d.revoked_at is null and (d.expires_at is null or d.expires_at>statement_timestamp())),
  'deployments',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'version',d.version_ref,'binding',d.binding_ref,'environment',d.environment,'expires_at',d.expires_at) order by d.id),'[]'::jsonb)
   from public.governed_deployments d where d.workspace_id=a.workspace_id and d.agent_id=a.id and d.status='active' and d.expires_at>statement_timestamp()))
$$;
revoke all on function app.connector_agent_conformance_material(public.agents) from public,anon,authenticated,service_role;

create function app.connector_conformance_facts(p_workspace uuid,p_connection uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c public.connections;installation jsonb;policy jsonb;agents jsonb;
begin
 select * into c from public.connections where workspace_id=p_workspace and id=p_connection;
 if c.id is null or c.status<>'active' or not c.can_enforce or not c.can_confirm then return null;end if;
 -- Late binding keeps additive migrations independent; absence is fail closed.
 if to_regclass('public.connector_installations') is null then return null;end if;
 execute 'select to_jsonb(i) from public.connector_installations i where workspace_id=$1 and connection_id=$2'
  into installation using p_workspace,p_connection;
 if installation is null or installation->'enabled' is distinct from 'true'::jsonb
  or (installation->>'enabled_until')::timestamptz<=statement_timestamp()
  or coalesce(installation->>'manifest_digest','')!~'^[a-f0-9]{64}$'
  or coalesce(installation->>'routes_digest','')!~'^[a-f0-9]{64}$' then return null;end if;
 select jsonb_build_object('id',p.id,'version',p.version,'rules_digest',
  (select encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(rule) order by rule.id),'[]'::jsonb)::text,'UTF8')),'hex') from public.policy_rules rule where rule.workspace_id=p_workspace and rule.policy_id=p.id)) into policy
  from public.policies p where p.workspace_id=p_workspace and p.status='active';
 if policy is null then return null;end if;
 select coalesce(jsonb_agg(app.connector_agent_conformance_material(a) order by a.id),'[]'::jsonb)
  into agents from public.agents a where a.workspace_id=p_workspace and a.connection_id=p_connection;
 if jsonb_array_length(agents)=0 then return null;end if;
 return jsonb_build_object('workspace_id',p_workspace,'connection_id',p_connection,
  'connection',jsonb_build_object('status',c.status,'mandatory',c.mandatory_enforcement,'enforce',c.can_enforce,'confirm',c.can_confirm),
  'installation',jsonb_build_object('revision',installation->'revision','manifest_id',installation->'manifest_id',
   'manifest_digest',installation->'manifest_digest','routes_digest',installation->'routes_digest',
   'enabled_until',installation->'enabled_until','scopes',installation->'approved_scopes'),
  'policy',policy,'agents',agents);
end $$;
revoke all on function app.connector_conformance_facts(uuid,uuid) from public,anon,authenticated,service_role;

create function app.current_connector_conformance(p_workspace uuid,p_connection uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare facts jsonb;digest text;r public.connector_conformance_receipts;
begin
 facts:=app.connector_conformance_facts(p_workspace,p_connection);
 if facts is null then return jsonb_build_object('qualified',false,'reason','current_installation_or_binding_unavailable');end if;
 digest:=encode(sha256(convert_to(facts::text,'UTF8')),'hex');
 select * into r from public.connector_conformance_receipts where workspace_id=p_workspace and connection_id=p_connection
  and binding_id=digest and valid_until>statement_timestamp() and observed_at<=statement_timestamp()
  order by recorded_at desc,id desc limit 1;
 return jsonb_build_object('qualified',r.id is not null,'environment',r.environment,'receipt_id',r.id,
  'binding_id',digest,'manifest_digest',facts->'installation'->>'manifest_digest',
  'routes_digest',facts->'installation'->>'routes_digest','valid_until',r.valid_until,
  'scope','Only the declared tested routes and recorded environment; no formal T32, hosted or human acceptance');
end $$;
revoke all on function app.current_connector_conformance(uuid,uuid) from public,anon,authenticated,service_role;

create function public.connector_conformance_state(p_workspace uuid,p_connection uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff required' using errcode='42501';end if;
 return app.current_connector_conformance(p_workspace,p_connection);
end $$;
revoke all on function public.connector_conformance_state(uuid,uuid) from public,anon,service_role;
grant execute on function public.connector_conformance_state(uuid,uuid) to authenticated;

-- Called only by the trusted server proof verifier after nonce/MAC/source checks.
-- No public client can turn an adapter report into a qualified receipt.
create function public.record_connector_conformance(p_workspace uuid,p_connection uuid,p_binding text,p_manifest text,p_routes text,
 p_environment text,p_verifier text,p_event text,p_observed timestamptz,p_until timestamptz,p_proof_digest text,p_checks jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare facts jsonb;digest text;existing public.connector_conformance_receipts;e bigint;r public.connector_conformance_receipts;key text;
begin
 perform app.require_governance_metadata(jsonb_build_array(p_verifier,p_event));
 perform pg_advisory_xact_lock(hashtext('connector-conformance:'||p_workspace::text||':'||p_connection::text));
 facts:=app.connector_conformance_facts(p_workspace,p_connection);
 if facts is null then raise exception 'current protected installation required' using errcode='42501';end if;
 digest:=encode(sha256(convert_to(facts::text,'UTF8')),'hex');
 if p_binding is distinct from digest or p_manifest is distinct from facts->'installation'->>'manifest_digest'
  or p_routes is distinct from facts->'installation'->>'routes_digest' then raise exception 'conformance binding changed' using errcode='40001';end if;
 if p_environment is null or p_environment not in('controlled_local','isolated_staging')
  or length(coalesce(p_verifier,'')) not between 1 and 120 or length(coalesce(p_event,'')) not between 8 and 200
  or coalesce(p_proof_digest,'')!~'^[a-f0-9]{64}$' or p_observed is null or p_observed<clock_timestamp()-interval '2 minutes'
  or p_observed>clock_timestamp()+interval '5 seconds' or p_until is null or p_until<=clock_timestamp() or p_until>p_observed+interval '1 hour'
  or jsonb_typeof(p_checks) is distinct from 'object' or octet_length(p_checks::text)>16384 then
  raise exception 'bounded fresh authenticated conformance proof required' using errcode='22023';end if;
 foreach key in array array['authorized_once','unauthorized_no_effect','replay_once','cross_tenant_denied','mandatory_route_gate','fencing_ack','restore_stale_denied'] loop
  if p_checks->key is distinct from 'true'::jsonb then raise exception 'required conformance predicate did not pass: %',key using errcode='42501';end if;
 end loop;
 if coalesce(p_checks->>'receipt_digest','')!~'^[a-f0-9]{64}$' or coalesce(p_checks->>'business_state_digest','')!~'^[a-f0-9]{64}$' then
  raise exception 'authoritative mutation receipt and state digest required' using errcode='22023';end if;
 select * into existing from public.connector_conformance_receipts where workspace_id=p_workspace and connection_id=p_connection and source_event_id=p_event;
 if existing.id is not null then
  if existing.proof_digest is distinct from p_proof_digest or existing.binding_id is distinct from p_binding then raise exception 'conflicting conformance replay' using errcode='23505';end if;
  return jsonb_build_object('receipt_id',existing.id,'replay',true);
 end if;
 insert into public.evidence(workspace_id,subject,source,assurance,payload) values(p_workspace,'connection:'||p_connection::text,
  'Authenticated scoped business conformance','verified',jsonb_build_object('environment',p_environment,'verifier',p_verifier,'binding_id',p_binding,
   'manifest_digest',p_manifest,'routes_digest',p_routes,'proof_digest',p_proof_digest,'checks',p_checks,'observed_at',p_observed,'valid_until',p_until)) returning id into e;
 insert into public.connector_conformance_receipts(workspace_id,connection_id,binding_id,manifest_digest,routes_digest,environment,verifier_ref,
  source_event_id,proof_digest,checks,observed_at,valid_until,evidence_id)
 values(p_workspace,p_connection,p_binding,p_manifest,p_routes,p_environment,p_verifier,p_event,p_proof_digest,p_checks,p_observed,p_until,e) returning * into r;
 perform app.audit(p_workspace,'connector.conformance','connection',p_connection::text,'Authenticated scoped business conformance recorded',
  jsonb_build_object('receipt_id',r.id,'environment',r.environment,'formal_acceptance','not_granted'));
 return jsonb_build_object('receipt_id',r.id,'replay',false,'scope','declared tested routes only','formal_acceptance','not_granted');
end $$;
revoke all on function public.record_connector_conformance(uuid,uuid,text,text,text,text,text,text,timestamptz,timestamptz,text,jsonb) from public,anon,authenticated;
grant execute on function public.record_connector_conformance(uuid,uuid,text,text,text,text,text,text,timestamptz,timestamptz,text,jsonb) to service_role;

-- B34: containment is sticky until an exact, independently reviewed recovery
-- has a fresh authenticated downstream readback. Expiry is never reconciliation.
alter table public.incidents add column recovery_state text not null default 'none' check(recovery_state in('none','review','pending_ack','reinstated'));
create table public.agent_recovery_proposals(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 agent_id uuid not null,credential_id uuid not null references public.agent_credentials,
 remediation_ids bigint[] not null,scope jsonb not null,scope_hash text not null,
 initial_epoch bigint not null,release_epoch bigint,remote_epoch bigint,
 inspect_id uuid not null default gen_random_uuid(),inspect_nonce uuid not null default gen_random_uuid(),
 release_id uuid not null default gen_random_uuid(),release_nonce uuid not null default gen_random_uuid(),
 created_by uuid not null references auth.users,created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,
 state text not null default 'review' check(state in('review','pending_ack','reinstated')),
 inspection jsonb,acknowledgement jsonb,completed_at timestamptz,
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id)
);
create table public.agent_recovery_votes(
 proposal_id uuid not null references public.agent_recovery_proposals,workspace_id uuid not null references public.workspaces,
 user_id uuid not null references auth.users,slot public.workspace_role not null check(slot in('owner','security_admin')),
 scope_hash text not null,mfa_at timestamptz not null,created_at timestamptz not null default clock_timestamp(),
 primary key(proposal_id,slot),unique(proposal_id,user_id)
);
alter table public.agent_recovery_proposals enable row level security;
alter table public.agent_recovery_votes enable row level security;
create policy recovery_proposal_staff on public.agent_recovery_proposals for select to authenticated using(app.is_staff(workspace_id));
create policy recovery_votes_staff on public.agent_recovery_votes for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.agent_recovery_proposals,public.agent_recovery_votes from public,anon,authenticated,service_role;
grant select on public.agent_recovery_proposals,public.agent_recovery_votes to authenticated;
create trigger recovery_votes_append_only before update or delete on public.agent_recovery_votes for each row execute function app.append_only();
create table app.recovery_apply_guards(backend integer not null,transaction_id bigint not null,proposal_id uuid not null,
 agent_id uuid not null,epoch bigint not null,primary key(backend,transaction_id,agent_id));
alter table app.recovery_apply_guards enable row level security;
revoke all on app.recovery_apply_guards from public,anon,authenticated,service_role;
insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('agent_recovery',1,'Reviewed coordinated recovery','Keep local admission closed until exact independent review, downstream monotonic release and fresh reassessment.','Two independent current recovery reviews','{recover}','active');

create function app.agent_recovery_scope(p_workspace uuid,p_agent uuid,p_credential uuid,p_evidence bigint[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.agents;c public.agent_credentials;s public.security_assessments;held_at timestamptz;incidents jsonb;delegations jsonb;proofs jsonb;
begin
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent;
 select max(local_block_at) into held_at from public.incidents where workspace_id=p_workspace and agent_id=p_agent and status<>'closed';
 select * into c from public.agent_credentials where id=p_credential and workspace_id=p_workspace and agent_id=p_agent;
 select * into s from public.security_assessments where workspace_id=p_workspace and agent_id=p_agent and security_revision=a.security_revision;
 if a.id is null or not a.enforcement_hold or a.status<>'suspended' or a.identity<>'verified' or held_at is null
  or c.id is null or c.revoked_at is not null or c.expires_at<=statement_timestamp() or c.created_at<=held_at
  or (select count(*) from public.agent_credentials where workspace_id=p_workspace and agent_id=p_agent and revoked_at is null and expires_at>statement_timestamp())<>1
  or not app.observation_current(p_workspace,p_agent) or app.authenticated_telemetry_at(p_workspace,p_agent)<=held_at
  or s.id is null or s.expires_at<=statement_timestamp() or s.assessed_at<=held_at
  or exists(select 1 from jsonb_array_elements_text(s.findings) f where f not in('Agent lifecycle blocks execution','Critical finding or active critical incident'))
  or exists(select 1 from public.security_findings where workspace_id=p_workspace and agent_id=p_agent and status in('open','reviewing') and severity in('high','critical'))
  or not exists(select 1 from public.connections where workspace_id=p_workspace and id=a.connection_id and status='active' and can_enforce and can_confirm and mandatory_enforcement)
  then return null;end if;
 select jsonb_agg(jsonb_build_object('id',id,'status',status,'local_block_at',local_block_at,'connector_ack_at',connector_ack_at) order by id)
  into incidents from public.incidents where workspace_id=p_workspace and agent_id=p_agent and status<>'closed';
 if incidents is null or exists(select 1 from public.incidents where workspace_id=p_workspace and agent_id=p_agent and status<>'closed' and connector_ack_at is null) then return null;end if;
 -- Committed outcomes stay immutable; uncertain effects require the existing
 -- independently authenticated terminal-no-effect reconciliation, not a timeout.
 if exists(select 1 from app.execution_attempts x join public.action_requests r on r.id=x.request_id
  where r.workspace_id=p_workspace and r.agent_id=p_agent and x.confirmed is not true
   and not(r.status='voided' and exists(select 1 from public.independent_no_effect_attestations terminal
    where terminal.workspace_id=p_workspace and terminal.request_id=r.id and terminal.attempt_id=x.id
     and terminal.binding_hash=r.binding_hash and terminal.terminal_state='terminal_no_effect' and terminal.finalized_at<=statement_timestamp())))
  or exists(select 1 from public.assignment_budget_ledger l join public.action_requests r on r.id=l.request_id
   where r.workspace_id=p_workspace and r.agent_id=p_agent and l.status in('reserved','unknown')) then return null;end if;
 select jsonb_agg(jsonb_build_object('id',id,'actions',actions,'resources',resources,'expires_at',expires_at) order by id) into delegations
  from public.delegations where workspace_id=p_workspace and agent_id=p_agent and revoked_at is null and created_at>held_at and expires_at>statement_timestamp();
 if delegations is null or p_evidence is null or cardinality(p_evidence) not between 1 and 20 or cardinality(p_evidence)<>(select count(distinct e) from unnest(p_evidence) e) then return null;end if;
 select jsonb_agg(jsonb_build_object('id',id,'content_hash',content_hash) order by id) into proofs from public.evidence
  where workspace_id=p_workspace and id=any(p_evidence) and assurance='verified' and recorded_at>greatest(held_at,c.created_at)
   and payload->>'agent_id'=p_agent::text and payload->>'credential_id'=c.id::text
   and payload->>'security_revision'=a.security_revision::text and payload->'recovery_test_passed'='true'::jsonb;
 if coalesce(jsonb_array_length(proofs),0)<>cardinality(p_evidence) then return null;end if;
 return jsonb_build_object('workspace_id',p_workspace,'agent_id',p_agent,'stable_id',a.stable_id,'connection_id',a.connection_id,
  'runtime_binding',a.runtime_binding,'security_revision',a.security_revision,'assessment_id',s.id,
  'credential',jsonb_build_object('id',c.id,'created_at',c.created_at,'expires_at',c.expires_at),
  'delegations',delegations,'incidents',incidents,'proofs',proofs,'policy_version',s.policy_version,
  'authority','Recovery only; new action consent, assignments, approvals and admission remain mandatory');
end $$;
revoke all on function app.agent_recovery_scope(uuid,uuid,uuid,bigint[]) from public,anon,authenticated,service_role;

create function public.propose_agent_recovery(p_workspace uuid,p_agent uuid,p_credential uuid,p_evidence bigint[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare scope jsonb;p public.agent_recovery_proposals;a public.agents;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent for update;
 scope:=app.agent_recovery_scope(p_workspace,p_agent,p_credential,p_evidence);
 if scope is null then raise exception 'Current remediation, rotated credential/delegation, acknowledged holds, reconciled outcomes and held-agent assessment required' using errcode='42501';end if;
 insert into public.agent_recovery_proposals(workspace_id,agent_id,credential_id,remediation_ids,scope,scope_hash,initial_epoch,created_by,expires_at)
 values(p_workspace,p_agent,p_credential,p_evidence,scope,encode(sha256(convert_to(scope::text,'UTF8')),'hex'),a.enforcement_epoch,auth.uid(),clock_timestamp()+interval '10 minutes') returning * into p;
 update public.incidents set recovery_state=case when recovery_state='pending_ack' then 'pending_ack' else 'review' end where workspace_id=p_workspace and agent_id=p_agent and status<>'closed';
 perform app.audit(p_workspace,'recovery.proposed','agent',p_agent::text,'Exact recovery proposal awaits two independent fresh-MFA reviews',jsonb_build_object('proposal_id',p.id,'scope_hash',p.scope_hash));
 return to_jsonb(p);
end $$;
revoke all on function public.propose_agent_recovery(uuid,uuid,uuid,bigint[]) from public,anon,service_role;
grant execute on function public.propose_agent_recovery(uuid,uuid,uuid,bigint[]) to authenticated;

-- Rotate material while execution stays suspended. The new delegation copies one
-- existing root scope exactly; recovery cannot manufacture wider authority.
create function public.prepare_agent_remediation(p_workspace uuid,p_agent uuid,p_delegation uuid,p_fingerprint text,p_expires timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.agents;d public.delegations;credential uuid;delegation uuid;held_at timestamptz;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent for update;
 select max(local_block_at) into held_at from public.incidents where workspace_id=p_workspace and agent_id=p_agent and status<>'closed' and connector_ack_at is not null;
 select * into d from public.delegations where id=p_delegation and workspace_id=p_workspace and agent_id=p_agent for update;
 if a.id is null or not a.enforcement_hold or a.status<>'suspended' or held_at is null or d.id is null or d.parent_delegation_id is not null
  or d.created_at>held_at or (d.revoked_at is not null and d.revoked_at<held_at) or d.expires_at<=clock_timestamp() or d.expires_at is null then raise exception 'Acknowledged held binding and prior unexpired root delegation effective at containment required' using errcode='42501';end if;
 if coalesce(p_fingerprint,'')!~'^[A-Za-z0-9:_./+=-]{8,200}$' or p_expires is null or p_expires<=clock_timestamp() or p_expires>least(d.expires_at,clock_timestamp()+interval '30 days') then raise exception 'Fresh bounded rotated credential required' using errcode='22023';end if;
 perform app.require_governance_metadata(to_jsonb(p_fingerprint));
 update public.agent_credentials set revoked_at=clock_timestamp() where workspace_id=p_workspace and agent_id=p_agent and revoked_at is null;
 insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at)
 values(p_workspace,p_agent,'signed_request',p_fingerprint,d.actions,p_expires) returning id into credential;
 update public.delegations set revoked_at=clock_timestamp() where workspace_id=p_workspace and agent_id=p_agent and revoked_at is null;
 insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at,created_by,financial_limit,destination_restrictions,sensitivity_restrictions)
 values(p_workspace,p_agent,d.principal,d.actions,d.resources,least(d.expires_at,p_expires),auth.uid(),d.financial_limit,d.destination_restrictions,d.sensitivity_restrictions) returning id into delegation;
 perform app.audit(p_workspace,'recovery.material_rotated','agent',p_agent::text,'Recovery material rotated within prior authority; execution remains held',jsonb_build_object('credential_id',credential,'delegation_id',delegation,'prior_delegation',d.id));
 return jsonb_build_object('credential_id',credential,'delegation_id',delegation,'execution','held','authority','prior root scope copied without expansion');
end $$;
revoke all on function public.prepare_agent_remediation(uuid,uuid,uuid,text,timestamptz) from public,anon,service_role;
grant execute on function public.prepare_agent_remediation(uuid,uuid,uuid,text,timestamptz) to authenticated;

create function app.current_recovery_authority(p public.agent_recovery_proposals) returns timestamptz
language plpgsql stable security definer set search_path='' as $$
declare until_at timestamptz;
begin
 if p.expires_at<=statement_timestamp() or not exists(select 1 from public.memberships where workspace_id=p.workspace_id and user_id=p.created_by and role in('owner','security_admin'))
  or not app.recovery_account_current(p.created_by) then return null;end if;
 select least(p.expires_at,min(v.mfa_at)+interval '10 minutes') into until_at from public.agent_recovery_votes v
  where v.proposal_id=p.id and v.workspace_id=p.workspace_id and v.scope_hash=p.scope_hash
  and exists(select 1 from public.memberships m where m.workspace_id=p.workspace_id and m.user_id=v.user_id and m.role=v.slot)
  and app.recovery_account_current(v.user_id)
  having count(distinct v.user_id)=2 and count(distinct v.slot)=2;
 if until_at<=statement_timestamp() then return null;end if;return until_at;
end $$;
revoke all on function app.current_recovery_authority(public.agent_recovery_proposals) from public,anon,authenticated,service_role;

create function public.review_agent_recovery(p_workspace uuid,p_proposal uuid,p_slot public.workspace_role,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.agent_recovery_proposals;scope jsonb;mfa timestamptz;run uuid;
begin
 if p_slot is null or p_slot not in('owner','security_admin') then raise exception 'owner or security reviewer slot required' using errcode='22023';end if;
 perform app.require_role(p_workspace,array[p_slot]);perform app.require_fresh_approval_mfa();
 select * into p from public.agent_recovery_proposals where id=p_proposal and workspace_id=p_workspace for update;
 scope:=app.agent_recovery_scope(p_workspace,p.agent_id,p.credential_id,p.remediation_ids);
 if p.id is null or p.state<>'review' or p.expires_at<=clock_timestamp() or p_hash is distinct from p.scope_hash or scope is distinct from p.scope then raise exception 'Current exact recovery proposal required' using errcode='42501';end if;
 select max(to_timestamp((entry->>'timestamp')::bigint)) into mfa from jsonb_array_elements(auth.jwt()->'amr') entry where entry->>'method' in('totp','phone','webauthn');
 insert into public.agent_recovery_votes values(p.id,p_workspace,auth.uid(),p_slot,p_hash,mfa,clock_timestamp());
 if app.current_recovery_authority(p) is not null then
  run:=app.wf_start(p_workspace,'agent_recovery','recovery',p.id,p.agent_id::text,jsonb_build_object('proposal_id',p.id),jsonb_build_array(jsonb_build_object('key','recover','due_at',clock_timestamp())));
 end if;
 perform app.audit(p_workspace,'recovery.reviewed','agent',p.agent_id::text,'Independent recovery review recorded; hold remains pending downstream proof',jsonb_build_object('proposal_id',p.id,'slot',p_slot,'scope_hash',p_hash));
 return jsonb_build_object('proposal_id',p.id,'run_id',run,'containment','acknowledged','recovery','pending');
end $$;
revoke all on function public.review_agent_recovery(uuid,uuid,public.workspace_role,text) from public,anon,service_role;
grant execute on function public.review_agent_recovery(uuid,uuid,public.workspace_role,text) to authenticated;

create function app.recovery_bindings_digest(p_bindings jsonb) returns text
language plpgsql immutable set search_path='' as $$
declare b jsonb;material text:=E'CG-RECOVERY-BINDINGS/1\n';seen text[]:='{}';identity text;
begin
 if jsonb_typeof(p_bindings) is distinct from 'array' or jsonb_array_length(p_bindings) not between 1 and 100 then raise exception 'Bounded recovery bindings required' using errcode='22023';end if;
 for b in select value from jsonb_array_elements(p_bindings) order by value->>'tenantId' collate "C",value->>'actorId' collate "C" loop
  if jsonb_typeof(b) is distinct from 'object' or (select count(*) from jsonb_object_keys(b))<>5
   or jsonb_typeof(b->'tenantId') is distinct from 'string' or length(b->>'tenantId') not between 1 and 200
   or jsonb_typeof(b->'actorId') is distinct from 'string' or length(b->>'actorId') not between 1 and 200
   or coalesce(b->>'generation','')!~'^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$'
   or jsonb_typeof(b->'held') is distinct from 'boolean' then raise exception 'Strict recovery binding identities and receiver generation required' using errcode='22023';end if;
  perform app.parse_fencing_epoch(b->>'epoch');
  identity:=jsonb_build_array(b->>'tenantId',b->>'actorId')::text;
  if identity=any(seen) then raise exception 'Duplicate recovery binding' using errcode='22023';end if;seen:=array_append(seen,identity);
  material:=material||octet_length(convert_to(b->>'tenantId','UTF8'))::text||':'||(b->>'tenantId')
   ||octet_length(convert_to(b->>'actorId','UTF8'))::text||':'||(b->>'actorId')||'36:'||(b->>'generation')||E'\n';
 end loop;
 return encode(sha256(convert_to(material,'UTF8')),'hex');
end $$;
revoke all on function app.recovery_bindings_digest(jsonb) from public,anon,authenticated,service_role;
create function app.validate_recovery_ack(p_ack jsonb,p_request jsonb) returns void
language plpgsql set search_path='' as $$
declare key text;
begin
 if jsonb_typeof(p_ack) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_ack))<>11
  or p_ack->'protocol' is distinct from '1'::jsonb or p_ack->>'kind' is distinct from 'recovery'
  or jsonb_typeof(p_ack->'observedAt') is distinct from 'string'
  or abs(extract(epoch from clock_timestamp()-(p_ack->>'observedAt')::timestamptz)) is null
  or abs(extract(epoch from clock_timestamp()-(p_ack->>'observedAt')::timestamptz))>30 then raise exception 'Fresh strict recovery acknowledgment required' using errcode='42501';end if;
 foreach key in array array['action','requestId','nonce','workspaceId','connectionId','agentId','proposalHash'] loop
  if p_ack->key is distinct from p_request->key then raise exception 'Exact scoped recovery acknowledgment required' using errcode='42501';end if;
 end loop;
 if p_request->>'action'='release' and app.recovery_bindings_digest(p_ack->'bindings') is distinct from p_request->>'bindingsDigest' then raise exception 'Inspected recovery binding set or receiver generation changed' using errcode='42501';end if;
 perform app.recovery_bindings_digest(p_ack->'bindings');
end $$;
revoke all on function app.validate_recovery_ack(jsonb,jsonb) from public,anon,authenticated,service_role;

create function public.agent_recovery_context(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;p public.agent_recovery_proposals;a public.agents;scope jsonb;until_at timestamptz;request jsonb;
begin
 s:=app.wf_leased(p_step,p_lease,'recover');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='agent_recovery';
 if r.id is null then raise exception 'recovery workflow required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||r.workspace_id::text));
 select * into p from public.agent_recovery_proposals where id=(r.context->>'proposal_id')::uuid and workspace_id=r.workspace_id for update;
 select * into a from public.agents where id=p.agent_id and workspace_id=r.workspace_id for update;
 if p.state='reinstated' then
  if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('proposal_id',p.id,'replay',true)) then raise exception 'recovery lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true);
 end if;
 until_at:=app.current_recovery_authority(p);scope:=app.agent_recovery_scope(p.workspace_id,p.agent_id,p.credential_id,p.remediation_ids);
 if p.id is null or until_at is null or scope is distinct from p.scope
  or a.enforcement_epoch is distinct from coalesce(p.release_epoch,p.initial_epoch) then raise exception 'Recovery authority, remediation or epoch changed; local hold retained' using errcode='42501';end if;
 request:=jsonb_build_object('protocol',1,'kind','recovery','action',case when p.release_epoch is null then 'inspect' else 'release' end,
  'requestId',case when p.release_epoch is null then p.inspect_id else p.release_id end,'nonce',case when p.release_epoch is null then p.inspect_nonce else p.release_nonce end,
  'workspaceId',p.workspace_id,'connectionId',a.connection_id,'agentId',a.stable_id,'proposalHash',p.scope_hash);
 if p.release_epoch is not null then request:=request||jsonb_build_object('expectedEpoch',p.remote_epoch::text,'epoch',p.release_epoch::text,
  'fingerprint',(select fingerprint from public.agent_credentials where id=p.credential_id),'approvedUntil',least(p.expires_at,(select min(v.mfa_at)+interval '10 minutes' from public.agent_recovery_votes v where v.proposal_id=p.id)),
  'bindingsDigest',app.recovery_bindings_digest(p.inspection->'bindings'));end if;
 return jsonb_build_object('request',request,'authorized_until',until_at);
end $$;

create function public.prepare_agent_recovery_release(p_step uuid,p_lease uuid,p_ack jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare context jsonb;p public.agent_recovery_proposals;remote bigint;next_epoch bigint;scope jsonb;b jsonb;
begin
 context:=public.agent_recovery_context(p_step,p_lease);if context->>'fenced'='true' or context->>'completed'='true' then return context;end if;
 if context->'request'->>'action'<>'inspect' then return context;end if;
 perform app.validate_recovery_ack(p_ack,context->'request');
 select proposal.* into p from public.agent_recovery_proposals proposal where inspect_id=(context->'request'->>'requestId')::uuid for update;
 if p_ack->>'requestId' is distinct from p.inspect_id::text or p_ack->>'nonce' is distinct from p.inspect_nonce::text
  or p_ack->>'proposalHash' is distinct from p.scope_hash or p_ack->>'workspaceId' is distinct from p.workspace_id::text
  or p_ack->>'connectionId' is distinct from context->'request'->>'connectionId' or p_ack->>'agentId' is distinct from context->'request'->>'agentId'
  or p_ack->>'action' is distinct from 'inspect' or jsonb_typeof(p_ack->'bindings') is distinct from 'array' or jsonb_array_length(p_ack->'bindings') not between 1 and 100
  then raise exception 'Authenticated scoped held readback required' using errcode='42501';end if;
 for b in select * from jsonb_array_elements(p_ack->'bindings') loop
  if b->'held' is distinct from 'true'::jsonb then raise exception 'Downstream binding must remain held' using errcode='42501';end if;
  if remote is not null and remote<>app.parse_fencing_epoch(b->>'epoch') then raise exception 'Mixed downstream epoch requires reconciliation' using errcode='42501';end if;
  remote:=app.parse_fencing_epoch(b->>'epoch');
 end loop;
 if greatest(remote,p.initial_epoch)>=9223372036854775807 then raise exception 'Epoch exhausted' using errcode='22003';end if;
 next_epoch:=greatest(remote,p.initial_epoch)+1;
 update public.agents set enforcement_epoch=next_epoch where id=p.agent_id and workspace_id=p.workspace_id;
 update public.agent_recovery_proposals set release_epoch=next_epoch,remote_epoch=remote,state='pending_ack',inspection=p_ack where id=p.id;
 update public.incidents set recovery_state='pending_ack' where workspace_id=p.workspace_id and agent_id=p.agent_id and status<>'closed';
 return public.agent_recovery_context(p_step,p_lease);
end $$;

-- Only this exact transaction may clear the sticky local hold.
do $$declare definition text;marker text;begin
 definition:=pg_get_functiondef('app.monotonic_agent_epoch()'::regprocedure);
 marker:='if old.enforcement_hold and not new.enforcement_hold then';
 if strpos(definition,marker)=0 then raise exception 'Reviewed recovery trigger marker missing';end if;
 definition:=replace(definition,marker,'if old.enforcement_hold and not new.enforcement_hold and not exists(select 1 from app.recovery_apply_guards g where g.backend=pg_backend_pid() and g.transaction_id=txid_current() and g.agent_id=old.id and g.epoch=new.enforcement_epoch and new.enforcement_epoch>old.enforcement_epoch-1) then');
 execute definition;
end $$;

create function public.complete_agent_recovery(p_step uuid,p_lease uuid,p_ack jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare context jsonb;p public.agent_recovery_proposals;s public.workflow_steps;b jsonb;
begin
 context:=public.agent_recovery_context(p_step,p_lease);if context->>'fenced'='true' or context->>'completed'='true' then return context;end if;
 s:=app.wf_leased(p_step,p_lease,'recover');
 select * into p from public.agent_recovery_proposals where release_id=(context->'request'->>'requestId')::uuid for update;
 perform app.require_governance_metadata(p_ack);
 perform app.validate_recovery_ack(p_ack,context->'request');
 if p.state is distinct from 'pending_ack' or p_ack->>'requestId' is distinct from p.release_id::text or p_ack->>'nonce' is distinct from p.release_nonce::text
  or p_ack->>'proposalHash' is distinct from p.scope_hash or p_ack->>'workspaceId' is distinct from p.workspace_id::text
  or p_ack->>'connectionId' is distinct from context->'request'->>'connectionId' or p_ack->>'agentId' is distinct from context->'request'->>'agentId'
  or p_ack->>'action' is distinct from 'release' or jsonb_typeof(p_ack->'bindings') is distinct from 'array' or jsonb_array_length(p_ack->'bindings') not between 1 and 100
  or abs(extract(epoch from clock_timestamp()-(p_ack->>'observedAt')::timestamptz))>30 then raise exception 'Fresh authenticated scoped recovery acknowledgment required' using errcode='42501';end if;
 for b in select * from jsonb_array_elements(p_ack->'bindings') loop
  if b->'held' is distinct from 'false'::jsonb or app.parse_fencing_epoch(b->>'epoch')<>p.release_epoch then raise exception 'Downstream recovery readback mismatch' using errcode='42501';end if;
 end loop;
 insert into app.recovery_apply_guards values(pg_backend_pid(),txid_current(),p.id,p.agent_id,p.release_epoch);
 update public.agents set enforcement_hold=false,status='active',posture_valid_until=null where id=p.agent_id and workspace_id=p.workspace_id;
 delete from app.recovery_apply_guards where backend=pg_backend_pid() and transaction_id=txid_current() and agent_id=p.agent_id;
 insert into public.evidence(workspace_id,incident_id,subject,source,assurance,payload)
 select p.workspace_id,(value->>'id')::uuid,'agent:'||p.agent_id::text,'Reviewed remediation and authenticated downstream recovery','verified',
  jsonb_build_object('proposal_id',p.id,'remediation_verified',true,'recovery_validated',true,'remediation_evidence_ids',p.remediation_ids,
   'scope_hash',p.scope_hash,'epoch',p.release_epoch::text,'acknowledgement',p_ack,
   'validation_scope','Reviewed remediation and downstream release only; fresh normal reassessment and new action authority remain required')
  from jsonb_array_elements(p.scope->'incidents');
 update public.incidents set status='closed',closed_at=clock_timestamp(),recovery_state='reinstated' where workspace_id=p.workspace_id and agent_id=p.agent_id
  and id in(select (value->>'id')::uuid from jsonb_array_elements(p.scope->'incidents'));
 update public.agent_recovery_proposals set state='reinstated',acknowledgement=p_ack,completed_at=clock_timestamp() where id=p.id;
 perform app.queue_security_assessment(p.workspace_id,p.agent_id);
 insert into public.evidence(workspace_id,subject,source,assurance,payload) values(p.workspace_id,'agent:'||p.agent_id::text,'Authenticated reviewed recovery','verified',
  jsonb_build_object('proposal_id',p.id,'scope_hash',p.scope_hash,'epoch',p.release_epoch::text,'acknowledgement',p_ack,'admission','requires fresh normal reassessment and new action authority'));
 perform app.audit(p.workspace_id,'recovery.acknowledged','agent',p.agent_id::text,'Reviewed downstream recovery acknowledged; normal reassessment queued',jsonb_build_object('proposal_id',p.id,'epoch',p.release_epoch::text));
 if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('proposal_id',p.id,'recovery','acknowledged','admission','pending_reassessment')) then raise exception 'Recovery lease expired before final commit' using errcode='40001';end if;
 return jsonb_build_object('completed',true,'recovery','acknowledged','admission','pending_reassessment');
end $$;
revoke all on function public.agent_recovery_context(uuid,uuid),public.prepare_agent_recovery_release(uuid,uuid,jsonb),public.complete_agent_recovery(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.agent_recovery_context(uuid,uuid),public.prepare_agent_recovery_release(uuid,uuid,jsonb),public.complete_agent_recovery(uuid,uuid,jsonb) to service_role;

-- An optional, narrowly authorized read-only test of the held recovery boundary.
-- Its evidence is bound to CURRENT rotated material and revision; it neither
-- resumes execution nor substitutes for the subsequent two-person release review.
create table app.agent_remediation_validations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 agent_id uuid not null,credential_id uuid not null references public.agent_credentials,revision bigint not null,
 request jsonb not null,authorized_by uuid not null references auth.users,authorized_until timestamptz not null,
 evidence_id bigint references public.evidence,created_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,agent_id) references public.agents(workspace_id,id)
);
alter table app.agent_remediation_validations enable row level security;
revoke all on app.agent_remediation_validations from public,anon,authenticated,service_role;
insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('agent_remediation_validation',1,'Held remediation readiness','Authenticate current downstream held readback and bind the result to current rotated material. No business action or release.','Fresh-MFA scoped current administrator request','{validate}','active');
create function public.request_agent_remediation_validation(p_workspace uuid,p_agent uuid,p_credential uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.agents;c public.agent_credentials;validation_id uuid:=gen_random_uuid();nonce uuid:=gen_random_uuid();request jsonb;digest text;mfa timestamptz;run uuid;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent for update;
 select * into c from public.agent_credentials where workspace_id=p_workspace and agent_id=p_agent and id=p_credential;
 if a.id is null or not a.enforcement_hold or a.status<>'suspended' or c.id is null or c.revoked_at is not null or c.expires_at<=clock_timestamp()
  or not exists(select 1 from public.incidents where workspace_id=p_workspace and agent_id=p_agent and status<>'closed' and connector_ack_at is not null and local_block_at<c.created_at)
  then raise exception 'Current acknowledged hold and rotated material required' using errcode='42501';end if;
 select max(to_timestamp((entry->>'timestamp')::bigint)) into mfa from jsonb_array_elements(auth.jwt()->'amr') entry where entry->>'method' in('totp','phone','webauthn');
 digest:=encode(sha256(convert_to(jsonb_build_object('validation_id',validation_id,'agent_id',a.id,'credential_id',c.id,'revision',a.security_revision,'epoch',a.enforcement_epoch::text)::text,'UTF8')),'hex');
 request:=jsonb_build_object('protocol',1,'kind','recovery','action','inspect','requestId',validation_id,'nonce',nonce,
  'workspaceId',p_workspace,'connectionId',a.connection_id,'agentId',a.stable_id,'proposalHash',digest);
 insert into app.agent_remediation_validations(id,workspace_id,agent_id,credential_id,revision,request,authorized_by,authorized_until)
 values(validation_id,p_workspace,p_agent,p_credential,a.security_revision,request,auth.uid(),least(mfa+interval '10 minutes',clock_timestamp()+interval '5 minutes'));
 run:=app.wf_start(p_workspace,'agent_remediation_validation','remediation_validation',validation_id,a.stable_id,jsonb_build_object('validation_id',validation_id),jsonb_build_array(jsonb_build_object('key','validate','due_at',clock_timestamp())));
 return jsonb_build_object('validation_id',validation_id,'run_id',run,'execution','held','evidence','pending_authenticated_current_readback');
end $$;
revoke all on function public.request_agent_remediation_validation(uuid,uuid,uuid) from public,anon,service_role;
grant execute on function public.request_agent_remediation_validation(uuid,uuid,uuid) to authenticated;

create function public.agent_remediation_validation_context(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;v app.agent_remediation_validations;a public.agents;c public.agent_credentials;assessment public.security_assessments;
begin
 s:=app.wf_leased(p_step,p_lease,'validate');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='agent_remediation_validation';
 if r.id is null then raise exception 'Remediation validation workflow required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||r.workspace_id::text));
 select * into v from app.agent_remediation_validations where id=(r.context->>'validation_id')::uuid and workspace_id=r.workspace_id for update;
 select * into a from public.agents where id=v.agent_id and workspace_id=r.workspace_id for update;
 select * into c from public.agent_credentials where id=v.credential_id and workspace_id=r.workspace_id and agent_id=a.id;
 select * into assessment from public.security_assessments where workspace_id=r.workspace_id and agent_id=a.id and security_revision=a.security_revision;
 if v.id is null or v.authorized_until<=clock_timestamp() or not exists(select 1 from public.memberships where workspace_id=v.workspace_id and user_id=v.authorized_by and role in('owner','security_admin'))
  or a.id is null or not a.enforcement_hold or a.status<>'suspended' or a.identity<>'verified' or a.security_revision<>v.revision
  or c.id is null or c.revoked_at is not null or c.expires_at<=clock_timestamp()
  or (select count(*) from public.agent_credentials where workspace_id=v.workspace_id and agent_id=v.agent_id and revoked_at is null and expires_at>clock_timestamp())<>1
  or not app.observation_current(v.workspace_id,v.agent_id) or assessment.id is null or assessment.expires_at<=clock_timestamp()
  or exists(select 1 from jsonb_array_elements_text(assessment.findings) f where f not in('Agent lifecycle blocks execution','Critical finding or active critical incident'))
  or exists(select 1 from public.security_findings where workspace_id=v.workspace_id and agent_id=v.agent_id and status in('open','reviewing') and severity in('high','critical'))
  or not exists(select 1 from public.connections where id=a.connection_id and workspace_id=a.workspace_id and status='active' and can_enforce and can_confirm and mandatory_enforcement)
  then raise exception 'Current read-only held remediation authority and readiness unavailable' using errcode='42501';end if;
 return jsonb_build_object('request',v.request,'authorized_until',v.authorized_until);
end $$;
create function public.complete_agent_remediation_validation(p_step uuid,p_lease uuid,p_ack jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare context jsonb;v app.agent_remediation_validations;s public.workflow_steps;b jsonb;e bigint;
begin
 context:=public.agent_remediation_validation_context(p_step,p_lease);if context->>'fenced'='true' then return context;end if;
 perform app.require_governance_metadata(p_ack);perform app.validate_recovery_ack(p_ack,context->'request');
 s:=app.wf_leased(p_step,p_lease,'validate');
 select * into v from app.agent_remediation_validations where id=(context->'request'->>'requestId')::uuid for update;
 for b in select * from jsonb_array_elements(p_ack->'bindings') loop
  if b->'held' is distinct from 'true'::jsonb then raise exception 'Actual held receiver readback required' using errcode='42501';end if;
 end loop;
 if v.evidence_id is null then
  insert into public.evidence(workspace_id,subject,source,assurance,payload) values(v.workspace_id,'agent:'||v.agent_id::text,'Authenticated held remediation readiness','verified',
   jsonb_build_object('validation_id',v.id,'agent_id',v.agent_id,'credential_id',v.credential_id,'security_revision',v.revision::text,'recovery_test_passed',true,
    'test_scope','Current held boundary inspection, rotated material, fresh source and deterministic held readiness only. Normal reassessment follows release; no provider remediation, independent certification or business execution asserted.',
    'authenticated_readback',p_ack,'bindings_digest',app.recovery_bindings_digest(p_ack->'bindings'))) returning id into e;
  update app.agent_remediation_validations set evidence_id=e where id=v.id;
 else e:=v.evidence_id;end if;
 if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('evidence_id',e,'validation_id',v.id,'execution','held')) then raise exception 'Validation lease expired' using errcode='40001';end if;
 return jsonb_build_object('completed',true,'evidence_id',e,'execution','held');
end $$;
revoke all on function public.agent_remediation_validation_context(uuid,uuid),public.complete_agent_remediation_validation(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.agent_remediation_validation_context(uuid,uuid),public.complete_agent_remediation_validation(uuid,uuid,jsonb) to service_role;

-- Revocation is permanent for this exact review, even if the role/factor is
-- subsequently restored. A pending dispatched release remains visibly unconfirmed.
create function app.expire_recovery_authority(p_user uuid,p_workspace uuid default null,p_role public.workspace_role default null) returns void
language plpgsql security definer set search_path='' as $$
begin
 update public.agent_recovery_proposals p set expires_at=least(p.expires_at,clock_timestamp())
  where p.state in('review','pending_ack') and (p_workspace is null or p.workspace_id=p_workspace)
  and ((p.created_by=p_user and (p_role is null or p_role in('owner','security_admin')))
   or exists(select 1 from public.agent_recovery_votes v where v.proposal_id=p.id and v.user_id=p_user and (p_role is null or v.slot=p_role)));
 update app.agent_remediation_validations set authorized_until=least(authorized_until,clock_timestamp())
  where authorized_by=p_user and (p_workspace is null or workspace_id=p_workspace) and (p_role is null or p_role in('owner','security_admin'));
end $$;
create function app.recovery_membership_revoked() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or row(old.workspace_id,old.user_id,old.role) is distinct from row(new.workspace_id,new.user_id,new.role) then
  perform app.expire_recovery_authority(old.user_id,old.workspace_id,old.role);
 end if;return coalesce(new,old);
end $$;
create function app.recovery_mfa_revoked() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='verified' and (tg_op='DELETE' or row(old.user_id,old.status) is distinct from row(new.user_id,new.status)) then perform app.expire_recovery_authority(old.user_id);end if;
 return coalesce(new,old);
end $$;
create function app.recovery_account_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if row(old.email,old.email_confirmed_at,to_jsonb(old)->>'banned_until',to_jsonb(old)->>'deleted_at') is distinct from row(new.email,new.email_confirmed_at,to_jsonb(new)->>'banned_until',to_jsonb(new)->>'deleted_at') then perform app.expire_recovery_authority(old.id);end if;return new;
end $$;
revoke all on function app.expire_recovery_authority(uuid,uuid,public.workspace_role),app.recovery_membership_revoked(),app.recovery_mfa_revoked(),app.recovery_account_changed() from public,anon,authenticated,service_role;
create trigger recovery_membership_revocation after delete or update on public.memberships for each row execute function app.recovery_membership_revoked();
create trigger recovery_mfa_revocation after delete or update on auth.mfa_factors for each row execute function app.recovery_mfa_revoked();
create trigger recovery_account_revocation after update on auth.users for each row execute function app.recovery_account_changed();

create function app.recovery_account_current(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null
  and nullif(to_jsonb(u)->>'deleted_at','') is null
  and coalesce(nullif(to_jsonb(u)->>'banned_until','')::timestamptz,'-infinity'::timestamptz)<=statement_timestamp())
  and exists(select 1 from auth.mfa_factors where user_id=p_user and status='verified')
$$;
create function app.recovery_actor_current() returns void language plpgsql stable security definer set search_path='' as $$
begin if not app.recovery_account_current(auth.uid()) then raise exception 'Current confirmed active account and enrolled MFA required for recovery' using errcode='42501';end if;end $$;
revoke all on function app.recovery_account_current(uuid),app.recovery_actor_current() from public,anon,authenticated,service_role;
do $$declare definition text;signature text;marker text:='perform app.require_fresh_approval_mfa();';begin
 foreach signature in array array['public.propose_agent_recovery(uuid,uuid,uuid,bigint[])','public.prepare_agent_remediation(uuid,uuid,uuid,text,timestamptz)',
  'public.review_agent_recovery(uuid,uuid,public.workspace_role,text)','public.request_agent_remediation_validation(uuid,uuid,uuid)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  if strpos(definition,marker)=0 then raise exception 'Recovery current account marker missing';end if;
  execute replace(definition,marker,marker||'perform app.recovery_actor_current();');
 end loop;
end $$;
