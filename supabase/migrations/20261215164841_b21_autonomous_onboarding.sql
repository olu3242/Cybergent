-- B21-B25: resumable setup is domain state on the existing workflow queue.
-- Setup readiness never grants action authority or accepts hosted/T32/UAT gates.
create table public.tenant_onboarding(
 workspace_id uuid primary key references public.workspaces,
 revision integer not null default 1,profile jsonb not null default '{}',enabled boolean not null default false,
 state text not null default 'profile_required',evaluated_at timestamptz,
 readiness jsonb not null default '{}',updated_by uuid references auth.users,
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.tenant_onboarding enable row level security;
create policy onboarding_staff_read on public.tenant_onboarding for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.tenant_onboarding from public,anon,authenticated,service_role;
grant select on public.tenant_onboarding to authenticated;

create table app.onboarding_domain_challenges(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 profile_revision integer not null,domain text not null,token_hash text not null,
 requested_by uuid not null references auth.users,expires_at timestamptz not null,authorized_until timestamptz not null,
 superseded_at timestamptz,verified_at timestamptz,verified_until timestamptz,
 proof_digest text,created_at timestamptz not null default clock_timestamp()
);
alter table app.onboarding_domain_challenges enable row level security;
revoke all on app.onboarding_domain_challenges from public,anon,authenticated,service_role;
create index onboarding_domain_current on app.onboarding_domain_challenges(workspace_id,created_at desc);

create table public.onboarding_activation_proposals(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 target text not null check(target in('monitoring','protection')),binding_hash text not null,
 facts jsonb not null,created_by uuid not null references auth.users,
 expires_at timestamptz not null,created_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,id)
);
create table public.onboarding_activation_votes(
 workspace_id uuid not null,proposal_id uuid not null,user_id uuid not null references auth.users,
 slot text not null check(slot in('owner','security_admin')),binding_hash text not null,
 mfa_at timestamptz not null,created_at timestamptz not null default clock_timestamp(),
 primary key(proposal_id,user_id),unique(proposal_id,slot),
 foreign key(workspace_id,proposal_id) references public.onboarding_activation_proposals(workspace_id,id)
);
create table public.onboarding_activations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,proposal_id uuid not null unique,
 target text not null,environment text not null,reviewed_binding_hash text not null,
 summary jsonb not null,created_at timestamptz not null default clock_timestamp(),valid_until timestamptz not null default(clock_timestamp()+interval '30 days'),
 unique(workspace_id,id),
 foreign key(workspace_id,proposal_id) references public.onboarding_activation_proposals(workspace_id,id)
);
alter table public.onboarding_activation_proposals enable row level security;
alter table public.onboarding_activation_votes enable row level security;
alter table public.onboarding_activations enable row level security;
create policy onboarding_proposals_read on public.onboarding_activation_proposals for select to authenticated using(app.is_staff(workspace_id));
create policy onboarding_votes_read on public.onboarding_activation_votes for select to authenticated using(app.is_staff(workspace_id));
create policy onboarding_activations_read on public.onboarding_activations for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.onboarding_activation_proposals,public.onboarding_activation_votes,public.onboarding_activations from public,anon,authenticated,service_role;
grant select on public.onboarding_activation_proposals,public.onboarding_activation_votes,public.onboarding_activations to authenticated;
create trigger onboarding_proposal_immutable before update or delete on public.onboarding_activation_proposals for each row execute function app.append_only();
create trigger onboarding_vote_immutable before update or delete on public.onboarding_activation_votes for each row execute function app.append_only();
create trigger onboarding_activation_immutable before update or delete on public.onboarding_activations for each row execute function app.append_only();

insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('organization_onboarding',1,'Organization onboarding','Evaluate attributable setup evidence and route required independent human review. Never grant action authority.','Workspace creation, setup changes or attributable source evidence','{sync,evaluate}','active'),
 ('domain_control_check',1,'Organization domain control','Check only the current approved DNS challenge; domain control does not establish legal identity or execution authority.','Fresh-MFA scoped challenge authorization','{verify}','active'),
 ('onboarding_audit',1,'Initial workspace audit','Generate one explicitly approved redacted workspace-only initial audit; never share or grant execution authority.','Two independent exact activation reviews','{generate}','active');

create function app.queue_onboarding(p_workspace uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.tenant_onboarding;run uuid;
begin
 select * into r from public.tenant_onboarding where workspace_id=p_workspace for update;
 if r.workspace_id is null or not r.enabled then return;end if;
 if exists(select 1 from public.workflow_runs where workspace_id=p_workspace and definition_key='organization_onboarding' and status='running') then return;end if;
 run:=app.wf_start(p_workspace,'organization_onboarding','workspace_onboarding',gen_random_uuid(),'Setup revision '||r.revision,
  jsonb_build_object('revision',r.revision),jsonb_build_array(jsonb_build_object('key','sync','due_at',clock_timestamp()),jsonb_build_object('key','evaluate','due_at',clock_timestamp()+interval '1 millisecond')));
end $$;

create function app.provision_onboarding() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.tenant_onboarding(workspace_id,updated_by) values(new.id,auth.uid());perform app.queue_onboarding(new.id);return new;end $$;
revoke all on function app.queue_onboarding(uuid),app.provision_onboarding() from public,anon,authenticated,service_role;
create trigger workspace_onboarding after insert on public.workspaces for each row execute function app.provision_onboarding();
insert into public.tenant_onboarding(workspace_id) select id from public.workspaces;

create function public.save_onboarding_profile(p_workspace uuid,p_revision integer,p_profile jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.tenant_onboarding;application jsonb;domain text;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_governance_metadata(p_profile);
 if jsonb_typeof(p_profile) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_profile) key where key not in('organization_name','domain','objectives','security_requirements','applications','terms_version','terms_accepted'))
  or length(btrim(coalesce(p_profile->>'organization_name',''))) not between 1 and 120
  or p_profile->>'terms_version' is distinct from 'service-evaluation-v1' or jsonb_typeof(p_profile->'terms_accepted') is distinct from 'boolean'
  or jsonb_typeof(p_profile->'objectives') is distinct from 'array' or jsonb_array_length(p_profile->'objectives') not between 1 and 10
  or jsonb_typeof(p_profile->'security_requirements') is distinct from 'array' or jsonb_array_length(p_profile->'security_requirements') not between 1 and 20
  or exists(select 1 from jsonb_array_elements(p_profile->'objectives') x where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}')) not between 1 and 300)
  or exists(select 1 from jsonb_array_elements(p_profile->'security_requirements') x where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}')) not between 1 and 300)
  or jsonb_typeof(p_profile->'applications') is distinct from 'array' or jsonb_array_length(p_profile->'applications')>20 then
  raise exception 'bounded organization, objectives, security requirements, applications and service terms required' using errcode='22023';end if;
 domain:=lower(btrim(p_profile->>'domain'));
 if domain is null or length(domain)>253 or domain!~'^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
  or domain~'(^|\.)(localhost|local|internal)$' or domain~'^[0-9.]+$' then raise exception 'public DNS domain required; DNS control is separate from legal organization assurance' using errcode='22023';end if;
 for application in select * from jsonb_array_elements(p_profile->'applications') loop
  if jsonb_typeof(application)<>'object' or exists(select 1 from jsonb_object_keys(application) key where key not in('connection_id','classification','assets','actions','resources'))
   or coalesce(application->>'classification','') not in('critical','important','standard')
   or not exists(select 1 from public.connections where workspace_id=p_workspace and id=(application->>'connection_id')::uuid)
   or app.text_array(application->'assets') is null or app.text_array(application->'actions') is null or app.text_array(application->'resources') is null
   or cardinality(app.text_array(application->'assets')) not between 1 and 20
   or cardinality(app.text_array(application->'actions')) not between 1 and 20
   or cardinality(app.text_array(application->'resources')) not between 1 and 20
   or exists(select 1 from unnest(app.text_array(application->'assets')) x where length(x) not between 1 and 120)
   or exists(select 1 from unnest(app.text_array(application->'actions')) x where x!~'^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$')
   or exists(select 1 from unnest(app.text_array(application->'resources')) x where x!~'^[a-z][a-z0-9_-]*$') then
   raise exception 'tenant-owned connection and bounded explicit application classification, assets, actions and resources required' using errcode='22023';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p_profile->'applications') x group by x->>'connection_id' having count(*)>1) then raise exception 'duplicate application connection refused' using errcode='22023';end if;
 select * into v from public.tenant_onboarding where workspace_id=p_workspace for update;
 if v.revision is distinct from p_revision then raise exception 'setup revision changed; reload before saving' using errcode='P0001';end if;
 if v.profile->>'domain' is distinct from domain then update app.onboarding_domain_challenges set superseded_at=coalesce(superseded_at,clock_timestamp()) where workspace_id=p_workspace and superseded_at is null;end if;
 update public.tenant_onboarding set profile=jsonb_set(p_profile,'{domain}',to_jsonb(domain)),enabled=true,revision=revision+1,state='evaluation_pending',updated_by=auth.uid(),updated_at=clock_timestamp() where workspace_id=p_workspace returning * into v;
 perform app.audit(p_workspace,'onboarding.profile_saved','workspace',p_workspace::text,'Setup profile saved; declared scope is not execution authority',jsonb_build_object('revision',v.revision,'service_terms_accepted',p_profile->'terms_accepted','protected_action_consent','separate'));
 perform app.queue_onboarding(p_workspace);return to_jsonb(v);
