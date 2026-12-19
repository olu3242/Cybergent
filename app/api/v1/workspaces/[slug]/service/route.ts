import { z } from "zod";
import { DEMO_SLUG } from "@/lib/nav";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { readCommercialData, SupportHistoryPage } from "@/lib/commercial/data";

const Body = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("request_plan"), plan: z.enum(["standard", "managed"]), version: z.number().int().positive() }).strict(),
  z.object({ operation: z.literal("publish_plan"), plan: z.enum(["trial", "standard", "managed"]), expectedVersion: z.number().int().positive(), settings: z.object({name:z.string().trim().min(1).max(100),integration_limit:z.number().int().min(1).max(10000),managed_service:z.boolean(),trial_days:z.number().int().min(1).max(90)}).strict() }).strict(),
  z.object({ operation: z.enum(["cancel", "suspend", "offboard"]) }).strict(),
  z.object({ operation: z.literal("support"), category: z.enum(["installation", "security", "billing", "offboarding"]), summary: z.string().trim().min(1).max(500), idempotencyKey:z.string().regex(/^[A-Za-z0-9_.:-]{8,120}$/) }).strict(),
  z.object({ operation:z.literal("review_support"),caseId:z.string().uuid(),revision:z.number().int().positive(),status:z.enum(["in_review","resolved"]),reason:z.string().trim().min(10).max(1000) }).strict(),
  z.object({ operation:z.literal("route_support"),caseId:z.string().uuid(),revision:z.number().int().positive(),action:z.enum(["claim","escalate"]),reason:z.string().trim().min(10).max(1000) }).strict(),
  z.object({operation:z.literal("monitoring"),enabled:z.boolean(),until:z.string().datetime({offset:true})}).strict(),
  z.object({ operation: z.literal("managed_access"), userId: z.string().uuid(), roles: z.array(z.enum(["analyst", "auditor"])).min(1).max(2), revoke: z.boolean() }).strict(),
]);
export async function GET(req:Request,{params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;if(slug===DEMO_SLUG)return problem(403,"Sample workspace is read-only");
  const db=await supabaseServer();if(!db)return problem(503,"Service unavailable");
  const {data:{user}}=await db.auth.getUser();if(!user)return problem(401,"Sign in required");
  const {data:ws,error}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(error)return fromPg(error);if(!ws)return problem(404,"Workspace not found");
  const query = new URL(req.url).searchParams;
  if (query.has("case") || query.has("before")) {
    const caseId = z.string().uuid().safeParse(query.get("case"));
    const before = query.get("before");
    if (!caseId.success || query.getAll("case").length !== 1 || query.getAll("before").length > 1 ||
        (before !== null && (!/^[1-9]\d{0,9}$/.test(before) || Number(before) > 2147483647))) {
      return problem(422, "Invalid support history cursor or case");
    }
    const page = await db.rpc("customer_support_history_page", { p_workspace: ws.id, p_case: caseId.data, p_before: before === null ? null : Number(before) });
    if (page.error) return fromPg(page.error);
    const parsed = SupportHistoryPage.safeParse(page.data);
    return parsed.success ? json(parsed.data) : problem(503, "Support history unavailable");
  }
  const result=await readCommercialData(db,ws.id);
  return result.error?fromPg(result.error):result.data?json(result.data):problem(503,"Service observations unavailable");
}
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
  const input=await boundedJson(req,32768);if(!safeOperationalMetadata(input))return problem(422,"Reusable credentials are not permitted in service requests");
  const parsed = Body.safeParse(input);
  if (!parsed.success) return problem(422, "Invalid service operation");
  const b = parsed.data;
  const result = b.operation === "support"
    ? await db.rpc("request_customer_support", { p_workspace: ws.id, p_category: b.category, p_summary: b.summary,p_idempotency_key:b.idempotencyKey })
    : b.operation==="review_support" ? await db.rpc("review_customer_support",{p_workspace:ws.id,p_case:b.caseId,p_revision:b.revision,p_status:b.status,p_reason:b.reason})
    : b.operation==="route_support" ? await db.rpc("route_customer_support_case",{p_workspace:ws.id,p_case:b.caseId,p_revision:b.revision,p_action:b.action,p_reason:b.reason})
    : b.operation==="monitoring" ? await db.rpc("configure_customer_success",{p_workspace:ws.id,p_enabled:b.enabled,p_until:b.until})
    : b.operation==="publish_plan" ? await db.rpc("publish_service_plan_version",{p_plan:b.plan,p_settings:b.settings,p_expected_version:b.expectedVersion})
    : b.operation==="request_plan" ? await db.rpc("request_service_plan_version",{p_workspace:ws.id,p_plan:b.plan,p_version:b.version})
    : b.operation === "managed_access"
      ? await db.rpc("admin_managed_access", { p_workspace: ws.id, p_user: b.userId, p_roles: b.roles, p_revoke: b.revoke })
      : await db.rpc("admin_service_transition", { p_workspace: ws.id, p_operation: b.operation, p_plan: null });
  return result.error ? fromPg(result.error) : result.data&&typeof result.data==="object"&&!Array.isArray(result.data)?json(result.data):problem(503,"Service operation was not confirmed");
}
