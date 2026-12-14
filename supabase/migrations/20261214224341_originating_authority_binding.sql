-- R02/R06/W04: exact originating authority is immutable for each reviewed transaction.
alter table public.action_requests add column authorization_snapshot jsonb not null default '{}';
alter table public.agents add column authorization_revision bigint not null default 1;
alter table public.agent_credentials add column authorization_revision bigint not null default 1;
alter table public.delegations add column authorization_revision bigint not null default 1;

-- Monotone material-source generations prevent a change-and-restore from rehabilitating old approvals.
create function app.advance_authorization_source() returns trigger language plpgsql set search_path='' as $$
declare changed boolean:=false;
begin
 if tg_table_name='agents' then
  changed:=row(new.status,new.runtime_binding,new.origin,new.organization_id,new.represented_principal,new.operator_verified)
    is distinct from row(old.status,old.runtime_binding,old.origin,old.organization_id,old.represented_principal,old.operator_verified);
 elsif tg_table_name='agent_credentials' then
  changed:=row(new.kind,new.fingerprint,new.scope,new.expires_at,new.revoked_at) is distinct from row(old.kind,old.fingerprint,old.scope,old.expires_at,old.revoked_at);
 else
  changed:=(to_jsonb(new)-'authorization_revision'-'created_at'-'created_by') is distinct from (to_jsonb(old)-'authorization_revision'-'created_at'-'created_by');
 end if;
 new.authorization_revision:=old.authorization_revision+case when changed then 1 else 0 end;return new;
end $$;
create trigger agents_authority_generation before update on public.agents for each row execute function app.advance_authorization_source();
create trigger credentials_authority_generation before update on public.agent_credentials for each row execute function app.advance_authorization_source();
create trigger delegations_authority_generation before update on public.delegations for each row execute function app.advance_authorization_source();

create function app.capture_authorization_source(p_workspace uuid,p_agent uuid,p_fingerprint text,p_delegation uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare a public.agents;c public.agent_credentials;d public.delegations;current_d public.delegations;
 chain jsonb:='[]';seen uuid[]:='{}';n int:=0;valid boolean:=true;expected jsonb;
begin
 select * into a from public.agents where workspace_id=p_workspace and id=p_agent;
 select * into c from public.agent_credentials where workspace_id=p_workspace and agent_id=p_agent and fingerprint=p_fingerprint for share;
 select * into d from public.delegations where workspace_id=p_workspace and agent_id=p_agent and id=p_delegation for share;
 if a.id is null or c.id is null or d.id is null then return jsonb_build_object('valid',false,'reason','Selected credential/delegation source is unavailable');end if;
 current_d:=d;
 loop
  n:=n+1;
  if n>8 or current_d.id=any(seen) then valid:=false;exit;end if;
  seen:=seen||current_d.id;
  if current_d.revoked_at is not null or current_d.expires_at<=clock_timestamp() then valid:=false;end if;
  chain:=chain||jsonb_build_array(jsonb_build_object('id',current_d.id,'authorizationRevision',current_d.authorization_revision,'principal',current_d.principal,'representedPrincipal',current_d.represented_principal,
   'principalOrgId',current_d.principal_org_id,'actions',current_d.actions,'resources',current_d.resources,'expiresAt',current_d.expires_at,'revokedAt',current_d.revoked_at,
   'financialLimit',current_d.financial_limit,'destinationRestrictions',current_d.destination_restrictions,'sensitivityRestrictions',current_d.sensitivity_restrictions,
   'parentDelegationId',current_d.parent_delegation_id,'chainVerifiedAt',current_d.chain_verified_at,
   'signatureDigest',encode(sha256(convert_to(current_d.signature::text,'UTF8')),'hex')));
  if current_d.parent_delegation_id is null then exit;end if;
  select * into current_d from public.delegations where workspace_id=p_workspace and id=current_d.parent_delegation_id for share;
  if current_d.id is null then valid:=false;exit;end if;
 end loop;
 if c.revoked_at is not null or c.expires_at<=clock_timestamp() then valid:=false;end if;
 expected:=jsonb_build_object('credential',jsonb_build_object('scope',c.scope,'expiresAt',c.expires_at,'revokedAt',c.revoked_at),
  'delegation',jsonb_build_object('id',d.id,'actions',d.actions,'resources',d.resources,'expiresAt',d.expires_at,'revokedAt',d.revoked_at,
   'financialLimit',d.financial_limit,'destinationRestrictions',d.destination_restrictions,'sensitivityRestrictions',d.sensitivity_restrictions,
   'parentDelegationId',d.parent_delegation_id,'chainVerifiedAt',d.chain_verified_at));
 return jsonb_build_object('valid',valid,'agent',jsonb_build_object('id',a.id,'authorizationRevision',a.authorization_revision,'origin',a.origin,'runtimeBinding',a.runtime_binding,'organizationId',a.organization_id,'representedPrincipal',a.represented_principal),
  'credential',jsonb_build_object('id',c.id,'authorizationRevision',c.authorization_revision,'kind',c.kind,'fingerprint',c.fingerprint,'scope',c.scope,'expiresAt',c.expires_at,'revokedAt',c.revoked_at),
  'selectedDelegationId',d.id,'lineage',chain,'expected',expected);
end $$;

create function app.record_authorization_snapshot(p_workspace uuid,p_request uuid,p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare snapshot jsonb;r public.action_requests;
begin
 select * into r from public.action_requests where workspace_id=p_workspace and id=p_request for update;
 snapshot:=app.capture_authorization_source(p_workspace,r.agent_id,p->>'credential_fingerprint',nullif(p->>'authorization_delegation_id','')::uuid);
  snapshot:=snapshot||jsonb_build_object('assignment',app.assignment_authority_snapshot(r.id));
 if p->'expected_authority' is not null and jsonb_typeof(p->'expected_authority')<>'null'
   and snapshot->'expected' is distinct from p->'expected_authority' then
  snapshot:=snapshot||jsonb_build_object('valid',false,'reason','Originating credential/delegation changed while recording the decision');
 end if;
 update public.action_requests set authorization_snapshot=snapshot where id=r.id;
end $$;

create function app.authorization_source_current(p_request uuid,p_fingerprint text,p_delegation uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.action_requests;current_source jsonb;
begin
 select * into r from public.action_requests where id=p_request for update;
 if r.id is null or r.authorization_snapshot->>'valid' is distinct from 'true' then return false;end if;
 current_source:=app.capture_authorization_source(r.workspace_id,r.agent_id,p_fingerprint,p_delegation);
  current_source:=current_source||jsonb_build_object('assignment',app.assignment_authority_snapshot(r.id));
 return current_source->>'valid'='true' and current_source=r.authorization_snapshot;
end $$;

-- A recorded source snapshot cannot be edited to rehabilitate an older approval.
create function app.guard_authorization_snapshot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.authorization_snapshot<>'{}'::jsonb and new.authorization_snapshot is distinct from old.authorization_snapshot then
  raise exception 'recorded authorization source is immutable; submit a new request' using errcode='P0001';end if;
 return new;
end $$;
create trigger immutable_authorization_source before update of authorization_snapshot on public.action_requests for each row execute function app.guard_authorization_snapshot();
revoke all on function app.advance_authorization_source(),app.capture_authorization_source(uuid,uuid,text,uuid),app.record_authorization_snapshot(uuid,uuid,jsonb),app.authorization_source_current(uuid,text,uuid),app.guard_authorization_snapshot() from public,anon,authenticated;