end $$;
revoke all on function public.save_onboarding_profile(uuid,integer,jsonb) from public,anon,service_role;
grant execute on function public.save_onboarding_profile(uuid,integer,jsonb) to authenticated;

create function public.issue_onboarding_domain_challenge(p_workspace uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.tenant_onboarding;c app.onboarding_domain_challenges;nonce text;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 if not app.has_entitlement(p_workspace,'connector.reconnect') then raise exception 'current optional installation service required for DNS checks' using errcode='42501';end if;
 select * into v from public.tenant_onboarding where workspace_id=p_workspace for update;
 if nullif(v.profile->>'domain','') is null then raise exception 'save organization domain first' using errcode='22023';end if;
 nonce:=encode(sha256(convert_to(gen_random_uuid()::text||gen_random_uuid()::text,'UTF8')),'hex');
 update app.onboarding_domain_challenges set superseded_at=coalesce(superseded_at,clock_timestamp()) where workspace_id=p_workspace and superseded_at is null;
 insert into app.onboarding_domain_challenges(workspace_id,profile_revision,domain,token_hash,requested_by,expires_at,authorized_until)
 values(p_workspace,v.revision,v.profile->>'domain',encode(sha256(convert_to('cg-domain-verification='||nonce,'UTF8')),'hex'),auth.uid(),clock_timestamp()+interval '15 minutes',clock_timestamp()+interval '30 days') returning * into c;
 perform app.wf_start(p_workspace,'domain_control_check','onboarding_domain_challenge',c.id,c.domain,jsonb_build_object('challenge_id',c.id),jsonb_build_array(jsonb_build_object('key','verify','due_at',clock_timestamp())));
 perform app.audit(p_workspace,'onboarding.domain_challenge','workspace',p_workspace::text,'Bound expiring DNS challenge issued',jsonb_build_object('challenge_id',c.id,'domain',c.domain,'expires_at',c.expires_at));
 return jsonb_build_object('id',c.id,'domain',c.domain,'record_name','_cybergents-challenge.'||c.domain,'record_type','TXT','record_value','cg-domain-verification='||nonce,'expires_at',c.expires_at,'authorized_until',c.authorized_until,'assurance','Domain control only; legal organization assurance remains separate');
end $$;
revoke all on function public.issue_onboarding_domain_challenge(uuid) from public,anon,service_role;
grant execute on function public.issue_onboarding_domain_challenge(uuid) to authenticated;

create function public.revoke_onboarding_domain_authorization(p_workspace uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 perform workspace_id from public.tenant_onboarding where workspace_id=p_workspace for update;
 update app.onboarding_domain_challenges set superseded_at=clock_timestamp() where workspace_id=p_workspace and superseded_at is null;
 perform app.audit(p_workspace,'onboarding.domain_authorization_revoked','workspace',p_workspace::text,'Administrator stopped optional domain-control checks; previous observations cannot reactivate setup',jsonb_build_object('scope','dns_txt_read_only','authority','revoked'));
 perform app.queue_onboarding(p_workspace);return jsonb_build_object('domain_control','unverified','future_checks','revoked');
end $$;
revoke all on function public.revoke_onboarding_domain_authorization(uuid) from public,anon,service_role;
grant execute on function public.revoke_onboarding_domain_authorization(uuid) to authenticated;

create function public.onboarding_domain_execution_context(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;c app.onboarding_domain_challenges;
begin
 s:=app.wf_leased(p_step,p_lease,'verify');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='domain_control_check';
 select challenge.* into c from app.onboarding_domain_challenges challenge join public.tenant_onboarding profile on profile.workspace_id=challenge.workspace_id
 where challenge.id=(r.context->>'challenge_id')::uuid and challenge.workspace_id=r.workspace_id and challenge.domain=profile.profile->>'domain'
  and challenge.superseded_at is null and challenge.authorized_until>clock_timestamp() and app.has_entitlement(r.workspace_id,'connector.reconnect')
  and (challenge.verified_at is not null or challenge.expires_at>clock_timestamp())
  and exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=challenge.requested_by and role in('owner','security_admin'));
 if c.id is null then
  if not app.wf_finish_step(s.id,p_lease,'skipped',jsonb_build_object('reason','domain verification authorization unavailable')) then raise exception 'domain worker lease expired' using errcode='40001';end if;
  return jsonb_build_object('completed',true,'cancelled',true);
 end if;
 return jsonb_build_object('challenge_id',c.id,'record_name','_cybergents-challenge.'||c.domain,'token_hash',c.token_hash,'scope','dns_txt_read_only');
end $$;
create function public.complete_onboarding_domain_check(p_step uuid,p_lease uuid,p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;c app.onboarding_domain_challenges;v_context jsonb;first_verification boolean;
begin
 s:=app.wf_leased(p_step,p_lease,'verify');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id;
 perform workspace_id from public.tenant_onboarding where workspace_id=r.workspace_id for update;
 v_context:=public.onboarding_domain_execution_context(p_step,p_lease);
 if v_context->>'fenced'='true' or v_context->>'completed'='true' then return v_context;end if;
 s:=app.wf_leased(p_step,p_lease,'verify');select * into r from public.workflow_runs where id=s.run_id;
 select * into c from app.onboarding_domain_challenges where id=(v_context->>'challenge_id')::uuid for update;
 if c.token_hash is distinct from p_digest then raise exception 'DNS proof does not match the current challenge' using errcode='42501';end if;
 first_verification:=c.verified_at is null;
 update app.onboarding_domain_challenges set verified_at=coalesce(verified_at,clock_timestamp()),verified_until=least(clock_timestamp()+interval '1 day',authorized_until),proof_digest=p_digest where id=c.id;
 perform app.audit(r.workspace_id,'onboarding.domain_control_observed','workspace',r.workspace_id::text,'Server DNS TXT matched current approved challenge; legal identity remains unverified',
  jsonb_build_object('challenge_id',c.id,'domain',c.domain,'first_verification',first_verification,'authority','none'),true);
 update public.workflow_steps set status='scheduled',due_at=least(clock_timestamp()+interval '12 hours',c.authorized_until),attempts=0,lease=null,lease_until=null,
  output=jsonb_build_object('domain_control','verified','legal_identity','unverified'),last_error=null
 where id=s.id and lease=p_lease and lease_until>clock_timestamp();
 if not found then raise exception 'domain worker lease expired before checkpoint' using errcode='40001';end if;
 perform app.queue_onboarding(r.workspace_id);
 return jsonb_build_object('rescheduled',true,'domain_control','verified','legal_identity','unverified');
end $$;
revoke all on function public.onboarding_domain_execution_context(uuid,uuid),public.complete_onboarding_domain_check(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.onboarding_domain_execution_context(uuid,uuid),public.complete_onboarding_domain_check(uuid,uuid,text) to service_role;

-- Conformance is supplied by the shared connector verifier, never this UI or a
-- reported outcome. Late binding keeps migration ordering independent and closed.
create function app.onboarding_conformance(p_workspace uuid,p_connection uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if to_regprocedure('app.current_connector_conformance(uuid,uuid)') is null then return jsonb_build_object('qualified',false,'reason','conformance_verifier_unavailable');end if;
 execute 'select app.current_connector_conformance($1,$2)' into result using p_workspace,p_connection;
 return coalesce(result,jsonb_build_object('qualified',false));
end $$;

create function app.onboarding_facts(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.tenant_onboarding;policy public.policies;domain_proof app.onboarding_domain_challenges;
 app_entry jsonb;c public.connections;a public.agents;proof jsonb;apps jsonb:='[]';scope_apps jsonb:='[]';agent_facts jsonb;
 base text[]:='{}';protection text[]:='{}';admins jsonb;scope jsonb;facts jsonb;policy_hash text;activation public.onboarding_activations;
 current_agents boolean;has_source boolean;cred boolean;delegated boolean;assessed boolean;all_local boolean:=true;phase text;
begin
 select * into v from public.tenant_onboarding where workspace_id=p_workspace;
 select * into policy from public.policies where workspace_id=p_workspace and status='active';
 if v.profile='{}'::jsonb then base:=array_append(base,'organization_profile_required');end if;
 if v.profile->>'terms_accepted' is distinct from 'true' then base:=array_append(base,'service_terms_acknowledgment_required');end if;
 if not app.has_entitlement(p_workspace,'connector.reconnect') then base:=array_append(base,'optional_installation_service_unavailable');end if;
 select challenge.* into domain_proof from app.onboarding_domain_challenges challenge where challenge.workspace_id=p_workspace
  and challenge.domain=v.profile->>'domain' and challenge.superseded_at is null and challenge.verified_until>clock_timestamp() order by challenge.verified_at desc limit 1;
 if domain_proof.id is null then base:=array_append(base,'current_domain_control_proof_required');end if;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',member.user_id,'role',member.role,'email_confirmed',person.email_confirmed_at is not null,
   'mfa_enrolled',exists(select 1 from auth.mfa_factors factor where factor.user_id=member.user_id and factor.status='verified')) order by member.user_id,member.role),'[]'::jsonb)
 into admins from public.memberships member join auth.users person on person.id=member.user_id where member.workspace_id=p_workspace and member.role in('owner','security_admin');
 if not exists(select 1 from jsonb_array_elements(admins) owner,jsonb_array_elements(admins) security where owner->>'role'='owner' and security->>'role'='security_admin'
  and owner->>'user_id'<>security->>'user_id' and owner->>'email_confirmed'='true' and security->>'email_confirmed'='true' and owner->>'mfa_enrolled'='true' and security->>'mfa_enrolled'='true') then
  base:=array_append(base,'two_distinct_confirmed_administrators_with_mfa_required');end if;
 if policy.id is null then base:=array_append(base,'active_policy_required');end if;
 select encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('id',rule.id,'priority',rule.priority,'match',rule.match,'response',rule.response,
  'required_approvals',rule.required_approvals,'roles',rule.approver_roles,'escalation',rule.escalation) order by rule.priority,rule.id),'[]'::jsonb)::text,'UTF8')),'hex') into policy_hash from public.policy_rules rule where rule.policy_id=policy.id;
 if coalesce(jsonb_array_length(v.profile->'applications'),0)=0 then base:=array_append(base,'declared_application_inventory_required');end if;
 for app_entry in select * from jsonb_array_elements(coalesce(v.profile->'applications','[]')) order by value->>'connection_id' loop
  select * into c from public.connections where workspace_id=p_workspace and id=(app_entry->>'connection_id')::uuid;
  if c.id is null or c.status<>'active' or not c.can_discover then base:=array_append(base,'active_telemetry_connection_required:'||(app_entry->>'connection_id'));end if;
  proof:=app.onboarding_conformance(p_workspace,c.id);
  if proof->>'qualified' is distinct from 'true' or nullif(proof->>'valid_until','') is null or (proof->>'valid_until')::timestamptz<=clock_timestamp() then protection:=array_append(protection,'current_independent_conformance_required:'||(app_entry->>'connection_id'));end if;
  if proof->>'environment' is distinct from 'controlled_local' then all_local:=false;end if;
  if not coalesce(c.can_enforce,false) then protection:=array_append(protection,'mandatory_enforcement_configuration_required:'||(app_entry->>'connection_id'));end if;
  agent_facts:='[]';current_agents:=false;has_source:=false;
  for a in select * from public.agents where workspace_id=p_workspace and connection_id=c.id order by id loop
   current_agents:=true;
   select exists(select 1 from public.agent_credentials credential where credential.workspace_id=p_workspace and credential.agent_id=a.id and credential.revoked_at is null and credential.expires_at>clock_timestamp()
    and app.text_array(app_entry->'actions')<@credential.scope) into cred;
   select exists(select 1 from public.delegations delegation where delegation.workspace_id=p_workspace and delegation.agent_id=a.id and delegation.revoked_at is null and delegation.expires_at>clock_timestamp()
    and app.text_array(app_entry->'actions')<@delegation.actions and app.text_array(app_entry->'resources')<@delegation.resources) into delegated;
   assessed:=a.posture_assessed_revision=a.security_revision and a.posture_policy_version=policy.version and a.posture_valid_until>clock_timestamp();
   has_source:=has_source or app.observation_current(p_workspace,a.id);
   if not coalesce(assessed,false) then base:=array_append(base,'current_baseline_assessment_required:'||a.stable_id);end if;
   if a.status<>'active' or a.identity<>'verified' or not cred or not delegated or not coalesce(assessed,false)
    or a.posture_classification not in('low_observed_risk','moderate_risk') or not app.observation_current(p_workspace,a.id) then protection:=array_append(protection,'current_scoped_agent_authority_required:'||a.stable_id);end if;
   agent_facts:=agent_facts||jsonb_build_array(jsonb_build_object('id',a.id,'stable_id',a.stable_id,'runtime_binding',a.runtime_binding,'status',a.status,'identity',a.identity,
    'current_credential',cred,'current_delegation',delegated,'assessment_current',coalesce(assessed,false),'posture',a.posture_classification,'source_fresh',app.observation_current(p_workspace,a.id)));
  end loop;
  if not current_agents then base:=array_append(base,'discovery_inventory_required:'||c.name);end if;
  if not has_source then base:=array_append(base,'fresh_authenticated_telemetry_required:'||c.name);end if;
  apps:=apps||jsonb_build_array(jsonb_build_object('connection_id',c.id,'name',c.name,'classification',app_entry->'classification','declared_assets',app_entry->'assets','agents',agent_facts,'conformance',proof));
  scope_apps:=scope_apps||jsonb_build_array(jsonb_build_object('connection_id',c.id,'classification',app_entry->'classification','assets',app_entry->'assets','actions',app_entry->'actions','resources',app_entry->'resources',
   'binding_id',proof->'binding_id','manifest_digest',proof->'manifest_digest','routes_digest',proof->'routes_digest',
   'agent_bindings',(select coalesce(jsonb_agg(jsonb_build_object('id',item->'id','runtime_binding',item->'runtime_binding') order by item->>'id'),'[]') from jsonb_array_elements(agent_facts) item)));
 end loop;
 scope:=jsonb_build_object('profile_revision',v.revision,'domain',v.profile->'domain','policy_id',policy.id,'policy_version',policy.version,'policy_digest',policy_hash,'applications',scope_apps,'initial_audit',jsonb_build_object('requested',true,'redacted',true,'distribution','workspace_only'));
 facts:=jsonb_build_object('profile_revision',v.revision,'scope',scope,'scope_hash',encode(sha256(convert_to(scope::text,'UTF8')),'hex'),'domain_control',case when domain_proof.id is null then 'unverified' else 'verified' end,
  'domain_proof_id',domain_proof.id,'legal_organization_identity','unverified','administrators',admins,'applications',apps,'base_blockers',to_jsonb(base),'protection_blockers',to_jsonb(protection),
  'monitoring_ready',cardinality(base)=0,'protection_ready',cardinality(base)=0 and cardinality(protection)=0,'conformance_environment',case when all_local and jsonb_array_length(apps)>0 then 'controlled_local' else 'external_or_unverified' end,
  'recommendations',jsonb_build_array('Review least-privilege actions and resources for every declared application.','Require independent exact-proposal approval for consequential operations.','Keep discovery evidence, source freshness and enforcement conformance separate.'));
 select * into activation from public.onboarding_activations where workspace_id=p_workspace and valid_until>clock_timestamp() and summary->>'scope_hash'=facts->>'scope_hash' order by created_at desc limit 1;
 phase:=case when v.profile='{}' then 'profile_required' when cardinality(base)>0 then 'setup_blocked'
  when activation.id is null then 'activation_review_required'
  when activation.target='protection' and cardinality(protection)=0 then case when all_local then 'protection_verified_locally' else 'protection_conformance_observed' end
  when activation.target='monitoring' then 'monitoring_ready' else 'protection_blocked' end;
 return facts||jsonb_build_object('state',phase,'activation_id',activation.id,'activation_valid_until',activation.valid_until,'action_authority','always_requires_current_gateway_admission','hosted_verification','BLOCKED','t32_acceptance','UNACCEPTED');
