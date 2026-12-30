-- Keep one ordered display-name history for the same workspace row consumed by the app.
create table app.workspace_settings_revisions (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  revision integer not null check (revision > 0),
  display_name text,
  recorded_at timestamptz not null default clock_timestamp(),
  recorded_by uuid,
  primary key (workspace_id, revision)
);
revoke all on table app.workspace_settings_revisions from public, anon, authenticated, service_role;

create function app.record_workspace_settings_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare next_revision integer;
begin
  if tg_op = 'UPDATE' and new.name is not distinct from old.name then return new; end if;
  if length(btrim(new.name)) = 0 or new.name ~ '[[:cntrl:]]' then
    raise exception 'Enter a workspace display name without control characters' using errcode = '22023';
  end if;
  perform app.require_governance_metadata(to_jsonb(new.name));
  -- The insert/update already holds the workspace row lock, including service writes.
  select coalesce(max(revision), 0) + 1 into next_revision
    from app.workspace_settings_revisions where workspace_id = new.id;
  insert into app.workspace_settings_revisions (workspace_id, revision, display_name, recorded_by)
    values (new.id, next_revision, new.name, auth.uid());
  return new;
end $$;
revoke all on function app.record_workspace_settings_revision() from public, anon, authenticated, service_role;
create trigger record_workspace_settings_revision after insert or update of name on public.workspaces
  for each row execute function app.record_workspace_settings_revision();

-- Older installations may contain names that fail today's metadata checks. Preserve
-- the original workspace row without copying such values into retained history.
insert into app.workspace_settings_revisions (workspace_id, revision, display_name)
select id, 1, case when length(btrim(name)) > 0 and name !~ '[[:cntrl:]]'
                         and app.safe_governance_metadata(to_jsonb(name))
                   then name end
from public.workspaces;

revoke update on public.workspaces from authenticated;
drop policy ws_update on public.workspaces;

create function public.workspace_settings_history(p_workspace uuid, p_before integer default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare current_revision app.workspace_settings_revisions%rowtype; entries jsonb;
begin
  if not app.has_role(p_workspace, '{owner,security_admin,auditor}') then
    raise exception 'Workspace settings reviewer required' using errcode = '42501';
  end if;
  if p_before is not null and p_before < 1 then
    raise exception 'Invalid revision cursor' using errcode = '22023';
  end if;
  select * into strict current_revision from app.workspace_settings_revisions
    where workspace_id = p_workspace order by revision desc limit 1;
  select coalesce(jsonb_agg(to_jsonb(page) order by page.revision desc), '[]'::jsonb) into entries
    from (select revision, display_name, recorded_at, recorded_by from app.workspace_settings_revisions
          where workspace_id = p_workspace and (p_before is null or revision < p_before)
          order by revision desc limit 20) page;
  return jsonb_build_object('revision', current_revision.revision, 'display_name', current_revision.display_name, 'history', entries);
end $$;

create function public.admin_change_workspace_settings(
  p_workspace uuid, p_expected_revision integer, p_display_name text default null, p_restore_revision integer default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare current_revision integer; current_name text; desired_name text; event_type text;
begin
  perform 1 from public.memberships where workspace_id = p_workspace and user_id = auth.uid() and role = 'owner' for share;
  if not found then raise exception 'Workspace owner required' using errcode = '42501'; end if;
  if not app.mfa_fresh(600) then raise exception 'Fresh multifactor authentication required' using errcode = '42501'; end if;
  select name into strict current_name from public.workspaces where id = p_workspace for update;
  select max(revision) into current_revision from app.workspace_settings_revisions where workspace_id = p_workspace;
  if p_expected_revision is null or p_expected_revision < 1 or num_nonnulls(p_display_name, p_restore_revision) <> 1 then
    raise exception 'Supply an expected revision and one settings change' using errcode = '22023';
  end if;
  if current_revision is distinct from p_expected_revision then
    -- A lost response can be retried only against the immediate, matching
    -- receipt for this actor. Every different stale write still conflicts.
    if current_revision::bigint = p_expected_revision::bigint + 1 and
       (p_restore_revision is not null or current_name = btrim(p_display_name)) and exists (
         select 1 from public.events e where e.workspace_id = p_workspace
           and e.subject_type = 'workspace' and e.subject_id = p_workspace::text and e.actor_id = auth.uid()::text
           and e.type = case when p_restore_revision is null then 'workspace.settings.saved' else 'workspace.settings.restored' end
           and e.payload = jsonb_strip_nulls(jsonb_build_object('revision', current_revision, 'restored_from', p_restore_revision))
       ) then
      return jsonb_build_object('revision', current_revision, 'changed', false, 'replayed', true);
    end if;
    raise exception 'Workspace settings have changed. Reload and review the current revision.' using errcode = 'P0001';
  end if;
  if p_restore_revision is not null then
    select display_name into desired_name from app.workspace_settings_revisions
      where workspace_id = p_workspace and revision = p_restore_revision and revision < current_revision;
    if not found or desired_name is null then raise exception 'Restorable revision unavailable' using errcode = '22023'; end if;
    event_type := 'workspace.settings.restored';
  else
    desired_name := btrim(p_display_name);
    if length(desired_name) not between 1 and 120 or desired_name ~ '[[:cntrl:]]' then
      raise exception 'Enter a display name of 1 to 120 characters without control characters' using errcode = '22023';
    end if;
    event_type := 'workspace.settings.saved';
  end if;
  if desired_name = current_name then return jsonb_build_object('revision', current_revision, 'changed', false); end if;
  update public.workspaces set name = desired_name where id = p_workspace;
  perform app.audit(p_workspace, event_type, 'workspace', p_workspace::text, 'Workspace display name changed',
    jsonb_strip_nulls(jsonb_build_object('revision', current_revision + 1, 'restored_from', p_restore_revision)), true);
  return jsonb_build_object('revision', current_revision + 1, 'changed', true);
end $$;
revoke all on function public.workspace_settings_history(uuid, integer),
  public.admin_change_workspace_settings(uuid, integer, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.workspace_settings_history(uuid, integer),
  public.admin_change_workspace_settings(uuid, integer, text, integer) to authenticated;
