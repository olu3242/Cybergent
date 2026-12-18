import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import * as S from "@/lib/admin/schemas";
import { decide, deriveIdentity, type AgentContext, type Decision, type Delegation, type PolicyRule } from "@/lib/engine";
import { env } from "@/lib/env";
import { generateApiKey, hmacHex, maskedKey } from "@/lib/keys";

// Every mutation runs as the signed-in user (RLS + SECURITY DEFINER admin_* functions re-check role and workspace).
// The dispatcher's role check is for clear errors; the database is the authority.
type Ctx = { db: SupabaseClient; ws: string; userId: string };
type Result = { status?: number; body: unknown } | { error: { code?: string; message: string } } | { problem: { status: number; error: string; code: string } };
interface Op<T extends z.ZodTypeAny> { area: S.AdminArea; body: T; run: (c: Ctx, b: z.infer<T>) => Promise<Result> }
const op = <T extends z.ZodTypeAny>(o: Op<T>) => o;
const rpc = async (c: Ctx, fn: string, args: Record<string, unknown>): Promise<Result> => {
  const { data, error } = await c.db.rpc(fn, args);
  return error ? { error } : { body: data };
};

async function issueKey(c: Ctx, name: string | null, scopes: string[] | null, rotateFrom: string | null, connection: string | null = null, broadCompatibility = false, expiresAt: string | null = null): Promise<Result> {
  if (!env.CG_HASH_PEPPER) return { problem: { status: 503, error: "Key issuance needs CG_HASH_PEPPER configured on the server", code: "NOT_CONFIGURED" } };
  const { key, prefix } = generateApiKey();
  const hash = await hmacHex(env.CG_HASH_PEPPER, key);
  const { data, error } = await c.db.rpc("admin_issue_api_key", { p_workspace: c.ws, p_name: name, p_prefix: prefix, p_hash: hash, p_scopes: scopes, p_rotate_from: rotateFrom, p_connection: connection, p_allow_broad: broadCompatibility, p_expires_at: expiresAt });
  if (error) return { error };
  // The raw key exists only in this response. It is never stored, logged or returned again.
  return { status: 201, body: { ...data, key, masked: maskedKey(prefix) } };
}

const toRule = (r: S.RuleInput, i: number): PolicyRule => ({
  id: `rule-${i}`, name: r.name, priority: r.priority, match: r.match, response: r.response, requiredApprovals: r.required_approvals, approverRoles: r.approver_roles,
});