end $$;
revoke all on function app.onboarding_conformance(uuid,uuid),app.onboarding_facts(uuid) from public,anon,authenticated,service_role;

create function public.onboarding_state(p_workspace uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare profile public.tenant_onboarding;
begin
 if not app.is_staff(p_workspace) then raise exception 'workspace staff access required' using errcode='42501';end if;
 select * into profile from public.tenant_onboarding where workspace_id=p_workspace;
 return jsonb_build_object('profile',to_jsonb(profile),'current',app.onboarding_facts(p_workspace),
  'proposals',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('votes',(select coalesce(jsonb_agg(jsonb_build_object('user_id',v.user_id,'slot',v.slot,'created_at',v.created_at) order by v.created_at),'[]') from public.onboarding_activation_votes v where v.proposal_id=p.id))) from (select * from public.onboarding_activation_proposals where workspace_id=p_workspace order by created_at desc limit 5) p),'[]'),
  'initial_audit',(select jsonb_build_object('activation_id',activation.id,'status',case when report.report_id is null then 'pending' else 'stored' end,'report_id',report.report_id) from public.onboarding_activations activation left join public.onboarding_initial_audits report on report.activation_id=activation.id where activation.workspace_id=p_workspace order by activation.created_at desc limit 1),
  'invitations',case when app.has_role(p_workspace,'{owner}') then coalesce((select jsonb_agg(jsonb_build_object('id',invitation.id,'email',invitation.email,'role',invitation.role,'expires_at',invitation.expires_at,'accepted_at',invitation.accepted_at,'revoked_at',invitation.revoked_at) order by invitation.created_at desc) from app.onboarding_invitations invitation where invitation.workspace_id=p_workspace),'[]') else '[]'::jsonb end,
  'limitations',jsonb_build_array('DNS control is not legal organization verification.','Service terms do not satisfy operation-specific consent.','Activation records grant no action authority or hosted/independent acceptance.'));
