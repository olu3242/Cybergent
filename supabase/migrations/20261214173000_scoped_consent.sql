-- R03: explicit applicability, purpose/data/recipient scope, subject authority and withdrawal.
-- The software records an accountable owner's basis; it does not determine legal applicability.
create table public.consent_applicability_policies(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 action text not null,resource text not null,destination_scope text not null check(destination_scope in ('local','exact','any')),destination text,
 applicability text not null check(applicability in ('required','inapplicable')),basis text not null,accountable_owner uuid not null references auth.users,
 purposes text[] not null default '{}',data_scope text[] not null default '{}',enabled boolean not null default true,
 revision int not null default 1,reviewed_by uuid not null references auth.users,reviewed_at timestamptz not null default clock_timestamp(),
 check((destination_scope='exact')=(destination is not null)),unique(workspace_id,id)
);
create table public.consent_subjects(
 workspace_id uuid not null references public.workspaces,subject_ref text not null,subject_user uuid not null references auth.users,
 identity_evidence bigint not null references public.evidence,registered_by uuid not null references auth.users,
 registered_at timestamptz not null default clock_timestamp(),revoked_at timestamptz,primary key(workspace_id,subject_ref)
);
create table public.scoped_consent_records(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,policy_id uuid not null,policy_revision int not null,
 subject_ref text not null,destination text,purpose text not null,data_scope text[] not null,decision text not null check(decision in ('grant','decline')),
 decided_by uuid not null references auth.users,representative_evidence uuid references public.organization_evidence,
 mfa_verified_at timestamptz not null,expires_at timestamptz not null,revoked_at timestamptz,revoked_by uuid references auth.users,
 idempotency_key text not null,payload_hash text not null,decided_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,policy_id) references public.consent_applicability_policies(workspace_id,id),
 foreign key(workspace_id,subject_ref) references public.consent_subjects(workspace_id,subject_ref),unique(workspace_id,decided_by,idempotency_key)
);
create index scoped_consent_lookup on public.scoped_consent_records(workspace_id,policy_id,subject_ref,purpose,destination,expires_at) where decision='grant' and revoked_at is null;
alter table public.action_requests add column consent_policy_versions jsonb not null default '{}',add column consent_receipt_ids uuid[] not null default '{}';
alter table public.consent_applicability_policies enable row level security;
alter table public.consent_subjects enable row level security;
alter table public.scoped_consent_records enable row level security;
create policy consent_subject_read on public.consent_subjects for select to authenticated using(app.is_staff(workspace_id) or subject_user=auth.uid());
create policy consent_policy_read on public.consent_applicability_policies for select to authenticated using(app.is_staff(workspace_id) or exists(select 1 from public.consent_subjects s where s.workspace_id=consent_applicability_policies.workspace_id and s.subject_user=auth.uid()));
create policy consent_record_read on public.scoped_consent_records for select to authenticated using(app.is_staff(workspace_id) or decided_by=auth.uid() or exists(select 1 from public.consent_subjects s where s.workspace_id=scoped_consent_records.workspace_id and s.subject_ref=scoped_consent_records.subject_ref and s.subject_user=auth.uid()));
revoke all on public.consent_applicability_policies,public.consent_subjects,public.scoped_consent_records from public,anon,authenticated;
grant select on public.consent_applicability_policies,public.consent_subjects,public.scoped_consent_records to authenticated;
grant select on public.consent_applicability_policies,public.consent_subjects,public.scoped_consent_records to service_role;

