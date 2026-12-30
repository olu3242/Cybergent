import { z } from "zod";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ slug: string }> };
async function context(params: P["params"]) {
  const db = await supabaseServer();
  if (!db) return { error: problem(503, "Live workspaces are not configured") };
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: problem(401, "Sign in required") };
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", (await params).slug).maybeSingle();
  return ws ? { db, ws } : { error: problem(404, "Workspace not found") };
}
export async function GET(_req: Request, { params }: P) {
  const c = await context(params);
  if (c.error || !c.db || !c.ws) return c.error!;
  const [{ data: findings, error }, { data: inventory, error: inventoryError }] = await Promise.all([
    c.db.from("security_findings").select("*").eq("workspace_id", c.ws.id).order("last_seen_at", { ascending: false }).limit(200),
    c.db.from("agents").select("stable_id,name,owner,observed_owner,observed_permissions,observed_tools,discovery_confidence,last_observed_at").eq("workspace_id", c.ws.id).limit(200),
  ]);
  if (error || inventoryError) return fromPg(error ?? inventoryError!);
  return json({ findings, inventory, limitation: "Inventory is authenticated source reporting. Claimed ownership and discovery confidence do not establish identity or delegated authority. Missing or stale telemetry is a visibility limitation." });
}
export async function PATCH(req: Request, { params }: P) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context(params);
  if (c.error || !c.db || !c.ws) return c.error!;
  const p = z.object({ id: z.string().uuid(), status: z.enum(["reviewing", "resolved", "accepted"]), evidence: z.string().trim().min(8).max(1000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return problem(422, "Finding disposition and remediation evidence reference required");
  const { data, error } = await c.db.rpc("review_security_finding", { p_workspace: c.ws.id, p_finding: p.data.id, p_status: p.data.status, p_evidence: p.data.evidence });
  return error ? fromPg(error) : json(data);
}