end $$;
create function public.request_onboarding_evaluation(p_workspace uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform app.require_role(p_workspace,'{owner,security_admin,integration_admin}');perform app.queue_onboarding(p_workspace);return jsonb_build_object('queued',true);end $$;
revoke all on function public.onboarding_state(uuid),public.request_onboarding_evaluation(uuid) from public,anon,service_role;
grant execute on function public.onboarding_state(uuid),public.request_onboarding_evaluation(uuid) to authenticated;

create function public.wf_evaluate_onboarding(p_step uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;v public.tenant_onboarding;facts jsonb;item record;
begin
 s:=app.wf_leased(p_step,p_lease,'evaluate');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='organization_onboarding';
 if r.id is null then raise exception 'onboarding workflow required' using errcode='42501';end if;
 select * into v from public.tenant_onboarding where workspace_id=r.workspace_id for update;
 for item in select proposal.id,proposal.binding_hash from public.onboarding_activation_proposals proposal
  where proposal.workspace_id=r.workspace_id and proposal.expires_at>clock_timestamp()
  and not exists(select 1 from public.onboarding_activations activation where activation.proposal_id=proposal.id)
  and (select count(*) from public.onboarding_activation_votes vote where vote.proposal_id=proposal.id)=2
  order by proposal.created_at desc limit 5 loop
  begin perform app.complete_onboarding_activation(r.workspace_id,item.id,item.binding_hash);
  exception when sqlstate 'P0001' or insufficient_privilege then
   if not exists(select 1 from public.events where workspace_id=r.workspace_id and type='onboarding.review_stale' and subject_id=item.id::text) then
    perform app.audit(r.workspace_id,'onboarding.review_stale','activation_proposal',item.id::text,'Reviewed setup evidence changed; new human review required',jsonb_build_object('proposal_id',item.id,'authority','none'));
   end if;
  end;
 end loop;
 facts:=app.onboarding_facts(r.workspace_id);
 if v.readiness is distinct from facts then
  perform app.audit(r.workspace_id,'onboarding.checkpoint','workspace',r.workspace_id::text,'Current setup evidence evaluated; protected action authority remains separate',facts,true);
 end if;
 update public.tenant_onboarding set state=facts->>'state',readiness=facts,evaluated_at=clock_timestamp() where workspace_id=r.workspace_id;
 if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('state',facts->>'state','profile_revision',v.revision,'authority','none')) then raise exception 'onboarding worker lease expired' using errcode='40001';end if;
 return jsonb_build_object('completed',true,'state',facts->>'state');
end $$;
revoke all on function public.wf_evaluate_onboarding(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_evaluate_onboarding(uuid,uuid) to service_role;

create function public.wf_sync_onboarding_sources(p_step uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;v public.tenant_onboarding;item jsonb;child uuid;queued jsonb:='[]';
begin
 s:=app.wf_leased(p_step,p_lease,'sync');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='organization_onboarding';
 if r.id is null then raise exception 'onboarding workflow required' using errcode='42501';end if;
 select * into v from public.tenant_onboarding where workspace_id=r.workspace_id;
 if to_regprocedure('app.queue_connector_sync(uuid,uuid)') is not null then
  for item in select * from jsonb_array_elements(coalesce(v.profile->'applications','[]')) loop
   execute 'select app.queue_connector_sync($1,$2)' into child using r.workspace_id,(item->>'connection_id')::uuid;
   if child is not null then
    update public.workflow_runs set parent_run_id=r.id,correlation_id=r.correlation_id,cause_kind='onboarding',cause_id=r.id::text
     where id=child and workspace_id=r.workspace_id and parent_run_id is null and id<>r.id;
    queued:=queued||jsonb_build_array(jsonb_build_object('connection_id',item->'connection_id','run_id',child));
   end if;
  end loop;
 end if;
 if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('configured_source_jobs',queued,'authority','existing scoped connector policy only')) then raise exception 'onboarding sync lease expired' using errcode='40001';end if;
 return jsonb_build_object('completed',true,'configured_source_jobs',queued);
end $$;
revoke all on function public.wf_sync_onboarding_sources(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_sync_onboarding_sources(uuid,uuid) to service_role;

create function app.onboarding_source_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.type in('agent.discovery','connection.checked','admin.connection.saved','admin.connection.status','admin.policy.published','admin.credential.revoked','admin.delegation.revoked','onboarding.activation_requested')
  or (new.type='workflow.completed' and new.payload->>'definition' in('security_assessment','connector_sync')) then
  perform app.queue_onboarding(new.workspace_id);
 end if;
 return new;
end $$;
revoke all on function app.onboarding_source_event() from public,anon,authenticated,service_role;
create trigger onboarding_attributable_event after insert on public.events for each row execute function app.onboarding_source_event();

create function public.propose_onboarding_activation(p_workspace uuid,p_target text) returns jsonb language plpgsql security definer set search_path='' as $$
declare facts jsonb;proposal public.onboarding_activation_proposals;digest text;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 if p_target not in('monitoring','protection') or p_target is null then raise exception 'activation target required' using errcode='22023';end if;
 perform workspace_id from public.tenant_onboarding where workspace_id=p_workspace for update;
 facts:=app.onboarding_facts(p_workspace);
 if facts->>'monitoring_ready' is distinct from 'true' or (p_target='protection' and facts->>'protection_ready' is distinct from 'true') then raise exception 'current setup or independent conformance prerequisites are incomplete' using errcode='P0001';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('target',p_target,'facts',facts-'state'-'activation_id'-'activation_valid_until')::text,'UTF8')),'hex');
 insert into public.onboarding_activation_proposals(workspace_id,target,binding_hash,facts,created_by,expires_at) values(p_workspace,p_target,digest,facts,auth.uid(),clock_timestamp()+interval '15 minutes') returning * into proposal;
 perform app.audit(p_workspace,'onboarding.activation_requested','workspace',p_workspace::text,'Exact setup activation proposal requires two independent fresh-MFA reviews',jsonb_build_object('proposal_id',proposal.id,'target',p_target,'binding_hash',digest,'authority','none'),true);
 return to_jsonb(proposal);