create function public.configure_consent_applicability(p_workspace uuid,p_id uuid,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.consent_applicability_policies;purposes text[]:=coalesce(app.text_array(p->'purposes'),'{}');scope text[]:=coalesce(app.text_array(p->'data_scope'),'{}');
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 if p->>'action'!~'^[a-z0-9_]+(\.[a-z0-9_]+)+$' or p->>'resource'!~'^[a-z0-9_-]+$'
  or p->>'destination_scope' not in ('local','exact','any') or p->>'applicability' not in ('required','inapplicable')
  or length(btrim(coalesce(p->>'basis',''))) not between 20 and 2000
  or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=(p->>'accountable_owner')::uuid)
  or (p->>'applicability'='required' and (cardinality(purposes) not between 1 and 50 or cardinality(scope) not between 1 and 50))
  or exists(select 1 from unnest(purposes||scope) value where length(btrim(value)) not between 1 and 200) then raise exception 'explicit reviewed applicability, accountable owner and bounded purpose/data scope required' using errcode='22023';end if;
 if p_id is not null then
  select * into v from public.consent_applicability_policies where id=p_id and workspace_id=p_workspace for update;
  if v.id is null then raise exception 'consent policy not found' using errcode='P0002';end if;
 end if;
 insert into public.consent_applicability_policies(id,workspace_id,action,resource,destination_scope,destination,applicability,basis,accountable_owner,purposes,data_scope,enabled,reviewed_by)
 values(coalesce(p_id,gen_random_uuid()),p_workspace,p->>'action',p->>'resource',p->>'destination_scope',nullif(p->>'destination',''),p->>'applicability',p->>'basis',(p->>'accountable_owner')::uuid,purposes,scope,coalesce((p->>'enabled')::boolean,true),auth.uid())
 on conflict(id) do update set action=excluded.action,resource=excluded.resource,destination_scope=excluded.destination_scope,destination=excluded.destination,
 applicability=excluded.applicability,basis=excluded.basis,accountable_owner=excluded.accountable_owner,purposes=excluded.purposes,data_scope=excluded.data_scope,
 enabled=excluded.enabled,revision=public.consent_applicability_policies.revision+1,reviewed_by=auth.uid(),reviewed_at=clock_timestamp() returning * into v;
 perform app.audit(p_workspace,'consent.applicability.reviewed','consent_policy',v.id::text,'Owner-reviewed consent applicability recorded',to_jsonb(v));return to_jsonb(v);
end $$;

create function public.register_consent_subject(p_workspace uuid,p_subject text,p_user uuid,p_evidence bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 if length(btrim(coalesce(p_subject,''))) not between 1 and 200 or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=p_user)
  or not exists(select 1 from public.evidence where workspace_id=p_workspace and id=p_evidence and assurance='verified'
   and payload->>'subject_ref'=p_subject and payload->>'subject_user_id'=p_user::text) then raise exception 'reviewed subject-to-user identity evidence required' using errcode='42501';end if;
 if exists(select 1 from public.consent_subjects where workspace_id=p_workspace and subject_ref=p_subject and subject_user<>p_user) then raise exception 'subject identity mapping cannot be overwritten' using errcode='P0001';end if;
 insert into public.consent_subjects(workspace_id,subject_ref,subject_user,identity_evidence,registered_by) values(p_workspace,p_subject,p_user,p_evidence) on conflict do nothing;
 perform app.audit(p_workspace,'consent.subject.registered','consent_subject',p_subject,'Reviewed consent subject identity registered',jsonb_build_object('subject_user',p_user,'evidence_id',p_evidence));
 return jsonb_build_object('subject_ref',p_subject,'registered',true);
end $$;

create function app.invalidate_consent_requests(p_workspace uuid,p_subject text,p_policy uuid,p_destination text,p_purpose text) returns void
language plpgsql security definer set search_path='' as $$
declare r public.action_requests;policy public.consent_applicability_policies;
begin
 select * into policy from public.consent_applicability_policies where id=p_policy and workspace_id=p_workspace;
 for r in select * from public.action_requests where workspace_id=p_workspace and action=policy.action and resource=policy.resource
  and destination is not distinct from p_destination and params->>'dataPurpose'=p_purpose and params->'dataSubjects' @> jsonb_build_array(p_subject)
  and (status in ('approved','on_hold') or (status='decided' and outcome='allowed')) for update
 loop
  update public.action_requests set status=case when exists(select 1 from app.execution_attempts where request_id=r.id) then 'outcome_unknown'::public.request_status else 'voided'::public.request_status end where id=r.id;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values(p_workspace,r.ref||' consent invalidated','Scoped consent control','verified',r.id,
   jsonb_build_object('subject_ref',p_subject,'policy_id',p_policy,'in_flight',exists(select 1 from app.execution_attempts where request_id=r.id)));
 end loop;
end $$;

-- This proves only the authenticated account binding, never ownership of an external driver/customer identity.
create function public.register_self_consent_subject(p_workspace uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare subject text;identity_id bigint;
begin
 perform app.require_fresh_approval_mfa();
 if auth.uid() is null or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=auth.uid()) then raise exception 'workspace membership required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));subject:='user:'||auth.uid()::text;
 if exists(select 1 from public.consent_subjects where workspace_id=p_workspace and subject_ref=subject) then return jsonb_build_object('subject_ref',subject,'registered',true);end if;
 insert into public.evidence(workspace_id,subject,source,assurance,payload) values(p_workspace,'Authenticated account consent-subject binding','Authentication and fresh MFA','verified',
  jsonb_build_object('subject_ref',subject,'subject_user_id',auth.uid(),'binding_scope','authenticated account only; no external subject ownership assertion')) returning id into identity_id;
 insert into public.consent_subjects(workspace_id,subject_ref,subject_user,identity_evidence,registered_by) values(p_workspace,subject,auth.uid(),identity_id,auth.uid());
 return jsonb_build_object('subject_ref',subject,'registered',true);
