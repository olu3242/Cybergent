-- Assignment coordinates current staff. Case access still follows workspace roles.
alter table public.customer_support_cases
  add column assignee_id uuid references auth.users on delete set null,
  add column escalated_at timestamptz;

create function public.route_customer_support_case(
  p_workspace uuid, p_case uuid, p_revision integer, p_action text, p_reason text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item public.customer_support_cases;
  actor uuid := auth.uid();
begin
  select * into item from public.customer_support_cases
   where workspace_id=p_workspace and id=p_case for update;
  if item.id is null or actor is null or not app.has_role(p_workspace,array['owner'::public.workspace_role,item.assigned_role]) then
    raise exception 'current routed support role required' using errcode='42501';
  end if;
  if item.status='resolved' or item.revision is distinct from p_revision then
    raise exception 'support case changed or already resolved' using errcode='P0001';
  end if;
  if p_action is null or p_action not in ('claim','escalate') or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then
    raise exception 'bounded support routing action and reason required' using errcode='22023';
  end if;
  perform app.require_governance_metadata(to_jsonb(p_reason));
  if p_action='claim' then
    if item.assignee_id is not null and exists (
      select 1 from public.memberships where workspace_id=p_workspace and user_id=item.assignee_id
      and role in ('owner',item.assigned_role)
    ) then
      raise exception 'case already has a current assignee' using errcode='P0001';
    end if;
    update public.customer_support_cases set assignee_id=actor, status='in_review',
      first_response_at=coalesce(first_response_at,clock_timestamp()), revision=revision+1
      where id=item.id returning * into item;
  else
    if item.escalated_at is not null then
      raise exception 'case already escalated' using errcode='P0001';
    end if;
    update public.customer_support_cases set assigned_role='owner', assignee_id=null,
      escalated_at=clock_timestamp(), revision=revision+1 where id=item.id returning * into item;
  end if;
  insert into public.customer_support_history(workspace_id,case_id,revision,status,actor_id,reason)
    values(p_workspace,item.id,item.revision,case p_action when 'claim' then 'assigned' else 'escalated' end,actor,btrim(p_reason));
  perform app.audit(p_workspace,'support.'||p_action,'support_case',item.id::text,'Case routing updated',
    jsonb_build_object('revision',item.revision,'assigned_role',item.assigned_role,'assignee_id',item.assignee_id));
  return to_jsonb(item);
end $$;

revoke all on function public.route_customer_support_case(uuid,uuid,integer,text,text) from public,anon,service_role;
grant execute on function public.route_customer_support_case(uuid,uuid,integer,text,text) to authenticated;

-- Keep the existing report's role and commercial projections. The assignment
-- button needs the same current membership predicate as the claim transaction.
do $migration$
declare
  definition text := pg_get_functiondef('public.customer_service_report(uuid)'::regprocedure);
  marker text := 'c.*,app.has_role(p_workspace,array[''owner''::public.workspace_role,c.assigned_role]) can_review';
begin
  if position(marker in definition)=0 then
    raise exception 'support case report projection changed; review before migrating';
  end if;
  execute replace(definition,marker,marker||
    ',not exists (select 1 from public.memberships m where m.workspace_id=c.workspace_id and m.user_id=c.assignee_id and m.role in (''owner'',c.assigned_role)) claim_available');
end $migration$;
