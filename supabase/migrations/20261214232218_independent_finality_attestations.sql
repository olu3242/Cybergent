-- Independent finality is an authenticated, reviewed connector contract, never an arbitrary evidence label.
create table public.independent_outcome_verifiers(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,connection_id uuid not null references public.connections,
 api_key_id uuid not null references public.api_keys,name text not null,finality_contract_reference text not null,
 status text not null default 'pending' check(status in ('pending','active','revoked')),configured_by uuid not null references auth.users,
 reviewed_by uuid references auth.users,reviewed_at timestamptz,created_at timestamptz not null default clock_timestamp(),unique(workspace_id,id),unique(workspace_id,api_key_id)
);
create table public.independent_no_effect_attestations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,verifier_id uuid not null,authenticated_key_id uuid not null references public.api_keys,
 request_id uuid not null,attempt_id uuid not null,binding_hash text not null,provider_operation_id text not null,
 terminal_state text not null check(terminal_state='terminal_no_effect'),durable_reference text not null,observed_at timestamptz not null,finalized_at timestamptz not null,
 evidence_id bigint not null unique references public.evidence,event_id text not null,payload_hash text not null,received_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,verifier_id) references public.independent_outcome_verifiers(workspace_id,id),foreign key(workspace_id,request_id) references public.action_requests(workspace_id,id),
 unique(workspace_id,verifier_id,event_id)
);
alter table public.independent_outcome_verifiers enable row level security;
alter table public.independent_no_effect_attestations enable row level security;
create policy outcome_verifiers_read on public.independent_outcome_verifiers for select to authenticated using(app.is_staff(workspace_id));
create policy no_effect_attestations_read on public.independent_no_effect_attestations for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.independent_outcome_verifiers,public.independent_no_effect_attestations from public,anon,authenticated,service_role;
grant select on public.independent_outcome_verifiers,public.independent_no_effect_attestations to authenticated,service_role;
create trigger finality_attestation_immutable before update or delete on public.independent_no_effect_attestations for each row execute function app.append_only();