end $$;
revoke all on function public.register_self_consent_subject(uuid) from public,anon;
grant execute on function public.register_self_consent_subject(uuid) to authenticated;

create function public.record_scoped_consent(p_workspace uuid,p_policy uuid,p_subject text,p_destination text,p_purpose text,p_scope text[],p_decision text,p_expires timestamptz,p_idempotency text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare policy public.consent_applicability_policies;s public.consent_subjects;representative public.organization_evidence;c public.scoped_consent_records;
 m timestamptz;digest text;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='28000';end if;
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));m:=app.require_fresh_approval_mfa();
 select * into policy from public.consent_applicability_policies where workspace_id=p_workspace and id=p_policy and enabled and applicability='required' for share;
 select * into s from public.consent_subjects where workspace_id=p_workspace and subject_ref=p_subject and revoked_at is null for share;
 if policy.id is null or s.subject_ref is null then raise exception 'consent policy or subject unavailable' using errcode='P0002';end if;
 if s.subject_user<>auth.uid() then
  select * into representative from public.organization_evidence where workspace_id=p_workspace and kind='representative_authority' and assurance='verified'
   and reviewed_by is not null and reviewed_by is distinct from submitted_by and revoked_at is null and expires_at>clock_timestamp()
   and payload->>'subject_ref'=p_subject and payload->>'representative_user_id'=auth.uid()::text and payload->>'consent_authority'='true'
   and exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=auth.uid()) order by expires_at desc limit 1 for share;
  if representative.id is null then raise exception 'subject or independently verified scoped representative authority required' using errcode='42501';end if;
 end if;
 if p_decision is null or p_decision not in ('grant','decline') or not(p_purpose=any(policy.purposes)) or p_scope is null or cardinality(p_scope) not between 1 and 50 or not(p_scope<@policy.data_scope)
  or (policy.destination_scope='local' and p_destination is not null) or (policy.destination_scope='exact' and policy.destination is distinct from p_destination)
  or length(coalesce(p_idempotency,'')) not between 8 and 200 or p_expires is null or p_expires<=clock_timestamp()
  or p_expires>least(clock_timestamp()+interval '30 days',coalesce(representative.expires_at,'infinity')) then raise exception 'invalid purpose, recipient, data scope or consent expiry' using errcode='22023';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('policy',p_policy,'revision',policy.revision,'subject',p_subject,'destination',p_destination,'purpose',p_purpose,'scope',p_scope,'decision',p_decision,'expires',p_expires,'actor',auth.uid())::text,'UTF8')),'hex');
 select * into c from public.scoped_consent_records where workspace_id=p_workspace and decided_by=auth.uid() and idempotency_key=p_idempotency;
 if c.id is not null then if c.payload_hash<>digest then raise exception 'conflicting consent idempotency key' using errcode='23505';end if;return jsonb_build_object('id',c.id,'decision',c.decision,'replay',true);end if;
 update public.scoped_consent_records set revoked_at=clock_timestamp(),revoked_by=auth.uid() where workspace_id=p_workspace and policy_id=p_policy and subject_ref=p_subject
  and destination is not distinct from p_destination and purpose=p_purpose and revoked_at is null;
 -- A new narrower decision supersedes older scope; affected pending actions need fresh evaluation.
 perform app.invalidate_consent_requests(p_workspace,p_subject,p_policy,p_destination,p_purpose);
 insert into public.scoped_consent_records(workspace_id,policy_id,policy_revision,subject_ref,destination,purpose,data_scope,decision,decided_by,representative_evidence,mfa_verified_at,expires_at,idempotency_key,payload_hash)
 values(p_workspace,p_policy,policy.revision,p_subject,p_destination,p_purpose,p_scope,p_decision,auth.uid(),representative.id,m,p_expires,p_idempotency,digest) returning * into c;
 perform app.audit(p_workspace,'consent.'||p_decision,'consent',c.id::text,'Scoped consent decision recorded',jsonb_build_object('policy_id',p_policy,'subject_ref',p_subject,'destination',p_destination,'purpose',p_purpose,'data_scope',p_scope,'expires_at',p_expires,'representative_evidence',representative.id));
 return jsonb_build_object('id',c.id,'decision',c.decision,'replay',false,'expires_at',p_expires);
