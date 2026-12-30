-- W02: issuer administration, issuer-scoped identity, signed authority and replay fencing.
alter table public.trusted_identity_issuers
  add column allowed_actions text[] not null default '{}',
  add column allowed_resources text[] not null default '{}',
  add column require_dpop boolean not null default true,
  add column revision integer not null default 1,
  add constraint trusted_issuers_ws_id unique (workspace_id, id),
  add constraint trusted_issuers_algorithms_nonempty check (cardinality(algorithms) > 0);
alter table public.external_handshakes
  add column revoked_at timestamptz,
  add constraint handshake_issuer_same_ws foreign key (workspace_id,issuer_id)
    references public.trusted_identity_issuers(workspace_id,id),
  add constraint handshake_agent_same_ws foreign key (workspace_id,agent_id)
    references public.agents(workspace_id,id);

-- Direct table mutation would bypass revocation propagation and audit.
revoke insert, update, delete on public.trusted_identity_issuers from authenticated;
grant select on public.trusted_identity_issuers, public.external_handshakes to service_role;
create table public.external_identity_bindings (
  workspace_id uuid not null references public.workspaces,
  issuer_id uuid not null,
  subject text not null check (length(subject) between 1 and 300),
  agent_id uuid not null,
  primary key (workspace_id,issuer_id,subject),
  unique (workspace_id,agent_id),
  foreign key (workspace_id,issuer_id) references public.trusted_identity_issuers(workspace_id,id),
  foreign key (workspace_id,agent_id) references public.agents(workspace_id,id)
);
alter table public.external_identity_bindings enable row level security;
create policy external_bindings_read on public.external_identity_bindings for select to authenticated using (app.is_staff(workspace_id));
grant select on public.external_identity_bindings to authenticated;
grant all on public.external_identity_bindings to service_role;

create table public.handshake_proof_replays (
  workspace_id uuid not null references public.workspaces,
  issuer_id uuid not null,
  thumbprint text not null,
  jti text not null,
  expires_at timestamptz not null,
  primary key (workspace_id,issuer_id,thumbprint,jti),
  foreign key (workspace_id,issuer_id) references public.trusted_identity_issuers(workspace_id,id)
);
alter table public.handshake_proof_replays enable row level security;
grant all on public.handshake_proof_replays to service_role;

-- Fail-safe migration of the earlier foundation: unsigned delegation records
-- cannot remain authorization sources after signed authority is required.
update public.delegations set revoked_at = clock_timestamp()
where signature ? 'issuer_id' and revoked_at is null;
update public.agent_credentials set revoked_at = clock_timestamp()
where fingerprint in (select token_fingerprint from public.external_handshakes) and revoked_at is null;
update public.external_handshakes set revoked_at = clock_timestamp();

