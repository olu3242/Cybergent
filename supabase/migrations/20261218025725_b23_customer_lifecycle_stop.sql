-- B23/B29: finite invitations and terminal local offboarding. No downstream
-- acknowledgment, provider revocation, billing charge or external delivery.
do $$ declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.invite_onboarding_administrator(uuid,text,public.workspace_role)'::regprocedure);
 marker:=' perform pg_advisory_xact_lock(hashtextextended(''onboarding-invite-quota:''||p_workspace::text,0));';
 if strpos(definition,marker)=0 then raise exception 'Invitation quota marker missing';end if;
 definition:=replace(definition,marker,$patch$
 -- Subscription precedes invitation locks, matching explicit offboarding.
 perform 1 from public.tenant_subscriptions where workspace_id=p_workspace and status not in('suspended','cancelled') for share;
 if not found then raise exception 'invitation unavailable for suspended or offboarded service' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('onboarding-invite-quota:'||p_workspace::text,0));
 -- A lost response can be retried without leaving several usable grants. Role
 -- changes also invalidate the older email-bound proposal; only latest wins.
 update app.onboarding_invitations set revoked_at=clock_timestamp()
 where workspace_id=p_workspace and email=p_email and accepted_at is null and revoked_at is null;
$patch$);execute definition;
 definition:=pg_get_functiondef('public.accept_onboarding_invitation(text)'::regprocedure);
 marker:='declare invitation app.onboarding_invitations;person auth.users;slug text;';
 if strpos(definition,marker)=0 then raise exception 'Invitation declaration marker missing';end if;
 definition:=replace(definition,marker,marker||'invitation_workspace uuid;');
 marker:=' select * into invitation from app.onboarding_invitations where token_hash=encode(sha256(convert_to(p_token,''UTF8'')),''hex'') for update;';
 if strpos(definition,marker)=0 then raise exception 'Invitation consumption marker missing';end if;
 definition:=replace(definition,marker,$patch$
 select workspace_id into invitation_workspace from app.onboarding_invitations where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex');
 perform 1 from public.tenant_subscriptions where workspace_id=invitation_workspace and status not in('suspended','cancelled') for share;
 if not found then raise exception 'invitation unavailable for suspended or offboarded service' using errcode='42501';end if;
$patch$||marker);execute definition;
 -- Authenticated late failure/cancellation assertions remain in the receipt
 -- ledger, while a stronger owner stop remains terminal. They grant no recovery.
 definition:=pg_get_functiondef('app.apply_billing_event_before_b46(uuid,text,text,text,text,timestamp with time zone,text)'::regprocedure);
 marker:='set status=''transition'',cancel_at_period_end=true,updated_at=clock_timestamp()';
 if strpos(definition,marker)=0 then raise exception 'Billing terminal-state marker missing';end if;
 definition:=replace(definition,marker,'set status=case when s.status in(''suspended'',''cancelled'') then s.status else ''transition'' end,cancel_at_period_end=true,updated_at=clock_timestamp()');execute definition;
 definition:=pg_get_functiondef('app.onboarding_facts(uuid)'::regprocedure);
 marker:=' return facts||jsonb_build_object(''state'',phase';
 if strpos(definition,marker)=0 then raise exception 'Onboarding terminal checkpoint marker missing';end if;
 definition:=replace(definition,marker,' if exists(select 1 from public.tenant_subscriptions where workspace_id=p_workspace and status=''cancelled'') then phase:=''service_offboarded'';end if;'||chr(10)||marker);execute definition;
end $$;

