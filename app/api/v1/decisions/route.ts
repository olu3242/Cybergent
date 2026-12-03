import { z } from "zod";
import { bindingHash, decide, type AgentContext, type PolicyRule } from "@/lib/engine";
import { authenticateGateway } from "@/lib/server/gateway";
import { fromPg, json, problem } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

// POST /api/v1/decisions — called by an enforcement point BEFORE a protected action runs.
// Headers: Authorization: Bearer cg_live_…, Idempotency-Key: <8-200 chars>
const Body = z.object({
  agent: z.object({ id: z.string().min(1).max(100).nullable(), label: z.string().max(200).optional() }),
  credential: z.object({ fingerprint: z.string().min(8).max(200) }).nullable().optional(),
  connectionId: z.string().uuid(),
  action: z.string().max(100).regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/, "action must look like resource.verb"),
  resource: z.string().max(100).regex(/^[a-z0-9_-]+$/),
  sensitivity: z.enum(["public", "internal", "protected", "sensitive"]),
  destination: z.string().max(300).nullable().optional(),
  amount: z.number().finite().nonnegative().nullable().optional(),
  recordCount: z.number().int().nonnegative().nullable().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: Request) {
  const auth = await authenticateGateway(req);
  if (!auth.ok) return problem(auth.status, auth.error);
  if (!rateLimit("dec:" + auth.keyId, 120, 20)) return problem(429, "Rate limit exceeded", { retryAfter: 1 });

  const idem = req.headers.get("idempotency-key");
  if (!idem || idem.length < 8 || idem.length > 200) return problem(400, "Idempotency-Key header (8-200 chars) is required");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid request", { issues: parsed.error.issues });
  const b = parsed.data, db = auth.admin, W = auth.workspaceId, now = new Date();

  const [agentRes, connRes, polRes] = await Promise.all([
    b.agent.id ? db.from("agents").select("*").eq("workspace_id", W).eq("stable_id", b.agent.id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("connections").select("id, can_enforce").eq("workspace_id", W).eq("id", b.connectionId).maybeSingle(),
    db.from("policies").select("version, policy_rules(*)").eq("workspace_id", W).eq("status", "active").maybeSingle(),
  ]);
  if (!connRes.data) return problem(404, "Unknown connection for this workspace");
  if (!polRes.data) return problem(409, "Workspace has no active policy");

  const a = agentRes.data;
  const [creds, delegs] = a ? await Promise.all([
    b.credential ? db.from("agent_credentials").select("scope, expires_at, revoked_at").eq("workspace_id", W).eq("agent_id", a.id).eq("fingerprint", b.credential.fingerprint).maybeSingle() : Promise.resolve({ data: null }),
    db.from("delegations").select("id, actions, resources, expires_at, revoked_at").eq("workspace_id", W).eq("agent_id", a.id),
  ]) : [{ data: null }, { data: [] }];

  const agent: AgentContext = a
    ? { id: a.id, name: a.name, origin: a.origin, identity: a.identity, operatorVerified: a.operator_verified, operator: a.operator, posture: a.posture,
        credential: creds.data ? { scope: creds.data.scope, expiresAt: creds.data.expires_at, revokedAt: creds.data.revoked_at } : null }
    : { id: "unattributed", name: b.agent.label || "Unattributed caller", origin: "unknown", identity: "unverified", operatorVerified: null, posture: "insufficient_evidence", credential: null };

  const rules: PolicyRule[] = (polRes.data.policy_rules as Record<string, any>[]) // eslint-disable-line @typescript-eslint/no-explicit-any
    .map((r) => ({
    id: r["id"], name: r["name"], priority: r["priority"], match: r["match"], response: r["response"], requiredApprovals: r["required_approvals"], approverRoles: r["approver_roles"],
  }));
  const proposal = { action: b.action, resource: b.resource, sensitivity: b.sensitivity, destination: b.destination ?? null, amount: b.amount ?? null, recordCount: b.recordCount ?? null, params: b.params };
  const d = decide({
    agent, rules, proposal, now, policyVersion: polRes.data.version, enforceable: connRes.data.can_enforce,
    delegations: (delegs.data ?? []).map((x) => ({ id: x.id, actions: x.actions, resources: x.resources, expiresAt: x.expires_at, revokedAt: x.revoked_at })),
  });
  const hash = await bindingHash(agent.id, proposal);

  const { data, error } = await db.rpc("record_decision", {
    p_workspace: W,
    p: {
      agent_id: a?.id ?? null, agent_label: agent.name, connection_id: b.connectionId, action: b.action, resource: b.resource, sensitivity: b.sensitivity,
      destination: b.destination ?? null, amount: b.amount ?? null, record_count: b.recordCount ?? null, params: b.params ?? {},
      binding_hash: hash, idempotency_key: idem, outcome: d.outcome, enforcement: d.enforcement, checks: d.checks, reasons: d.reasons,
      matched_rule_ids: d.matchedRuleIds, required_approvals: d.requiredApprovals, approver_roles: d.approverRoles, policy_version: d.policyVersion,
      open_incident: d.outcome === "blocked" && agent.identity === "unverified",
    },
  });
  if (error) return fromPg(error);
  const r = data.request;
  return json({
    requestId: r.id, ref: r.ref, outcome: r.outcome, enforcement: r.enforcement, status: r.status, bindingHash: r.binding_hash,
    requiredApprovals: r.required_approvals, approverRoles: r.approver_roles, expiresAt: r.expires_at, checks: r.checks, reasons: r.reasons,
    // Gateways must proceed only when proceed === true; anything else means do not execute.
    proceed: r.outcome === "allowed" && r.enforcement === "enforced",
  }, data.replay ? 200 : 201, data.replay ? { "idempotent-replay": "true" } : undefined);
}
