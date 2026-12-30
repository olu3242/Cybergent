-- W06 reuses existing evidence, incidents, findings and audit_shares.
create table public.audit_control_catalogue(
  key text not null,version integer not null check(version>0),title text not null,
  guidance text not null,source_url text not null,primary key(key,version)
);
insert into public.audit_control_catalogue values
 ('identity',1,'Cryptographic identity','Identity and authorization are evaluated separately','https://csrc.nist.gov/pubs/sp/800/207/final'),
 ('delegation',1,'Bounded delegated authority','No authority derived from untrusted model content','https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html'),
 ('proof_of_possession',1,'Sender-constrained credentials','DPoP binds token use to the demonstrated key','https://www.rfc-editor.org/rfc/rfc9449.html'),
 ('accountability',1,'Attributable decision and outcome evidence','Capture actor, approval, target, decision and downstream outcome','https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html');
alter table public.audit_control_catalogue enable row level security;
create policy audit_controls_read on public.audit_control_catalogue for select to authenticated using(true);
grant select on public.audit_control_catalogue to authenticated,service_role;
create trigger audit_controls_immutable before update or delete on public.audit_control_catalogue for each row execute function app.append_only();

create table public.audit_reports(
  id uuid primary key,workspace_id uuid not null references public.workspaces,version integer not null default 1,
  redacted boolean not null,payload jsonb not null,payload_hash text not null check(payload_hash~'^[0-9a-f]{64}$'),
  signature text not null,kid text not null,created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),expires_at timestamptz not null,
  unique(workspace_id,id)
);
create index audit_reports_ws_created on public.audit_reports(workspace_id,created_at desc);
alter table public.audit_reports enable row level security;
create policy audit_reports_read on public.audit_reports for select to authenticated using(app.has_role(workspace_id,array['owner','security_admin','auditor']::public.workspace_role[]));
create policy audit_reports_create on public.audit_reports for insert to authenticated with check(app.has_role(workspace_id,array['owner','security_admin','auditor']::public.workspace_role[]) and created_by=(select auth.uid()));
grant select,insert on public.audit_reports to authenticated;
grant all on public.audit_reports to service_role;
create trigger audit_reports_immutable before update or delete on public.audit_reports for each row execute function app.append_only();

alter table public.audit_shares add column report_id uuid;
alter table public.audit_shares add constraint audit_shares_report_same_tenant foreign key(workspace_id,report_id) references public.audit_reports(workspace_id,id);
drop policy shares_write on public.audit_shares;
revoke insert,update,delete on public.audit_shares from authenticated;

create table public.evidence_access_log(
  id bigint generated always as identity primary key,workspace_id uuid not null references public.workspaces,
  report_id uuid,share_id uuid,actor_id uuid,action text not null,recorded_at timestamptz not null default now()
);
alter table public.evidence_access_log enable row level security;
create policy evidence_access_read on public.evidence_access_log for select to authenticated using(app.has_role(workspace_id,array['owner','auditor']::public.workspace_role[]));
grant select on public.evidence_access_log to authenticated;
grant all on public.evidence_access_log to service_role;
grant usage on sequence public.evidence_access_log_id_seq to service_role;
create trigger evidence_access_immutable before update or delete on public.evidence_access_log for each row execute function app.append_only();

create table public.evidence_retention_policies(
  workspace_id uuid primary key references public.workspaces,retention_days integer not null default 365 check(retention_days between 30 and 3650),
  legal_hold boolean not null default false,legal_hold_reason text,changed_by uuid not null references auth.users,changed_at timestamptz not null default now(),
  check(not legal_hold or length(btrim(legal_hold_reason))>=8)
);
alter table public.evidence_retention_policies enable row level security;
create policy evidence_retention_read on public.evidence_retention_policies for select to authenticated using(app.has_role(workspace_id,array['owner','security_admin','auditor']::public.workspace_role[]));
grant select on public.evidence_retention_policies to authenticated;
grant all on public.evidence_retention_policies to service_role;

