import { boundedJson } from "@/lib/security/metadata";
import { bindingHash, decide } from "@/lib/engine";
import { assembleDecision, DecisionBody, decisionPayload, type GatewayContext } from "@/lib/gateway/assemble";
import { authenticateGateway } from "@/lib/server/gateway";
import { gatewayConnectionAllowed } from "@/lib/gateway/scope";
import { fromPg, json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";

// POST /api/v1/decisions — called by an enforcement point BEFORE a protected action runs.
// Headers: Authorization: Bearer cg_live_…, Idempotency-Key: <8-200 chars>
export async function POST(req: Request) {
  const auth = await authenticateGateway(req, "decisions:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("decision", auth.keyId, auth.admin);
  if (limited) return limited;

  const idem = req.headers.get("idempotency-key");
  if (!idem || idem.length < 8 || idem.length > 200) return problem(400, "Idempotency-Key header (8-200 chars) is required");
  const parsed = DecisionBody.safeParse(await boundedJson(req));
  if (!parsed.success) return problem(422, "Invalid request", { issues: parsed.error.issues });
  const b = parsed.data, db = auth.admin, now = new Date();
  if (!gatewayConnectionAllowed(auth, b.connectionId)) return problem(403, "Gateway key is bound to a different connection", { proceed: false });

  const { data: ctx, error: ctxErr } = await db.rpc("gateway_context", {
    p_workspace: auth.workspaceId, p_connection: b.connectionId, p_agent_stable_id: b.agent.id ?? "", p_fingerprint: b.credential?.fingerprint ?? "",
  });
  if (ctxErr) return fromPg(ctxErr);
  const a = assembleDecision(ctx as GatewayContext, b, now);
  if (!a.ok) return problem(a.status, a.error, { code: a.code, proceed: false });

  const d = decide(a.input);
  const hash = await bindingHash(a.input.agent.id, a.input.proposal);
  const payload = decisionPayload(a, d, b, hash, idem);
  const { data, error } = await db.rpc("record_gateway_decision", { p_workspace: auth.workspaceId, p_key: auth.keyId, p: payload });
  if (error) return fromPg(error);
  const r = data.request;
  return json({
    requestId: r.id, ref: r.ref, outcome: r.outcome, enforcement: r.enforcement, status: r.status, bindingHash: r.binding_hash,
    requiredApprovals: r.required_approvals, approverRoles: r.approver_roles, expiresAt: r.expires_at, checks: r.checks, reasons: r.reasons,
    policyVersion: r.policy_version, resumeRequired: r.outcome !== "blocked" && r.resume_gateway_id != null,
    // Gateways must proceed only when proceed === true; anything else means do not execute.
    proceed: false,
  }, data.replay ? 200 : 201, data.replay ? { "idempotent-replay": "true" } : undefined);
}
