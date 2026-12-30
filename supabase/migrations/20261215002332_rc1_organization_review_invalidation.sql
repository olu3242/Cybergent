-- RC01-ID-002: a reversed evidence review must invalidate derived assurance in
-- the same transaction. Existing organization/evidence triggers fence posture.
create or replace function public.review_organization_evidence(p_workspace uuid,p_evidence uuid,p_approve boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.organization_evidence; v_was_verified boolean;
begin
  if not app.has_role(p_workspace,array['owner','security_admin']::public.workspace_role[]) then raise exception 'permission denied' using errcode='42501'; end if;
  if p_approve is null then raise exception 'review decision required' using errcode='22023'; end if;
  select * into v from public.organization_evidence where id=p_evidence and workspace_id=p_workspace for update;
  if not found then raise exception 'unknown evidence' using errcode='P0002'; end if;
  if v.submitted_by is null or v.submitted_by=auth.uid() or v.kind in ('domain_control','independent_review') then
    raise exception 'independent reviewer required; OV-3 review is unavailable' using errcode='42501';
  end if;
  if v.revoked_at is not null or v.expires_at<=clock_timestamp() then raise exception 'evidence expired or revoked' using errcode='P0001'; end if;
  v_was_verified := v.assurance='verified';
  update public.organization_evidence set assurance=case when p_approve then 'verified'::public.assurance else 'unknown'::public.assurance end,
    reviewed_by=auth.uid(),reviewed_at=clock_timestamp() where id=v.id returning * into v;
  if not p_approve and v_was_verified then
    update public.organizations set assurance='OV-0',
      status=case when revoked_at is not null or status='revoked' then 'revoked' else 'under_review' end,
      reassessment_at=clock_timestamp()
      where id=v.organization_id and workspace_id=p_workspace;
  end if;
  insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome)
  values(p_workspace,'organization.evidence.review','user',auth.uid()::text,'organization',v.organization_id::text,'Organization evidence independently reviewed',v.assurance::text);
  return jsonb_build_object('id',v.id,'assurance',v.assurance);
end;
$$;
revoke all on function public.review_organization_evidence(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.review_organization_evidence(uuid,uuid,boolean) to authenticated;

-- Repair derived current assurance if an earlier review already removed its
-- required proof. Preserve revoked records and require explicit reassessment.
update public.organizations o set assurance='OV-0',status='under_review',reassessment_at=clock_timestamp()
where o.status='verified' and o.revoked_at is null and o.assurance in ('OV-1','OV-2') and (
  not exists(select 1 from public.organization_evidence e
    where e.workspace_id=o.workspace_id and e.organization_id=o.id
      and e.kind='domain_control' and e.assurance='verified' and e.revoked_at is null
      and e.expires_at>=o.expires_at and e.payload->>'domain'=o.domain)
  or (o.assurance='OV-2' and (select count(distinct e.kind) from public.organization_evidence e
    where e.workspace_id=o.workspace_id and e.organization_id=o.id
      and e.kind in ('business_registration','representative_authority') and e.assurance='verified'
      and e.reviewed_by is not null and e.submitted_by is distinct from e.reviewed_by
      and e.revoked_at is null and e.expires_at>=o.expires_at)<2)
);
