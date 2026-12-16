-- B56: exact, independently reviewed Google user/client token revocation.
-- Separate provider observations never release local containment or authorize business actions.
create table public.connector_provider_actions(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,connection_id uuid not null,
 provider text not null check(provider='google_workspace'),external_id text not null,user_key text not null,client_id text not null,
 write_credential_ref text not null,scope jsonb not null,scope_hash text not null,
 state text not null default 'review' check(state in('review','queued','dispatching','uncertain','absence_observed','expired')),
 created_by uuid not null references auth.users,created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,
 write_intent_at timestamptz,write_permit uuid,run_id uuid,last_result jsonb,
 reconcile_id uuid,reconcile_by uuid references auth.users,reconcile_until timestamptz,
 foreign key(workspace_id,connection_id) references public.connections(workspace_id,id),unique(workspace_id,id)
);
create table public.connector_provider_action_votes(
 action_id uuid not null,workspace_id uuid not null,user_id uuid not null references auth.users,slot public.workspace_role not null check(slot in('owner','security_admin')),
 scope_hash text not null,mfa_at timestamptz not null,created_at timestamptz not null default clock_timestamp(),
 primary key(action_id,user_id),unique(action_id,slot),foreign key(workspace_id,action_id) references public.connector_provider_actions(workspace_id,id)
);
create unique index provider_action_one_unresolved on public.connector_provider_actions(connection_id,external_id) where state in('review','queued','dispatching','uncertain');
create index provider_actions_recent on public.connector_provider_actions(workspace_id,created_at desc);
create table public.connector_provider_action_receipts(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,action_id uuid not null,run_id uuid not null,
 result jsonb not null,result_digest text not null,authority_current boolean not null,recorded_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,action_id) references public.connector_provider_actions(workspace_id,id),foreign key(workspace_id,run_id) references public.workflow_runs(workspace_id,id)
);
alter table public.connector_provider_actions enable row level security;
alter table public.connector_provider_action_votes enable row level security;
alter table public.connector_provider_action_receipts enable row level security;
revoke all on public.connector_provider_actions,public.connector_provider_action_votes,public.connector_provider_action_receipts from public,anon,authenticated,service_role;
grant select on public.connector_provider_actions,public.connector_provider_action_votes,public.connector_provider_action_receipts to authenticated;
create policy provider_action_read on public.connector_provider_actions for select to authenticated using(app.is_staff(workspace_id));
create policy provider_vote_read on public.connector_provider_action_votes for select to authenticated using(app.is_staff(workspace_id));
create policy provider_receipt_read on public.connector_provider_action_receipts for select to authenticated using(app.is_staff(workspace_id));
create trigger provider_votes_immutable before update or delete on public.connector_provider_action_votes for each row execute function app.append_only();
create trigger provider_receipts_immutable before update or delete on public.connector_provider_action_receipts for each row execute function app.append_only();
insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('provider_revocation',1,'Reviewed provider token revocation','One reviewed provider DELETE; all retries inspect only. Local containment and business authority remain separate.','Two current exact independent reviews or fresh read-only reconciliation','{revoke}','active');