end $$;

create function public.withdraw_scoped_consent(p_workspace uuid,p_consent uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.scoped_consent_records;s public.consent_subjects;
begin
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into c from public.scoped_consent_records where workspace_id=p_workspace and id=p_consent for update;
 select * into s from public.consent_subjects where workspace_id=p_workspace and subject_ref=c.subject_ref;
 if c.id is null then raise exception 'consent not found' using errcode='P0002';end if;
 if auth.uid() is distinct from c.decided_by and auth.uid() is distinct from s.subject_user and not app.has_role(p_workspace,'{owner,security_admin}') then raise exception 'permission denied' using errcode='42501';end if;
 update public.scoped_consent_records set revoked_at=coalesce(revoked_at,clock_timestamp()),revoked_by=coalesce(revoked_by,auth.uid()) where id=c.id;
 perform app.invalidate_consent_requests(p_workspace,c.subject_ref,c.policy_id,c.destination,c.purpose);
 perform app.audit(p_workspace,'consent.withdrawn','consent',c.id::text,'Scoped consent withdrawn; in-flight outcomes remain subject to reconciliation');return jsonb_build_object('withdrawn',true);
end $$;

create function app.evaluate_scoped_consent(p_workspace uuid,p_action text,p_resource text,p_destination text,p_sensitivity text,p_params jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare policy public.consent_applicability_policies;c public.scoped_consent_records;subject text;v_purpose text:=p_params->>'dataPurpose';
 scope text[];subjects text[];versions jsonb:='{}';receipts uuid[]:='{}';applicable int:=0;required int:=0;valid_until timestamptz:='infinity';
begin
 for policy in select * from public.consent_applicability_policies where workspace_id=p_workspace and enabled and action=p_action and resource=p_resource
  and (destination_scope='any' or (destination_scope='local' and p_destination is null) or (destination_scope='exact' and destination is not distinct from p_destination)) order by id for share
 loop
  applicable:=applicable+1;versions:=versions||jsonb_build_object(policy.id::text,policy.revision);
  if policy.applicability='required' then
   required:=required+1;
   if jsonb_typeof(p_params->'dataSubjects') is distinct from 'array' or jsonb_typeof(p_params->'dataScope') is distinct from 'array' then
    return jsonb_build_object('allowed',false,'reason','Canonical data subject and scope evidence is required.','versions',versions,'receipts',receipts);end if;
   subjects:=app.text_array(p_params->'dataSubjects');scope:=app.text_array(p_params->'dataScope');
   if v_purpose is null or not(v_purpose=any(policy.purposes)) or cardinality(subjects) not between 1 and 50 or cardinality(scope) not between 1 and 50 or not(scope<@policy.data_scope) then
    return jsonb_build_object('allowed',false,'reason','Purpose, subjects or requested data scope are not covered by consent policy.','versions',versions,'receipts',receipts);end if;
   foreach subject in array subjects loop
    select record.* into c from public.scoped_consent_records record join public.consent_subjects s on s.workspace_id=record.workspace_id and s.subject_ref=record.subject_ref
     where record.workspace_id=p_workspace and record.policy_id=policy.id and record.policy_revision=policy.revision and record.subject_ref=subject
     and record.destination is not distinct from p_destination and record.purpose=v_purpose and scope<@record.data_scope
     and record.decision='grant' and record.revoked_at is null and record.expires_at>clock_timestamp() and s.revoked_at is null
     and (record.representative_evidence is null or exists(select 1 from public.organization_evidence e where e.id=record.representative_evidence and e.workspace_id=p_workspace
      and e.assurance='verified' and e.revoked_at is null and e.expires_at>clock_timestamp() and e.reviewed_by is distinct from e.submitted_by))
     order by record.decided_at desc limit 1 for share of record,s;
    if c.id is null then return jsonb_build_object('allowed',false,'reason','Subject consent is missing, declined, expired, withdrawn or outside recipient/purpose/data scope.','versions',versions,'receipts',receipts);end if;
    if c.representative_evidence is not null then
     perform id from public.organization_evidence e where e.id=c.representative_evidence and e.workspace_id=p_workspace and e.kind='representative_authority'
      and e.assurance='verified' and e.revoked_at is null and e.expires_at>clock_timestamp() and e.reviewed_by is not null and e.reviewed_by is distinct from e.submitted_by
      and e.payload->>'subject_ref'=subject and e.payload->>'representative_user_id'=c.decided_by::text and e.payload->>'consent_authority'='true' for share;
     if not found then return jsonb_build_object('allowed',false,'reason','Consent representative authority is unavailable.','versions',versions,'receipts',receipts);end if;
    end if;
    receipts:=receipts||c.id;valid_until:=least(valid_until,c.expires_at);
   end loop;
  end if;
 end loop;
 if applicable=0 and p_sensitivity in ('protected','sensitive') then return jsonb_build_object('allowed',false,'reason','Owner-reviewed consent applicability is not configured.','versions',versions,'receipts',receipts);end if;
 return jsonb_build_object('allowed',true,'applicability',case when required>0 then 'required' when applicable>0 then 'inapplicable' else 'no configured requirement for public/internal action' end,'versions',versions,'receipts',receipts,'valid_until',valid_until);
end $$;

create function app.apply_scoped_consent(p_workspace uuid,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare evaluation jsonb;
begin
 if p->>'enforcement'<>'enforced' or p->>'outcome'='blocked' or exists(select 1 from public.action_requests where workspace_id=p_workspace and idempotency_key=p->>'idempotency_key') then return p;end if;
 evaluation:=app.evaluate_scoped_consent(p_workspace,p->>'action',p->>'resource',p->>'destination',p->>'sensitivity',coalesce(p->'params','{}'));
 if not(evaluation->>'allowed')::boolean then
  p:=p||jsonb_build_object('outcome','blocked','required_approvals',0,'approver_roles','[]'::jsonb,'reasons',coalesce(p->'reasons','[]')||jsonb_build_array(evaluation->>'reason'));
 end if;
 return p||jsonb_build_object('checks',coalesce(p->'checks','[]')||jsonb_build_array(jsonb_build_object('key','consent','label','Consent applicability and scope','detail',coalesce(evaluation->>'reason',evaluation->>'applicability'),'tone',case when (evaluation->>'allowed')::boolean then 'ok' else 'bad' end,'result',case when (evaluation->>'allowed')::boolean then 'Covered by reviewed basis' else 'Not authorized' end)));
end $$;

create function app.scoped_consent_current(p_request uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.action_requests;evaluation jsonb;
begin
 select * into r from public.action_requests where id=p_request for update;
 if r.id is null then return false;end if;
 evaluation:=app.evaluate_scoped_consent(r.workspace_id,r.action,r.resource,r.destination,r.sensitivity::text,r.params);
 if not(evaluation->>'allowed')::boolean then
  update public.action_requests set status='voided' where id=r.id;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values(r.workspace_id,r.ref||' consent admission refused','Scoped consent control','verified',r.id,evaluation);return false;
 end if;
 update public.action_requests set consent_policy_versions=evaluation->'versions',consent_receipt_ids=coalesce(app.text_array(evaluation->'receipts'),'{}')::uuid[] where id=r.id;
 return true;
end $$;
create function app.scoped_consent_valid_until(p_request uuid) returns timestamptz language sql stable security definer set search_path='' as $$
 select coalesce((select min(least(c.expires_at,coalesce(e.expires_at,'infinity'))) from public.scoped_consent_records c left join public.organization_evidence e on e.id=c.representative_evidence and e.workspace_id=c.workspace_id where c.workspace_id=r.workspace_id and c.id=any(r.consent_receipt_ids)),'infinity')
 from public.action_requests r where r.id=p_request
$$;
revoke all on function app.invalidate_consent_requests(uuid,text,uuid,text,text),app.evaluate_scoped_consent(uuid,text,text,text,text,jsonb),app.apply_scoped_consent(uuid,jsonb),app.scoped_consent_current(uuid),app.scoped_consent_valid_until(uuid) from public,anon,authenticated;
revoke all on function public.configure_consent_applicability(uuid,uuid,jsonb),public.register_consent_subject(uuid,text,uuid,bigint),public.record_scoped_consent(uuid,uuid,text,text,text,text[],text,timestamptz,text),public.withdraw_scoped_consent(uuid,uuid) from public,anon;
grant execute on function public.configure_consent_applicability(uuid,uuid,jsonb),public.register_consent_subject(uuid,text,uuid,bigint),public.record_scoped_consent(uuid,uuid,text,text,text,text[],text,timestamptz,text),public.withdraw_scoped_consent(uuid,uuid) to authenticated;
