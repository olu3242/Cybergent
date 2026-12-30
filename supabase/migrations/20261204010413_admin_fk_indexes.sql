-- Covering indexes for the workspace-consistency foreign keys added by admin_console.
create index if not exists delegations_ws_agent_idx on public.delegations (workspace_id, agent_id);
create index if not exists agent_credentials_ws_agent_idx on public.agent_credentials (workspace_id, agent_id);
create index if not exists agents_ws_connection_idx on public.agents (workspace_id, connection_id);
create index if not exists policy_rules_ws_policy_idx on public.policy_rules (workspace_id, policy_id);
