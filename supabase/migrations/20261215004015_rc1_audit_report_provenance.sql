-- RC01-ID-003: generated audit packages enter storage through the trusted server only.
-- Do not backfill provenance: legacy snapshots and their signatures remain immutable.
alter table public.audit_reports add column provenance text
  check (provenance is null or provenance = 'server_generated_v1');
comment on column public.audit_reports.provenance is
  'Server storage provenance, not a cryptographic verification claim. NULL legacy snapshots require regeneration before application distribution.';

drop policy audit_reports_create on public.audit_reports;
revoke insert, update, delete, truncate on public.audit_reports from public, anon, authenticated, service_role;
-- The existing reviewer SELECT policy remains user scoped, including retained legacy records.

create function public.store_generated_audit_report(
  p_workspace uuid, p_actor uuid, p_id uuid, p_redacted boolean, p_payload jsonb,
  p_payload_hash text, p_signature text, p_kid text, p_expires_at timestamptz
)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  -- p_actor is derived from getUser() by the server, never from request JSON.
  -- Lock live membership so a concurrent revocation cannot race this insert.
  perform 1 from public.memberships
    where workspace_id = p_workspace and user_id = p_actor
      and role in ('owner', 'security_admin', 'auditor') for share;
  if not found then raise exception 'current evidence reviewer required' using errcode = '42501'; end if;
  if p_id is null or p_redacted is null or p_payload is null
    or jsonb_typeof(p_payload) <> 'object'
    or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$'
    or length(btrim(coalesce(p_signature, ''))) = 0
    or length(btrim(coalesce(p_kid, ''))) = 0
    or p_expires_at is null or p_expires_at <= clock_timestamp()
    then raise exception 'valid generated report required' using errcode = '22023'; end if;
  insert into public.audit_reports(id, workspace_id, version, redacted, payload,
    payload_hash, signature, kid, created_by, expires_at, provenance)
  values (p_id, p_workspace, 1, p_redacted, p_payload,
    p_payload_hash, p_signature, p_kid, p_actor, p_expires_at, 'server_generated_v1');
  insert into public.evidence_access_log(workspace_id, report_id, actor_id, action)
    values (p_workspace, p_id, p_actor, 'export');
  return p_id;
end;
$$;
revoke all on function public.store_generated_audit_report(uuid,uuid,uuid,boolean,jsonb,text,text,text,timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.store_generated_audit_report(uuid,uuid,uuid,boolean,jsonb,text,text,text,timestamptz)
  to service_role;

create or replace function public.create_audit_share(p_workspace uuid,p_report uuid,p_token_hash text,p_expires_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if not app.has_role(p_workspace,array['owner']::public.workspace_role[]) then raise exception 'workspace owner required' using errcode='42501'; end if;
  if p_token_hash!~'^[0-9a-f]{64}$' or p_expires_at<=clock_timestamp() or p_expires_at>clock_timestamp()+interval '7 days' then raise exception 'valid hash and share expiry within 7 days required' using errcode='22023'; end if;
  perform id from public.audit_reports where workspace_id=p_workspace and id=p_report
    and provenance='server_generated_v1' and redacted and expires_at>=p_expires_at for share;
  if not found then raise exception 'current server-generated redacted report required; regenerate legacy reports' using errcode='P0001'; end if;
  insert into public.audit_shares(workspace_id,report_id,token_hash,scope,redactions,expires_at,created_by)
  values(p_workspace,p_report,p_token_hash,jsonb_build_object('reportId',p_report),array['identifiers','free_text','payloads','credentials','principal','destinations'],p_expires_at,auth.uid()) returning id into v_id;
  insert into public.evidence_access_log(workspace_id,report_id,share_id,actor_id,action) values(p_workspace,p_report,v_id,auth.uid(),'share.created');
  return jsonb_build_object('id',v_id,'expiresAt',p_expires_at);
end;
$$;
revoke all on function public.create_audit_share(uuid,uuid,text,timestamptz) from public,anon;
grant execute on function public.create_audit_share(uuid,uuid,text,timestamptz) to authenticated;

create or replace function public.read_audit_share(p_token_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.audit_shares; r public.audit_reports;
begin
  select * into s from public.audit_shares where token_hash=p_token_hash and revoked_at is null and expires_at>clock_timestamp() for share;
  if not found then raise exception 'audit share unavailable' using errcode='P0002'; end if;
  select * into r from public.audit_reports where id=s.report_id and workspace_id=s.workspace_id
    and provenance='server_generated_v1' and redacted and expires_at>clock_timestamp() for share;
  if not found then raise exception 'audit report unavailable; regenerate legacy reports' using errcode='P0002'; end if;
  insert into public.evidence_access_log(workspace_id,report_id,share_id,action) values(s.workspace_id,r.id,s.id,'share.read');
  return jsonb_build_object('id',r.id,'version',r.version,'redacted',true,'payload',r.payload,'payloadHash',r.payload_hash,'signature',r.signature,'kid',r.kid,'expiresAt',r.expires_at);
end;
$$;
revoke all on function public.read_audit_share(text) from public,anon,authenticated;
grant execute on function public.read_audit_share(text) to service_role;