end $$;
create function public.approve_onboarding_activation(p_workspace uuid,p_proposal uuid,p_binding text,p_slot text) returns jsonb language plpgsql security definer set search_path='' as $$
declare proposal public.onboarding_activation_proposals;facts jsonb;digest text;mfa timestamptz;
begin
 if p_slot not in('owner','security_admin') or p_slot is null then raise exception 'independent administrator review slot required' using errcode='22023';end if;
 perform app.require_role(p_workspace,array[p_slot]::public.workspace_role[]);
 if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 perform workspace_id from public.tenant_onboarding where workspace_id=p_workspace for update;
 select * into proposal from public.onboarding_activation_proposals where id=p_proposal and workspace_id=p_workspace;
 if proposal.id is null then raise exception 'activation proposal not found' using errcode='P0002';end if;
 if proposal.expires_at<=clock_timestamp() or proposal.binding_hash is distinct from p_binding then raise exception 'activation proposal expired or changed' using errcode='P0001';end if;
 facts:=app.onboarding_facts(p_workspace);
 digest:=encode(sha256(convert_to(jsonb_build_object('target',proposal.target,'facts',facts-'state'-'activation_id'-'activation_valid_until')::text,'UTF8')),'hex');
 if digest is distinct from proposal.binding_hash or facts->>'monitoring_ready' is distinct from 'true' or (proposal.target='protection' and facts->>'protection_ready' is distinct from 'true') then raise exception 'setup authority or evidence changed; new activation review required' using errcode='P0001';end if;
 select max(to_timestamp((entry->>'timestamp')::bigint)) into mfa from jsonb_array_elements(auth.jwt()->'amr') entry where entry->>'method' in('totp','phone','webauthn');
 insert into public.onboarding_activation_votes(workspace_id,proposal_id,user_id,slot,binding_hash,mfa_at) values(p_workspace,proposal.id,auth.uid(),p_slot,p_binding,mfa);
 perform app.audit(p_workspace,'onboarding.activation_review','workspace',p_workspace::text,'Independent exact-proposal setup review recorded',jsonb_build_object('proposal_id',proposal.id,'slot',p_slot,'binding_hash',p_binding),true);
 perform app.queue_onboarding(p_workspace);
 return jsonb_build_object('proposal_id',proposal.id,'approvals',(select count(*) from public.onboarding_activation_votes where proposal_id=proposal.id));
end $$;
create function app.complete_onboarding_activation(p_workspace uuid,p_proposal uuid,p_binding text) returns jsonb language plpgsql security definer set search_path='' as $$
declare proposal public.onboarding_activation_proposals;facts jsonb;digest text;activation public.onboarding_activations;
begin
 perform workspace_id from public.tenant_onboarding where workspace_id=p_workspace for update;
 select * into proposal from public.onboarding_activation_proposals where id=p_proposal and workspace_id=p_workspace;
 if proposal.id is null then raise exception 'activation proposal not found' using errcode='P0002';end if;
 select * into activation from public.onboarding_activations where proposal_id=proposal.id;
 if activation.id is not null then
  if p_binding is distinct from activation.reviewed_binding_hash then raise exception 'activation replay binding mismatch' using errcode='P0001';end if;
  return to_jsonb(activation)||jsonb_build_object('replay',true);end if;
 facts:=app.onboarding_facts(p_workspace);
 digest:=encode(sha256(convert_to(jsonb_build_object('target',proposal.target,'facts',facts-'state'-'activation_id'-'activation_valid_until')::text,'UTF8')),'hex');
 if proposal.expires_at<=clock_timestamp() or p_binding is distinct from proposal.binding_hash or digest is distinct from proposal.binding_hash
  or facts->>'monitoring_ready' is distinct from 'true' or (proposal.target='protection' and facts->>'protection_ready' is distinct from 'true') then raise exception 'current exact activation evidence or authority unavailable' using errcode='P0001';end if;
 if (select count(distinct vote.user_id) from public.onboarding_activation_votes vote where vote.proposal_id=proposal.id and vote.binding_hash=p_binding
   and vote.mfa_at>clock_timestamp()-interval '10 minutes' and exists(select 1 from public.memberships member where member.workspace_id=p_workspace and member.user_id=vote.user_id and member.role=vote.slot::public.workspace_role))<>2 then
  raise exception 'two current independent fresh-MFA administrator reviews required' using errcode='42501';end if;
 insert into public.onboarding_activations(workspace_id,proposal_id,target,environment,reviewed_binding_hash,summary)
 values(p_workspace,proposal.id,proposal.target,case when proposal.target='protection' then facts->>'conformance_environment' else 'monitor_only' end,p_binding,
  jsonb_build_object('scope_hash',facts->>'scope_hash','policy',facts->'scope','applications',facts->'applications','authority','none','t32_acceptance','UNACCEPTED','hosted','BLOCKED','audit_requested',true,'audit_redacted',true,'audit_distribution','workspace_only','audit_authorized_until',least(proposal.expires_at,(select min(vote.mfa_at)+interval '10 minutes' from public.onboarding_activation_votes vote where vote.proposal_id=proposal.id)))) returning * into activation;
 perform app.wf_start(p_workspace,'onboarding_audit','onboarding_activation',activation.id,'Initial setup audit',jsonb_build_object('activation_id',activation.id,'report_id',gen_random_uuid(),'proposal_hash',proposal.binding_hash,'authorized_by',proposal.created_by),jsonb_build_array(jsonb_build_object('key','generate','due_at',clock_timestamp())));
 perform app.audit(p_workspace,'onboarding.activation_recorded','workspace',p_workspace::text,'Reviewed setup activation recorded; current action admission and release gates remain separate',to_jsonb(activation),true);
 perform app.queue_onboarding(p_workspace);
 return to_jsonb(activation)||jsonb_build_object('replay',false);
