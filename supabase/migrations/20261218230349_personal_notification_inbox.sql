-- Personal inbox state is separate from the delivery outbox and approval ledger.
create table public.notification_acknowledgments (
  notification_id uuid not null references public.notifications on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  acknowledged_at timestamptz not null default clock_timestamp(),
  primary key (notification_id, user_id)
);
create table public.notification_inbox_preferences (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  inbox_view text not null check (inbox_view in ('all', 'awaiting')),
  primary key (workspace_id, user_id)
);

-- A contact label alone cannot bind a notice to a signed-in user.
create function app.notification_targets_member(n public.notifications)
returns boolean language sql stable security invoker set search_path = '' as $$
  select app.has_role(n.workspace_id, array[n.recipient_role])
    and (n.recipient_user = auth.uid() or
      (n.recipient_user is null and n.recipient_contact is null and n.recipient_role <> 'external_contact'))
$$;
revoke all on function app.notification_targets_member(public.notifications) from public, anon;
grant execute on function app.notification_targets_member(public.notifications) to authenticated;

alter table public.notification_acknowledgments enable row level security;
alter table public.notification_inbox_preferences enable row level security;
create policy own_notification_acknowledgments on public.notification_acknowledgments for select to authenticated using (
  user_id = auth.uid() and exists (
    select 1 from public.notifications n where n.id = notification_id and app.notification_targets_member(n)
  )
);
create policy own_notification_inbox_preferences on public.notification_inbox_preferences for select to authenticated using (
  user_id = auth.uid() and app.has_role(workspace_id)
);
revoke all on public.notification_acknowledgments, public.notification_inbox_preferences from public, anon, authenticated;
grant select on public.notification_acknowledgments, public.notification_inbox_preferences to authenticated;

create function public.notification_inbox(p_workspace uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  selection text;
  notices jsonb;
begin
  if auth.uid() is null or not app.has_role(p_workspace) then
    raise exception 'workspace membership required' using errcode = '42501';
  end if;
  select inbox_view into selection from public.notification_inbox_preferences
    where workspace_id = p_workspace and user_id = auth.uid();
  selection := coalesce(selection, 'all');
  select coalesce(jsonb_agg(to_jsonb(item) order by item."createdAt" desc, item.id desc), '[]'::jsonb) into notices
  from (
    select n.id, n.title, n.recipient_role as "recipientRole", n.channel, n.status, n.created_at as "createdAt",
      coalesce(app.notification_targets_member(n), false) as "canAcknowledge", a.acknowledged_at as "acknowledgedAt"
    from public.notifications n
    left join public.notification_acknowledgments a on a.notification_id = n.id and a.user_id = auth.uid()
    where n.workspace_id = p_workspace and
      (selection = 'all' or (a.notification_id is null and app.notification_targets_member(n)))
    order by n.created_at desc, n.id desc limit 100
  ) item;
  return jsonb_build_object('view', selection, 'rows', notices);
end $$;

create function public.update_notification_inbox(p_workspace uuid, p_notification uuid default null, p_view text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  acknowledged timestamptz;
begin
  if actor is null then raise exception 'sign in required' using errcode = '28000'; end if;
  if (p_notification is null) = (p_view is null) or p_view not in ('all','awaiting') then
    raise exception 'select one valid inbox action' using errcode = '22023';
  end if;
  if p_notification is null then
    perform 1 from public.memberships where workspace_id = p_workspace and user_id = actor for share;
    if not found then raise exception 'workspace membership required' using errcode = '42501'; end if;
    insert into public.notification_inbox_preferences(workspace_id, user_id, inbox_view) values (p_workspace, actor, p_view)
      on conflict (workspace_id, user_id) do update set inbox_view = excluded.inbox_view;
    return jsonb_build_object('view', p_view);
  end if;
  perform 1 from public.notifications n join public.memberships m
    on m.workspace_id = n.workspace_id and m.role = n.recipient_role and m.user_id = actor
    where n.workspace_id = p_workspace and n.id = p_notification and app.notification_targets_member(n)
    for share of m, n;
  if not found then raise exception 'notification unavailable for acknowledgment' using errcode = 'P0002'; end if;
  insert into public.notification_acknowledgments(notification_id, user_id) values (p_notification, actor)
    on conflict (notification_id, user_id) do nothing;
  select acknowledged_at into strict acknowledged from public.notification_acknowledgments
    where notification_id = p_notification and user_id = actor;
  return jsonb_build_object('notificationId', p_notification, 'acknowledgedAt', acknowledged);
end $$;
revoke all on function public.notification_inbox(uuid), public.update_notification_inbox(uuid,uuid,text) from public, anon, service_role;
grant execute on function public.notification_inbox(uuid), public.update_notification_inbox(uuid,uuid,text) to authenticated;
