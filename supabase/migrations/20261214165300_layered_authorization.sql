-- W04: strengthen the existing exact-transaction approval engine. No denial is overridden.
alter table public.policy_rules drop constraint policy_rules_required_approvals_check;
alter table public.policy_rules add constraint policy_rules_required_approvals_check check(required_approvals between 0 and 8);
alter table public.action_requests
 add column approval_order text not null default 'parallel' check(approval_order in ('parallel','sequential')),
 add column named_approvers uuid[] not null default '{}',
 add column approval_configured_by uuid references auth.users,
 add constraint action_requests_ws_id_key unique(workspace_id,id);
alter table public.approval_votes
 add column authority_principal_id uuid references auth.users,
 add column authority_delegation_id uuid,
 add constraint approval_votes_ws_id_key unique(workspace_id,id);
create unique index approval_independent_authority on public.approval_votes(request_id,(coalesce(authority_principal_id,approver_id)));

create table public.approval_authority_delegations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 principal_id uuid not null references auth.users,delegate_id uuid not null references auth.users,
 slot_role public.workspace_role not null,action text not null,request_id uuid,
 expires_at timestamptz not null,revoked_at timestamptz,created_at timestamptz not null default clock_timestamp(),
 check(principal_id<>delegate_id),unique(workspace_id,id),
 foreign key(workspace_id,request_id) references public.action_requests(workspace_id,id)
);
alter table public.approval_votes add constraint vote_delegation_same_ws foreign key(workspace_id,authority_delegation_id)
 references public.approval_authority_delegations(workspace_id,id);
create table public.approval_withdrawals(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 vote_id uuid not null unique,withdrawn_by uuid not null references auth.users,reason text not null,
 withdrawn_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,vote_id) references public.approval_votes(workspace_id,id)
);
create table public.emergency_authorizations(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces,
 request_id uuid not null unique,requested_by uuid not null references auth.users,binding_hash text not null,
 necessity text not null,normal_procedures_exhausted text not null,reviewers uuid[] not null,
 expires_at timestamptz not null,review_due_at timestamptz not null,reviewed_by uuid references auth.users,
 review_evidence_id bigint references public.evidence,reviewed_at timestamptz,created_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,request_id) references public.action_requests(workspace_id,id)
);
alter table public.approval_authority_delegations enable row level security;
alter table public.approval_withdrawals enable row level security;
alter table public.emergency_authorizations enable row level security;
create policy approval_delegations_read on public.approval_authority_delegations for select to authenticated using(app.is_staff(workspace_id));
create policy approval_withdrawals_read on public.approval_withdrawals for select to authenticated using(app.is_staff(workspace_id));
create policy emergency_read on public.emergency_authorizations for select to authenticated using(app.is_staff(workspace_id));
revoke all on public.approval_authority_delegations,public.approval_withdrawals,public.emergency_authorizations from public,anon,authenticated;
grant select on public.approval_authority_delegations,public.approval_withdrawals,public.emergency_authorizations to authenticated;
grant all on public.approval_authority_delegations,public.emergency_authorizations to service_role;
grant select,insert on public.approval_withdrawals to service_role;
create trigger approval_withdrawals_immutable before update or delete on public.approval_withdrawals for each row execute function app.append_only();

create function app.require_fresh_approval_mfa() returns timestamptz language plpgsql stable security definer set search_path='' as $$
declare m timestamptz;
begin
 select to_timestamp(max((x->>'timestamp')::bigint)) into m from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) x where x->>'method' in ('totp','phone','webauthn');
 if auth.jwt()->>'aal' is distinct from 'aal2' or m is null or m>clock_timestamp() or m<clock_timestamp()-interval '10 minutes' then
  raise exception 'a fresh multifactor check is required' using errcode='42501';end if;
 return m;
end $$;