export const OPS = {
  "workspace.settings.save": op({ area: "settings", body: S.WorkspaceSettingsSave, run: (c, b) => rpc(c, "admin_change_workspace_settings", {
    p_workspace: c.ws, p_expected_revision: b.expectedRevision, p_display_name: b.displayName,
  }) }),
  "workspace.settings.restore": op({ area: "settings", body: S.WorkspaceSettingsRestore, run: (c, b) => rpc(c, "admin_change_workspace_settings", {
    p_workspace: c.ws, p_expected_revision: b.expectedRevision, p_restore_revision: b.restoreRevision,
  }) }),
  "connection.save": op({ area: "connections", body: S.ConnectionSave, run: (c, b) => rpc(c, "admin_save_connection", {
    p_workspace: c.ws, p_id: b.id ?? null,
    p: { name: b.name, kind: b.kind, primary_capability: b.primaryCapability ?? null, can_discover: b.canDiscover, can_verify: b.canVerify, can_enforce: b.canEnforce, can_confirm: b.canConfirm },
  }) }),
  "connection.status": op({ area: "connections", body: S.ConnectionStatus, run: (c, b) => rpc(c, "admin_set_connection_status", { p_workspace: c.ws, p_id: b.id, p_status: b.status }) }),

  "agent.save": op({ area: "agents", body: S.AgentSave, run: (c, b) => rpc(c, "admin_save_agent", {
    p_workspace: c.ws, p_id: b.id ?? null,
    p: { stable_id: b.stableId, name: b.name, owner: b.owner ?? null, operator: b.operator ?? null, runtime_binding: b.runtimeBinding ?? null, connection_id: b.connectionId ?? null, status: b.status, origin: "internal" },
  }) }),
  "credential.add": op({ area: "agents", body: S.CredentialAdd, run: (c, b) => rpc(c, "admin_add_credential", {
    p_workspace: c.ws, p_agent: b.agentId, p: { kind: b.kind, fingerprint: b.fingerprint, scope: b.scope, expires_at: b.expiresAt },
  }) }),
  "credential.revoke": op({ area: "agents", body: S.ById, run: (c, b) => rpc(c, "admin_revoke_credential", { p_workspace: c.ws, p_id: b.id }) }),
  "delegation.create": op({ area: "agents", body: S.DelegationCreate, run: (c, b) => rpc(c, "admin_create_delegation", {
    p_workspace: c.ws, p_agent: b.agentId, p: { principal: b.principal, actions: b.actions, resources: b.resources, expires_at: b.expiresAt },
  }) }),
  "delegation.revoke": op({ area: "agents", body: S.ById, run: (c, b) => rpc(c, "admin_revoke_delegation", { p_workspace: c.ws, p_id: b.id }) }),

  "key.issue": op({ area: "keys", body: S.KeyIssue, run: (c, b) => issueKey(c, b.name, b.scopes, null, b.connectionId ?? null, b.broadCompatibility, b.expiresAt ?? null) }),
  "key.rotate": op({ area: "keys", body: S.ById, run: (c, b) => issueKey(c, null, null, b.id) }),
  "key.revoke": op({ area: "keys", body: S.ById, run: (c, b) => rpc(c, "admin_revoke_api_key", { p_workspace: c.ws, p_id: b.id }) }),

  "policy.draft": op({ area: "policies", body: S.PolicyDiscard.partial(), run: (c) => rpc(c, "admin_create_policy_draft", { p_workspace: c.ws }) }),
  "policy.save": op({ area: "policies", body: S.PolicySave, run: (c, b) => rpc(c, "admin_save_policy_draft", {
    p_workspace: c.ws, p_policy: b.policyId, p_revision: b.revision, p_name: b.name, p_rules: b.rules,
  }) }),
  "policy.discard": op({ area: "policies", body: S.PolicyDiscard, run: (c, b) => rpc(c, "admin_discard_policy_draft", { p_workspace: c.ws, p_policy: b.policyId }) }),
  "policy.publish": op({ area: "policies", body: S.PolicyPublish, run: (c, b) => rpc(c, "admin_publish_policy", { p_workspace: c.ws, p_policy: b.policyId, p_expected_active: b.expectedActive }) }),

  // Side-effect free: reads through RLS and evaluates with the production engine. Writes nothing.
  "policy.preview": op({ area: "policies", body: S.PolicyPreview, run: async (c, b) => {
    const s = b.scenario, now = new Date();
    const [active, agentRes] = await Promise.all([
      c.db.from("policies").select("version, policy_rules(*)").eq("workspace_id", c.ws).eq("status", "active").maybeSingle(),
      s.agentStableId ? c.db.from("agents").select("*, delegations(id, actions, resources, expires_at, revoked_at), agent_credentials(scope, expires_at, revoked_at)").eq("workspace_id", c.ws).eq("stable_id", s.agentStableId).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const a = agentRes.data as Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
    const cred = a?.agent_credentials?.find((x: { revoked_at: string | null; expires_at: string }) => !x.revoked_at && new Date(x.expires_at) > now);
    const presented = s.credentialPresented && cred ? cred : null;
    const agent: AgentContext = a
      ? { id: a.id, name: a.name, origin: a.origin, operatorVerified: a.operator_verified, operator: a.operator, posture: a.posture, lifecycle: a.status,
          identity: a.origin === "internal" ? deriveIdentity({ credentialActive: !!presented, runtimeBinding: a.runtime_binding }) : a.identity,
          credential: presented ? { scope: presented.scope, expiresAt: presented.expires_at, revokedAt: null } : null }
      : { id: "preview-agent", name: "Unregistered caller", origin: "unknown", identity: "unverified", operatorVerified: null, posture: "insufficient_evidence", credential: null };
    const delegations: Delegation[] = (a?.delegations ?? []).map((d: Record<string, any>) => ({ id: d.id, actions: d.actions, resources: d.resources, expiresAt: d.expires_at, revokedAt: d.revoked_at })); // eslint-disable-line @typescript-eslint/no-explicit-any
    const proposal = { action: s.action, resource: s.resource, sensitivity: s.sensitivity, destination: s.destination ?? null, amount: s.amount ?? null, recordCount: s.recordCount ?? null };
    const run = (rules: PolicyRule[], version: number): Decision => decide({ agent, delegations, proposal, rules, enforceable: true, policyVersion: version, now });
    const activeRules: PolicyRule[] = ((active.data?.policy_rules ?? []) as Record<string, any>[]).map((r) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      id: r.id, name: r.name, priority: r.priority, match: r.match, response: r.response, requiredApprovals: r.required_approvals, approverRoles: r.approver_roles,
    }));
    const activeVersion = active.data?.version ?? 0;
    return { body: {
      agent: { name: agent.name, identity: agent.identity, lifecycle: agent.lifecycle ?? null, credentialPresented: !!presented },
      draft: run(b.rules.map(toRule), activeVersion + 1), active: active.data ? run(activeRules, activeVersion) : null,
      note: "Preview only. Nothing was recorded and no request was created.",
    } };
  } }),
} as const;
export type OpName = keyof typeof OPS;