-- Reject cancelled-tenant authority at the canonical data boundary, including
-- older admin RPCs. Per-table predicates intentionally list actual grant fields.
create function app.guard_offboarded_authority() returns trigger
language plpgsql security definer set search_path='' as $$
declare granting boolean;subscription_status text;
begin
 case tg_table_name
 when 'connections' then granting:=new.status='active';
 when 'agents' then
  if tg_op='INSERT' then granting:=new.status='active';else
   granting:=new.status='active' and row(new.status,new.connection_id,new.runtime_binding,new.identity,new.operator_verified,new.owner,new.organization_id)
    is distinct from row(old.status,old.connection_id,old.runtime_binding,old.identity,old.operator_verified,old.owner,old.organization_id);
  end if;
 when 'agent_credentials' then granting:=new.revoked_at is null;
 when 'delegations' then granting:=new.revoked_at is null;
 when 'api_keys' then granting:=new.revoked_at is null;
 when 'tenant_onboarding' then granting:=new.enabled;
 when 'workforce_controls' then granting:=new.provider_enabled or new.automatic_handoffs;
 when 'security_advisory_policies' then granting:=new.enabled;
 when 'customer_success_controls' then granting:=new.enabled;
 else raise exception 'Unsupported local authority guard relation';
 end case;
 if not granting then return new;end if;
 if tg_op='INSERT' then
  -- No existing authority row is locked yet; serialize creation with offboard.
  select status into subscription_status from public.tenant_subscriptions where workspace_id=new.workspace_id for share;
 else
  -- An UPDATE already owns its source row. Do not invert its row lock with the
  -- offboard subscription lock: offboard subsequently locks/revokes that row.
  select status into subscription_status from public.tenant_subscriptions where workspace_id=new.workspace_id;
 end if;
 if subscription_status is null or subscription_status='cancelled' then raise exception 'offboarded service cannot issue or restore local authority; separately reviewed recovery required' using errcode='42501';end if;
 return new;
end $$;
revoke all on function app.guard_offboarded_authority() from public,anon,authenticated,service_role;
create trigger aa_offboarded_authority before insert or update on public.connections for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.agents for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.agent_credentials for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.delegations for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.api_keys for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.tenant_onboarding for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.workforce_controls for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.security_advisory_policies for each row execute function app.guard_offboarded_authority();
create trigger aa_offboarded_authority before insert or update on public.customer_success_controls for each row execute function app.guard_offboarded_authority();

