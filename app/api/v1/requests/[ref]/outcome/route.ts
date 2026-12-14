import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { z } from "zod";
import { authenticateGateway } from "@/lib/server/gateway";
import { gatewayConnectionAllowed } from "@/lib/gateway/scope";
import { fromPg, json, problem } from "@/lib/server/http";

// POST /api/v1/requests/:ref/outcome — enforcement point reports what actually happened downstream.
// Gateway assertions remain reported; missing confirmation remains unknown. Independent reconciliation is separate.
const Body = z.object({ bindingHash: z.string().regex(/^[0-9a-f]{64}$/), confirmed: z.boolean(), attemptId: z.string().uuid().optional(), receipt: z.record(z.string(), z.unknown()).refine(safeOperationalMetadata,"Raw credentials or oversized receipt metadata are not accepted").optional() });

export async function POST(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const auth = await authenticateGateway(req, "outcomes:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("outcome", auth.keyId, auth.admin);
  if (limited) return limited;
  const parsed = Body.safeParse(await boundedJson(req));
  if (!parsed.success) return problem(422, "Invalid request", { issues: parsed.error.issues });
  const { ref } = await params;
  const { data: r } = await auth.admin.from("action_requests").select("id,connection_id").eq("workspace_id", auth.workspaceId).eq("ref", ref).maybeSingle();
  if (!r) return problem(404, "Unknown request");
  if (!gatewayConnectionAllowed(auth, r.connection_id)) return problem(403, "Gateway key cannot report another connection's outcome");
  const body = parsed.data;
  const args = { p_workspace: auth.workspaceId, p_request: r.id, p_binding: body.bindingHash,
    p_confirmed: body.confirmed, p_receipt: body.receipt ?? {} };
  const { data, error } = body.attemptId
    ? await auth.admin.rpc("report_gateway_resume_outcome", { ...args, p_attempt: body.attemptId })
    : await auth.admin.rpc("report_outcome", args);
  if (error) return fromPg(error);
  return data.status === "voided" ? problem(409, data.error, { status: "voided" }) : json(data);
}
