// Turns the one-round-trip gateway_context() row into an engine input. Pure: the API route and the e2e test share it.
import { z } from "zod";
import {safeOperationalMetadata} from "@/lib/security/metadata";
import { deriveIdentity } from "@/lib/engine/identity";
import type { AgentContext, DecisionInput, PolicyRule } from "@/lib/engine/types";
import { coveringDelegation } from "@/lib/engine/decide";

export const DecisionBody = z.object({
  autoResume: z.boolean().optional(),
  agent: z.object({ id: z.string().min(1).max(100).nullable(), label: z.string().max(200).optional() }),
  credential: z.object({ fingerprint: z.string().min(8).max(200) }).nullable().optional(),
  connectionId: z.string().uuid(),
  action: z.string().max(100).regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/, "action must look like resource.verb"),
  resource: z.string().max(100).regex(/^[a-z0-9_-]+$/),
  sensitivity: z.enum(["public", "internal", "protected", "sensitive"]),
  destination: z.string().max(300).nullable().optional(),
  amount: z.number().finite().nonnegative().nullable().optional(),
  recordCount: z.number().int().nonnegative().nullable().optional(),
  params: z.record(z.string(), z.unknown()).refine(safeOperationalMetadata,"Use bounded opaque references; raw credentials are not accepted in action metadata").optional(),
});
export type DecisionBody = z.infer<typeof DecisionBody>;

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface GatewayContext {
  connection: { id: string; can_enforce: boolean; status: "active" | "disabled" } | null;
  policy: { version: number; rules: Row[] } | null;
  agent: Row | null;
  credential: { scope: string[]; expires_at: string; revoked_at: string | null } | null;
  delegations: {
    id: string; actions: string[]; resources: string[]; expires_at: string | null; revoked_at: string | null;
    financial_limit?: number | null; destination_restrictions?: string[] | null;
    sensitivity_restrictions?: import("@/lib/engine/types").Sensitivity[] | null;
    parent_delegation_id?: string | null; chain_verified_at?: string | null;
  }[];
}

export type Assembled =
  | { ok: false; status: number; error: string; code: string }
  | { ok: true; input: DecisionInput; agentId: string | null; agentLabel: string };

export function assembleDecision(ctx: GatewayContext, b: DecisionBody, now: Date): Assembled {
  if (!ctx.connection) return { ok: false, status: 404, error: "Unknown connection for this workspace", code: "UNKNOWN_CONNECTION" };
  // A disabled connection carries no new decisions. Earlier requests keep their connection reference and history.
  if (ctx.connection.status !== "active") return { ok: false, status: 409, error: "Connection is disabled. Do not execute.", code: "CONNECTION_DISABLED" };
  if (!ctx.policy) return { ok: false, status: 409, error: "Workspace has no active policy", code: "NO_ACTIVE_POLICY" };

  const a = ctx.agent, c = ctx.credential;
  const credentialActive = !!c && !c.revoked_at && new Date(c.expires_at).getTime() > now.getTime();
  const agent: AgentContext = a
    ? {
        id: a.id, name: a.name, origin: a.origin, operatorVerified: a.operator_verified, operator: a.operator, posture: a.posture, lifecycle: a.status ?? "active",
        // Internal agents: identity comes from the credential the gateway presented, never from a stored label.
        identity: a.origin === "internal" ? deriveIdentity({ credentialActive, runtimeBinding: a.runtime_binding }) : a.identity,
        credential: c ? { scope: c.scope, expiresAt: c.expires_at, revokedAt: c.revoked_at } : null,
        assessment: a.security_revision == null ? undefined : {
          classification: a.posture_classification ?? "insufficient_evidence",
          confidence: a.posture_confidence ?? "insufficient",
          assessedAt: a.posture_assessed_at ?? null, expiresAt: a.posture_valid_until ?? null,
          revision: a.security_revision, assessedRevision: a.posture_assessed_revision ?? null,
          policyVersion: a.posture_policy_version ?? null,
        },
      }
    : { id: "unattributed", name: b.agent.label || "Unattributed caller", origin: "unknown", identity: "unverified", operatorVerified: null, posture: "insufficient_evidence", credential: null };

  const rules: PolicyRule[] = ctx.policy.rules.map((r) => ({
    id: r.id, name: r.name, priority: r.priority, match: r.match, response: r.response, requiredApprovals: r.required_approvals, approverRoles: r.approver_roles,
  }));
  return {
    ok: true, agentId: a?.id ?? null, agentLabel: agent.name,
    input: {
      agent, rules, now, policyVersion: ctx.policy.version, enforceable: ctx.connection.can_enforce,
      proposal: { action: b.action, resource: b.resource, sensitivity: b.sensitivity, destination: b.destination ?? null, amount: b.amount ?? null, recordCount: b.recordCount ?? null, params: b.params },
      delegations: a ? ctx.delegations.map((x) => ({
        id: x.id, actions: x.actions, resources: x.resources, expiresAt: x.expires_at, revokedAt: x.revoked_at,
        financialLimit: (x as Record<string, unknown>).financial_limit as number | null | undefined,
        destinationRestrictions: ((x as Record<string, unknown>).destination_restrictions as string[] | null) ?? undefined,
        sensitivityRestrictions: ((x as Record<string, unknown>).sensitivity_restrictions as import("@/lib/engine/types").Sensitivity[] | null) ?? undefined,
        parentDelegationId: ((x as Record<string, unknown>).parent_delegation_id as string | null) ?? null,
        chainVerifiedAt: ((x as Record<string, unknown>).chain_verified_at as string | null) ?? null,
      })) : [],
    },
  };
}

/** The record_decision() payload for an engine decision. */
export function decisionPayload(a: Extract<Assembled, { ok: true }>, d: import("@/lib/engine/types").Decision, b: DecisionBody, hash: string, idem: string) {
  const source=coveringDelegation(a.input.delegations,b.action,b.resource,a.input.now);
  return {
    agent_id: a.agentId, agent_label: a.agentLabel, connection_id: b.connectionId, action: b.action, resource: b.resource, sensitivity: b.sensitivity,
    destination: b.destination ?? null, amount: b.amount ?? null, record_count: b.recordCount ?? null, params: b.params ?? {},
    binding_hash: hash, idempotency_key: idem, outcome: d.outcome, enforcement: d.enforcement, checks: d.checks, reasons: d.reasons,
    matched_rule_ids: d.matchedRuleIds, required_approvals: d.requiredApprovals, approver_roles: d.approverRoles, policy_version: d.policyVersion,
    open_incident: d.outcome === "blocked" && a.input.agent.identity === "unverified",
    credential_fingerprint:b.credential?.fingerprint??null,
    authorization_delegation_id:source?.id??null,
    expected_authority:source&&a.input.agent.credential?{
      credential:{scope:a.input.agent.credential.scope,expiresAt:a.input.agent.credential.expiresAt,revokedAt:a.input.agent.credential.revokedAt??null},
      delegation:{id:source.id,actions:source.actions,resources:source.resources,expiresAt:source.expiresAt??null,revokedAt:source.revokedAt??null,
        financialLimit:source.financialLimit??null,destinationRestrictions:source.destinationRestrictions??[],sensitivityRestrictions:source.sensitivityRestrictions??[],
        parentDelegationId:source.parentDelegationId??null,chainVerifiedAt:source.chainVerifiedAt??null},
    }:null,
  };
}