-- Called again under the execution-boundary request lock, including legacy direct-role votes.
create function app.approvals_current(p_request uuid) returns boolean language plpgsql volatile security definer set search_path='' as $$
declare r public.action_requests;e public.emergency_authorizations;v_count int;v_missing int;
begin
 select * into r from public.action_requests where id=p_request;
 if r.id is null then return false;end if;
 if r.required_approvals=0 then return true;end if;
 if r.expires_at is null or r.expires_at<=clock_timestamp() then return false;end if;
 -- Serialize reviewer-role/authority revocation with the final admission check.
 perform m.user_id from public.memberships m where m.workspace_id=r.workspace_id and exists(
  select 1 from public.approval_votes v where v.request_id=r.id and (m.user_id=coalesce(v.authority_principal_id,v.approver_id) or m.user_id=v.approver_id))
  order by m.user_id,m.role for share;
 perform d.id from public.approval_authority_delegations d where d.workspace_id=r.workspace_id and exists(
  select 1 from public.approval_votes v where v.request_id=r.id and v.authority_delegation_id=d.id) order by d.id for share;
 select * into e from public.emergency_authorizations where request_id=r.id and workspace_id=r.workspace_id;
 if e.id is not null and (e.expires_at<=clock_timestamp() or e.binding_hash is distinct from r.binding_hash) then return false;end if;
 with valid as (
  select v.* from public.approval_votes v where v.request_id=r.id and v.workspace_id=r.workspace_id and v.decision='approve'
   and v.binding_hash=r.binding_hash and v.mfa_verified_at<=v.decided_at and v.mfa_verified_at>v.decided_at-interval '10 minutes'
   and not exists(select 1 from public.approval_withdrawals w where w.vote_id=v.id)
   and (cardinality(r.named_approvers)=0 or v.approver_id=any(r.named_approvers) or coalesce(v.authority_principal_id,v.approver_id)=any(r.named_approvers))
   and (e.id is null or (v.approver_id<>e.requested_by and v.approver_id=any(e.reviewers)))
   and exists(select 1 from public.memberships m where m.workspace_id=r.workspace_id and m.user_id=coalesce(v.authority_principal_id,v.approver_id) and m.role=v.slot_role)
   and (v.authority_delegation_id is null or exists(select 1 from public.approval_authority_delegations d where d.id=v.authority_delegation_id
    and d.workspace_id=r.workspace_id and d.principal_id=v.authority_principal_id and d.delegate_id=v.approver_id and d.slot_role=v.slot_role
    and d.action=r.action and (d.request_id is null or d.request_id=r.id) and d.revoked_at is null and d.expires_at>clock_timestamp()
    and exists(select 1 from public.memberships dm where dm.workspace_id=r.workspace_id and dm.user_id=d.delegate_id)))
 ) select (select count(*) from valid),(select count(*) from (select role,count(*) need from unnest(r.approver_roles) role group by role) slots
  where slots.need>(select count(*) from valid v where v.slot_role=slots.role)) into v_count,v_missing;
 return v_count>=r.required_approvals and v_missing=0;
end $$;
revoke all on function app.require_fresh_approval_mfa(),app.approvals_current(uuid) from public,anon,authenticated;

create function app.approval_authority_valid_until(p_request uuid) returns timestamptz language sql stable security definer set search_path='' as $$
 select least(r.expires_at,coalesce(e.expires_at,'infinity'),coalesce((select min(d.expires_at) from public.approval_votes v
  join public.approval_authority_delegations d on d.id=v.authority_delegation_id and d.workspace_id=v.workspace_id where v.request_id=r.id),'infinity'))
 from public.action_requests r left join public.emergency_authorizations e on e.request_id=r.id and e.workspace_id=r.workspace_id where r.id=p_request
$$;
revoke all on function app.approval_authority_valid_until(uuid) from public,anon,authenticated;

create function app.invalidate_approval_request(p_request uuid,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare r public.action_requests;
begin
 select * into r from public.action_requests where id=p_request for update;
 if r.status in ('on_hold','approved') then
  update public.action_requests set status=case when exists(select 1 from app.execution_attempts where request_id=r.id) then 'outcome_unknown'::public.request_status else 'voided'::public.request_status end where id=r.id;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload)
   values(r.workspace_id,r.ref||' approval invalidated','Approval authority','verified',r.id,jsonb_build_object('reason',p_reason,'in_flight',exists(select 1 from app.execution_attempts where request_id=r.id)));
 end if;