-- One restrictive cleanup for current owner requests and previously recorded
-- cancelled tenants. Only schema-owned execution can call this helper.
create function app.stop_customer_local_authority(p_workspace uuid,p_origin text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare summary jsonb;repair boolean;now_at timestamptz:=clock_timestamp();
begin
 if p_origin not in('owner_offboard','migration_legacy_cancelled') or p_origin is null then raise exception 'attributable local-stop basis required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 perform 1 from public.tenant_subscriptions where workspace_id=p_workspace and status='cancelled' for update;
 if not found then raise exception 'recorded terminal offboard required for local authority cleanup' using errcode='42501';end if;
 select payload into summary from public.events where workspace_id=p_workspace and type='service.local_offboarding' order by id desc limit 1;
 select exists(select 1 from public.api_keys where workspace_id=p_workspace and revoked_at is null)
  or exists(select 1 from public.agent_credentials where workspace_id=p_workspace and revoked_at is null)
  or exists(select 1 from public.delegations where workspace_id=p_workspace and revoked_at is null)
  or exists(select 1 from public.connections where workspace_id=p_workspace and status='active')
  or exists(select 1 from public.agents where workspace_id=p_workspace and (status not in('suspended','retired') or not enforcement_hold))
  or exists(select 1 from public.governance_assignments where workspace_id=p_workspace and status in('draft','under_review','authorized'))
  or exists(select 1 from public.governed_deployments where workspace_id=p_workspace and status='active')
  or exists(select 1 from public.tenant_onboarding where workspace_id=p_workspace and enabled)
  or exists(select 1 from app.onboarding_invitations where workspace_id=p_workspace and accepted_at is null and revoked_at is null)
  or exists(select 1 from app.onboarding_domain_challenges where workspace_id=p_workspace and superseded_at is null)
  or exists(select 1 from public.workforce_controls where workspace_id=p_workspace and (provider_enabled or automatic_handoffs))
  or exists(select 1 from public.security_advisory_policies where workspace_id=p_workspace and enabled)
  or exists(select 1 from public.customer_success_controls where workspace_id=p_workspace and enabled)
  or exists(select 1 from public.connector_installations where workspace_id=p_workspace and enabled)
  or exists(select 1 from app.connector_conformance_requests where workspace_id=p_workspace and authority_until>now_at)
  or exists(select 1 from app.agent_remediation_validations where workspace_id=p_workspace and authorized_until>now_at)
  or exists(select 1 from public.agent_recovery_proposals where workspace_id=p_workspace and state in('review','pending_ack') and expires_at>now_at)
 into repair;
 if summary is not null and not repair then return jsonb_build_object('summary',summary,'replay',true);end if;
 update public.connections set status='disabled',disabled_at=coalesce(disabled_at,now_at),disconnected_at=coalesce(disconnected_at,now_at),verified_at=null where workspace_id=p_workspace and (status<>'disabled' or disconnected_at is null or verified_at is not null);
 update public.api_keys set revoked_at=now_at,revoked_by=case when p_origin='owner_offboard' then auth.uid() else null end where workspace_id=p_workspace and revoked_at is null;
 -- Local stop changes no immutable report, approval, attempt or provider call.
 -- An issued claim can already be in flight: preserve its uncertainty/budget.
 update public.action_requests request set status=case when exists(select 1 from app.execution_attempts attempt where attempt.request_id=request.id and attempt.confirmed is not true)
  then 'outcome_unknown'::public.request_status else 'voided'::public.request_status end
 where request.workspace_id=p_workspace and request.status in('decided','on_hold','approved');
 update public.agents set status=case when status='retired' then status else 'suspended' end,enforcement_hold=true,enforcement_epoch=enforcement_epoch+1 where workspace_id=p_workspace and (status not in('suspended','retired') or not enforcement_hold);
 update public.agent_credentials set revoked_at=coalesce(revoked_at,now_at) where workspace_id=p_workspace and revoked_at is null;
 update public.delegations set revoked_at=coalesce(revoked_at,now_at) where workspace_id=p_workspace and revoked_at is null;
 update public.governance_assignments set status='suspended',authorization_generation=authorization_generation+1 where workspace_id=p_workspace and status in('draft','under_review','authorized');
 update public.assignment_runs set status='reconciling' where workspace_id=p_workspace and status in('queued','running','waiting');
 update public.governed_deployments set status='revoked' where workspace_id=p_workspace and status='active';
 update public.workforce_controls set provider_enabled=false,automatic_handoffs=false,enabled_until=least(enabled_until,now_at),revision=revision+1 where workspace_id=p_workspace;
 update public.security_advisory_policies set enabled=false,enabled_until=least(enabled_until,now_at),revision=revision+1 where workspace_id=p_workspace;
 update public.customer_success_controls set enabled=false,enabled_until=least(enabled_until,now_at),revision=revision+1,updated_at=now_at where workspace_id=p_workspace;
 update app.onboarding_invitations set revoked_at=coalesce(revoked_at,now_at) where workspace_id=p_workspace and accepted_at is null;
 update app.onboarding_domain_challenges set superseded_at=coalesce(superseded_at,now_at),authorized_until=least(authorized_until,now_at),verified_until=least(verified_until,now_at) where workspace_id=p_workspace;
 update public.tenant_onboarding set enabled=false,revision=revision+1,state='service_offboarded',readiness=jsonb_build_object('local_access','revoked','downstream_containment','UNVERIFIED'),updated_at=now_at where workspace_id=p_workspace;
 update public.connector_installations set enabled=false,enabled_until=least(enabled_until,now_at),revision=revision+1,last_status='service_offboarded' where workspace_id=p_workspace;
 update app.connector_conformance_requests set authority_until=least(authority_until,now_at) where workspace_id=p_workspace;
 update app.agent_remediation_validations set authorized_until=least(authorized_until,now_at) where workspace_id=p_workspace;
 update public.agent_recovery_proposals set expires_at=least(expires_at,now_at) where workspace_id=p_workspace and state in('review','pending_ack');
 update public.tenant_subscriptions set requested_plan=null,requested_plan_version=null,owner_authorized_by=null,owner_authorized_at=null where workspace_id=p_workspace;
 summary:=jsonb_build_object('local_access','revoked','downstream_containment','UNVERIFIED','provider_revocation','NOT_REQUESTED','outstanding_operations','retain_and_reconcile','evidence','retained','external_delivery','NOT_CONFIGURED','stopped_at',now_at,'basis',p_origin);
 if p_origin='owner_offboard' then
  perform app.audit(p_workspace,'service.local_offboarding','workspace',p_workspace::text,'Local customer authority revoked; downstream containment and outstanding outcomes remain unverified',summary,true);
 else
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,payload)
   values(p_workspace,'service.local_offboarding','system','migration:20261218025725','workspace',p_workspace::text,'Recorded terminal customer stop hardened by migration; no owner impersonation or downstream acknowledgment',summary);
  insert into public.evidence(workspace_id,subject,source,assurance,payload)
   values(p_workspace,'Historical cancelled-tenant local authority revoked','Lifecycle migration 20261218025725','reported',summary);
 end if;
 insert into public.customer_service_messages(workspace_id,kind,dedupe_key,summary,payload)
 values(p_workspace,'diagnostic','local-offboarding','Local access has been revoked. Downstream containment and provider revocation remain unverified; reconcile operations already in flight.',summary) on conflict do nothing;
 return jsonb_build_object('summary',summary,'replay',false);
