import { canManage } from "@/lib/admin/schemas";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ slug: string; stableId: string }> };
async function context(params: P["params"]) {
  const db = await supabaseServer();
  if (!db) return { error: problem(503, "Live workspaces are not configured") };
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: problem(401, "Sign in required") };
  const { slug, stableId } = await params;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return { error: problem(404, "Workspace not found") };
  const { data: agent } = await db.from("agents").select("id").eq("workspace_id", ws.id).eq("stable_id", stableId).maybeSingle();
  if (!agent) return { error: problem(404, "Agent not found") };
  return { db, ws, agent, user };
}

export async function GET(_req: Request, { params }: P) {
  const c = await context(params);
  if (c.error) return c.error;
  const { data, error } = await c.db.from("passport_exports")
    .select("id,version,payload_hash,kid,signature_algorithm,signed_at,expires_at,revoked_at")
    .eq("workspace_id", c.ws.id).eq("agent_id", c.agent.id).order("signed_at", { ascending: false }).limit(100);
  if (error) return fromPg(error);
  return json({ exports: data });
}

export async function PATCH(req: Request, { params }: P) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context(params);
  if (c.error) return c.error;
  const { data: roles } = await c.db.from("memberships").select("role").eq("workspace_id", c.ws.id).eq("user_id", c.user.id);
  if (!canManage((roles ?? []).map((r) => r.role), "agents")) return problem(403, "Only owners and security administrators can revoke passports");
  const body = await req.json().catch(() => null);
  if (!body?.id || typeof body.id !== "string") return problem(422, "Passport export ID required");
  const { data, error } = await c.db.from("passport_exports").update({ revoked_at: new Date().toISOString() })
    .eq("workspace_id", c.ws.id).eq("agent_id", c.agent.id).eq("id", body.id).is("revoked_at", null).select("id,revoked_at").maybeSingle();
  if (error) return fromPg(error);
  return data ? json(data) : problem(404, "Active passport export not found");
}