end $$;
revoke all on function app.invalidate_approval_request(uuid,text) from public,anon,authenticated;

create function public.strengthen_request_approvals(p_workspace uuid,p_request uuid,p_roles public.workspace_role[],p_named uuid[],p_order text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.action_requests;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 select * into r from public.action_requests where id=p_request and workspace_id=p_workspace for update;
 if r.id is null then raise exception 'request not found' using errcode='P0002';end if;
 if r.status<>'on_hold' or r.outcome<>'review_required' or r.expires_at<=clock_timestamp() or exists(select 1 from public.approval_votes where request_id=r.id) then
  raise exception 'configure the exact pending request before votes are cast' using errcode='P0001';end if;
 if p_order is null or p_order not in ('parallel','sequential') or p_roles is null or array_position(p_roles,null) is not null or cardinality(p_roles) not between greatest(1,r.required_approvals) and 8
  or exists(select 1 from unnest(p_roles) role where role not in ('owner','security_admin','approver','analyst','integration_admin'))
  or exists(select 1 from (select role,count(*) need from unnest(r.approver_roles) role group by role) mandatory
   where mandatory.need>(select count(*) from unnest(p_roles) chosen where chosen=mandatory.role)) then
  raise exception 'approval configuration cannot reduce policy quorum or mandatory roles' using errcode='22023';end if;
 if p_named is null or array_position(p_named,null) is not null or cardinality(p_named)<>(select count(distinct value) from unnest(p_named) value)
  or (cardinality(p_named)>0 and cardinality(p_named)<cardinality(p_roles))
  or exists(select 1 from unnest(p_named) person where not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=person)) then
  raise exception 'named reviewers must be distinct workspace members sufficient for quorum' using errcode='22023';end if;
 update public.action_requests set required_approvals=cardinality(p_roles),approver_roles=p_roles,named_approvers=p_named,approval_order=p_order,approval_configured_by=auth.uid()
  where id=r.id returning * into r;
 perform app.audit(p_workspace,'approval.strengthened','request',r.id::text,r.ref||' approval controls strengthened',jsonb_build_object('roles',p_roles,'named',p_named,'order',p_order));
 return jsonb_build_object('status',r.status,'required',r.required_approvals,'roles',r.approver_roles,'order',r.approval_order,'named',r.named_approvers);
end $$;

create function public.delegate_approval_authority(p_workspace uuid,p_delegate uuid,p_slot public.workspace_role,p_action text,p_request uuid,p_expires_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.approval_authority_delegations;
begin
 perform app.require_role(p_workspace,array[p_slot]);perform app.require_fresh_approval_mfa();
 if p_slot not in ('owner','security_admin','approver','analyst','integration_admin') or p_delegate=auth.uid()
  or p_expires_at is null or p_expires_at<=clock_timestamp() or p_expires_at>clock_timestamp()+interval '24 hours'
  or p_action is null or p_action!~'^[a-z0-9_]+(\.[a-z0-9_]+)+$'
  or not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=p_delegate)
  or (p_request is not null and not exists(select 1 from public.action_requests where id=p_request and workspace_id=p_workspace and action=p_action)) then
  raise exception 'approval delegation requires a different workspace member, exact action and expiry within 24 hours' using errcode='22023';end if;
 insert into public.approval_authority_delegations(workspace_id,principal_id,delegate_id,slot_role,action,request_id,expires_at)
  values(p_workspace,auth.uid(),p_delegate,p_slot,p_action,p_request,p_expires_at) returning * into d;
 perform app.audit(p_workspace,'approval.authority.delegated','approval_delegation',d.id::text,'Scoped approval authority delegated',to_jsonb(d));
 return to_jsonb(d);
end $$;

