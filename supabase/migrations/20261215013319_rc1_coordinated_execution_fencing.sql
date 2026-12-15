-- Contract 3: a claim is a reservation, and a fresh one-use final admission is
-- required before the downstream atomic mutation. Incident success additionally
-- requires an authenticated connector acknowledgement of a durable local hold.
alter table public.agents
  add column enforcement_epoch bigint not null default 1 check(enforcement_epoch>0),
  add column enforcement_hold boolean not null default false;
alter table app.execution_attempts
  add column enforcement_epoch bigint,
  add column protocol_version int not null default 2 check(protocol_version in(2,3)),
  add column admission_id uuid unique,
  add column admitted_at timestamptz;
update app.execution_attempts attempt set enforcement_epoch=a.enforcement_epoch
  from public.action_requests r join public.agents a on a.id=r.agent_id and a.workspace_id=r.workspace_id
  where attempt.request_id=r.id;

create function app.parse_fencing_epoch(p_epoch text) returns bigint
language plpgsql immutable set search_path='' as $$
begin
  if p_epoch is null or p_epoch!~'^[1-9][0-9]{0,18}$' or p_epoch::numeric>9223372036854775807 then
    raise exception 'Invalid fencing epoch' using errcode='22023';end if;
  return p_epoch::bigint;
end $$;

revoke all on function app.parse_fencing_epoch(text) from public,anon,authenticated,service_role;

-- Epochs cross JSON boundaries as canonical decimals, never lossy JS numbers.
do $$ declare definition text;marker text;begin
  definition:=pg_get_functiondef('public.gateway_context(uuid,uuid,text,text)'::regprocedure);
  marker:='to_jsonb(a)';
  if strpos(definition,marker)=0 then raise exception 'Gateway epoch wire-format extension marker missing';end if;
  definition:=replace(definition,marker,'(to_jsonb(a)||jsonb_build_object(''enforcement_epoch'',a.enforcement_epoch::text))');
  execute definition;
end $$;

create function app.monotonic_agent_epoch() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if row(new.connection_id,new.runtime_binding) is distinct from row(old.connection_id,old.runtime_binding) then
    perform pg_advisory_xact_lock(hashtext('protected-admission:'||old.workspace_id::text));
    if old.enforcement_hold or exists(select 1 from app.execution_attempts attempt join public.action_requests request
      on request.id=attempt.request_id where request.workspace_id=old.workspace_id and request.agent_id=old.id and attempt.confirmed is not true) then
      raise exception 'Reconcile or fence unresolved prior execution before rebinding; expiry alone is insufficient' using errcode='P0001';
    end if;
  end if;
  if new.enforcement_epoch<old.enforcement_epoch then
    raise exception 'Enforcement epoch cannot be restored to an older value' using errcode='P0001';end if;
  if old.enforcement_hold and not new.enforcement_hold then
    raise exception 'Incident enforcement hold requires reviewed coordinated resumption' using errcode='P0001';end if;
  if ((new.status='suspended' and old.status<>'suspended')
    or row(new.connection_id,new.runtime_binding) is distinct from row(old.connection_id,old.runtime_binding))
    and new.enforcement_epoch=old.enforcement_epoch then
    new.enforcement_epoch:=old.enforcement_epoch+1;
  end if;
  return new;
end $$;
create trigger agents_monotonic_enforcement_epoch before update on public.agents
  for each row execute function app.monotonic_agent_epoch();
revoke all on function app.monotonic_agent_epoch() from public,anon,authenticated,service_role;

create function app.bind_execution_epoch() returns trigger
language plpgsql security definer set search_path='' as $$
declare a public.agents;
begin
  select agent.* into a from public.action_requests r join public.agents agent
    on agent.id=r.agent_id and agent.workspace_id=r.workspace_id where r.id=new.request_id for share of agent;
  if a.id is null or a.status<>'active' or a.enforcement_hold then
    raise exception 'Execution binding is unavailable or held' using errcode='P0001';end if;
  new.enforcement_epoch:=a.enforcement_epoch;new.protocol_version:=3;
  if new.admitted_at is not null or new.admission_id is not null then
    raise exception 'A claim cannot self-authorize final admission' using errcode='P0001';end if;
  return new;
end $$;
create trigger execution_bind_epoch before insert on app.execution_attempts
  for each row execute function app.bind_execution_epoch();
revoke all on function app.bind_execution_epoch() from public,anon,authenticated,service_role;

create function app.guard_execution_admission() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.id is distinct from old.id or new.request_id is distinct from old.request_id
    or new.protocol_version is distinct from old.protocol_version or new.enforcement_epoch is distinct from old.enforcement_epoch then
    raise exception 'Execution attempt binding is immutable' using errcode='P0001';end if;
  if old.admission_id is not null and(new.admission_id is distinct from old.admission_id or new.admitted_at is distinct from old.admitted_at) then
    raise exception 'Final admission cannot be replaced or reused' using errcode='P0001';end if;
  if new.protocol_version=3 and new.confirmed is true and(new.admission_id is null or new.admitted_at is null) then
    raise exception 'Final admission is required for a contract 3 execution outcome' using errcode='P0001';end if;
  if old.confirmed is true and(new.confirmed is distinct from old.confirmed or new.receipt is distinct from old.receipt) then
    raise exception 'Confirmed execution outcome is immutable' using errcode='P0001';end if;
  return new;