end $$;
revoke all on function app.stop_customer_local_authority(uuid,text) from public,anon,authenticated,service_role;

alter function public.admin_service_transition(uuid,text,text) set schema app;
alter function app.admin_service_transition(uuid,text,text) rename to admin_service_transition_before_b23;
revoke all on function app.admin_service_transition_before_b23(uuid,text,text) from public,anon,authenticated,service_role;
create function public.admin_service_transition(p_workspace uuid,p_operation text,p_plan text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.tenant_subscriptions;result jsonb;stopped jsonb;
begin
 perform app.require_role(p_workspace,'{owner}');
 if p_operation='offboard' then
  if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required for offboarding' using errcode='28000';end if;
  perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 end if;
 select * into s from public.tenant_subscriptions where workspace_id=p_workspace for update;
 if s.status='cancelled' and p_operation is distinct from 'offboard' then raise exception 'offboarded service requires separately reviewed recovery' using errcode='42501';end if;
 if s.status='cancelled' then result:=to_jsonb(s)||jsonb_build_object('requested_plan_version',null);
 else result:=app.admin_service_transition_before_b23(p_workspace,p_operation,p_plan);end if;
 if p_operation is distinct from 'offboard' then return result;end if;
 stopped:=app.stop_customer_local_authority(p_workspace,'owner_offboard');
 return result||jsonb_build_object('requested_plan',null,'requested_plan_version',null,'owner_authorized_by',null,'owner_authorized_at',null,'offboarding',stopped->'summary','replay',stopped->'replay');
end $$;
revoke all on function public.admin_service_transition(uuid,text,text) from public,anon,service_role;
grant execute on function public.admin_service_transition(uuid,text,text) to authenticated;

-- Prior cancelled state is the recorded authority for this restrictive repair.
-- No new offboard, owner session, external call or independent proof is invented.
do $$ declare customer record;begin
 for customer in select workspace_id from public.tenant_subscriptions where status='cancelled' order by workspace_id loop
  perform app.stop_customer_local_authority(customer.workspace_id,'migration_legacy_cancelled');
 end loop;
end $$;