create function public.revoke_approval_authority(p_workspace uuid,p_delegation uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.approval_authority_delegations;v record;
begin
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into d from public.approval_authority_delegations where id=p_delegation and workspace_id=p_workspace for update;
 if d.id is null then raise exception 'approval delegation not found' using errcode='P0002';end if;
 if auth.uid() is distinct from d.principal_id and not app.has_role(p_workspace,'{owner,security_admin}') then raise exception 'permission denied' using errcode='42501';end if;
 update public.approval_authority_delegations set revoked_at=coalesce(revoked_at,clock_timestamp()) where id=d.id;
 for v in select distinct request_id from public.approval_votes where authority_delegation_id=d.id loop perform app.invalidate_approval_request(v.request_id,'Delegated approval authority revoked');end loop;
 perform app.audit(p_workspace,'approval.authority.revoked','approval_delegation',d.id::text,'Delegated approval authority revoked');
 return jsonb_build_object('revoked',true);
end $$;

create function public.withdraw_approval(p_workspace uuid,p_vote uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.approval_votes;r public.action_requests;
begin
 perform pg_advisory_xact_lock(hashtext('protected-admission:'||p_workspace::text));
 select * into v from public.approval_votes where id=p_vote and workspace_id=p_workspace;
 if v.id is null then raise exception 'vote not found' using errcode='P0002';end if;
 select * into r from public.action_requests where id=v.request_id for update;
 if auth.uid() is distinct from v.approver_id and not app.has_role(p_workspace,'{owner,security_admin}') then raise exception 'permission denied' using errcode='42501';end if;
 if length(btrim(coalesce(p_reason,''))) not between 5 and 500 then raise exception 'withdrawal reason required' using errcode='22023';end if;
 insert into public.approval_withdrawals(workspace_id,vote_id,withdrawn_by,reason) values(p_workspace,v.id,auth.uid(),p_reason) on conflict(vote_id) do nothing;
 perform app.invalidate_approval_request(v.request_id,'Approval withdrawn');
 perform app.audit(p_workspace,'approval.withdrawn','request',v.request_id::text,r.ref||' approval withdrawn');
 return jsonb_build_object('status',(select status from public.action_requests where id=r.id),'withdrawn',true,'new_request_required',true);
end $$;

create or replace function public.cast_vote(p_request uuid,p_decision public.vote_decision,p_binding text,p_slot public.workspace_role,p_comment text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.action_requests;e public.emergency_authorizations;d public.approval_authority_delegations;
 m timestamptz;principal uuid;approvals int;missing int;new_status public.request_status;rate jsonb;direct boolean;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='28000';end if;
 select * into r from public.action_requests where id=p_request for update;
 if r.id is null then raise exception 'request not found' using errcode='P0002';end if;
 direct:=app.has_role(r.workspace_id,array[p_slot]);
 principal:=auth.uid();
 if not direct then
  select * into d from public.approval_authority_delegations where workspace_id=r.workspace_id and delegate_id=auth.uid() and slot_role=p_slot
   and action=r.action and (request_id is null or request_id=r.id) and revoked_at is null and expires_at>clock_timestamp()
   and exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=auth.uid())
   and exists(select 1 from public.memberships where workspace_id=r.workspace_id and user_id=principal_id and role=p_slot)
   order by expires_at,id limit 1 for share;
  if d.id is null then raise exception 'you do not hold the % role here',p_slot using errcode='42501';end if;
  principal:=d.principal_id;
 end if;
 perform 1 from public.memberships where workspace_id=r.workspace_id and user_id=principal and role=p_slot for share;
 if not found then raise exception 'approval authority revoked' using errcode='42501';end if;
 if not (p_slot=any(r.approver_roles)) then raise exception '% is not an approver role for this request',p_slot using errcode='42501';end if;
 if r.status<>'on_hold' then raise exception 'request is %, not awaiting review',r.status using errcode='P0001';end if;
 if clock_timestamp()>=r.expires_at then update public.action_requests set status='expired' where id=r.id;return jsonb_build_object('status','expired');end if;
 if p_binding is distinct from r.binding_hash then raise exception 'approval does not match the exact request' using errcode='P0001';end if;
 if auth.uid()=r.agent_id or principal=r.agent_id then raise exception 'agent self-approval denied' using errcode='42501';end if;
 if cardinality(r.named_approvers)>0 and not (auth.uid()=any(r.named_approvers) or principal=any(r.named_approvers)) then raise exception 'named reviewer required' using errcode='42501';end if;
 select * into e from public.emergency_authorizations where workspace_id=r.workspace_id and request_id=r.id;
 if e.id is not null and (auth.uid()=e.requested_by or not(auth.uid()=any(e.reviewers)) or not direct) then raise exception 'independent named emergency reviewer required' using errcode='42501';end if;
 if e.id is not null and p_decision='approve' and length(btrim(coalesce(p_comment,'')))<20 then raise exception 'independently attest necessity and exhaustion of normal procedures' using errcode='22023';end if;
 m:=app.require_fresh_approval_mfa();
 select count(*) into approvals from public.approval_votes where request_id=r.id and decision='approve';
 if p_decision='approve' and r.approval_order='sequential' and r.approver_roles[approvals+1] is distinct from p_slot then raise exception 'an earlier sequential approval is required' using errcode='P0001';end if;
 if p_decision='approve' and (select count(*) from public.approval_votes where request_id=r.id and slot_role=p_slot and decision='approve')>=(select count(*) from unnest(r.approver_roles) role where role=p_slot) then
  raise exception 'the % slot is already filled',p_slot using errcode='P0001';end if;
 rate:=public.consume_rate_limit('vote_write',auth.uid());if not(rate->>'allowed')::boolean then raise exception 'Rate limit exceeded' using errcode='PT429',detail=rate->>'retry_after';end if;
 insert into public.approval_votes(workspace_id,request_id,approver_id,slot_role,decision,binding_hash,mfa_verified_at,comment,authority_principal_id,authority_delegation_id)
 values(r.workspace_id,r.id,auth.uid(),p_slot,p_decision,p_binding,m,p_comment,principal,d.id);
 select count(*) filter(where decision='approve') into approvals from public.approval_votes where request_id=r.id;
 select count(*) into missing from (select role,count(*) need from unnest(r.approver_roles) role group by role) slots
  where slots.need>(select count(*) from public.approval_votes where request_id=r.id and slot_role=slots.role and decision='approve');
 new_status:=case when p_decision='reject' then 'rejected' when approvals>=r.required_approvals and missing=0 then 'approved' else 'on_hold' end;
 if new_status<>r.status then update public.action_requests set status=new_status where id=r.id;end if;
 insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
 values(r.workspace_id,case when new_status='on_hold' then 'approval.cast' else 'request.'||new_status end,'user',auth.uid()::text,'request',r.id::text,r.ref||' · '||p_slot||' '||p_decision||'d',new_status::text);
 insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload)
 values(r.workspace_id,r.ref||' approval state','Approval record','verified',r.id,
 jsonb_build_object('slot',p_slot,'decision',p_decision,'approvals',approvals,'required',r.required_approvals,'status',new_status,
 'authority_principal',principal,'authority_delegation',d.id,'emergency',e.id,'mfa_verified_at',m));
 return jsonb_build_object('status',new_status,'approvals',approvals,'required',r.required_approvals,'missing_slots',missing);
end $$;
revoke all on function public.strengthen_request_approvals(uuid,uuid,public.workspace_role[],uuid[],text),
 public.delegate_approval_authority(uuid,uuid,public.workspace_role,text,uuid,timestamptz),public.revoke_approval_authority(uuid,uuid),public.withdraw_approval(uuid,uuid,text) from public,anon;
grant execute on function public.strengthen_request_approvals(uuid,uuid,public.workspace_role[],uuid[],text),
 public.delegate_approval_authority(uuid,uuid,public.workspace_role,text,uuid,timestamptz),public.revoke_approval_authority(uuid,uuid),public.withdraw_approval(uuid,uuid,text) to authenticated;

-- Extend the existing validator in place with a guarded, exact change; all other rule and escalation checks stay authoritative.
do $$ declare definition text;
begin
 definition:=pg_get_functiondef('app.validate_rules(jsonb)'::regprocedure);
 if position('v_n not between 1 and 2' in definition)=0 then raise exception 'approval validator baseline changed; review required';end if;
 definition:=replace(definition,'v_n not between 1 and 2','v_n not between 1 and 8');
 definition:=replace(definition,'one or two reviewer slots','one to eight reviewer slots');
 execute definition;
end $$;

insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values
 ('emergency_review',1,'Emergency authorization post-incident review','Require an independent evidence-backed review of necessity, normal procedure exhaustion, execution outcome and recovery.','A scoped emergency review is requested','{postreview}','active');

create function public.request_emergency_authorization(p_workspace uuid,p_request uuid,p_binding text,p_necessity text,p_exhaustion text,p_reviewers uuid[],p_until timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.action_requests;e public.emergency_authorizations;roles public.workspace_role[];v_event bigint;v_review timestamptz;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 select * into r from public.action_requests where id=p_request and workspace_id=p_workspace for update;
 if r.id is null then raise exception 'request not found' using errcode='P0002';end if;
 if r.status<>'on_hold' or r.outcome<>'review_required' or r.enforcement<>'enforced' or r.expires_at<=clock_timestamp()
  or r.agent_id is null or exists(select 1 from public.approval_votes where request_id=r.id) then raise exception 'emergency review cannot override a denial or existing decisions' using errcode='P0001';end if;
 if r.binding_hash is distinct from p_binding then raise exception 'emergency scope must match the exact transaction' using errcode='P0001';end if;
 if length(btrim(coalesce(p_necessity,''))) not between 20 and 2000 or length(btrim(coalesce(p_exhaustion,''))) not between 20 and 2000
  or p_until is null or p_until<=clock_timestamp() or p_until>least(r.expires_at,clock_timestamp()+interval '15 minutes') then
  raise exception 'document necessity and normal procedure exhaustion with expiry within 15 minutes' using errcode='22023';end if;
 roles:=r.approver_roles;if cardinality(roles)<2 then roles:=roles||'security_admin'::public.workspace_role;end if;
 if p_reviewers is null or cardinality(p_reviewers) not between cardinality(roles) and 8 or array_position(p_reviewers,null) is not null
  or auth.uid()=any(p_reviewers) or cardinality(p_reviewers)<>(select count(distinct person) from unnest(p_reviewers) person)
  or exists(select 1 from unnest(p_reviewers) person where not exists(select 1 from public.memberships where workspace_id=p_workspace and user_id=person and role=any(roles))) then
  raise exception 'independent named authorized emergency reviewers required' using errcode='42501';end if;
 -- The original mandatory role multiplicities are preserved, never waived.
 update public.action_requests set expires_at=p_until,required_approvals=cardinality(roles),approver_roles=roles,named_approvers=p_reviewers,approval_configured_by=auth.uid() where id=r.id;
 v_review:=clock_timestamp()+interval '24 hours';
 insert into public.emergency_authorizations(workspace_id,request_id,requested_by,binding_hash,necessity,normal_procedures_exhausted,reviewers,expires_at,review_due_at)
 values(p_workspace,r.id,auth.uid(),r.binding_hash,p_necessity,p_exhaustion,p_reviewers,p_until,v_review) returning * into e;
 insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
 values(p_workspace,'emergency.review.requested','user',auth.uid()::text,'request',r.id::text,r.ref||' scoped emergency review requested','on_hold') returning id into v_event;
 insert into public.notifications(workspace_id,event_id,title,recipient_role,recipient_user,dedupe_key)
 select p_workspace,v_event,r.ref||' emergency review: independently validate necessity and exhausted normal procedures',m.role,m.user_id,'emergency:'||e.id||':'||m.user_id
 from (select distinct on(user_id) user_id,role from public.memberships where workspace_id=p_workspace and user_id=any(p_reviewers) and role=any(roles) order by user_id,role) m;
 insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload)
 values(p_workspace,r.ref||' emergency necessity submitted','Emergency authorization','reported',r.id,
  jsonb_build_object('emergency_id',e.id,'necessity',p_necessity,'normal_procedures_exhausted',p_exhaustion,'reviewers',p_reviewers,
   'binding_hash',r.binding_hash,'expires_at',p_until,'non_overridable_controls','unchanged','postreview_due_at',v_review));
 perform app.wf_start(p_workspace,'emergency_review','emergency',e.id,r.ref,jsonb_build_object('request_id',r.id),
  jsonb_build_array(jsonb_build_object('key','postreview','due_at',v_review)));
 return jsonb_build_object('emergency_id',e.id,'status','on_hold','expires_at',p_until,'required',cardinality(roles),'postreview_due_at',v_review);
end $$;

create function public.complete_emergency_review(p_workspace uuid,p_emergency uuid,p_evidence bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.emergency_authorizations;
begin
 perform app.require_role(p_workspace,'{owner,security_admin}');perform app.require_fresh_approval_mfa();
 select * into e from public.emergency_authorizations where id=p_emergency and workspace_id=p_workspace for update;
 if e.id is null then raise exception 'emergency authorization not found' using errcode='P0002';end if;
 if e.requested_by=auth.uid() then raise exception 'independent post-incident reviewer required' using errcode='42501';end if;
 if not exists(select 1 from public.evidence where workspace_id=p_workspace and id=p_evidence and assurance='verified'
  and payload->>'emergency_id'=e.id::text and payload->>'necessity_reviewed'='true' and payload->>'normal_procedures_reviewed'='true'
  and payload->>'outcome_reviewed'='true') then raise exception 'verified necessity, normal procedure and outcome review evidence required' using errcode='P0001';end if;
 update public.emergency_authorizations set reviewed_by=auth.uid(),review_evidence_id=p_evidence,reviewed_at=clock_timestamp() where id=e.id;
 perform app.audit(p_workspace,'emergency.postreview.completed','emergency',e.id::text,'Independent emergency post-incident review completed',jsonb_build_object('evidence_id',p_evidence));
 return jsonb_build_object('reviewed',true);
end $$;

create function public.wf_emergency_postreview(p_step uuid,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.workflow_steps;r public.workflow_runs;e public.emergency_authorizations;v_event bigint;v_out jsonb;
begin
 s:=app.wf_leased(p_step,p_lease,'postreview');if s.id is null then return jsonb_build_object('fenced',true);end if;
 select * into r from public.workflow_runs where id=s.run_id and definition_key='emergency_review';if r.id is null then raise exception 'wrong workflow definition';end if;
 select * into e from public.emergency_authorizations where id=r.subject_id and workspace_id=r.workspace_id for share;
 if e.reviewed_at is null then
  v_out:=jsonb_build_object('review_required',true,'emergency_id',e.id);
  v_event:=app.wf_event(r.workspace_id,'emergency.postreview.overdue',r,'Mandatory emergency post-incident review requires evidence','review_required',v_out);
  insert into public.notifications(workspace_id,event_id,title,recipient_role,dedupe_key)
  values(r.workspace_id,v_event,'Mandatory emergency post-incident review requires evidence','security_admin','emergency-postreview:'||e.id) on conflict do nothing;
  insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload)
  values(r.workspace_id,'Emergency post-incident review overdue','Workflow: emergency review','verified',e.request_id,v_out);
 else v_out:=jsonb_build_object('reviewed',true,'evidence_id',e.review_evidence_id);end if;
 perform app.wf_finish_step(s.id,p_lease,'done',v_out);return v_out;
end $$;
revoke all on function public.request_emergency_authorization(uuid,uuid,text,text,text,uuid[],timestamptz),public.complete_emergency_review(uuid,uuid,bigint) from public,anon;
grant execute on function public.request_emergency_authorization(uuid,uuid,text,text,text,uuid[],timestamptz),public.complete_emergency_review(uuid,uuid,bigint) to authenticated;
revoke all on function public.wf_emergency_postreview(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wf_emergency_postreview(uuid,uuid) to service_role;