end $$;
create trigger execution_admission_immutable before update on app.execution_attempts
  for each row execute function app.guard_execution_admission();
revoke all on function app.guard_execution_admission() from public,anon,authenticated,service_role;

-- Final admission repeats the existing authorization checks under their original
-- locks; it does not create another claim, reserve another budget, or execute work.
create function public.admit_gateway_execution(
  p_workspace uuid,p_ref text,p_key uuid,p_connection uuid,p_binding text,p_attempt uuid,
  p_fingerprint text,p_delegation uuid,p_context jsonb,p_epoch text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.action_requests;attempt app.execution_attempts;a public.agents;checked timestamptz;deadline timestamptz;epoch bigint;
begin
  epoch:=app.parse_fencing_epoch(p_epoch);
  perform app.require_gateway_connection(p_workspace,p_key,p_connection,'decisions:write');
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
  perform app.require_incident_source(p_workspace);
  perform id from public.workspaces where id=p_workspace for share;
  select * into r from public.action_requests where workspace_id=p_workspace and ref=p_ref and resume_gateway_id=p_key for update;
  if not found then raise exception 'Request not found' using errcode='P0002';end if;
  if p_connection is distinct from r.connection_id or p_binding is distinct from r.binding_hash then
    raise exception 'Admission does not match the approved request' using errcode='P0001';end if;
  select * into attempt from app.execution_attempts where request_id=r.id and id=p_attempt for update;
  if not found then raise exception 'Execution attempt not found' using errcode='P0002';end if;
  if attempt.protocol_version<>3 then return jsonb_build_object('status','legacy_claim_refused','proceed',false);end if;
  if attempt.admitted_at is not null then return jsonb_build_object('status','admission_consumed','proceed',false,'attemptId',attempt.id,'epoch',attempt.enforcement_epoch::text);end if;
  if attempt.confirmed is not null or r.status='executed' or r.status='outcome_unknown' then
    return jsonb_build_object('status','reconciliation_required','proceed',false,'attemptId',attempt.id,'epoch',attempt.enforcement_epoch::text);end if;
  if (r.status<>'approved' and not(r.status='decided' and r.outcome='allowed')) or r.enforcement<>'enforced' then
    return jsonb_build_object('status',r.status,'proceed',false);end if;
  checked:=clock_timestamp();
  if r.expires_at<=checked or attempt.valid_until<=checked then
    return jsonb_build_object('status','claim_expired','proceed',false);end if;
  if not app.assignment_current(r.id) then return jsonb_build_object('status','assignment_unavailable','proceed',false);end if;
  if not app.scoped_consent_current(r.id) then return jsonb_build_object('status','consent_required','proceed',false);end if;
  if not app.transaction_aggregation_current(r.id,p_delegation) then return jsonb_build_object('status','additional_review_required','proceed',false);end if;
  if r.status='approved' and not app.approvals_current(r.id) then raise exception 'Approvals no longer current' using errcode='P0001';end if;
  if p_context is null then return jsonb_build_object('status','ready_retry','proceed',false);end if;
  if p_context->'agent'->>'id' is distinct from r.agent_id::text or p_context->'policy'->>'version' is distinct from r.policy_version::text then
    raise exception 'Admission authorization changed; submit a new request' using errcode='P0001';end if;
  perform id from public.api_keys where workspace_id=p_workspace and id=p_key and revoked_at is null and 'decisions:write'=any(scopes) for share;
  if not found then raise exception 'Gateway key is no longer authorized' using errcode='42501';end if;
  perform id from public.connections where workspace_id=p_workspace and id=r.connection_id and status='active' and can_enforce for share;
  if not found then raise exception 'Connection is no longer enforceable' using errcode='P0001';end if;
  select * into a from public.agents where workspace_id=p_workspace and id=r.agent_id for share;
  if a.id is null or a.status<>'active' or a.enforcement_hold or a.connection_id is distinct from p_connection
    or a.enforcement_epoch<>epoch or attempt.enforcement_epoch<>epoch then
    return jsonb_build_object('status','binding_fenced','proceed',false,'attemptId',attempt.id,'epoch',coalesce(a.enforcement_epoch,attempt.enforcement_epoch)::text);end if;
  perform id from public.agent_credentials where workspace_id=p_workspace and agent_id=a.id and fingerprint=p_fingerprint and revoked_at is null for share;
  if not found then raise exception 'Credential is no longer active' using errcode='P0001';end if;
  perform id from public.delegations where workspace_id=p_workspace and agent_id=a.id and id=p_delegation and revoked_at is null for share;
  if not found then raise exception 'Delegation is no longer active' using errcode='P0001';end if;
  if not app.authorization_source_current(r.id,p_fingerprint,p_delegation) then
    raise exception 'Originating credential or delegated authority changed; submit a new request for reapproval' using errcode='P0001';end if;
  if public.gateway_context(p_workspace,p_connection,a.stable_id,p_fingerprint) is distinct from p_context then
    return jsonb_build_object('status','ready_retry','proceed',false);end if;
  checked:=clock_timestamp();
  if a.posture_valid_until is null or a.posture_valid_until<=checked or a.posture_assessed_revision is distinct from a.security_revision
    or a.posture_policy_version is distinct from r.policy_version or a.posture_classification in('high_risk','critical_risk','insufficient_evidence') then
    raise exception 'Current security assessment required' using errcode='P0001';end if;
  select least(attempt.valid_until,r.expires_at,c.expires_at,coalesce(d.expires_at,'infinity'),a.posture_valid_until,
    app.approval_authority_valid_until(r.id),app.scoped_consent_valid_until(r.id),app.governance_valid_until(r.id)) into deadline
    from public.agent_credentials c cross join public.delegations d where c.workspace_id=p_workspace and c.agent_id=a.id and c.fingerprint=p_fingerprint
      and c.revoked_at is null and d.id=p_delegation and d.workspace_id=p_workspace and d.agent_id=a.id and d.revoked_at is null;
  if deadline is null or deadline<=checked then return jsonb_build_object('status','claim_expired','proceed',false);end if;
  update app.execution_attempts set admission_id=gen_random_uuid(),admitted_at=checked,valid_until=deadline where id=attempt.id returning * into attempt;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
    values(p_workspace,'execution.admitted','gateway',p_key::text,'request',r.id::text,r.ref||' final admission consumed','approved',
      jsonb_build_object('attempt_id',attempt.id,'admission_id',attempt.admission_id,'epoch',epoch::text));
  return jsonb_build_object('status','admission_granted','proceed',true,'attemptId',attempt.id,'admissionId',attempt.admission_id,'epoch',epoch::text,'validUntil',attempt.valid_until);
end $$;
revoke all on function public.admit_gateway_execution(uuid,text,uuid,uuid,text,uuid,text,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.admit_gateway_execution(uuid,text,uuid,uuid,text,uuid,text,uuid,jsonb,text) to service_role;

create table app.binding_fence_requests(
  id uuid primary key default gen_random_uuid(),nonce uuid not null unique default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces,incident_id uuid not null unique references public.incidents,
  connection_id uuid not null references public.connections,agent_id uuid not null references public.agents,
  stable_agent_id text not null,epoch bigint not null check(epoch>0),
  status text not null default 'pending' check(status in('pending','acknowledged')),
  requested_at timestamptz not null default clock_timestamp(),acknowledged_at timestamptz,acknowledgement jsonb
);
alter table app.binding_fence_requests enable row level security;
revoke all on app.binding_fence_requests from public,anon,authenticated,service_role;
create table app.manual_fence_authorizations(
  incident_id uuid primary key references public.incidents,workspace_id uuid not null references public.workspaces,
  agent_id uuid not null references public.agents,authorized_by uuid not null references auth.users,
  authorized_at timestamptz not null default clock_timestamp()
);
alter table app.manual_fence_authorizations enable row level security;
revoke all on app.manual_fence_authorizations from public,anon,authenticated,service_role;
alter table public.incidents add column fencing_state text not null default 'not_requested' check(fencing_state in('not_requested','pending','acknowledged')),
  add column fencing_epoch bigint check(fencing_epoch>0);

create or replace function app.require_incident_source(p_workspace uuid) returns void
language plpgsql volatile security definer set search_path='' as $$
begin
  perform i.id from public.incidents i where i.workspace_id=p_workspace limit 1;
  perform f.id from app.binding_fence_requests f where f.workspace_id=p_workspace limit 1;
exception when others then
  raise exception 'Mandatory incident state source unavailable; governed dispatch is held' using errcode='P0001';
end $$;
revoke all on function app.require_incident_source(uuid) from public,anon,authenticated,service_role;

create function public.prepare_incident_fence(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;i public.incidents;p public.security_response_policies;a public.agents;f app.binding_fence_requests;m app.manual_fence_authorizations;v_event bigint;v_out jsonb;v_workspace uuid;
begin
  select workspace_id into v_workspace from public.workflow_steps where id=p_step;
  if v_workspace is null then return jsonb_build_object('fenced',true);end if;
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||v_workspace::text));
  s:=app.wf_leased(p_step,p_lease,'contain');if s.id is null then return jsonb_build_object('fenced',true);end if;
  if s.workspace_id is distinct from v_workspace then return jsonb_build_object('fenced',true);end if;
  select * into r from public.workflow_runs where id=s.run_id and definition_key='incident_containment';
  if r.id is null then raise exception 'Wrong workflow definition';end if;
  perform app.require_incident_source(r.workspace_id);
  select * into i from public.incidents where id=r.subject_id and workspace_id=r.workspace_id for update;
  select * into p from public.security_response_policies where workspace_id=r.workspace_id for share;
  if i.id is null or i.status='closed' then
    v_out:=jsonb_build_object('skipped','incident missing or closed');perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out||jsonb_build_object('completed',true);
  end if;
  select * into f from app.binding_fence_requests where incident_id=i.id;
  if f.id is null then
    select * into m from app.manual_fence_authorizations where incident_id=i.id and workspace_id=i.workspace_id and agent_id=i.agent_id;
    if m.incident_id is null and(p.workspace_id is null or not p.automatic_quarantine or p.enabled_until<=clock_timestamp()
      or(p.minimum_severity='critical' and i.severity<>'critical') or i.severity not in('high','critical')) then
      v_out:=jsonb_build_object('escalated',true,'category','C','reason','No current policy authorizes reversible quarantine');
      v_event:=app.wf_event(r.workspace_id,'incident.authorization_required',r,i.ref||' requires authorized containment review','review_required',v_out);
      insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
        values(r.workspace_id,v_event,i.ref||' requires containment authorization','security_admin','contain-review:'||i.id) on conflict do nothing;
      perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out||jsonb_build_object('completed',true);
    end if;
    select * into a from public.agents where id=i.agent_id and workspace_id=i.workspace_id for update;
    if a.id is null or a.connection_id is null then
      raise exception 'No downstream binding can acknowledge containment; incident remains open' using errcode='P0001';end if;
    if m.incident_id is null then
      update public.agents set status='suspended',enforcement_epoch=enforcement_epoch+1,enforcement_hold=true where id=a.id returning * into a;
    elsif a.status<>'suspended' or not a.enforcement_hold then
      raise exception 'Authorized manual suspension is no longer held' using errcode='P0001';
    end if;
    update public.agent_credentials set revoked_at=clock_timestamp() where agent_id=a.id and workspace_id=i.workspace_id and revoked_at is null;
    insert into app.binding_fence_requests(workspace_id,incident_id,connection_id,agent_id,stable_agent_id,epoch)
      values(i.workspace_id,i.id,a.connection_id,a.id,a.stable_id,a.enforcement_epoch) returning * into f;
    update public.incidents set local_block_at=coalesce(local_block_at,clock_timestamp()),fencing_state='pending',fencing_epoch=f.epoch where id=i.id;
    update public.action_requests request set status=case when exists(select 1 from app.execution_attempts attempt where attempt.request_id=request.id)
      then 'outcome_unknown'::public.request_status else 'voided'::public.request_status end
      where request.workspace_id=i.workspace_id and request.agent_id=a.id and request.status in('on_hold','approved','decided') and request.outcome<>'blocked';
    v_out:=jsonb_build_object('local_admission_blocked',true,'credentials_revoked',true,'connector_acknowledgement','pending','provider_revocation','unverified','epoch',f.epoch::text,
      'authorization_source',case when m.incident_id is null then 'automatic_response_policy' else 'authorized_manual_suspension' end);
    v_event:=app.wf_event(r.workspace_id,'incident.fence_requested',r,i.ref||' downstream fence pending','review_required',v_out);
    insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
      values(r.workspace_id,v_event,i.ref||' local block active; downstream acknowledgement pending','security_admin','fence-pending:'||i.id) on conflict do nothing;
  end if;
  if f.status='acknowledged' then
    v_out:=jsonb_build_object('completed',true,'status','contained','requestId',f.id,'epoch',f.epoch::text);
    perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out;
  end if;
  return jsonb_build_object('pending',true,'request',jsonb_build_object('contract',3,'requestId',f.id,'nonce',f.nonce,'workspaceId',f.workspace_id,
    'connectionId',f.connection_id,'agentId',f.stable_agent_id,'epoch',f.epoch::text,'incidentRef',i.ref,'action','hold'));
end $$;

-- The trusted server worker verifies HMAC/nonce/endpoint scope before this RPC.
-- Service-only execution never treats a gateway's ordinary outcome key as proof.
create function public.record_incident_fence_ack(p_step uuid,p_lease uuid,p_request uuid,p_ack jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;i public.incidents;f app.binding_fence_requests;a public.agents;binding jsonb;v_event bigint;v_out jsonb;seen text[]:='{}';identity text;v_workspace uuid;
begin
  select workspace_id into v_workspace from public.workflow_steps where id=p_step;
  if v_workspace is null then return jsonb_build_object('fenced',true);end if;
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||v_workspace::text));
  s:=app.wf_leased(p_step,p_lease,'contain');
  if s.id is null then
    if exists(select 1 from app.binding_fence_requests prior join public.workflow_runs run
      on run.subject_id=prior.incident_id and run.workspace_id=prior.workspace_id and run.definition_key='incident_containment'
      join public.workflow_steps step on step.run_id=run.id and step.step_key='contain'
      where prior.id=p_request and prior.status='acknowledged' and step.id=p_step and step.status='done') then
      return jsonb_build_object('completed',true,'replay',true,'status','contained','requestId',p_request);
    end if;
    return jsonb_build_object('fenced',true);
  end if;
  if s.workspace_id is distinct from v_workspace then return jsonb_build_object('fenced',true);end if;
  select * into r from public.workflow_runs where id=s.run_id and definition_key='incident_containment';
  if r.id is null then raise exception 'Wrong workflow definition';end if;
  perform app.require_incident_source(r.workspace_id);
  select * into f from app.binding_fence_requests where id=p_request and workspace_id=r.workspace_id and incident_id=r.subject_id for update;
  if f.id is null then raise exception 'Fence request not found' using errcode='P0002';end if;
  select * into i from public.incidents where id=f.incident_id and workspace_id=f.workspace_id for update;
  select * into a from public.agents where id=f.agent_id and workspace_id=f.workspace_id for share;
  if a.status<>'suspended' or not a.enforcement_hold or a.enforcement_epoch<f.epoch then raise exception 'Binding is no longer held' using errcode='P0001';end if;
  if p_ack is null or octet_length(p_ack::text)>32768 or p_ack->>'contract' is distinct from '3'
    or p_ack->>'requestId' is distinct from f.id::text or p_ack->>'nonce' is distinct from f.nonce::text
    or p_ack->>'connectionId' is distinct from f.connection_id::text or p_ack->>'agentId' is distinct from f.stable_agent_id
    or p_ack->>'epoch' is distinct from f.epoch::text or p_ack->>'held' is distinct from 'true' or p_ack->>'status' is distinct from 'fenced'
    or jsonb_typeof(p_ack->'bindings') is distinct from 'array' then
    raise exception 'Acknowledgement does not match the requested fence' using errcode='P0001';end if;
  if jsonb_array_length(p_ack->'bindings') not between 1 and 100 then raise exception 'Binding readback proof is required' using errcode='P0001';end if;
  if nullif(p_ack->>'observedAt','') is null or (p_ack->>'observedAt')::timestamptz<clock_timestamp()-interval '1 minute'
    or (p_ack->>'observedAt')::timestamptz>clock_timestamp()+interval '1 minute' then
    raise exception 'Acknowledgement observation time is not current' using errcode='P0001';end if;
  for binding in select value from jsonb_array_elements(p_ack->'bindings') loop
    identity:=coalesce(binding->>'tenantId','')||'|'||coalesce(binding->>'actorId','');
    if length(coalesce(binding->>'tenantId','')) not between 1 and 200 or length(coalesce(binding->>'actorId','')) not between 1 and 200
      or binding->>'held' is distinct from 'true' or app.parse_fencing_epoch(binding->>'epoch')<f.epoch or identity=any(seen)
      or coalesce(binding->>'invalidatedGrants','')!~'^[0-9]{1,10}$' then
      raise exception 'Invalid binding hold/epoch readback' using errcode='P0001';end if;
    seen:=array_append(seen,identity);
  end loop;
  if f.status='acknowledged' then
    v_out:=jsonb_build_object('completed',true,'replay',true,'status','contained','requestId',f.id,'epoch',f.epoch::text);
    perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out;
  end if;
  update app.binding_fence_requests set status='acknowledged',acknowledged_at=coalesce(acknowledged_at,clock_timestamp()),acknowledgement=coalesce(acknowledgement,p_ack) where id=f.id;
  update public.incidents set status='contained',connector_ack_at=coalesce(connector_ack_at,clock_timestamp()),fencing_state='acknowledged' where id=i.id;
  v_out:=jsonb_build_object('category','B','local_admission_blocked',true,'credentials_revoked',true,'connector_acknowledgement','verified',
    'provider_revocation','unverified','automatic_resume',false,'requestId',f.id,'epoch',f.epoch::text,'acknowledgement',p_ack);
  v_event:=app.wf_event(r.workspace_id,'incident.contained',r,i.ref||' downstream binding fence acknowledged','contained',v_out);
  insert into public.evidence(workspace_id,subject,source,assurance,incident_id,payload)
    values(r.workspace_id,i.ref||' connector fence acknowledgement','Authenticated downstream fence acknowledgement','reported',i.id,v_out);
  insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
    values(r.workspace_id,v_event,i.ref||' downstream hold acknowledged; provider revocation unverified','security_admin','contained:'||i.id) on conflict do nothing;
  perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out;
