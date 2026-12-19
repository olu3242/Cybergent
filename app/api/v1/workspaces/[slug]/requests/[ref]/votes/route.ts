import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";

// POST /api/v1/workspaces/:slug/requests/:ref/votes — a person approves or rejects one exact request.
// Role, binding, expiry, separation of duties and MFA freshness are enforced inside cast_vote (database).
const Body = z.object({
  decision: z.enum(["approve", "reject"]),
  bindingHash: z.string().regex(/^[0-9a-f]{64}$/),
  slotRole: z.enum(["owner", "security_admin", "analyst", "approver", "integration_admin", "auditor"]),
  comment: z.string().max(1000).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ slug: string; ref: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused", { code: "ORIGIN" });
  const db = await supabaseServer();
  if (!db) return problem(503, "Live workspaces are not configured on this deployment");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const limited = await protectRateLimit("vote", user.id);
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid request", { issues: parsed.error.issues });

  const { slug, ref } = await params;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const { data: r } = await db.from("action_requests").select("id").eq("workspace_id", ws.id).eq("ref", ref).maybeSingle();
  if (!r) return problem(404, "Request not found");

  const b = parsed.data;
  const { data, error } = await db.rpc("cast_vote", { p_request: r.id, p_decision: b.decision, p_binding: b.bindingHash, p_slot: b.slotRole, p_comment: b.comment ?? null });
  if (error?.code === "42501" && error.message === "a fresh multifactor check is required") {
    return problem(403, "A fresh multifactor check is required", { code: "MFA_REQUIRED" });
  }
  if (error?.code === "PT429") {
    const delay = Number(error.details);
    const retryAfter = Number.isInteger(delay) && delay > 0 ? delay : 2;
    return json({ error: "Rate limit exceeded", retryAfter }, 429, { "retry-after": String(retryAfter) });
  }
  if (error) return fromPg(error);
  // The expiry transition is committed, but no vote was recorded: never report this as success.
  if (data?.status === "expired") {
    return problem(409, "This request expired. No vote was recorded.", { code: "EXPIRED", status: "expired" });
  }
  return json(data);
}
