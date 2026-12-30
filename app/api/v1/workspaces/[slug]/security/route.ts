import { z } from "zod";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Mutation = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("assess"), agentId: z.string().uuid() }),
  z.object({ operation: z.literal("responsePolicy"), enabled: z.boolean(), severity: z.enum(["high", "critical"]), until: z.string().datetime() }),
]);

async function context(slug: string) {
  const db = await supabaseServer();
  if (!db) return { response: problem(503, "Live workspaces are not configured") } as const;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { response: problem(401, "Sign in required") } as const;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return { response: problem(404, "Workspace not found") } as const;
  return { db, ws, user } as const;
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const c = await context((await params).slug);
  if ("response" in c) return c.response;
  const stableId = new URL(req.url).searchParams.get("agent");
  if (!stableId || stableId.length > 100) return problem(400, "Agent stable ID required");
  const { data: agent, error } = await c.db.from("agents").select("id,stable_id,security_revision,posture_assessed_revision,posture_classification,posture_confidence,posture_assessed_at,posture_valid_until,posture_policy_version")
    .eq("workspace_id", c.ws.id).eq("stable_id", stableId).maybeSingle();
  if (error) return fromPg(error);
  if (!agent) return problem(404, "Agent not found");
  const [history, policy] = await Promise.all([
    c.db.from("security_assessments").select("*").eq("workspace_id", c.ws.id).eq("agent_id", agent.id).order("assessed_at", { ascending: false }).limit(25),
    c.db.from("security_response_policies").select("*").eq("workspace_id", c.ws.id).maybeSingle(),
  ]);
  if (history.error) return fromPg(history.error);
  if (policy.error) return fromPg(policy.error);
  return json({ agent, history: history.data, responsePolicy: policy.data,
    limitations: ["Low observed risk describes available observations, not verified safety.", "No automatic external intelligence feed is asserted; manually authenticated evidence may be present."] });
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context((await params).slug);
  if ("response" in c) return c.response;
  const limited = await protectRateLimit("admin", c.user.id);
  if (limited) return limited;
  const parsed = Mutation.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid security operation");
  const b = parsed.data;
  const { data, error } = b.operation === "assess"
    ? await c.db.rpc("request_security_assessment", { p_workspace: c.ws.id, p_agent: b.agentId })
    : await c.db.rpc("configure_security_response", { p_workspace: c.ws.id, p_enabled: b.enabled, p_severity: b.severity, p_until: b.until });
  return error ? fromPg(error) : json(data, b.operation === "assess" ? 202 : 200);
}
