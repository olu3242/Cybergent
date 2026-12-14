import { z } from "zod";
import { DEMO_SLUG } from "@/lib/nav";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("request_plan"), plan: z.enum(["standard", "managed"]) }).strict(),
  z.object({ operation: z.enum(["cancel", "suspend", "offboard"]) }).strict(),
  z.object({ operation: z.literal("support"), category: z.enum(["installation", "security", "billing", "offboarding"]), summary: z.string().trim().min(1).max(500) }).strict(),
  z.object({ operation: z.literal("managed_access"), userId: z.string().uuid(), roles: z.array(z.enum(["analyst", "auditor"])).min(1).max(2), revoke: z.boolean() }).strict(),
]);
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const { slug } = await params;
  if (slug === DEMO_SLUG) return problem(403, "Sample workspace is read-only");
  const db = await supabaseServer();
  if (!db) return problem(503, "Service unavailable");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const limited = await protectRateLimit("admin", user.id);
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid service operation");
  const b = parsed.data;
  const result = b.operation === "support"
    ? await db.rpc("admin_support_case", { p_workspace: ws.id, p_category: b.category, p_summary: b.summary })
    : b.operation === "managed_access"
      ? await db.rpc("admin_managed_access", { p_workspace: ws.id, p_user: b.userId, p_roles: b.roles, p_revoke: b.revoke })
      : await db.rpc("admin_service_transition", { p_workspace: ws.id, p_operation: b.operation, p_plan: b.operation === "request_plan" ? b.plan : null });
  return result.error ? fromPg(result.error) : json(result.data);
}
