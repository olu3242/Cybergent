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
    if item.assigned_role='owner' then
      raise exception 'case is already routed to workspace owners' using errcode='P0001';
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

-- Each case owns its cursor. The existing unique (case_id, revision) index
-- gives a stable order as new reviews arrive between page requests.
create function public.customer_support_history_page(
  p_workspace uuid, p_case uuid, p_before integer default null, p_limit integer default 20
) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
  if not app.is_staff(p_workspace) or not exists (
    select 1 from public.customer_support_cases where workspace_id=p_workspace and id=p_case
  ) then raise exception 'Support case unavailable' using errcode='P0002'; end if;
  if p_limit is null or p_limit not between 1 and 20 or p_before < 1 then
    raise exception 'Invalid support history page' using errcode='22023';
  end if;
  with candidates as materialized (
    select case_id, revision, status, actor_id, reason, recorded_at from public.customer_support_history
    where workspace_id=p_workspace and case_id=p_case and (p_before is null or revision<p_before)
    order by revision desc limit (p_limit+1)
  ), page as (select * from candidates order by revision desc limit p_limit)
  select jsonb_build_object(
    'entries',coalesce((select jsonb_agg(to_jsonb(p) order by revision desc) from page p),'[]'::jsonb),
    'next_before',case when (select count(*) from candidates)>p_limit then (select min(revision) from page) end
  ) into result;
  return result;
end $$;
revoke all on function public.customer_support_history_page(uuid,uuid,integer,integer) from public,anon,service_role;
grant execute on function public.customer_support_history_page(uuid,uuid,integer,integer) to authenticated;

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
    ',not exists (select 1 from public.memberships m where m.workspace_id=c.workspace_id and m.user_id=c.assignee_id and m.role in (''owner'',c.assigned_role)) claim_available'||
    ',public.customer_support_history_page(p_workspace,c.id,null,3) history_page');
end $migration$;
