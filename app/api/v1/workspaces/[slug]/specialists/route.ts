import { z } from "zod";
import { SPECIALIST_CODES } from "@/lib/workforce/governance";
import { RESPONSIBILITY_CODES } from "@/lib/workforce/responsibilities";
import { readWorkforceData } from "@/lib/workforce/data";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("analyze"), code: z.enum(SPECIALIST_CODES), evidenceIds: z.array(z.number().int().positive()).min(1).max(50) }).strict(),
  z.object({ operation: z.literal("lifecycle"), specialistId: z.string().uuid(), status: z.enum(["active", "paused", "retired"]) }).strict(),
  z.object({ operation: z.literal("task"), responsibility: z.enum(RESPONSIBILITY_CODES), evidenceIds: z.array(z.number().int().positive()).min(1).max(50), idempotencyKey: z.string().min(8).max(120).regex(/^[A-Za-z0-9_.:-]+$/), parentTask: z.string().uuid().optional() }).strict(),
  z.object({ operation: z.literal("cancel"), taskId: z.string().uuid(), reason: z.string().min(10).max(1000) }).strict(),
  z.object({ operation: z.literal("controls"), until: z.string().datetime({ offset: true }), settings: z.object({
    automatic_handoffs: z.boolean(), quarantine_invalid: z.boolean(), provider_enabled: z.boolean(),
    provider_id: z.string().min(1).max(100).regex(/^[A-Za-z0-9_.:-]+$/), model_id: z.string().min(1).max(100).regex(/^[A-Za-z0-9_.:-]+$/),
    max_tokens_per_call: z.number().int().min(1024).max(32768), max_cost_micros_per_call: z.number().int().min(0).max(100000000),
    daily_token_budget: z.number().int().min(1024).max(10000000), daily_cost_budget_micros: z.number().int().min(0).max(1000000000), timeout_ms: z.number().int().min(100).max(10000),
  }).strict() }).strict(),
  z.object({ operation: z.literal("resume"), specialistId: z.string().uuid(), healthRevision: z.number().int().positive(), reason: z.string().min(10).max(1000) }).strict(),
  z.object({ operation: z.literal("proposal"), proposalId: z.string().uuid(), digest: z.string().regex(/^[0-9a-f]{64}$/), decision: z.enum(["reviewed", "rejected"]), reason: z.string().min(10).max(1000) }).strict(),
  z.object({ operation: z.literal("feedback"), analysisId: z.string().uuid(), digest: z.string().regex(/^[0-9a-f]{64}$/), assessment: z.enum(["supported", "needs_review", "unsupported"]), comment: z.string().min(1).max(1000) }).strict(),
  z.object({ operation: z.literal("reconcile_provider"), callId: z.string().uuid(), reason: z.string().min(10).max(1000), usage: z.object({
    input_tokens: z.number().int().nonnegative().max(32768), output_tokens: z.number().int().nonnegative().max(32768), cost_micros: z.number().int().nonnegative().max(100000000), request_id: z.string().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/),
  }).strict() }).strict(),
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
  const result = await readWorkforceData(c.db, c.ws.id, c.user.id);
  return result.error ? fromPg(result.error) : json(result.data);
}
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context((await params).slug);
  if ("response" in c) return c.response;
  const limited = await protectRateLimit("admin", c.user.id);
  if (limited) return limited;
  const input = await boundedJson(req);
  if (!safeOperationalMetadata(input)) return problem(422, "Reusable credentials and oversized metadata do not belong in workforce records.");
  const body = Body.safeParse(input);
  if (!body.success) return problem(422, "Invalid specialist operation");
  const b = body.data;
  const workspace = { p_workspace: c.ws.id };
  const call = b.operation === "analyze" ? ["request_specialist_analysis", { ...workspace, p_code: b.code, p_evidence_ids: b.evidenceIds }] as const
    : b.operation === "lifecycle" ? ["manage_security_specialist", { ...workspace, p_specialist: b.specialistId, p_status: b.status }] as const
    : b.operation === "task" ? ["request_workforce_task", { ...workspace, p_responsibility: b.responsibility, p_evidence_ids: b.evidenceIds, p_idempotency_key: b.idempotencyKey, p_parent_task: b.parentTask ?? null }] as const
    : b.operation === "cancel" ? ["cancel_workforce_task", { ...workspace, p_task: b.taskId, p_reason: b.reason }] as const
    : b.operation === "controls" ? ["configure_workforce_controls", { ...workspace, p_settings: b.settings, p_until: b.until }] as const
    : b.operation === "resume" ? ["resume_workforce_specialist", { ...workspace, p_specialist: b.specialistId, p_health_revision: b.healthRevision, p_reason: b.reason }] as const
    : b.operation === "proposal" ? ["review_workforce_policy_proposal", { ...workspace, p_proposal: b.proposalId, p_digest: b.digest, p_decision: b.decision, p_reason: b.reason }] as const
    : b.operation === "feedback" ? ["record_workforce_feedback", { ...workspace, p_analysis: b.analysisId, p_digest: b.digest, p_assessment: b.assessment, p_comment: b.comment }] as const
    : ["reconcile_workforce_provider_call", { ...workspace, p_call: b.callId, p_usage: b.usage, p_reason: b.reason }] as const;
  const { data, error } = await c.db.rpc(call[0], call[1]);
  if (error) return fromPg(error);
  if (!data || typeof data !== "object" || Array.isArray(data)) return problem(503, "Workforce operation was not confirmed");
  return json(data, b.operation === "analyze" || b.operation === "task" ? 202 : 200);
}
