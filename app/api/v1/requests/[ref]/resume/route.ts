import { boundedJson } from "@/lib/security/metadata";
import { bindingHash, decide } from "@/lib/engine";
import { coveringDelegation } from "@/lib/engine/decide";
import { matches } from "@/lib/engine/match";
import { assembleDecision, DecisionBody, type GatewayContext } from "@/lib/gateway/assemble";
import { authenticateGateway } from "@/lib/server/gateway";
import { gatewayConnectionAllowed } from "@/lib/gateway/scope";
import { fromPg, json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";

export async function POST(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const auth = await authenticateGateway(req, "decisions:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("decision", auth.keyId, auth.admin);
  if (limited) return limited;
  const parsed = DecisionBody.safeParse(await boundedJson(req));
  if (!parsed.success) return problem(422, "Original action proposal required");
  const body = parsed.data;
  if (!gatewayConnectionAllowed(auth, body.connectionId)) return problem(403, "Gateway key is bound to a different connection", { proceed: false });
  const { ref } = await params;
  const db = auth.admin;
  const { data: request, error: lookupError } = await db.from("action_requests")
    .select("agent_id,connection_id,sensitivity,binding_hash,status,outcome,expires_at,policy_version,required_approvals,approver_roles")
    .eq("workspace_id", auth.workspaceId).eq("resume_gateway_id", auth.keyId).eq("ref", ref).maybeSingle();
  if (lookupError) return fromPg(lookupError);
  if (!request) return problem(404, "Unknown resumable request");
  const hash = await bindingHash(request.agent_id ?? "unattributed", body);
  if (request.binding_hash !== hash || request.connection_id !== body.connectionId || request.sensitivity !== body.sensitivity) {
    return problem(409, "Resume does not match the approved request", { proceed: false });
  }

  let context: GatewayContext | false | null = null;
  let delegationId: string | null = null;
  // Look up current authorization only for an approved request with a live decision window.
  // The claim RPC locks the request and independently checks its actual state.
  if ((request.status === "approved" || (request.status === "decided" && request.outcome === "allowed")) && new Date(request.expires_at).getTime() > Date.now()) {
    const result = await db.rpc("gateway_context", {
      p_workspace: auth.workspaceId, p_connection: body.connectionId,
      p_agent_stable_id: body.agent.id ?? "", p_fingerprint: body.credential?.fingerprint ?? "",
    });
    if (result.error) return fromPg(result.error);
    context = result.data as GatewayContext;
    const now = new Date();
    const assembled = assembleDecision(context, body, now);
    if (assembled.ok) {
      const { input } = assembled;
      const delegation = coveringDelegation(input.delegations, body.action, body.resource, now);
      const decision = decide(input);
      const approvedRoles: string[] = [...request.approver_roles];
      const rolesCovered = decision.approverRoles.every((role) => {
        const index = approvedRoles.indexOf(role);
        if (index < 0) return false;
        approvedRoles.splice(index, 1);
        return true;
      });
      if (assembled.agentId === request.agent_id && input.agent.identity === "verified"
        && input.agent.credential?.scope.some((pattern) => matches(pattern, body.action))
        && delegation && decision.outcome !== "blocked" && decision.enforcement === "enforced" && !decision.restricted
        && decision.policyVersion === request.policy_version && decision.requiredApprovals <= request.required_approvals
        && rolesCovered) delegationId = delegation.id;
    }
    // A previously issued grant can still be reconciled after authorization changes.
    if (!delegationId) context = false;
  }

  const { data, error } = await db.rpc("claim_gateway_resume", {
    p_workspace: auth.workspaceId, p_ref: ref, p_key: auth.keyId, p_connection: body.connectionId,
    p_binding: hash, p_fingerprint: body.credential?.fingerprint ?? "", p_delegation: delegationId, p_context: context,
  });
  if (error) return fromPg(error);
  return json(data, 200, ["on_hold", "ready_retry", "dispatch_claimed"].includes(data.status) ? { "retry-after": "5" } : undefined);
}