create or replace function public.admin_save_trusted_issuer(p_workspace uuid,p_id uuid,p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.trusted_identity_issuers; v_alg text[]; v_actions text[]; v_resources text[];
begin
  perform app.require_role(p_workspace,array['owner','security_admin']::public.workspace_role[]);
  v_alg := coalesce(app.text_array(p->'algorithms'),array['ES256','RS256','PS256','EdDSA']);
  v_actions := coalesce(app.text_array(p->'allowed_actions'),'{}');
  v_resources := coalesce(app.text_array(p->'allowed_resources'),'{}');
  if length(btrim(p->>'name')) not between 1 and 120
    or length(p->>'issuer') not between 1 and 500 or p->>'issuer' !~ '^https://'
    or length(p->>'audience') not between 1 and 300
    or p->>'jwks_uri' !~ '^https://' or length(p->>'jwks_uri') > 1000
    or cardinality(v_alg) = 0 or not v_alg <@ array['ES256','RS256','PS256','EdDSA']::text[]
    or cardinality(v_actions) > 20 or cardinality(v_resources) > 20
    or exists(select 1 from unnest(v_actions) a where a !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$')
    or exists(select 1 from unnest(v_resources) r where r !~ '^[a-z0-9_-]+$')
    or coalesce(p->>'status','active') not in ('active','disabled','revoked') then
    raise exception 'invalid trusted issuer configuration' using errcode='22023';
  end if;
  if p_id is null then
    insert into public.trusted_identity_issuers(workspace_id,name,issuer,audience,jwks_uri,algorithms,allowed_actions,allowed_resources,require_dpop,status)
    values(p_workspace,p->>'name',p->>'issuer',p->>'audience',p->>'jwks_uri',v_alg,v_actions,v_resources,coalesce((p->>'require_dpop')::boolean,true),coalesce(p->>'status','active')) returning * into v;
  else
    select * into v from public.trusted_identity_issuers where workspace_id=p_workspace and id=p_id for update;
    if not found then raise exception 'issuer not found' using errcode='P0002'; end if;
    if v.revoked_at is not null then raise exception 'revoked issuer is terminal; create a new issuer identity' using errcode='P0001'; end if;
    if p->>'issuer' is distinct from v.issuer then raise exception 'issuer identity is immutable' using errcode='22023'; end if;
    update public.trusted_identity_issuers set name=p->>'name',audience=p->>'audience',jwks_uri=p->>'jwks_uri',algorithms=v_alg,
      allowed_actions=v_actions,allowed_resources=v_resources,require_dpop=coalesce((p->>'require_dpop')::boolean,true),
      status=coalesce(p->>'status','active'),revision=revision+1,
      revoked_at=case when p->>'status'='revoked' then clock_timestamp() else null end
    where id=p_id returning * into v;
    -- Any trust or key change invalidates existing authorization derived from it.
    update public.agent_credentials set revoked_at=coalesce(revoked_at,clock_timestamp())
      where workspace_id=p_workspace and fingerprint in (select token_fingerprint from public.external_handshakes where workspace_id=p_workspace and issuer_id=p_id);
    update public.delegations set revoked_at=coalesce(revoked_at,clock_timestamp())
      where workspace_id=p_workspace and signature->>'issuer_id'=p_id::text;
    update public.external_handshakes set revoked_at=coalesce(revoked_at,clock_timestamp()) where workspace_id=p_workspace and issuer_id=p_id;
  end if;
  perform app.audit(p_workspace,'issuer.updated','issuer',v.id::text,'Trusted issuer configuration updated',jsonb_build_object('revision',v.revision,'status',v.status),true);
  return to_jsonb(v);
end $$;
revoke all on function public.admin_save_trusted_issuer(uuid,uuid,jsonb) from public,anon,service_role;
grant execute on function public.admin_save_trusted_issuer(uuid,uuid,jsonb) to authenticated;

drop function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb);
create function public.record_external_handshake(
  p_workspace uuid,p_issuer uuid,p_subject text,p_audience text,p_jti text,p_fingerprint text,
  p_expires_at timestamptz,p_stable_id text,p_name text,p_delegation jsonb,p_verification jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_issuer public.trusted_identity_issuers; v_agent public.agents; v_handshake uuid; v_delegation uuid;
  v_bound uuid; v_actions text[]; v_resources text[]; v_parent public.delegations;
begin
  -- Serialize trust edits, replay reservation and identity reconciliation.
  select * into v_issuer from public.trusted_identity_issuers where workspace_id=p_workspace and id=p_issuer for update;
  if not found or v_issuer.status <> 'active' or v_issuer.revoked_at is not null
    or p_audience <> v_issuer.audience or (p_verification->>'issuer_revision')::integer is distinct from v_issuer.revision then
    raise exception 'trusted issuer unavailable or changed' using errcode='28000';
  end if;
  if p_expires_at <= clock_timestamp() or p_expires_at > clock_timestamp()+interval '1 hour 1 minute'
    or length(p_subject) not between 1 and 300 or length(p_jti) not between 1 and 200
    or p_fingerprint !~ '^[0-9a-f]{64}$' then raise exception 'credential invalid or expired' using errcode='28000'; end if;
  if exists(select 1 from public.agent_credentials where workspace_id=p_workspace and fingerprint=p_fingerprint and revoked_at is not null) then
    raise exception 'credential revoked' using errcode='28000';
  end if;
  if v_issuer.require_dpop and (nullif(p_verification->>'proof_jkt','') is null or nullif(p_verification->>'proof_jti','') is null) then
    raise exception 'proof of possession required' using errcode='28000';
  end if;
  if nullif(p_verification->>'proof_jti','') is not null then
    insert into public.handshake_proof_replays(workspace_id,issuer_id,thumbprint,jti,expires_at)
      values(p_workspace,p_issuer,p_verification->>'proof_jkt',p_verification->>'proof_jti',clock_timestamp()+interval '2 minutes');
  end if;
  insert into public.external_handshakes(workspace_id,issuer_id,subject,audience,jti,token_fingerprint,identity_assurance,evidence,expires_at)
    values(p_workspace,p_issuer,p_subject,p_audience,p_jti,p_fingerprint,'verified',jsonb_build_object('issuer',v_issuer.issuer,'subject',p_subject,'issuer_revision',v_issuer.revision,'proof_jkt',p_verification->>'proof_jkt'),p_expires_at)
    returning id into v_handshake;
  select agent_id into v_bound from public.external_identity_bindings where workspace_id=p_workspace and issuer_id=p_issuer and subject=p_subject;
  if v_bound is null then
    if exists(select 1 from public.agents where workspace_id=p_workspace and stable_id=p_stable_id) then raise exception 'external identity collision' using errcode='28000'; end if;
    insert into public.agents(workspace_id,stable_id,name,origin,identity,posture,external_identity_ref,evidence_confidence,passport_assessed_at,passport_expires_at,last_observed_at)
      values(p_workspace,p_stable_id,coalesce(nullif(p_name,''),left(p_subject,120)),'external','verified','insufficient_evidence',v_issuer.issuer||'#'||p_subject,'reported',clock_timestamp(),p_expires_at,clock_timestamp()) returning * into v_agent;
    insert into public.external_identity_bindings values(p_workspace,p_issuer,p_subject,v_agent.id);
  else
    select * into v_agent from public.agents where workspace_id=p_workspace and id=v_bound for update;
    if v_agent.status <> 'active' then raise exception 'external agent suspended or retired' using errcode='28000'; end if;
    update public.agents set identity='verified',passport_assessed_at=clock_timestamp(),passport_expires_at=p_expires_at,last_observed_at=clock_timestamp() where id=v_agent.id;
  end if;
  v_actions:=coalesce(app.text_array(p_delegation->'actions'),'{}'); v_resources:=coalesce(app.text_array(p_delegation->'resources'),'{}');
  if not v_actions <@ v_issuer.allowed_actions or not v_resources <@ v_issuer.allowed_resources then raise exception 'delegation exceeds issuer authority' using errcode='28000'; end if;
  if p_delegation is not null then
    if cardinality(v_actions)=0 or cardinality(v_resources)=0 or nullif(p_delegation->>'represented_principal','') is null then raise exception 'invalid signed delegation' using errcode='28000'; end if;
    if nullif(p_delegation->>'parent_delegation_id','') is not null then
      select * into v_parent from public.delegations where workspace_id=p_workspace and id=(p_delegation->>'parent_delegation_id')::uuid for share;
      if not found or v_parent.revoked_at is not null or v_parent.expires_at <= clock_timestamp()
        or p_expires_at > v_parent.expires_at or not v_actions <@ v_parent.actions or not v_resources <@ v_parent.resources
        or v_parent.represented_principal is distinct from p_delegation->>'represented_principal'
        or v_parent.signature->>'issuer_id' is distinct from p_issuer::text then raise exception 'delegation chain expands or lacks originating authority' using errcode='28000'; end if;
      -- Restrictions must be preserved; deeper delegation is withheld until the
      -- signed contract can represent every restriction without ambiguity.
      if v_parent.parent_delegation_id is not null or v_parent.financial_limit is not null
        or cardinality(v_parent.destination_restrictions)>0 or cardinality(v_parent.sensitivity_restrictions)>0 then
        raise exception 'restricted or deep parent delegation requires explicit review' using errcode='28000'; end if;
    end if;
    insert into public.delegations(workspace_id,agent_id,principal,represented_principal,actions,resources,expires_at,signature,parent_delegation_id,chain_verified_at)
      values(p_workspace,v_agent.id,p_delegation->>'principal',p_delegation->>'represented_principal',v_actions,v_resources,p_expires_at,
        jsonb_build_object('issuer_id',p_issuer,'subject',p_subject,'jti',p_jti,'signed_claim',true),v_parent.id,clock_timestamp()) returning id into v_delegation;
  end if;
  insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at)
    values(p_workspace,v_agent.id,'signed_request',p_fingerprint,v_actions,p_expires_at);
  update public.external_handshakes set agent_id=v_agent.id,delegation_recorded=v_delegation is not null where id=v_handshake;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
    values(p_workspace,'agent.handshake','gateway',p_issuer::text,'agent',v_agent.id::text,'External agent cryptographic identity verified','verified');
  return jsonb_build_object('replay',false,'agent_id',v_agent.id,'stable_id',v_agent.stable_id,'identity','verified','delegation_recorded',v_delegation is not null,'handshake_id',v_handshake);
end $$;
revoke all on function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.record_external_handshake(uuid,uuid,text,text,text,text,timestamptz,text,text,jsonb,jsonb) to service_role;

-- Parent authority is a bound, never an independent source of broader scope.
create or replace function app.guard_delegation_chain() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.delegations; v_bad boolean;
begin
  if new.parent_delegation_id is null or new.revoked_at is not null then return new; end if;
  select * into p from public.delegations where workspace_id=new.workspace_id and id=new.parent_delegation_id for share;
  if not found or p.revoked_at is not null or p.expires_at<=clock_timestamp() or new.expires_at>p.expires_at
    or not new.actions <@ p.actions or not new.resources <@ p.resources
    or (p.financial_limit is not null and (new.financial_limit is null or new.financial_limit>p.financial_limit))
    or (cardinality(p.destination_restrictions)>0 and (cardinality(new.destination_restrictions)=0 or not new.destination_restrictions <@ p.destination_restrictions))
    or (cardinality(p.sensitivity_restrictions)>0 and (cardinality(new.sensitivity_restrictions)=0 or not new.sensitivity_restrictions <@ p.sensitivity_restrictions)) then
    raise exception 'delegation chain expands or lacks parent authority' using errcode='28000';
  end if;
  with recursive ancestry as (
    select id,parent_delegation_id,1 depth from public.delegations where workspace_id=new.workspace_id and id=new.parent_delegation_id
    union all select d.id,d.parent_delegation_id,a.depth+1 from public.delegations d join ancestry a on d.id=a.parent_delegation_id and d.workspace_id=new.workspace_id where a.depth<17
  ) select coalesce(bool_or(id=new.id or depth>=17),false) into v_bad from ancestry;
  if v_bad then raise exception 'cyclic or excessive delegation chain' using errcode='28000'; end if;
  return new;
end $$;
create trigger delegation_chain_guard before insert or update on public.delegations for each row execute function app.guard_delegation_chain();

create or replace function app.invalidate_delegation_children() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.revoked_at is distinct from old.revoked_at or new.expires_at is distinct from old.expires_at
    or new.actions is distinct from old.actions or new.resources is distinct from old.resources
    or new.financial_limit is distinct from old.financial_limit or new.destination_restrictions is distinct from old.destination_restrictions
    or new.sensitivity_restrictions is distinct from old.sensitivity_restrictions then
    update public.delegations set revoked_at=clock_timestamp() where workspace_id=new.workspace_id and parent_delegation_id=new.id and revoked_at is null;
  end if;
  return new;
end $$;
create trigger delegation_children_invalidation after update on public.delegations for each row execute function app.invalidate_delegation_children();