create function app.provider_revocation_scope(p_workspace uuid,p_connection uuid,p_external text,p_credential text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare i public.connector_installations;c public.connections;k public.connector_candidates;
begin
 select * into c from public.connections where id=p_connection and workspace_id=p_workspace;
 select * into i from public.connector_installations where connection_id=p_connection and workspace_id=p_workspace;
 select * into k from public.connector_candidates where connection_id=p_connection and workspace_id=p_workspace and external_id=p_external;
 if c.id is null or c.status<>'active' or i.manifest_id is distinct from 'google_workspace' or k.kind is distinct from 'application_grant'
  or k.presence is distinct from 'observed' or k.last_seen_at<=statement_timestamp()-interval '1 day'
  or p_external!~'^[A-Za-z0-9_-]{1,100}:[A-Za-z0-9_.-]{1,160}$' or not(split_part(p_external,':',1)=any(i.approved_user_ids))
  or p_credential is null or p_credential!~'^[A-Z][A-Z0-9_]{2,63}$' or p_credential=i.credential_ref then return null;end if;
 return jsonb_build_object('workspaceId',p_workspace,'connectionId',p_connection,'provider','google_workspace','installationRevision',i.revision,
  'manifestDigest',i.manifest_digest,'expectedTenant',i.expected_tenant,'externalId',p_external,'userKey',split_part(p_external,':',1),'clientId',split_part(p_external,':',2),
  'writeCredentialRef',p_credential,'approvedWriteScopes',jsonb_build_array('https://www.googleapis.com/auth/admin.directory.customer.readonly','https://www.googleapis.com/auth/admin.directory.user.readonly','https://www.googleapis.com/auth/admin.directory.user.security'),
  'targetScopes',(select coalesce(jsonb_agg(value order by value),'[]') from(select distinct unnest(k.declared_permissions) value) scopes));
end $$;
revoke all on function app.provider_revocation_scope(uuid,uuid,text,text) from public,anon,authenticated,service_role;
create function app.provider_revocation_authority(p public.connector_provider_actions) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(p.expires_at>statement_timestamp() and app.recovery_account_current(p.created_by)
  and exists(select 1 from public.memberships where workspace_id=p.workspace_id and user_id=p.created_by and role in('owner','security_admin'))
  and (case when p.write_intent_at is null then p.scope=app.provider_revocation_scope(p.workspace_id,p.connection_id,p.external_id,p.write_credential_ref)
   else exists(select 1 from public.connector_installations i where i.workspace_id=p.workspace_id and i.connection_id=p.connection_id and i.revision=(p.scope->>'installationRevision')::bigint and i.expected_tenant=p.scope->>'expectedTenant' and i.manifest_id='google_workspace') end)
  and (select count(distinct v.user_id)=2 and count(distinct v.slot)=2 from public.connector_provider_action_votes v
   where v.action_id=p.id and v.scope_hash=p.scope_hash and v.mfa_at<=statement_timestamp() and v.mfa_at>statement_timestamp()-interval '10 minutes'
   and app.recovery_account_current(v.user_id) and exists(select 1 from public.memberships m where m.workspace_id=p.workspace_id and m.user_id=v.user_id and m.role=v.slot)),false)
$$;
revoke all on function app.provider_revocation_authority(public.connector_provider_actions) from public,anon,authenticated,service_role;

create function public.propose_provider_revocation(p_workspace uuid,p_connection uuid,p_external text,p_credential_ref text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare material jsonb;p public.connector_provider_actions;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform app.recovery_actor_current();
 perform 1 from public.connections where workspace_id=p_workspace and id=p_connection for update;
 material:=app.provider_revocation_scope(p_workspace,p_connection,p_external,p_credential_ref);
 if material is null then raise exception 'Current observed approved Google target and separate write credential required' using errcode='42501';end if;
 perform app.require_governance_metadata(material);
 perform pg_advisory_xact_lock(hashtextextended('provider-action-quota:'||p_workspace::text,0));
 update public.connector_provider_actions set state='expired' where workspace_id=p_workspace and connection_id=p_connection and external_id=p_external and write_intent_at is null and state in('review','queued') and expires_at<=clock_timestamp();
 if exists(select 1 from public.connector_provider_actions where workspace_id=p_workspace and connection_id=p_connection and external_id=p_external and state in('review','queued','dispatching','uncertain')) then raise exception 'Existing unresolved provider action requires readback reconciliation' using errcode='42501';end if;
 if (select count(*) from public.connector_provider_actions where workspace_id=p_workspace and created_at>clock_timestamp()-interval '1 day')>=100 then raise exception 'Provider action quota exceeded' using errcode='54000';end if;
 insert into public.connector_provider_actions(workspace_id,connection_id,provider,external_id,user_key,client_id,write_credential_ref,scope,scope_hash,created_by,expires_at)
 values(p_workspace,p_connection,'google_workspace',p_external,material->>'userKey',material->>'clientId',p_credential_ref,material,encode(sha256(convert_to(material::text,'UTF8')),'hex'),auth.uid(),clock_timestamp()+interval '5 minutes') returning * into p;
 perform app.audit(p_workspace,'provider.revocation_proposed','connection',p_connection::text,'Provider token revocation requires independent exact review',jsonb_build_object('action_id',p.id,'scope_hash',p.scope_hash,'local_containment','unchanged'));
 return to_jsonb(p);
end $$;
create function public.review_provider_revocation(p_workspace uuid,p_action uuid,p_slot public.workspace_role,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.connector_provider_actions;mfa timestamptz;run uuid;
begin
 if p_slot is null or p_slot not in('owner','security_admin') then raise exception 'Independent owner/security slots required' using errcode='22023';end if;
 perform app.require_role(p_workspace,array[p_slot]);perform app.require_fresh_approval_mfa();perform app.recovery_actor_current();
 select * into p from public.connector_provider_actions where workspace_id=p_workspace and id=p_action for update;
 if p.id is null or p.state<>'review' or p.expires_at<=clock_timestamp() or p.scope_hash is distinct from p_hash or p.scope is distinct from app.provider_revocation_scope(p_workspace,p.connection_id,p.external_id,p.write_credential_ref)
 then raise exception 'Current exact provider proposal required' using errcode='42501';end if;
 select max(to_timestamp((e->>'timestamp')::bigint)) into mfa from jsonb_array_elements(auth.jwt()->'amr') e where e->>'method' in('totp','phone','webauthn');
 insert into public.connector_provider_action_votes(action_id,workspace_id,user_id,slot,scope_hash,mfa_at) values(p.id,p_workspace,auth.uid(),p_slot,p_hash,mfa);
 if app.provider_revocation_authority(p) then
  run:=app.wf_start(p_workspace,'provider_revocation','provider_action',p.id,p.external_id,jsonb_build_object('action_id',p.id),jsonb_build_array(jsonb_build_object('key','revoke','due_at',clock_timestamp())));
  update public.connector_provider_actions set state='queued',run_id=run where id=p.id;
 end if;
 return jsonb_build_object('action_id',p.id,'run_id',run,'provider_revocation','pending','local_containment','unchanged');
end $$;
create function public.reconcile_provider_revocation(p_workspace uuid,p_action uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.connector_provider_actions;nonce uuid:=gen_random_uuid();run uuid;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();perform app.recovery_actor_current();
 select * into p from public.connector_provider_actions where workspace_id=p_workspace and id=p_action for update;
 if p.id is null or p.write_intent_at is null or p.state not in('uncertain','dispatching') then raise exception 'Previously dispatched unresolved provider action required' using errcode='42501';end if;
 run:=app.wf_start(p_workspace,'provider_revocation','provider_readback',nonce,p.external_id,jsonb_build_object('action_id',p.id,'reconcile_id',nonce),jsonb_build_array(jsonb_build_object('key','revoke','due_at',clock_timestamp())));
 update public.connector_provider_actions set reconcile_id=nonce,reconcile_by=auth.uid(),reconcile_until=clock_timestamp()+interval '5 minutes',run_id=run where id=p.id;
 return jsonb_build_object('action_id',p.id,'run_id',run,'mode','inspect_only','provider_revocation','pending');
end $$;
revoke all on function public.propose_provider_revocation(uuid,uuid,text,text),public.review_provider_revocation(uuid,uuid,public.workspace_role,text),public.reconcile_provider_revocation(uuid,uuid) from public,anon,service_role;
grant execute on function public.propose_provider_revocation(uuid,uuid,text,text),public.review_provider_revocation(uuid,uuid,public.workspace_role,text),public.reconcile_provider_revocation(uuid,uuid) to authenticated;

create function public.provider_revocation_context(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;p public.connector_provider_actions;current_ok boolean;reconcile text;
begin
 s:=app.wf_leased(p_step,p_lease,'revoke');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='provider_revocation';
 select * into p from public.connector_provider_actions where id=(r.context->>'action_id')::uuid and workspace_id=s.workspace_id for update;
 if p.id is null then raise exception 'Provider action binding unavailable' using errcode='42501';end if;
 if p.state='absence_observed' then
  if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('action_id',p.id,'provider_revocation','absence_observed','replay',true)) then raise exception 'Provider lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'replay',true);
 end if;
 reconcile:=r.context->>'reconcile_id';
 current_ok:=case when reconcile is not null then reconcile=p.reconcile_id::text and p.reconcile_until>clock_timestamp() and app.recovery_account_current(p.reconcile_by)
  and exists(select 1 from public.memberships where workspace_id=p.workspace_id and user_id=p.reconcile_by and role in('owner','security_admin')) else app.provider_revocation_authority(p) end;
 current_ok:=coalesce(current_ok,false) and exists(select 1 from public.connections c join public.connector_installations i on i.workspace_id=c.workspace_id and i.connection_id=c.id
  where c.id=p.connection_id and c.workspace_id=p.workspace_id and c.status='active' and i.manifest_id='google_workspace' and i.expected_tenant=p.scope->>'expectedTenant');
 if not current_ok then
  update public.connector_provider_actions set state=case when write_intent_at is null then 'expired' else 'uncertain' end,expires_at=least(expires_at,clock_timestamp()) where id=p.id;
  if not app.wf_finish_step(s.id,p_lease,'skipped','{"reason":"provider_authority_expired","local_containment":"unchanged"}') then raise exception 'Provider lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'skipped',true);
 end if;
 return p.scope||jsonb_build_object('actionId',p.id,'scopeHash',p.scope_hash,'mode',case when p.write_intent_at is null and reconcile is null then 'write_once' else 'inspect_only' end,
  'authorityUntil',least(s.lease_until,case when reconcile is null then p.expires_at else p.reconcile_until end),'localContainment','unchanged');
end $$;
create function public.begin_provider_revocation_dispatch(p_step uuid,p_lease uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare context jsonb;s public.workflow_steps;p public.connector_provider_actions;permit uuid:=gen_random_uuid();
begin
 context:=public.provider_revocation_context(p_step,p_lease);
 if context->>'mode' is distinct from 'write_once' or context->>'scopeHash' is distinct from p_hash then return jsonb_build_object('dispatch',false);end if;
 select * into p from public.connector_provider_actions where id=(context->>'actionId')::uuid for update;
 if p.write_intent_at is not null then return jsonb_build_object('dispatch',false);end if;
 s:=app.wf_leased(p_step,p_lease,'revoke');if s.id is null then return jsonb_build_object('dispatch',false);end if;
 update public.connector_provider_actions set state='dispatching',write_intent_at=clock_timestamp(),write_permit=permit where id=p.id;
 perform app.audit(p.workspace_id,'provider.revocation_dispatched','connection',p.connection_id::text,'One provider dispatch authorized; effect awaits readback',jsonb_build_object('action_id',p.id,'scope_hash',p.scope_hash,'provider_outcome','pending'));
 return jsonb_build_object('dispatch',true,'permit',permit,'validUntil',context->>'authorityUntil');
end $$;
create function public.complete_provider_revocation(p_step uuid,p_lease uuid,p_result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;p public.connector_provider_actions;context jsonb;receipt uuid;current_ok boolean;
begin
 s:=app.wf_leased(p_step,p_lease,'revoke');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='provider_revocation';
 select * into p from public.connector_provider_actions where id=(r.context->>'action_id')::uuid and workspace_id=s.workspace_id for update;
 if p.state='absence_observed' then
  if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('action_id',p.id,'provider_revocation','absence_observed','replay',true)) then raise exception 'Provider lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'replay',true);
 end if;
 if p.id is null or jsonb_typeof(p_result)<>'object' or (select count(*) from jsonb_object_keys(p_result))<>13
  or not(p_result ?& array['protocol','actionId','scopeHash','provider','status','mode','writeRequested','deleteStatus','observedAt','tenantVerified','grantAbsent','readbackDigest','assurance'])
  or p_result->'protocol' is distinct from '1'::jsonb or p_result->>'actionId' is distinct from p.id::text or p_result->>'scopeHash' is distinct from p.scope_hash
  or p_result->>'provider' is distinct from 'google_workspace' or not coalesce(p_result->>'status' in('absence_observed','pending_readback','unavailable','scope_changed','credential_unavailable'),false)
  or not coalesce(p_result->>'mode' in('write_once','inspect_only'),false) or not coalesce(p_result->>'assurance' in('controlled_fixture','provider_transport'),false)
  or jsonb_typeof(p_result->'observedAt') is distinct from 'string'
  or (p_result->'deleteStatus'<>'null'::jsonb and (jsonb_typeof(p_result->'deleteStatus') is distinct from 'number' or p_result->>'deleteStatus'!~'^[1-5][0-9]{2}$'))
  or (p_result->'readbackDigest'<>'null'::jsonb and (jsonb_typeof(p_result->'readbackDigest') is distinct from 'string' or p_result->>'readbackDigest'!~'^[a-f0-9]{64}$'))
  or jsonb_typeof(p_result->'writeRequested')<>'boolean' or jsonb_typeof(p_result->'tenantVerified')<>'boolean' or jsonb_typeof(p_result->'grantAbsent')<>'boolean'
  or (p_result->>'observedAt')::timestamptz not between clock_timestamp()-interval '1 minute' and clock_timestamp()+interval '5 seconds'
  or (p_result->>'writeRequested'='true' and p.write_intent_at is null)
  or (p_result->>'status'='absence_observed' and (p_result->'tenantVerified' is distinct from 'true'::jsonb or p_result->'grantAbsent' is distinct from 'true'::jsonb or not coalesce(p_result->>'readbackDigest'~'^[a-f0-9]{64}$',false))) then raise exception 'Bounded provider receipt required' using errcode='22023';end if;
 perform app.require_governance_metadata(p_result);
 current_ok:=case when r.context->>'reconcile_id' is null then app.provider_revocation_authority(p)
  else r.context->>'reconcile_id'=p.reconcile_id::text and p.reconcile_until>clock_timestamp() and app.recovery_account_current(p.reconcile_by)
   and exists(select 1 from public.memberships where workspace_id=p.workspace_id and user_id=p.reconcile_by and role in('owner','security_admin')) end;
 current_ok:=coalesce(current_ok,false) and exists(select 1 from public.connections c join public.connector_installations i on i.connection_id=c.id and i.workspace_id=c.workspace_id where c.id=p.connection_id and c.workspace_id=p.workspace_id and c.status='active' and i.expected_tenant=p.scope->>'expectedTenant' and i.manifest_id='google_workspace');
 insert into public.connector_provider_action_receipts(workspace_id,action_id,run_id,result,result_digest,authority_current)
 values(p.workspace_id,p.id,s.run_id,p_result,encode(sha256(convert_to(p_result::text,'UTF8')),'hex'),current_ok) returning id into receipt;
 update public.connector_provider_actions set state=case when current_ok and p_result->>'status'='absence_observed' then 'absence_observed' when write_intent_at is not null then 'uncertain' else 'expired' end,last_result=p_result where id=p.id;
 if current_ok and p.write_intent_at is not null and p_result->>'status' in('unavailable','pending_readback') then
  if not public.complete_workflow_step(s.id,p_lease,'retry',jsonb_build_object('action_id',p.id,'receipt_id',receipt,'provider_revocation','pending_readback','write_retry',false),'provider_readback_pending') then raise exception 'Provider lease expired before retry commit' using errcode='40001';end if;
  select * into s from public.workflow_steps where id=p_step;
  return jsonb_build_object('completed',true,'retry_scheduled',s.status='scheduled','retry_exhausted',s.status='failed','action_id',p.id,'receipt_id',receipt,'provider_revocation','pending_readback','local_containment','unchanged');
 end if;
 if not app.wf_finish_step(s.id,p_lease,case when p_result->>'status'='absence_observed' and current_ok then 'done'::public.workflow_step_status else 'failed'::public.workflow_step_status end,jsonb_build_object('action_id',p.id,'receipt_id',receipt,'provider_revocation',case when current_ok then p_result->>'status' else 'authority_changed' end,'local_containment','unchanged')) then raise exception 'Provider lease expired before receipt commit' using errcode='40001';end if;
 return jsonb_build_object('completed',true,'action_id',p.id,'receipt_id',receipt,'provider_revocation',case when current_ok then p_result->>'status' else 'authority_changed' end,'local_containment','unchanged');
end $$;

do $$declare definition text;begin
 definition:=pg_get_functiondef('public.collect_onboarding_audit(uuid,uuid)'::regprocedure);
 if strpos(definition,'''connectorConformance'',''workforceResponsibilities''')=0 then raise exception 'Expected audit source-name extension unavailable';end if;
 definition:=replace(definition,'''connectorConformance'',''workforceResponsibilities''','''connectorConformance'',''providerActions'',''providerActionReviews'',''providerActionReceipts'',''workforceResponsibilities''');
 definition:=replace(definition,'''connector_conformance_receipts'',''workforce_responsibilities''','''connector_conformance_receipts'',''connector_provider_actions'',''connector_provider_action_votes'',''connector_provider_action_receipts'',''workforce_responsibilities''');
 execute definition;
end $$;
revoke all on function public.provider_revocation_context(uuid,uuid),public.begin_provider_revocation_dispatch(uuid,uuid,text),public.complete_provider_revocation(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.provider_revocation_context(uuid,uuid),public.begin_provider_revocation_dispatch(uuid,uuid,text),public.complete_provider_revocation(uuid,uuid,jsonb) to service_role;

-- Permanent invalidation: a removed role/MFA/account or configuration cannot revive old reviews.
create function app.expire_provider_actions(p_user uuid,p_workspace uuid default null) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.connector_provider_actions p set expires_at=least(expires_at,clock_timestamp()),reconcile_until=least(reconcile_until,clock_timestamp())
 where p.state<>'absence_observed' and (p_workspace is null or p.workspace_id=p_workspace) and (p.created_by=p_user or p.reconcile_by=p_user or exists(select 1 from public.connector_provider_action_votes v where v.action_id=p.id and v.user_id=p_user));
end $$;
create function app.provider_membership_revoked() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='DELETE' or row(old.workspace_id,old.user_id,old.role) is distinct from row(new.workspace_id,new.user_id,new.role) then perform app.expire_provider_actions(old.user_id,old.workspace_id);end if;return coalesce(new,old);end $$;
create function app.provider_factor_revoked() returns trigger language plpgsql security definer set search_path='' as $$
begin if old.status='verified' and (tg_op='DELETE' or row(old.user_id,old.status) is distinct from row(new.user_id,new.status)) then perform app.expire_provider_actions(old.user_id);end if;return coalesce(new,old);end $$;
create function app.provider_account_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin if row(old.email,old.email_confirmed_at,to_jsonb(old)->>'banned_until',to_jsonb(old)->>'deleted_at') is distinct from row(new.email,new.email_confirmed_at,to_jsonb(new)->>'banned_until',to_jsonb(new)->>'deleted_at') then perform app.expire_provider_actions(old.id);end if;return new;end $$;
create function app.provider_installation_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin if row(old.revision,old.expected_tenant,old.manifest_id,old.credential_ref,old.approved_scopes,old.approved_user_ids) is distinct from row(new.revision,new.expected_tenant,new.manifest_id,new.credential_ref,new.approved_scopes,new.approved_user_ids) then
 update public.connector_provider_actions set expires_at=least(expires_at,clock_timestamp()),reconcile_until=least(reconcile_until,clock_timestamp()) where connection_id=old.connection_id and state<>'absence_observed';end if;return new;end $$;
revoke all on function app.expire_provider_actions(uuid,uuid),app.provider_membership_revoked(),app.provider_factor_revoked(),app.provider_account_changed(),app.provider_installation_changed() from public,anon,authenticated,service_role;
create trigger provider_membership_revocation after delete or update on public.memberships for each row execute function app.provider_membership_revoked();
create trigger provider_factor_revocation after delete or update on auth.mfa_factors for each row execute function app.provider_factor_revoked();
create trigger provider_account_revocation after update on auth.users for each row execute function app.provider_account_changed();
create trigger provider_installation_revocation after update on public.connector_installations for each row execute function app.provider_installation_changed();

-- Extend the same offline owner-only atomic quarantine, preserving its privilege checks and receipts.
do $$declare definition text;marker text:=' -- Reservations may represent an invocation whose response was lost.';begin
 definition:=pg_get_functiondef('app.quarantine_restored_database(text,text,text)'::regprocedure);
 if strpos(definition,marker)=0 then raise exception 'Expected owner quarantine extension point unavailable';end if;
 definition:=replace(definition,marker,E' update public.connector_provider_actions set expires_at=least(expires_at,now_at),reconcile_until=least(reconcile_until,now_at),state=case when write_intent_at is null then ''expired'' else ''uncertain'' end where state<>''absence_observed'';\n'||marker);
 execute definition;
end $$;
