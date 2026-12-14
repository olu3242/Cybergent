-- Vertical 1: delegation restrictions at the gateway and signed passport exports.

create table public.passport_exports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  agent_id uuid not null references public.agents on delete cascade,
  version int not null default 1,
  payload jsonb not null,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  signature text not null,
  signed_by uuid not null references auth.users,
  signed_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (workspace_id, agent_id, payload_hash)
);
create index passport_exports_ws_idx on public.passport_exports (workspace_id, signed_at desc);

alter table public.passport_exports enable row level security;
create policy passport_exports_read on public.passport_exports for select to authenticated
  using (app.is_staff(workspace_id));
create policy passport_exports_insert on public.passport_exports for insert to authenticated
  with check (app.has_role(workspace_id, array['owner','security_admin']::public.workspace_role[])
    and signed_by = (select auth.uid()));
create policy passport_exports_revoke on public.passport_exports for update to authenticated
  using (app.has_role(workspace_id, array['owner','security_admin']::public.workspace_role[]))
  with check (app.has_role(workspace_id, array['owner','security_admin']::public.workspace_role[]));

create or replace function public.gateway_context(p_workspace uuid, p_connection uuid, p_agent_stable_id text, p_fingerprint text) returns jsonb
language sql stable security definer set search_path = public as $$
  with a as (select * from agents where workspace_id = p_workspace and stable_id = p_agent_stable_id)
  select jsonb_build_object(
    'connection', (select jsonb_build_object('id', id, 'can_enforce', can_enforce, 'status', status) from connections where id = p_connection and workspace_id = p_workspace),
    'policy', (select jsonb_build_object('version', p.version, 'rules',
        coalesce((select jsonb_agg(jsonb_build_object(
          'id',r.id,'name',r.name,'priority',r.priority,'match',r.match,'response',r.response,
          'required_approvals',r.required_approvals,'approver_roles',r.approver_roles) order by r.priority)
          from policy_rules r where r.policy_id = p.id), '[]'::jsonb))
      from policies p where p.workspace_id = p_workspace and p.status = 'active'),
    'agent', (select to_jsonb(a) from a),
    'credential', (select jsonb_build_object('scope', c.scope, 'expires_at', c.expires_at, 'revoked_at', c.revoked_at)
      from agent_credentials c join a on a.id = c.agent_id where c.workspace_id = p_workspace and c.fingerprint = p_fingerprint),
    'delegations', coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'actions', d.actions, 'resources', d.resources,
      'expires_at', d.expires_at, 'revoked_at', d.revoked_at,
      'financial_limit', d.financial_limit,
      'destination_restrictions', d.destination_restrictions,
      'sensitivity_restrictions', d.sensitivity_restrictions,
      'parent_delegation_id', d.parent_delegation_id,
      'chain_verified_at', d.chain_verified_at))
      from delegations d join a on a.id = d.agent_id where d.workspace_id = p_workspace), '[]'::jsonb)
  )
$$;
