import { authenticateGateway } from "@/lib/server/gateway";
import { fromPg, json, problem } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

// POST /api/v1/connections/:id/check — scoped readiness check from the enforcement point.
// Proves the gateway holds a valid decisions key for this workspace and addresses this connection.
// It does not prove the gateway blocks traffic: enforcement is observed only through decisions and outcome receipts.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateGateway(req, "decisions:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  if (!rateLimit("chk:" + auth.keyId, 10, 0.2)) return problem(429, "Rate limit exceeded", { retryAfter: 5 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return problem(404, "Unknown connection");
  const { data, error } = await auth.admin.rpc("gateway_check_connection", { p_workspace: auth.workspaceId, p_connection: id, p_key: auth.keyId });
  if (error) return fromPg(error);
  return json({ connectionId: data.connection_id, status: data.status, canEnforce: data.can_enforce, coverage: data.coverage, verifiedAt: data.verified_at,
    note: "Reachability and key scope verified. Enforcement itself is evidenced by decisions and confirmed outcome receipts." });
}
