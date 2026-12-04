-- Hardening from Supabase advisors (security + performance). Behaviour-preserving.

-- 1. Pin search_path on trigger functions (all references are schema-qualified or pg_catalog).
alter function app.append_only() set search_path = '';
alter function app.guard_policy_rules() set search_path = '';
alter function app.chain_evidence() set search_path = '';

-- 2. Supabase grants EXECUTE to anon directly (not via PUBLIC), so revoke it explicitly.
revoke execute on function public.create_workspace(text, text) from public, anon;
revoke execute on function public.member_security(uuid) from public, anon;
-- Future objects in public: no anon access unless granted on purpose.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 3. One permissive policy per (role, action): split `for all` writers into insert/update/delete.
do $$
declare r record;
begin
  for r in select * from (values
    ('memberships',       'mem_write',    '{owner}'),
    ('connections',       'conn_write',   '{owner,integration_admin}'),
    ('agents',            'agents_write', '{owner,security_admin}'),
    ('agent_credentials', 'creds_write',  '{owner,security_admin}'),
    ('delegations',       'deleg_write',  '{owner,security_admin}'),
    ('policies',          'pol_write',    '{owner,security_admin}'),
    ('policy_rules',      'rules_write',  '{owner,security_admin}')
  ) as t(tbl, pol, roles) loop
    execute format('drop policy %I on public.%I', r.pol, r.tbl);
    execute format('create policy %I on public.%I for insert to authenticated with check (app.has_role(workspace_id, %L))', r.pol || '_ins', r.tbl, r.roles);
    execute format('create policy %I on public.%I for update to authenticated using (app.has_role(workspace_id, %L)) with check (app.has_role(workspace_id, %L))', r.pol || '_upd', r.tbl, r.roles, r.roles);
    execute format('create policy %I on public.%I for delete to authenticated using (app.has_role(workspace_id, %L))', r.pol || '_del', r.tbl, r.roles);
  end loop;
end $$;

-- 4. Evaluate auth.uid() once per statement, not per row.
alter policy pa_self on public.platform_admins using (user_id = (select auth.uid()));
alter policy shares_write on public.audit_shares with check (app.has_role(workspace_id, '{owner}') and created_by = (select auth.uid()));

-- 5. Cover foreign keys (cascade deletes and joins).
create index if not exists action_requests_agent_idx      on public.action_requests (agent_id);
create index if not exists action_requests_connection_idx on public.action_requests (connection_id);
create index if not exists agent_credentials_agent_idx    on public.agent_credentials (agent_id);
create index if not exists agents_connection_idx          on public.agents (connection_id);
create index if not exists api_keys_ws_idx                on public.api_keys (workspace_id);
create index if not exists api_keys_created_by_idx        on public.api_keys (created_by);
create index if not exists approval_votes_ws_idx          on public.approval_votes (workspace_id);
create index if not exists approval_votes_approver_idx    on public.approval_votes (approver_id);
create index if not exists audit_shares_ws_idx            on public.audit_shares (workspace_id);
create index if not exists audit_shares_created_by_idx    on public.audit_shares (created_by);
create index if not exists delegations_ws_idx             on public.delegations (workspace_id);
create index if not exists delegations_created_by_idx     on public.delegations (created_by);
create index if not exists evidence_incident_idx          on public.evidence (incident_id);
create index if not exists evidence_request_idx           on public.evidence (request_id);
create index if not exists incident_steps_ws_idx          on public.incident_steps (workspace_id);
create index if not exists incidents_agent_idx            on public.incidents (agent_id);
create index if not exists incidents_request_idx          on public.incidents (request_id);
create index if not exists notifications_event_idx        on public.notifications (event_id);
create index if not exists notifications_ws_idx           on public.notifications (workspace_id);
create index if not exists policies_created_by_idx        on public.policies (created_by);
create index if not exists policy_rules_ws_idx            on public.policy_rules (workspace_id);
