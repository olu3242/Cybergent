-- B50: an isolated restored database is quarantined before any worker or API is
-- exposed. Owner invocation only: no SECURITY DEFINER or public/service API.
-- Historical proofs remain immutable; local epochs are not an external epoch.
create table app.restore_quarantine_receipts(
 id uuid primary key default gen_random_uuid(),database_name text not null,archive_sha256 text not null check(archive_sha256~'^[a-f0-9]{64}$'),
 operator_name text not null,reason text not null,quarantined_at timestamptz not null default clock_timestamp(),summary jsonb not null
);
alter table app.restore_quarantine_receipts enable row level security;
revoke all on app.restore_quarantine_receipts from public,anon,authenticated,service_role;
create trigger restore_quarantine_receipts_immutable before update or delete on app.restore_quarantine_receipts for each row execute function app.append_only();

create function app.quarantine_restored_database(p_expected_database text,p_archive_sha256 text,p_reason text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare now_at timestamptz:=clock_timestamp();receipt uuid:=gen_random_uuid();counts jsonb;workspace record;steps integer;runs integer;provider_calls integer;
begin
 if p_expected_database is distinct from current_database() or p_expected_database is null then raise exception 'explicit restored database confirmation mismatch' using errcode='22023';end if;
 if p_archive_sha256 is null or p_archive_sha256!~'^[a-f0-9]{64}$' or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then raise exception 'archive digest and attributable restore reason required' using errcode='22023';end if;
 perform app.require_governance_metadata(to_jsonb(p_reason));
 perform pg_advisory_xact_lock(769214107);
 -- Stop admission/worker transactions before fencing domain state. The restore
 -- operator must keep all ingress, schedulers and outbound transports offline.
 lock table public.workflow_steps,public.workflow_runs,public.agents,public.connections,public.tenant_onboarding,public.connector_installations,public.tenant_subscriptions in exclusive mode;

 -- An issued attempt may already have reached the business boundary. Preserve
 -- that ambiguity before lifecycle revocation; neither expiry nor local hold
 -- proves no effect or releases its reserved budget. Confirmed outcomes remain
 -- untouched. Requests with no allocated attempt can be safely voided.
 update public.action_requests request set status=case when exists(
  select 1 from app.execution_attempts attempt where attempt.request_id=request.id and attempt.confirmed is not true)
  then 'outcome_unknown'::public.request_status else 'voided'::public.request_status end
 where request.status in('decided','on_hold','approved');
 update public.api_keys set revoked_at=coalesce(revoked_at,now_at);
 update public.agent_credentials set revoked_at=coalesce(revoked_at,now_at);
 update public.delegations set revoked_at=coalesce(revoked_at,now_at);
 update public.governance_assignments set status='suspended',authorization_generation=authorization_generation+1 where status in('draft','under_review','authorized','suspended');
 update public.assignment_runs set status='reconciling' where status in('queued','running','waiting');
 update public.governed_deployments set status='revoked' where status='active';

 -- Prevent post-quarantine trigger work from reusing old expiring policies.
 update public.security_response_policies set automatic_quarantine=false,enabled_until=least(enabled_until,now_at),revision=revision+1;
 update public.security_advisory_policies set enabled=false,enabled_until=least(enabled_until,now_at),revision=revision+1;
 update public.workforce_controls set provider_enabled=false,automatic_handoffs=false,enabled_until=least(enabled_until,now_at),revision=revision+1;
 update public.customer_success_controls set enabled=false,enabled_until=least(enabled_until,now_at),revision=revision+1,updated_at=now_at;
 update public.tenant_subscriptions set status=case when status='cancelled' then status else 'suspended' end,
  requested_plan=null,requested_plan_version=null,owner_authorized_by=null,owner_authorized_at=null,cancel_at_period_end=true,updated_at=now_at;

 update app.onboarding_invitations set revoked_at=coalesce(revoked_at,now_at);
 update app.onboarding_domain_challenges set superseded_at=coalesce(superseded_at,now_at),authorized_until=least(authorized_until,now_at),verified_until=least(verified_until,now_at);
 -- The new revision changes every old activation/proposal scope digest without
 -- rewriting immutable approvals, activations, reports or original evidence.
 update public.tenant_onboarding set enabled=false,revision=revision+1,state='recovery_review_required',
  readiness=jsonb_build_object('restore_quarantine',receipt,'action_authority','none'),updated_at=now_at;
 update public.connector_installations set enabled=false,enabled_until=least(enabled_until,now_at),revision=revision+1,last_status='restore_quarantine';
 update app.connector_conformance_requests set authority_until=least(authority_until,now_at);
 update app.agent_remediation_validations set authorized_until=least(authorized_until,now_at);
 update public.agent_recovery_proposals set expires_at=least(expires_at,now_at) where state in('review','pending_ack');
 -- Reservations may represent an invocation whose response was lost. Preserve
 -- worst-case cost/token holds; never refund, erase a call or retry it blindly.
 update app.workforce_provider_calls set status='uncertain',usage=null,finished_at=coalesce(finished_at,now_at) where status='reserved';
 get diagnostics provider_calls=row_count;
 update app.workforce_handoffs set disposition='blocked',blocked_reason='restore_quarantine' where disposition='pending';
 update public.security_specialists set status='paused',revision=revision+1 where status<>'retired';

 update public.agents set status='suspended',enforcement_hold=true,enforcement_epoch=enforcement_epoch+1;
 update public.connections set status='disabled',verified_at=null;
 -- Run AFTER all domain updates: those updates may correctly enqueue restrictive
 -- reassessments/notifications. None of the archived/newly queued jobs may run
 -- automatically until separately reviewed, reissued authority exists.
 update public.workflow_steps set status='cancelled',lease=null,lease_until=null,finished_at=now_at,last_error='restore_quarantine',
  output=output||jsonb_build_object('restore_quarantine',receipt,'authority','invalidated') where status in('scheduled','leased');
 get diagnostics steps=row_count;
 update public.workflow_runs set status='cancelled',outcome='restore_quarantine',finished_at=now_at where status='running';
 get diagnostics runs=row_count;
 update app.reliability_ticks set status='interrupted',finished_at=now_at,summary=jsonb_build_object('status','interrupted','reason','restore_quarantine','quarantine_id',receipt)
  where status='running' and finished_at is null;
 counts:=jsonb_build_object('cancelled_steps',steps,'cancelled_runs',runs,'reserved_provider_calls_held_uncertain',provider_calls,
  'remaining_active_keys',(select count(*) from public.api_keys where revoked_at is null),'remaining_active_credentials',(select count(*) from public.agent_credentials where revoked_at is null),
  'remaining_old_leases',(select count(*) from public.workflow_steps where status='leased' or lease is not null),
  'remaining_unconsumed_invites',(select count(*) from app.onboarding_invitations where revoked_at is null),
  'remaining_domain_authorizations',(select count(*) from app.onboarding_domain_challenges where superseded_at is null and authorized_until>now_at),
  'remaining_provider_controls',(select count(*) from public.workforce_controls where provider_enabled),
  'unresolved_provider_calls',(select count(*) from app.workforce_provider_calls where status in('reserved','uncertain')),
  'held_provider_tokens',(select coalesce(sum(max_tokens),0) from app.workforce_provider_calls where status in('reserved','uncertain')),
  'held_provider_cost_micros',(select coalesce(sum(max_cost_micros),0) from app.workforce_provider_calls where status in('reserved','uncertain')),
  'unconfirmed_execution_requests',(select count(*) from public.action_requests request join app.execution_attempts attempt on attempt.request_id=request.id where request.status='outcome_unknown' and attempt.confirmed is not true),
  'held_assignment_reservations',(select count(*) from public.assignment_budget_ledger where status in('reserved','unknown')),
  'historical_proofs','preserved; not current authority','external_fencing','NOT_VERIFIED; independent current downstream hold/readback required','automatic_resume',false);
 insert into app.restore_quarantine_receipts(id,database_name,archive_sha256,operator_name,reason,quarantined_at,summary)
  values(receipt,current_database(),p_archive_sha256,current_user,p_reason,now_at,counts);
 for workspace in select id from public.workspaces loop
  insert into public.events(workspace_id,type,actor_type,subject_type,subject_id,summary,outcome,payload)
   values(workspace.id,'recovery.fenced','system','workspace',workspace.id::text,'Restored authority quarantined pending new independent recovery review','blocked',jsonb_build_object('quarantine_id',receipt,'archive_sha256',p_archive_sha256,'external_hold_verified',false,'automatic_resume',false));
 end loop;
 return jsonb_build_object('quarantine_id',receipt,'database_name',current_database(),'archive_sha256',p_archive_sha256,'summary',counts);
end $$;
revoke all on function app.quarantine_restored_database(text,text,text) from public,anon,authenticated,service_role;