create function public.configure_independent_outcome_verifier(p_workspace uuid,p_connection uuid,p_key uuid,p_name text,p_contract text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.independent_outcome_verifiers;
begin
 perform app.require_governance_metadata(jsonb_build_array(p_name,p_contract));
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 if length(btrim(coalesce(p_name,''))) not between 1 and 120 or length(btrim(coalesce(p_contract,''))) not between 20 and 1000 then raise exception 'named independent source and documented terminal-operation finality contract required' using errcode='22023';end if;
 perform c.id from public.connections c join public.api_keys k on k.connection_id=c.id and k.workspace_id=c.workspace_id
  where c.workspace_id=p_workspace and c.id=p_connection and c.status='active' and c.can_confirm and k.id=p_key and k.revoked_at is null and 'outcomes:write'=any(k.scopes) for share of c,k;
 if not found then raise exception 'active dedicated connection-bound outcome key and confirmation source required' using errcode='42501';end if;
 insert into public.independent_outcome_verifiers(workspace_id,connection_id,api_key_id,name,finality_contract_reference,configured_by)
 values(p_workspace,p_connection,p_key,btrim(p_name),btrim(p_contract),auth.uid()) returning * into v;
 perform app.audit(p_workspace,'outcome.verifier.configured','outcome_verifier',v.id::text,'Independent finality source awaits separate human review',jsonb_build_object('connection_id',p_connection,'key_id',p_key,'contract',p_contract));return to_jsonb(v);
end $$;
create function public.review_independent_outcome_verifier(p_workspace uuid,p_verifier uuid,p_approve boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.independent_outcome_verifiers;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into v from public.independent_outcome_verifiers where workspace_id=p_workspace and id=p_verifier for update;
 if v.id is null then raise exception 'verifier not found' using errcode='P0002';end if;
 if v.configured_by=auth.uid() or v.status='revoked' or p_approve is null then raise exception 'independent human source reviewer required; revoked identities cannot reactivate' using errcode='42501';end if;
 update public.independent_outcome_verifiers set status=case when p_approve then 'active' else 'revoked' end,reviewed_by=auth.uid(),reviewed_at=clock_timestamp() where id=v.id returning * into v;
 perform app.audit(p_workspace,'outcome.verifier.reviewed','outcome_verifier',v.id::text,'Separate authorized reviewer assessed terminal-operation finality contract',jsonb_build_object('status',v.status,'contract',v.finality_contract_reference));return to_jsonb(v);
end $$;

create or replace function public.reconcile_assignment_reservation(p_workspace uuid,p_request uuid,p_evidence bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.action_requests;attempt app.execution_attempts;proof public.independent_no_effect_attestations;verifier public.independent_outcome_verifiers;released_count int;
begin
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into r from public.action_requests where workspace_id=p_workspace and id=p_request for update;
 select * into attempt from app.execution_attempts where request_id=r.id for share;
 if r.id is null or attempt.id is null then raise exception 'request/attempt not found' using errcode='P0002';end if;
 if attempt.valid_until>clock_timestamp() then raise exception 'live execution capability cannot release budget' using errcode='P0001';end if;
 if attempt.confirmed is true or r.status='executed' then raise exception 'accounted or reported execution remains charged; conflicting outcome needs investigation' using errcode='P0001';end if;
 select * into proof from public.independent_no_effect_attestations where workspace_id=p_workspace and request_id=r.id and evidence_id=p_evidence;
 select * into verifier from public.independent_outcome_verifiers where workspace_id=p_workspace and id=proof.verifier_id and status='active' for share;
 if proof.id is null or verifier.id is null or verifier.reviewed_by is null or verifier.reviewed_by=verifier.configured_by
  or proof.attempt_id is distinct from attempt.id or proof.binding_hash is distinct from r.binding_hash or proof.provider_operation_id is distinct from r.id::text
  or proof.terminal_state<>'terminal_no_effect' or proof.observed_at<attempt.valid_until or proof.finalized_at<attempt.claimed_at
  or proof.observed_at<clock_timestamp()-interval '5 minutes' or proof.observed_at>clock_timestamp()+interval '1 second'
  or proof.finalized_at>proof.observed_at or verifier.api_key_id is distinct from proof.authenticated_key_id
  or verifier.api_key_id is not distinct from r.resume_gateway_id or verifier.connection_id is not distinct from r.connection_id then
  raise exception 'fresh authenticated independent attempt-bound terminal no-effect attestation required; absence and source labels do not establish finality' using errcode='P0001';end if;
 perform k.id from public.api_keys k join public.connections c on c.id=k.connection_id and c.workspace_id=k.workspace_id
  where k.workspace_id=p_workspace and k.id=verifier.api_key_id and k.revoked_at is null and 'outcomes:write'=any(k.scopes)
   and c.id=verifier.connection_id and c.status='active' and c.can_confirm for share of k,c;
 if not found then raise exception 'independent verifier key/connection is unavailable' using errcode='42501';end if;
 update public.assignment_budget_ledger set status='released',reconciliation_evidence=p_evidence where workspace_id=p_workspace and request_id=r.id and status in ('reserved','unknown');
 get diagnostics released_count=row_count;
 if released_count=0 then return jsonb_build_object('released',false,'reason','No unresolved reservation is releasable; accounted outcomes remain charged');end if;
 update public.action_requests set status='voided' where id=r.id;
 insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values(p_workspace,r.ref||' final no-effect reconciliation','Authenticated independent terminal-operation source','verified',r.id,
  jsonb_build_object('attestation_id',proof.id,'attempt_id',attempt.id,'binding_hash',r.binding_hash,'provider_operation_id',proof.provider_operation_id,'verifier_id',verifier.id,'evidence_id',p_evidence,'budget_rows_released',released_count));
 return jsonb_build_object('released',true,'attestation_id',proof.id);
end $$;

create function public.record_independent_no_effect(p_workspace uuid,p_authenticated_key uuid,p_verifier uuid,p_request uuid,p_attempt uuid,p_binding text,p_provider_operation text,p_terminal_state text,p_durable_reference text,p_observed timestamptz,p_finalized timestamptz,p_event text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare verifier public.independent_outcome_verifiers;r public.action_requests;attempt app.execution_attempts;existing public.independent_no_effect_attestations;digest text;v_evidence bigint;v_id uuid;released jsonb;
begin
 perform app.require_governance_metadata(jsonb_build_array(p_binding,p_provider_operation,p_terminal_state,p_durable_reference,p_event));
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into verifier from public.independent_outcome_verifiers where workspace_id=p_workspace and id=p_verifier and api_key_id=p_authenticated_key and status='active' for share;
 select * into r from public.action_requests where workspace_id=p_workspace and id=p_request for update;
 select * into attempt from app.execution_attempts where request_id=r.id and id=p_attempt for share;
 if verifier.id is null or r.id is null or attempt.id is null or verifier.reviewed_by is null or verifier.reviewed_by=verifier.configured_by
  or p_authenticated_key is not distinct from r.resume_gateway_id or verifier.connection_id is not distinct from r.connection_id then raise exception 'authenticated separately reviewed independent verifier required' using errcode='42501';end if;
 perform k.id from public.api_keys k join public.connections c on c.id=k.connection_id and c.workspace_id=k.workspace_id
  where k.workspace_id=p_workspace and k.id=p_authenticated_key and k.revoked_at is null and 'outcomes:write'=any(k.scopes)
   and c.id=verifier.connection_id and c.status='active' and c.can_confirm for share of k,c;
 if not found then raise exception 'independent source key/connection unavailable' using errcode='42501';end if;
 if attempt.valid_until>clock_timestamp() then raise exception 'live execution capability cannot release budget' using errcode='P0001';end if;
 if p_binding is distinct from r.binding_hash or p_provider_operation is distinct from r.id::text or p_terminal_state is distinct from 'terminal_no_effect'
  or length(btrim(coalesce(p_durable_reference,''))) not between 8 and 500 or length(coalesce(p_event,'')) not between 8 and 200
  or p_observed is null or p_finalized is null or p_finalized<attempt.claimed_at or p_finalized>p_observed or p_observed<attempt.valid_until
  or p_observed<clock_timestamp()-interval '5 minutes' or p_observed>clock_timestamp()+interval '1 second' then
  raise exception 'attempt/binding/provider operation, durable terminal tombstone and fresh post-expiry observation required; absence is insufficient' using errcode='22023';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('attempt',p_attempt,'binding',p_binding,'operation',p_provider_operation,'state',p_terminal_state,'reference',p_durable_reference,'observed',p_observed,'finalized',p_finalized)::text,'UTF8')),'hex');
 select * into existing from public.independent_no_effect_attestations where workspace_id=p_workspace and verifier_id=p_verifier and event_id=p_event;
 if existing.id is not null then if existing.payload_hash<>digest or existing.request_id<>r.id then raise exception 'conflicting finality event' using errcode='23505';end if;return jsonb_build_object('attestation_id',existing.id,'evidence_id',existing.evidence_id,'replay',true);end if;
 insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values(p_workspace,r.ref||' authenticated terminal no-effect attestation','Authenticated independent outcome verifier','verified',r.id,
  jsonb_build_object('verifier_id',p_verifier,'authenticated_key_id',p_authenticated_key,'connection_id',verifier.connection_id,'attempt_id',p_attempt,'binding_hash',p_binding,
   'provider_operation_id',p_provider_operation,'terminal_state',p_terminal_state,'durable_reference',p_durable_reference,'observed_at',p_observed,'finalized_at',p_finalized,'contract',verifier.finality_contract_reference)) returning id into v_evidence;
 insert into public.independent_no_effect_attestations(workspace_id,verifier_id,authenticated_key_id,request_id,attempt_id,binding_hash,provider_operation_id,terminal_state,durable_reference,observed_at,finalized_at,evidence_id,event_id,payload_hash)
  values(p_workspace,p_verifier,p_authenticated_key,r.id,p_attempt,p_binding,p_provider_operation,p_terminal_state,p_durable_reference,p_observed,p_finalized,v_evidence,p_event,digest) returning id into v_id;
 released:=public.reconcile_assignment_reservation(p_workspace,r.id,v_evidence);
 return jsonb_build_object('attestation_id',v_id,'evidence_id',v_evidence,'released',released->'released','replay',false);
end $$;
revoke all on function public.configure_independent_outcome_verifier(uuid,uuid,uuid,text,text),public.review_independent_outcome_verifier(uuid,uuid,boolean) from public,anon;
grant execute on function public.configure_independent_outcome_verifier(uuid,uuid,uuid,text,text),public.review_independent_outcome_verifier(uuid,uuid,boolean) to authenticated;
revoke all on function public.record_independent_no_effect(uuid,uuid,uuid,uuid,uuid,text,text,text,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.record_independent_no_effect(uuid,uuid,uuid,uuid,uuid,text,text,text,text,timestamptz,timestamptz,text) to service_role;