create function public.set_evidence_retention(p_workspace uuid,p_days integer,p_legal_hold boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not app.has_role(p_workspace,array['owner']::public.workspace_role[]) then raise exception 'workspace owner required' using errcode='42501'; end if;
  if p_days not between 30 and 3650 or (p_legal_hold and length(btrim(coalesce(p_reason,'')))<8) then raise exception 'valid retention and legal-hold reason required' using errcode='22023'; end if;
  insert into public.evidence_retention_policies(workspace_id,retention_days,legal_hold,legal_hold_reason,changed_by)
  values(p_workspace,p_days,p_legal_hold,p_reason,auth.uid()) on conflict(workspace_id) do update set retention_days=excluded.retention_days,legal_hold=excluded.legal_hold,
    legal_hold_reason=excluded.legal_hold_reason,changed_by=excluded.changed_by,changed_at=clock_timestamp();
  insert into public.events(workspace_id,type,actor_type,actor_id,summary,outcome) values(p_workspace,'evidence.retention.configured','user',auth.uid()::text,'Evidence retention and legal hold policy updated','configured');
  return jsonb_build_object('retentionDays',p_days,'legalHold',p_legal_hold,'purgingEnabled',false);
end;
$$;
revoke all on function public.set_evidence_retention(uuid,integer,boolean,text) from public,anon;
grant execute on function public.set_evidence_retention(uuid,integer,boolean,text) to authenticated;

create function public.record_evidence_access(p_workspace uuid,p_report uuid,p_action text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.has_role(p_workspace,array['owner','security_admin','auditor']::public.workspace_role[]) then raise exception 'evidence reviewer required' using errcode='42501'; end if;
  if p_action not in ('export','read','pdf') then raise exception 'invalid access action' using errcode='22023'; end if;
  if p_report is not null and not exists(select 1 from public.audit_reports where id=p_report and workspace_id=p_workspace) then raise exception 'report not found' using errcode='P0002'; end if;
  insert into public.evidence_access_log(workspace_id,report_id,actor_id,action) values(p_workspace,p_report,auth.uid(),p_action);
end;
$$;
revoke all on function public.record_evidence_access(uuid,uuid,text) from public,anon;
grant execute on function public.record_evidence_access(uuid,uuid,text) to authenticated;

create function public.create_audit_share(p_workspace uuid,p_report uuid,p_token_hash text,p_expires_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if not app.has_role(p_workspace,array['owner']::public.workspace_role[]) then raise exception 'workspace owner required' using errcode='42501'; end if;
  if p_token_hash!~'^[0-9a-f]{64}$' or p_expires_at<=clock_timestamp() or p_expires_at>clock_timestamp()+interval '7 days' then raise exception 'valid hash and share expiry within 7 days required' using errcode='22023'; end if;
  perform id from public.audit_reports where workspace_id=p_workspace and id=p_report and redacted and expires_at>=p_expires_at for share;
  if not found then raise exception 'current redacted report required' using errcode='P0001'; end if;
  insert into public.audit_shares(workspace_id,report_id,token_hash,scope,redactions,expires_at,created_by)
  values(p_workspace,p_report,p_token_hash,jsonb_build_object('reportId',p_report),array['identifiers','free_text','payloads','credentials','principal','destinations'],p_expires_at,auth.uid()) returning id into v_id;
  insert into public.evidence_access_log(workspace_id,report_id,share_id,actor_id,action) values(p_workspace,p_report,v_id,auth.uid(),'share.created');
  return jsonb_build_object('id',v_id,'expiresAt',p_expires_at);
end;
$$;
revoke all on function public.create_audit_share(uuid,uuid,text,timestamptz) from public,anon;
grant execute on function public.create_audit_share(uuid,uuid,text,timestamptz) to authenticated;

create function public.revoke_audit_share(p_workspace uuid,p_share uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.audit_shares;
begin
  if not app.has_role(p_workspace,array['owner']::public.workspace_role[]) then raise exception 'workspace owner required' using errcode='42501'; end if;
  update public.audit_shares set revoked_at=clock_timestamp() where workspace_id=p_workspace and id=p_share and revoked_at is null returning * into v;
  if not found then raise exception 'active share not found' using errcode='P0002'; end if;
  insert into public.evidence_access_log(workspace_id,report_id,share_id,actor_id,action) values(p_workspace,v.report_id,v.id,auth.uid(),'share.revoked');
  return jsonb_build_object('id',v.id,'revokedAt',v.revoked_at);
end;
$$;
revoke all on function public.revoke_audit_share(uuid,uuid) from public,anon;
grant execute on function public.revoke_audit_share(uuid,uuid) to authenticated;

create function public.read_audit_share(p_token_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.audit_shares; r public.audit_reports;
begin
  select * into s from public.audit_shares where token_hash=p_token_hash and revoked_at is null and expires_at>clock_timestamp() for share;
  if not found then raise exception 'audit share unavailable' using errcode='P0002'; end if;
  select * into r from public.audit_reports where id=s.report_id and workspace_id=s.workspace_id and redacted and expires_at>clock_timestamp() for share;
  if not found then raise exception 'audit report unavailable' using errcode='P0002'; end if;
  insert into public.evidence_access_log(workspace_id,report_id,share_id,action) values(s.workspace_id,r.id,s.id,'share.read');
  return jsonb_build_object('id',r.id,'version',r.version,'redacted',true,'payload',r.payload,'payloadHash',r.payload_hash,'signature',r.signature,'kid',r.kid,'expiresAt',r.expires_at);
end;
$$;
revoke all on function public.read_audit_share(text) from public,anon,authenticated;
grant execute on function public.read_audit_share(text) to service_role;
