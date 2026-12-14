import { z } from "zod";
import { SPECIALIST_CODES } from "@/lib/workforce/governance";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("analyze"), code: z.enum(SPECIALIST_CODES), evidenceIds: z.array(z.number().int().positive()).min(1).max(50) }).strict(),
  z.object({ operation: z.literal("lifecycle"), specialistId: z.string().uuid(), status: z.enum(["active", "paused", "retired"]) }).strict(),
]);
async function context(slug: string) {
  const db = await supabaseServer();
  if (!db) return { response: problem(503, "Live workspaces are not configured") } as const;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { response: problem(401, "Sign in required") } as const;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return { response: problem(404, "Workspace not found") } as const;
  return { db, user, ws } as const;
}
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const c = await context((await params).slug);
  if ("response" in c) return c.response;
  const [specialists, analyses, evidence] = await Promise.all([
    c.db.from("security_specialists").select("id,agent_id,code,responsibilities,status,allowed_tools,revision").eq("workspace_id", c.ws.id).order("code"),
    c.db.from("specialist_analyses").select("id,specialist_id,mode,output,evidence_ids,recorded_at").eq("workspace_id", c.ws.id).order("recorded_at", { ascending: false }).limit(20),
    c.db.from("evidence").select("id,subject").eq("workspace_id", c.ws.id).order("id", { ascending: false }).limit(10),
  ]);
  if (specialists.error || analyses.error || evidence.error) return fromPg(specialists.error ?? analyses.error ?? evidence.error!);
  return json({ specialists: specialists.data, analyses: analyses.data, availableEvidence: evidence.data, configuredMode: "deterministic_fallback",
    limitation: "Live AI interpretation is not configured or verified. Specialists produce advisory evidence reviews; deterministic controls retain all security authority." });
}
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context((await params).slug);
  if ("response" in c) return c.response;
  const limited = await protectRateLimit("admin", c.user.id);
  if (limited) return limited;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return problem(422, "Invalid specialist operation");
  const b = body.data;
  const { data, error } = b.operation === "analyze"
    ? await c.db.rpc("request_specialist_analysis", { p_workspace: c.ws.id, p_code: b.code, p_evidence_ids: b.evidenceIds })
    : await c.db.rpc("manage_security_specialist", { p_workspace: c.ws.id, p_specialist: b.specialistId, p_status: b.status });
  return error ? fromPg(error) : json(data, b.operation === "analyze" ? 202 : 200);
}
