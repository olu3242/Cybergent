import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { z } from "zod";
import { authenticateGateway } from "@/lib/server/gateway";
import { fromPg, json, problem } from "@/lib/server/http";

// POST /api/v1/requests/:ref/outcome — enforcement point reports what actually happened downstream.
// Only a confirmation from the system of record makes an outcome "verified"; otherwise it is "unknown".
const Body = z.object({ bindingHash: z.string().regex(/^[0-9a-f]{64}$/), confirmed: z.boolean(), receipt: z.record(z.string(), z.unknown()).optional() });

export async function POST(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const auth = await authenticateGateway(req, "outcomes:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("outcome", auth.keyId, auth.admin);
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid request", { issues: parsed.error.issues });
  const { ref } = await params;
  const { data: r } = await auth.admin.from("action_requests").select("id").eq("workspace_id", auth.workspaceId).eq("ref", ref).maybeSingle();
  if (!r) return problem(404, "Unknown request");
  const { data, error } = await auth.admin.rpc("report_outcome", { p_workspace: auth.workspaceId, p_request: r.id, p_binding: parsed.data.bindingHash, p_confirmed: parsed.data.confirmed, p_receipt: parsed.data.receipt ?? {} });
  if (error) return fromPg(error);
  return data.status === "voided" ? problem(409, data.error, { status: "voided" }) : json(data);
}
