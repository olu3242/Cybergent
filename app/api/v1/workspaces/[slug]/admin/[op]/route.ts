import { canManage } from "@/lib/admin/schemas";
import { DEMO_SLUG } from "@/lib/nav";
import { OPS, type OpName } from "@/lib/server/admin";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";
import {boundedJson,safeOperationalMetadata} from "@/lib/security/metadata";

// POST /api/v1/workspaces/:slug/admin/:op — administrative mutations for the signed-in user's workspace.
// Authn (session) → workspace via RLS → role → schema → SECURITY DEFINER function (re-checks role + workspace).
export async function POST(req: Request, { params }: { params: Promise<{ slug: string; op: string }> }) {
  const { slug, op } = await params;
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused", { code: "ORIGIN" });
  if (slug === DEMO_SLUG) return problem(403, "The sample workspace is read-only. Sign in to a live workspace to make changes.", { code: "DEMO" });
  const def = (OPS as Record<string, (typeof OPS)[OpName]>)[op];
  if (!def) return problem(404, "Unknown operation");
  const db = await supabaseServer();
  if (!db) return problem(503, "Live workspaces are not configured on this deployment");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required", { code: "UNAUTHENTICATED" });
  const limited = await protectRateLimit("admin", user.id);
  if (limited) return limited;

  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const { data: mine } = await db.from("memberships").select("role").eq("workspace_id", ws.id).eq("user_id", user.id);
  if (!canManage((mine ?? []).map((m) => m.role as string), def.area)) {
    return problem(403, "Your role does not allow this change.", { code: "FORBIDDEN" });
  }
  const input=await boundedJson(req);
  if(input!==null&&!safeOperationalMetadata(input))return problem(422,"Use bounded opaque references; raw credentials do not belong in administrative evidence.",{code:"VALIDATION"});
  const parsed = def.body.safeParse(input);
  if (!parsed.success) return problem(422, "Some fields need attention.", { code: "VALIDATION", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });

  const r = await def.run({ db, ws: ws.id, userId: user.id }, parsed.data as never);
  if ("problem" in r) return problem(r.problem.status, r.problem.error, { code: r.problem.code });
  if ("error" in r) return fromPg(r.error);
  return json(r.body, r.status ?? 200);
}