end $$;
revoke all on function public.prepare_incident_fence(uuid,uuid),public.record_incident_fence_ack(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.prepare_incident_fence(uuid,uuid),public.record_incident_fence_ack(uuid,uuid,uuid,jsonb) to service_role;

-- Legacy SQL-only invocation can establish a local hold and request proof, but
-- cannot declare contained or finish the step until an authenticated worker acks.
create or replace function public.wf_incident_contain(p_step uuid,p_lease uuid) returns jsonb
language sql security definer set search_path='' as $$ select public.prepare_incident_fence(p_step,p_lease) $$;
revoke all on function public.wf_incident_contain(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_incident_contain(uuid,uuid) to service_role;

-- Existing issuance checks are preserved; contract 3 binds their reserved attempt to an epoch.
create or replace function public.claim_gateway_resume(
  p_workspace uuid, p_ref text, p_key uuid, p_connection uuid, p_binding text,
  p_fingerprint text, p_delegation uuid, p_context jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.action_requests;
  attempt app.execution_attempts;
  a public.agents;
  checked timestamptz;
begin
  perform app.require_gateway_connection(p_workspace,p_key,p_connection,'decisions:write');
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
  -- Policy publication takes an exclusive lock on the same workspace row.
  perform id from public.workspaces where id = p_workspace for share;
  select * into r from public.action_requests where workspace_id = p_workspace and ref = p_ref
    and resume_gateway_id = p_key for update;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  if p_connection is distinct from r.connection_id or p_binding is distinct from r.binding_hash then
    raise exception 'resume does not match the approved request' using errcode = 'P0001';
  end if;
  if r.status = 'executed' then return jsonb_build_object('status', 'executed', 'proceed', false); end if;
  select * into attempt from app.execution_attempts where request_id = r.id;
  if found then
    -- Once a grant has been issued no poll, retry or concurrent worker can recover permission to execute.
    return jsonb_build_object('status',
      case when attempt.valid_until <= clock_timestamp() or r.status = 'outcome_unknown'
        then 'reconciliation_required' else 'dispatch_claimed' end,
      'proceed', false, 'attemptId', attempt.id,'epoch',attempt.enforcement_epoch::text);
  end if;
  if r.status in ('on_hold','approved','decided') and r.expires_at <= clock_timestamp() then
    return jsonb_build_object('status', 'approval_window_ended', 'proceed', false);
  end if;
  if r.status <> 'approved' and not (r.status = 'decided' and r.outcome = 'allowed') then
    return jsonb_build_object('status', r.status, 'proceed', false);
  end if;
  if not app.assignment_current(r.id) then
    return jsonb_build_object('status','assignment_unavailable','proceed',false);
  end if;
  if not app.scoped_consent_current(r.id) then
    return jsonb_build_object('status','consent_required','proceed',false);
  end if;
  if not app.transaction_aggregation_current(r.id,p_delegation) then
    return jsonb_build_object('status','additional_review_required','proceed',false);
  end if;
  if r.status='approved' and not app.approvals_current(r.id) then
    raise exception 'approvals no longer current' using errcode='P0001';
  end if;
  if p_context is null then
    return jsonb_build_object('status', 'ready_retry', 'proceed', false);
  end if;
  if r.enforcement <> 'enforced' or p_context->'agent'->>'id' is distinct from r.agent_id::text
    or p_context->'policy'->>'version' is distinct from r.policy_version::text then
    raise exception 'resume authorization changed; submit a new request' using errcode = 'P0001';
  end if;

  perform id from public.api_keys where workspace_id = p_workspace and id = p_key and revoked_at is null
    and 'decisions:write' = any(scopes) for share;
  if not found then raise exception 'gateway key is no longer authorized' using errcode = '42501'; end if;
  perform id from public.connections where workspace_id = p_workspace and id = r.connection_id
    and status = 'active' and can_enforce for share;
  if not found then raise exception 'connection is no longer enforceable' using errcode = 'P0001'; end if;
  select * into a from public.agents where workspace_id = p_workspace and id = r.agent_id
    and status = 'active' and not enforcement_hold and connection_id=p_connection for share;
  if not found then raise exception 'agent is no longer active' using errcode = 'P0001'; end if;
  perform id from public.agent_credentials where workspace_id = p_workspace and agent_id = a.id
    and fingerprint = p_fingerprint and revoked_at is null for share;
  if not found then raise exception 'credential is no longer active' using errcode = 'P0001'; end if;
  perform id from public.delegations where workspace_id = p_workspace and agent_id = a.id
    and id = p_delegation and revoked_at is null for share;
  if not found then raise exception 'delegation is no longer active' using errcode = 'P0001'; end if;
  if not app.authorization_source_current(r.id,p_fingerprint,p_delegation) then
    raise exception 'originating credential or delegated authority changed; submit a new request for reapproval' using errcode='P0001';
  end if;
  if public.gateway_context(p_workspace, p_connection, a.stable_id, p_fingerprint) is distinct from p_context then
    return jsonb_build_object('status', 'ready_retry', 'proceed', false);
  end if;

  checked := clock_timestamp();
  if a.posture_valid_until is null or a.posture_valid_until <= checked or a.posture_assessed_revision is distinct from a.security_revision or a.posture_policy_version is distinct from r.policy_version or a.posture_classification in ('high_risk','critical_risk','insufficient_evidence') then
    raise exception 'current security assessment required' using errcode = 'P0001';
  end if;
  if r.expires_at <= checked then return jsonb_build_object('status', 'approval_window_ended', 'proceed', false); end if;
  insert into app.execution_attempts (request_id, valid_until)
  select r.id, least(r.expires_at, c.expires_at, coalesce(d.expires_at, 'infinity'), checked + interval '30 seconds', a.posture_valid_until, app.approval_authority_valid_until(r.id), app.scoped_consent_valid_until(r.id), app.governance_valid_until(r.id))
  from public.agent_credentials c cross join public.delegations d
  where c.workspace_id = p_workspace and c.agent_id = a.id and c.fingerprint = p_fingerprint
    and d.id = p_delegation and c.expires_at > checked and (d.expires_at is null or d.expires_at > checked)
    and app.approval_authority_valid_until(r.id)>checked
    and app.scoped_consent_valid_until(r.id)>checked
    and app.governance_valid_until(r.id)>checked
  returning * into attempt;
  if not found then raise exception 'credential or delegation expired' using errcode = 'P0001'; end if;
  perform app.reserve_assignment_budget(r.id,attempt.id);

  insert into public.events (workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values (p_workspace,'execution.claimed','gateway',p_key::text,'request',r.id::text,r.ref || ' dispatch claimed','approved');
  insert into public.evidence (workspace_id,subject,source,assurance,request_id,payload)
  values (p_workspace,r.ref || ' dispatch authorized','Gateway authorization','verified',r.id,
    jsonb_build_object('attempt_id',attempt.id,'binding_hash',r.binding_hash,'valid_until',attempt.valid_until));
  return jsonb_build_object('status','dispatch_granted','proceed',true,
    'attemptId',attempt.id,'validUntil',attempt.valid_until,'epoch',attempt.enforcement_epoch::text,'contract',3);
end;
$$;


revoke all on function public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.claim_gateway_resume(uuid,text,uuid,uuid,text,text,uuid,jsonb) to service_role;

-- Explicit suspension is already an authorized security action. Its actual RPC
-- records authority separately from an ordinary incident or freeform evidence.
create function app.request_manual_binding_fence(p_workspace uuid,p_agent uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.agents;i public.incidents;f app.binding_fence_requests;v_event bigint;
begin
  perform app.require_role(p_workspace,'{owner,security_admin}');
  if auth.uid() is null then raise exception 'Authenticated suspension actor required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
  select * into a from public.agents where workspace_id=p_workspace and id=p_agent for update;
  if a.id is null or a.status<>'suspended' then raise exception 'Suspended binding required' using errcode='P0001';end if;
  update public.agents set enforcement_hold=true where id=a.id returning * into a;
  update public.agent_credentials set revoked_at=clock_timestamp() where workspace_id=p_workspace and agent_id=a.id and revoked_at is null;
  select * into i from public.incidents where workspace_id=p_workspace and agent_id=a.id and status<>'closed' order by opened_at,id limit 1 for update;
  if i.id is null then
    insert into public.incidents(workspace_id,title,severity,agent_id)
      values(p_workspace,'Authorized manual suspension requires downstream fencing','critical',a.id) returning * into i;
  end if;
  insert into app.manual_fence_authorizations(incident_id,workspace_id,agent_id,authorized_by)
    values(i.id,p_workspace,a.id,auth.uid()) on conflict(incident_id) do nothing;
  select * into f from app.binding_fence_requests where incident_id=i.id;
  update public.incidents set local_block_at=coalesce(local_block_at,clock_timestamp()),fencing_state=case when f.status='acknowledged' then 'acknowledged' else 'pending' end,
    fencing_epoch=a.enforcement_epoch where id=i.id;
  update public.workflow_steps step set status='scheduled',due_at=clock_timestamp(),finished_at=null,output='{}',last_error=null,attempts=0
    from public.workflow_runs run where step.run_id=run.id and run.workspace_id=p_workspace and run.subject_id=i.id
      and run.definition_key='incident_containment' and step.step_key='contain' and step.status in('done','skipped','failed','cancelled') and f.status is distinct from 'acknowledged';
  update public.workflow_runs run set status='running',finished_at=null where run.workspace_id=p_workspace and run.subject_id=i.id
    and run.definition_key='incident_containment' and exists(select 1 from public.workflow_steps step where step.run_id=run.id and step.status='scheduled');
  update public.action_requests request set status=case when exists(select 1 from app.execution_attempts attempt where attempt.request_id=request.id)
    then 'outcome_unknown'::public.request_status else 'voided'::public.request_status end
    where request.workspace_id=p_workspace and request.agent_id=a.id and request.status in('on_hold','approved','decided') and request.outcome<>'blocked';
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
    values(p_workspace,'incident.manual_fence_requested','user',auth.uid()::text,'incident',i.id::text,'Authorized manual suspension holds local admission pending downstream proof','blocked',
      jsonb_build_object('agent_id',a.id,'epoch',a.enforcement_epoch::text,'connector_acknowledgement',case when f.status='acknowledged' then 'verified' else 'pending' end,'automatic_resume',false)) returning id into v_event;
  insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
    values(p_workspace,v_event,i.ref||' manual suspension active; downstream fencing requires acknowledgement','security_admin','manual-fence:'||i.id) on conflict do nothing;
  return jsonb_build_object('downstream_fencing',case when f.status='acknowledged' then 'acknowledged' else 'pending' end,'fence_incident_id',i.id,'automatic_resume',false);
end $$;
revoke all on function app.request_manual_binding_fence(uuid,uuid) from public,anon,authenticated,service_role;
do $$ declare definition text;marker text;begin
  definition:=pg_get_functiondef('public.admin_save_agent(uuid,uuid,jsonb)'::regprocedure);
  marker:='v agents; v_old agents;';
  if strpos(definition,marker)=0 then raise exception 'Manual suspension declaration extension marker missing';end if;
  definition:=replace(definition,marker,marker||' v_fence jsonb;');
  marker:='perform app.require_role(p_workspace, ''{owner,security_admin}'');';
  if strpos(definition,marker)=0 then raise exception 'Manual suspension role extension marker missing';end if;
  definition:=replace(definition,marker,marker||chr(10)||'  perform pg_advisory_xact_lock(hashtext(''protected-admission:''||p_workspace::text));');
  marker:='  return to_jsonb(v);';
  if strpos(definition,marker)=0 then raise exception 'Manual suspension return extension marker missing';end if;
  definition:=replace(definition,marker,
    '  if p_id is not null and v_status=''suspended'' then'||chr(10)||
    '    v_fence:=app.request_manual_binding_fence(p_workspace,v.id);'||chr(10)||
    '    select * into v from public.agents where workspace_id=p_workspace and id=v.id;'||chr(10)||
    '    return to_jsonb(v)||jsonb_build_object(''enforcement_epoch'',v.enforcement_epoch::text)||v_fence;'||chr(10)||'  end if;'||chr(10)||
    '  return to_jsonb(v)||jsonb_build_object(''enforcement_epoch'',v.enforcement_epoch::text);');
  execute definition;
end $$;

-- Upgrade is quarantined when the prior protocol left an unconfirmed operation.
-- Neither expiry nor the new deployment proves that operation had no effect.
do $$
declare a public.agents;prior_epoch bigint;attempts bigint;
begin
  for a in select agent.* from public.agents agent where exists(
    select 1 from public.action_requests request join app.execution_attempts attempt on attempt.request_id=request.id
    where request.workspace_id=agent.workspace_id and request.agent_id=agent.id and attempt.protocol_version=2 and attempt.confirmed is not true)
    order by agent.workspace_id,agent.id for update
  loop
    prior_epoch:=a.enforcement_epoch;
    select count(*) into attempts from public.action_requests request join app.execution_attempts attempt on attempt.request_id=request.id
      where request.workspace_id=a.workspace_id and request.agent_id=a.id and attempt.protocol_version=2 and attempt.confirmed is not true;
    update public.agents set enforcement_epoch=enforcement_epoch+1,enforcement_hold=true,status='suspended' where id=a.id returning * into a;
    insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
      values(a.workspace_id,'execution.legacy_quarantined','system','contract-3-upgrade','agent',a.id::text,
        'Unconfirmed pre-contract-3 operations require operator reconciliation before fresh work','blocked',
        jsonb_build_object('prior_epoch',prior_epoch::text,'epoch',a.enforcement_epoch::text,'unconfirmed_attempts',attempts,'automatic_resume',false));
    insert into public.evidence(workspace_id,subject,source,assurance,payload)
      values(a.workspace_id,a.stable_id||' legacy execution quarantine','Contract 3 migration control','verified',
        jsonb_build_object('agent_id',a.id,'prior_epoch',prior_epoch::text,'epoch',a.enforcement_epoch::text,'unconfirmed_attempts',attempts,
          'reason','Pre-upgrade unknown effects require independent reconciliation; expiry is insufficient','held',true));
  end loop;
end $$;

-- A predecessor's local-only "contained" label is historical evidence, not
-- authenticated downstream proof. Preserve that evidence and reopen its gate.
do $$
declare i public.incidents;a public.agents;prior_epoch bigint;next_epoch bigint;
begin
  for i in select incident.* from public.incidents incident where incident.status='contained'
    and not exists(select 1 from app.binding_fence_requests proof where proof.incident_id=incident.id
      and proof.workspace_id=incident.workspace_id and proof.status='acknowledged' and proof.acknowledged_at is not null)
    order by incident.workspace_id,incident.id
  loop
    perform pg_advisory_xact_lock(hashtext('protected-admission:'||i.workspace_id::text));
    select current_incident.* into i from public.incidents current_incident where current_incident.id=i.id for update;
    if i.id is null or i.status<>'contained' or exists(select 1 from app.binding_fence_requests proof where proof.incident_id=i.id
      and proof.workspace_id=i.workspace_id and proof.status='acknowledged' and proof.acknowledged_at is not null) then continue;end if;
    prior_epoch:=null;next_epoch:=null;
    select * into a from public.agents where workspace_id=i.workspace_id and id=i.agent_id for update;
    if a.id is not null then
      prior_epoch:=a.enforcement_epoch;
      update public.agents set enforcement_epoch=enforcement_epoch+1,enforcement_hold=true,status='suspended' where id=a.id returning enforcement_epoch into next_epoch;
      update public.agent_credentials set revoked_at=clock_timestamp() where workspace_id=i.workspace_id and agent_id=a.id and revoked_at is null;
    end if;
    update public.incidents set status='open',fencing_state='pending',fencing_epoch=next_epoch where id=i.id;
    perform app.wf_start(i.workspace_id,'incident_containment','incident',i.id,i.ref,jsonb_build_object('agent_id',i.agent_id),
      jsonb_build_array(jsonb_build_object('key','contain','due_at',clock_timestamp())));
    update public.workflow_steps step set status='scheduled',due_at=clock_timestamp(),lease=null,lease_until=null,
      finished_at=null,output='{}',last_error=null,attempts=0
      from public.workflow_runs run where step.run_id=run.id and run.workspace_id=i.workspace_id and run.subject_id=i.id
        and run.definition_key='incident_containment' and step.step_key='contain';
    update public.workflow_runs set status='running',outcome=null,finished_at=null where workspace_id=i.workspace_id
      and subject_id=i.id and definition_key='incident_containment';
    insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload)
      values(i.workspace_id,'incident.legacy_containment_unverified','system','contract-3-upgrade','incident',i.id::text,
        'Historical local containment reopened pending authenticated downstream proof','review_required',
        jsonb_build_object('prior_status','contained','local_block_at',i.local_block_at,'prior_connector_ack_at',i.connector_ack_at,
          'provider_revoked_at',i.provider_revoked_at,'agent_id',i.agent_id,'prior_epoch',prior_epoch::text,'epoch',next_epoch::text,
          'fencing_state','pending','automatic_resume',false,'reason','Prior local-only status does not establish authenticated connector acknowledgement'));
  end loop;
end $$;

-- Every future route must use the private proof written by the authenticated
-- worker before publishing contained. A timestamp or ordinary evidence row is
-- not an acknowledgement and cannot rehabilitate the historical status.
create function app.require_authenticated_containment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='contained' and(new.fencing_state<>'acknowledged' or new.connector_ack_at is null or new.fencing_epoch is null
    or not exists(select 1 from app.binding_fence_requests proof where proof.incident_id=new.id and proof.workspace_id=new.workspace_id
      and proof.status='acknowledged' and proof.acknowledged_at is not null and proof.acknowledgement is not null and proof.epoch=new.fencing_epoch)) then
    raise exception 'Authenticated connector acknowledgement is required before contained status' using errcode='P0001';
  end if;
  return new;
end $$;
revoke all on function app.require_authenticated_containment() from public,anon,authenticated,service_role;
create trigger incidents_authenticated_containment before insert or update on public.incidents
  for each row execute function app.require_authenticated_containment();