end $$;

-- Compatibility endpoint for a reviewed retry; ordinary completion is performed
-- by the durable onboarding worker after the independent votes arrive.
create function public.complete_onboarding_activation(p_workspace uuid,p_proposal uuid,p_binding text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 return app.complete_onboarding_activation(p_workspace,p_proposal,p_binding);
end $$;
revoke all on function app.complete_onboarding_activation(uuid,uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.propose_onboarding_activation(uuid,text),public.approve_onboarding_activation(uuid,uuid,text,text),public.complete_onboarding_activation(uuid,uuid,text) from public,anon,service_role;
grant execute on function public.propose_onboarding_activation(uuid,text),public.approve_onboarding_activation(uuid,uuid,text,text),public.complete_onboarding_activation(uuid,uuid,text) to authenticated;

create table public.onboarding_initial_audits(
 activation_id uuid primary key,
 workspace_id uuid not null references public.workspaces,report_id uuid not null unique,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,activation_id) references public.onboarding_activations(workspace_id,id),
 foreign key(workspace_id,report_id) references public.audit_reports(workspace_id,id)
);
alter table public.onboarding_initial_audits enable row level security;
create policy initial_audit_staff_read on public.onboarding_initial_audits for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.onboarding_initial_audits from public,anon,authenticated,service_role;
grant select on public.onboarding_initial_audits to authenticated;
create trigger onboarding_initial_audit_immutable before update or delete on public.onboarding_initial_audits for each row execute function app.append_only();

create function public.onboarding_audit_context(p_step uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;a public.onboarding_activations;p public.onboarding_activation_proposals;workspace public.workspaces;until_at timestamptz;
begin
 s:=app.wf_leased(p_step,p_lease,'generate');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and workspace_id=s.workspace_id and definition_key='onboarding_audit';
 select activation.* into a from public.onboarding_activations activation where activation.id=(r.context->>'activation_id')::uuid and activation.workspace_id=r.workspace_id;
 select * into p from public.onboarding_activation_proposals where id=a.proposal_id and workspace_id=a.workspace_id;
 until_at:=(a.summary->>'audit_authorized_until')::timestamptz;
 if r.id is null or a.id is null or p.id is null or a.summary->>'audit_requested' is distinct from 'true' or a.summary->>'audit_redacted' is distinct from 'true'
  or a.summary->>'audit_distribution' is distinct from 'workspace_only' or until_at is null or until_at<=clock_timestamp()
  or r.context->>'proposal_hash' is distinct from p.binding_hash or r.context->>'authorized_by' is distinct from p.created_by::text
  or a.summary->>'scope_hash' is distinct from (app.onboarding_facts(r.workspace_id)->>'scope_hash')
  or not exists(select 1 from public.memberships member join auth.users person on person.id=member.user_id
    where member.workspace_id=r.workspace_id and member.user_id=p.created_by and member.role in('owner','security_admin') and person.email_confirmed_at is not null
      and exists(select 1 from auth.mfa_factors factor where factor.user_id=member.user_id and factor.status='verified'))
  or (select count(distinct vote.user_id) from public.onboarding_activation_votes vote where vote.proposal_id=p.id and vote.binding_hash=p.binding_hash
    and vote.mfa_at>clock_timestamp()-interval '10 minutes' and vote.mfa_at<=clock_timestamp()
    and exists(select 1 from public.memberships member join auth.users person on person.id=member.user_id
      where member.workspace_id=r.workspace_id and member.user_id=vote.user_id and member.role=vote.slot::public.workspace_role and person.email_confirmed_at is not null
        and exists(select 1 from auth.mfa_factors factor where factor.user_id=member.user_id and factor.status='verified')))<>2 then
  raise exception 'current one-time redacted initial-audit authorization unavailable' using errcode='42501';end if;
 select * into workspace from public.workspaces where id=r.workspace_id;
 return jsonb_build_object('activation_id',a.id,'report_id',(r.context->>'report_id')::uuid,'workspace',jsonb_build_object('id',workspace.id,'name',workspace.name),
  'authorized_by',p.created_by,'proposal_hash',p.binding_hash,'authorized_until',until_at,
  'already_stored',exists(select 1 from public.audit_reports where id=(r.context->>'report_id')::uuid and workspace_id=r.workspace_id and redacted and provenance='server_generated_v1' and payload->'origin'->>'kind'='onboarding_activation' and payload->'origin'->>'activation_id'=a.id::text and payload->'origin'->>'proposal_hash'=p.binding_hash));
end $$;
create function public.complete_onboarding_audit(p_step uuid,p_lease uuid,p_report uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare context jsonb;s public.workflow_steps;report public.audit_reports;
begin
 context:=public.onboarding_audit_context(p_step,p_lease);if context->>'fenced'='true' then return context;end if;
 s:=app.wf_leased(p_step,p_lease,'generate');
 select * into report from public.audit_reports where id=p_report and workspace_id=s.workspace_id and redacted and provenance='server_generated_v1';
 if report.id is null or context->>'report_id' is distinct from p_report::text or report.payload->'origin'->>'kind' is distinct from 'onboarding_activation'
  or report.payload->'origin'->>'activation_id' is distinct from context->>'activation_id'
  or report.payload->'origin'->>'proposal_hash' is distinct from context->>'proposal_hash' then
  raise exception 'matching stored redacted signed initial audit required' using errcode='42501';end if;
 insert into public.onboarding_initial_audits(activation_id,workspace_id,report_id) values((context->>'activation_id')::uuid,s.workspace_id,p_report) on conflict do nothing;
 if not exists(select 1 from public.onboarding_initial_audits where activation_id=(context->>'activation_id')::uuid and workspace_id=s.workspace_id and report_id=p_report) then raise exception 'conflicting initial audit linkage' using errcode='P0001';end if;
 if not app.wf_finish_step(s.id,p_lease,'done',jsonb_build_object('report_id',p_report,'activation_id',context->'activation_id','redacted',true,'distribution','workspace_only')) then raise exception 'initial audit lease expired before atomic completion' using errcode='40001';end if;
 perform app.audit(s.workspace_id,'onboarding.initial_audit_stored','audit_report',p_report::text,'Approved redacted initial audit stored and linked; not shared',jsonb_build_object('activation_id',context->'activation_id','report_id',p_report),true);
 return jsonb_build_object('completed',true,'report_id',p_report);
end $$;
revoke all on function public.onboarding_audit_context(uuid,uuid),public.complete_onboarding_audit(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.onboarding_audit_context(uuid,uuid),public.complete_onboarding_audit(uuid,uuid,uuid) to service_role;

-- Recheck the finite delegated scope after collection, in the storage transaction.
-- A slow collector must not store an export after its approval window or lease.
create function public.store_onboarding_audit_report(p_step uuid,p_lease uuid,p_payload jsonb,p_payload_hash text,
 p_signature text,p_kid text,p_expires_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare context jsonb;report public.audit_reports;actor_ids uuid[];
begin
 context:=public.onboarding_audit_context(p_step,p_lease);
 if context->>'fenced'='true' then raise exception 'current onboarding audit lease required' using errcode='42501';end if;
 select array_agg(distinct actor) into actor_ids from (
  select (context->>'authorized_by')::uuid actor union all
  select vote.user_id from public.onboarding_activation_votes vote join public.onboarding_activations activation on activation.proposal_id=vote.proposal_id
   where activation.id=(context->>'activation_id')::uuid and activation.workspace_id=(context->'workspace'->>'id')::uuid
 ) identities;
 -- Serialize current role, confirmed-email and enrolled-MFA revocation with storage.
 perform user_id from public.memberships where workspace_id=(context->'workspace'->>'id')::uuid and user_id=any(actor_ids) for share;
 perform id from auth.users where id=any(actor_ids) for share;
 perform id from auth.mfa_factors where user_id=any(actor_ids) and status='verified' for share;
 context:=public.onboarding_audit_context(p_step,p_lease);
 if p_payload->>'redacted' is distinct from 'true' or p_payload->'origin'->>'kind' is distinct from 'onboarding_activation'
  or p_payload->'origin'->>'activation_id' is distinct from context->>'activation_id'
  or p_payload->'origin'->>'proposal_hash' is distinct from context->>'proposal_hash' then
  raise exception 'exact redacted workspace-only initial-audit origin required' using errcode='42501';end if;
 select * into report from public.audit_reports where id=(context->>'report_id')::uuid;
 if report.id is not null then
  if report.workspace_id is distinct from (context->'workspace'->>'id')::uuid or not report.redacted or report.provenance is distinct from 'server_generated_v1'
   or report.payload is distinct from p_payload or report.payload_hash is distinct from p_payload_hash or report.signature is distinct from p_signature
   or report.kid is distinct from p_kid or report.expires_at is distinct from p_expires_at then raise exception 'conflicting onboarding audit replay' using errcode='23505';end if;
 else
  perform public.store_generated_audit_report((context->'workspace'->>'id')::uuid,(context->>'authorized_by')::uuid,(context->>'report_id')::uuid,true,
   p_payload,p_payload_hash,p_signature,p_kid,p_expires_at);
 end if;
 if (context->>'authorized_until')::timestamptz<=clock_timestamp() or (app.wf_leased(p_step,p_lease,'generate')).id is null then
  raise exception 'initial audit authority or lease expired before storage checkpoint' using errcode='40001';end if;
 return (context->>'report_id')::uuid;
end $$;
revoke all on function public.store_onboarding_audit_report(uuid,uuid,jsonb,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.store_onboarding_audit_report(uuid,uuid,jsonb,text,text,text,timestamptz) to service_role;

create table app.organization_registrations(
 user_id uuid not null references auth.users,registration_key uuid not null,
 workspace_id uuid not null references public.workspaces,slug text not null,name text not null,
 created_at timestamptz not null default clock_timestamp(),primary key(user_id,registration_key)
);
alter table app.organization_registrations enable row level security;
revoke all on app.organization_registrations from public,anon,authenticated,service_role;
create function public.register_organization_workspace(p_registration_key uuid,p_slug text,p_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare prior app.organization_registrations;workspace uuid;actor uuid:=auth.uid();
begin
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then raise exception 'confirmed authenticated email required for registration' using errcode='28000';end if;
 if p_registration_key is null or coalesce(p_slug,'')!~'^[a-z0-9][a-z0-9-]{1,40}$' or length(btrim(coalesce(p_name,''))) not between 1 and 120 then raise exception 'bounded workspace name, address and registration key required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('organization-registration:'||actor::text||':'||p_registration_key::text,0));
 select * into prior from app.organization_registrations where user_id=actor and registration_key=p_registration_key;
 if prior.workspace_id is not null then
  if prior.slug<>p_slug or prior.name<>btrim(p_name) then raise exception 'registration key reused with different setup' using errcode='P0001';end if;
  if not exists(select 1 from public.memberships where workspace_id=prior.workspace_id and user_id=actor and role='owner') then raise exception 'registration ownership unavailable' using errcode='42501';end if;
  return jsonb_build_object('workspace_id',prior.workspace_id,'slug',prior.slug,'replay',true);
 end if;
 workspace:=public.create_workspace(p_slug,btrim(p_name));
 update public.tenant_onboarding set enabled=true where workspace_id=workspace;
 perform app.queue_onboarding(workspace);
 insert into app.organization_registrations(user_id,registration_key,workspace_id,slug,name) values(actor,p_registration_key,workspace,p_slug,btrim(p_name));
 return jsonb_build_object('workspace_id',workspace,'slug',p_slug,'replay',false);
end $$;
revoke all on function public.register_organization_workspace(uuid,text,text) from public,anon,service_role;
grant execute on function public.register_organization_workspace(uuid,text,text) to authenticated;

create table app.onboarding_invitations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 email text not null,role public.workspace_role not null,token_hash text not null unique,
 invited_by uuid not null references auth.users,expires_at timestamptz not null,
 accepted_by uuid references auth.users,accepted_at timestamptz,revoked_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),check(role in('security_admin','approver','integration_admin','auditor'))
);
alter table app.onboarding_invitations enable row level security;
revoke all on app.onboarding_invitations from public,anon,authenticated,service_role;
create function public.invite_onboarding_administrator(p_workspace uuid,p_email text,p_role public.workspace_role) returns jsonb language plpgsql security definer set search_path='' as $$
declare nonce text;invitation app.onboarding_invitations;
begin
 perform app.require_role(p_workspace,'{owner}');if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 p_email:=lower(btrim(p_email));
 if p_email is null or length(p_email)>254 or p_email!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_role not in('security_admin','approver','integration_admin','auditor') or p_role is null then raise exception 'valid recipient and bounded administrator role required' using errcode='22023';end if;
 if exists(select 1 from auth.users where id=auth.uid() and lower(email)=p_email) then raise exception 'invite a different person for independent review' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('onboarding-invite-quota:'||p_workspace::text,0));
 if (select count(*) from app.onboarding_invitations where workspace_id=p_workspace and accepted_at is null and revoked_at is null and expires_at>clock_timestamp())>=20 then raise exception 'pending invitation limit reached' using errcode='P0001';end if;
 nonce:=encode(sha256(convert_to(gen_random_uuid()::text||gen_random_uuid()::text,'UTF8')),'hex');
 insert into app.onboarding_invitations(workspace_id,email,role,token_hash,invited_by,expires_at) values(p_workspace,p_email,p_role,encode(sha256(convert_to(nonce,'UTF8')),'hex'),auth.uid(),clock_timestamp()+interval '3 days') returning * into invitation;
 perform app.audit(p_workspace,'onboarding.administrator_invited','invitation',invitation.id::text,'Owner issued a one-use email-bound role invitation; no email was sent',jsonb_build_object('invitation_id',invitation.id,'role',p_role,'expires_at',invitation.expires_at));
 return jsonb_build_object('id',invitation.id,'email',p_email,'role',p_role,'expires_at',invitation.expires_at,'invitation_token',nonce,'delivery','owner shares one-time link; no email sent');
end $$;
create function public.accept_onboarding_invitation(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare invitation app.onboarding_invitations;person auth.users;slug text;
begin
 select * into person from auth.users where id=auth.uid();
 if person.id is null or person.email_confirmed_at is null then raise exception 'confirmed authenticated recipient required' using errcode='28000';end if;
 if coalesce(p_token,'')!~'^[a-f0-9]{64}$' then raise exception 'invitation unavailable' using errcode='P0002';end if;
 select * into invitation from app.onboarding_invitations where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if invitation.id is null or invitation.revoked_at is not null or invitation.expires_at<=clock_timestamp() or lower(person.email) is distinct from invitation.email
  or not exists(select 1 from public.memberships where workspace_id=invitation.workspace_id and user_id=invitation.invited_by and role='owner') then raise exception 'invitation unavailable for this confirmed account' using errcode='42501';end if;
 select workspace.slug into slug from public.workspaces workspace where id=invitation.workspace_id;
 if invitation.accepted_at is not null then
  if invitation.accepted_by is distinct from person.id then raise exception 'invitation already consumed' using errcode='42501';end if;
  if not exists(select 1 from public.memberships where workspace_id=invitation.workspace_id and user_id=person.id and role=invitation.role) then raise exception 'accepted invitation cannot restore removed authority' using errcode='42501';end if;
  return jsonb_build_object('workspace_id',invitation.workspace_id,'slug',slug,'role',invitation.role,'replay',true);
 end if;
 insert into public.memberships(workspace_id,user_id,role) values(invitation.workspace_id,person.id,invitation.role) on conflict do nothing;
 update app.onboarding_invitations set accepted_by=person.id,accepted_at=clock_timestamp() where id=invitation.id;
 perform app.audit(invitation.workspace_id,'onboarding.administrator_joined','invitation',invitation.id::text,'Confirmed recipient accepted the exact one-use role invitation',jsonb_build_object('invitation_id',invitation.id,'user_id',person.id,'role',invitation.role),true);
 perform app.queue_onboarding(invitation.workspace_id);
 return jsonb_build_object('workspace_id',invitation.workspace_id,'slug',slug,'role',invitation.role,'replay',false);
end $$;
create function public.revoke_onboarding_invitation(p_workspace uuid,p_invitation uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform app.require_role(p_workspace,'{owner}');if not app.mfa_fresh(600) then raise exception 'fresh multifactor authentication required' using errcode='42501';end if;
 update app.onboarding_invitations set revoked_at=coalesce(revoked_at,clock_timestamp()) where id=p_invitation and workspace_id=p_workspace and accepted_at is null;
 if not found then raise exception 'pending invitation not found; membership removal is a separate reviewed operation' using errcode='P0002';end if;
 perform app.audit(p_workspace,'onboarding.invitation_revoked','invitation',p_invitation::text,'Pending role invitation revoked',jsonb_build_object('invitation_id',p_invitation));
 return jsonb_build_object('revoked',true);
end $$;
revoke all on function public.invite_onboarding_administrator(uuid,text,public.workspace_role),public.accept_onboarding_invitation(text),public.revoke_onboarding_invitation(uuid,uuid) from public,anon,service_role;
grant execute on function public.invite_onboarding_administrator(uuid,text,public.workspace_role),public.accept_onboarding_invitation(text),public.revoke_onboarding_invitation(uuid,uuid) to authenticated;

-- B25: service workers receive only an exact approved redacted aggregate, never
-- SELECT permission on tenant source tables. This fixed source map mirrors the
-- 55 caller-RLS sources in lib/audit/package.ts; no caller supplies a relation.
create function public.collect_onboarding_audit(p_step uuid,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare context jsonb;started timestamptz:=clock_timestamp();workspace uuid;idx integer;total bigint;counts jsonb;labels jsonb;
 source_names constant text[]:=array['agents','organizations','organizationalEvidence','credentials','delegations','handshakes','assessments','decisions','approvals','approvalDelegations','approvalWithdrawals','emergencyAuthorizations','deployments','assignments','assignmentRevisions','assignmentAuthorizations','assignmentRuns','assignmentBudgets','outcomeVerifiers','noEffectAttestations','consentPolicies','consentSubjects','consentRecords','specialists','specialistAnalyses','findings','incidents','workflows','onboarding','activationProposals','activationReviews','activations','initialAudits','connectorInstallations','connectorObservations','connectorCandidates','connectorConformance','workforceResponsibilities','workforceTasks','workforceControls','workforceHealth','workforceFeedback','workforceProposals','recoveryProposals','recoveryReviews','serviceSubscription','serviceUsage','billingReceipts','invoices','supportCases','supportHistory','customerMessages','customerSuccessControls','coverage','evidence'];
 source_tables constant text[]:=array['agents','organizations','organization_evidence','agent_credentials','delegations','external_handshakes','security_assessments','action_requests','approval_votes','approval_authority_delegations','approval_withdrawals','emergency_authorizations','governed_deployments','governance_assignments','assignment_revisions','assignment_authorizations','assignment_runs','assignment_budget_ledger','independent_outcome_verifiers','independent_no_effect_attestations','consent_applicability_policies','consent_subjects','scoped_consent_records','security_specialists','specialist_analyses','security_findings','incidents','workflow_runs','tenant_onboarding','onboarding_activation_proposals','onboarding_activation_votes','onboarding_activations','onboarding_initial_audits','connector_installations','connector_sync_receipts','connector_candidates','connector_conformance_receipts','workforce_responsibilities','workforce_tasks','workforce_controls','workforce_health','workforce_feedback','workforce_policy_proposals','agent_recovery_proposals','agent_recovery_votes','tenant_subscriptions','service_usage','commercial_billing_receipts','customer_invoice_history','customer_support_cases','customer_support_history','customer_service_messages','customer_success_controls','connections','evidence'];
 coverage jsonb:='{}';distributions jsonb:='{}';controls jsonb;field text;
begin
 context:=public.onboarding_audit_context(p_step,p_lease);
 if context->>'fenced'='true' then raise exception 'current onboarding audit lease required' using errcode='42501';end if;
 workspace:=(context->'workspace'->>'id')::uuid;
 for idx in 1..cardinality(source_names) loop
  if to_regclass('public.'||source_tables[idx]) is null then raise exception 'approved audit source unavailable: %',source_names[idx] using errcode='58000';end if;
  execute format('select count(*) from public.%I where workspace_id=$1',source_tables[idx]) into total using workspace;
  coverage:=coverage||jsonb_build_object(source_names[idx],jsonb_build_object('exported',least(total,1000),'total',total,'truncated',total>1000));
  field:=case source_names[idx] when 'decisions' then 'outcome' when 'findings' then 'severity' when 'incidents' then 'severity' when 'agents' then 'posture' else null end;
  if field is not null then
   execute format('select coalesce(jsonb_object_agg(label,n),''{}''::jsonb) from (select case when raw=any(array[''allowed'',''blocked'',''review_required'',''normal'',''elevated'',''dormant'',''insufficient_evidence'',''low'',''medium'',''high'',''critical'']) then raw else ''unclassified'' end label,count(*) n from (select %I::text raw from public.%I where workspace_id=$1 limit 1000) observed group by label) counted',field,source_tables[idx]) into labels using workspace;
   distributions:=distributions||jsonb_build_object(source_names[idx],labels);
  end if;
 end loop;
 select coalesce(jsonb_agg(to_jsonb(control) order by control.key),'[]') into controls from public.audit_control_catalogue control;
 -- Recheck finite current authority after every bounded aggregate has finished.
 context:=public.onboarding_audit_context(p_step,p_lease);
 if context->>'fenced'='true' then raise exception 'initial audit lease expired before collection checkpoint' using errcode='40001';end if;
 return jsonb_build_object('type','cybergents.accountability-audit','version',1,'generatedAt',clock_timestamp(),'redacted',true,
  'collectionWindow',jsonb_build_object('startedAt',started,'completedAt',clock_timestamp(),'transactionallyConsistent',false),
  'coverage',coverage,'distributions',distributions,'controls',controls,
  'origin',jsonb_build_object('kind','onboarding_activation','activation_id',context->'activation_id','proposal_hash',context->'proposal_hash'),
  'limitations',jsonb_build_array(
   'A signed snapshot authenticates this exported package. It does not prove unsupported source assertions, legal compliance, negligence or liability.',
   'The application signing key is outside the database. A privileged database operator can rewrite pre-export history; independent historical anchoring is not configured.',
   'Reported outcomes remain source assertions unless independently reconciled to the business system of record. Missing evidence and unknown outcomes are visibility limitations.',
   'Retention and legal holds are recorded. Automatic deletion of append-only forensic source records is disabled pending an approved archive and purge process.',
   'Collection uses separate authorized source reads over the stated collection window, not a transactionally consistent database snapshot. Concurrent changes can require a later reconstruction.',
   'This workspace-only redacted report exports aggregate distributions over at most 1000 observations per source, coverage counts and the public control catalogue. It excludes private identifiers, principals, destinations, approval identities, payloads and free-text source evidence; it cannot reconstruct private events.'));
end $$;
revoke all on function public.collect_onboarding_audit(uuid,uuid) from public,anon,authenticated;
grant execute on function public.collect_onboarding_audit(uuid,uuid) to service_role;
