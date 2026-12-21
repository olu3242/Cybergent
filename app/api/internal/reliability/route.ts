import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { json, problem } from "@/lib/server/http";
import { sendNotification } from "@/lib/server/notification-delivery";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { runWorkflowSteps, WORKFLOWS, type RunSummary } from "@/lib/workflows";
import { deploymentMode, previewUnavailable } from "@/lib/hosting/deployment-mode";
import { boundedRpcClient } from "@/lib/workflows/rpc-deadline";
import { withTransportDeadline } from "@/lib/security/transport-deadline";

export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();
const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const counter = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 9_999_999;
type Stage = "ok" | "unavailable" | "disabled" | "not_run" | "degraded";

type DeliveryClaim = { delivery_id: string; lease_token: string; attempt: number };
const notificationBatchLimit = 10;
const recipientAddress = z.email().max(254);

function validDeliveryClaims(value: unknown): value is DeliveryClaim[] {
  if (!Array.isArray(value) || value.length > notificationBatchLimit) return false;
  const deliveries = new Set<string>();
  for (const row of value) {
    if (!row || !uuid(row.delivery_id) || !uuid(row.lease_token)
      || !Number.isInteger(row.attempt) || row.attempt < 1 || row.attempt > 5) return false;
    const id = row.delivery_id.toLowerCase();
    if (deliveries.has(id)) return false;
    deliveries.add(id);
  }
  return true;
}

export async function POST(req: Request) {
  if (deploymentMode().restricted) return json(previewUnavailable, 503);
  const secret = process.env.CG_RELIABILITY_SECRET;
  const rawDb = supabaseAdmin();
  if (!secret || !rawDb) return problem(503, "Scheduler is not configured");
  if (!timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return problem(401, "Unauthorized");
  }

  // Only server-created identifiers and fixed codes/counters enter the tick ledger.
  const started = performance.now(), worker = randomUUID();
  const invocation=boundedRpcClient(rawDb,{budgetMs:45_000}),db=invocation.db;
  const apiKey = process.env.RESEND_API_KEY, sender = process.env.CG_NOTIFICATION_FROM;
  const site = new URL(env.NEXT_PUBLIC_SITE_URL);
  const configured = Boolean(apiKey && sender && site.protocol === "https:");
  const call = async (name: string, args?: Record<string, unknown>) => {
    try { return await db.rpc(name, args); }
    catch { return { data: null, error: { message: "Runtime dependency unavailable" } }; }
  };
  const begun = await call("begin_reliability_tick", { p_worker: worker, p_registered_handlers: Object.keys(WORKFLOWS).sort(), p_notification_configured: configured });
  const tickId = (begun.data as {tick_id?:unknown}|null)?.tick_id;
  if (begun.error || !uuid(tickId)) return problem(503, "Runtime tick journal is unavailable");
  const stages: Record<"expiry" | "pruning" | "assessments" | "workflows" | "notifications", Stage> = { expiry: "not_run", pruning: "not_run", assessments: "not_run", workflows: "not_run", notifications: "not_run" };
  let expired: number | null = null, pruned: number | null = null, assessmentsScheduled: number | null = null;
  let workflows: RunSummary | "unavailable" = "unavailable";
  const notices = { mode: configured ? "configured" : !apiKey && !sender ? "disabled" : "unavailable", claimed: 0, accepted: 0, rejected: 0, retryRequested: 0, unsaved: 0 };
  const finish = async () => {
    const status = stages.expiry !== "ok" ? "failed" : Object.values(stages).some(stage => !["ok", "disabled"].includes(stage)) ? "degraded" : "succeeded";
    // Reserve a separate bounded finalization attempt. If work RPC transport was
    // lost, this records a failed/degraded tick without redispatching that work.
    const remaining=Math.floor(55_000-(performance.now()-started));
    const saved = remaining>0 ? await boundedRpcClient(rawDb,{budgetMs:remaining}).db.rpc("finish_reliability_tick", { p_tick: tickId, p_summary: { status, stages, expired, pruned, assessmentsScheduled, workflows: workflows === "unavailable" ? null : workflows, notifications: notices } }) : {data:null,error:{message:"Runtime deadline exceeded"}};
    const receipt=saved.data as {recorded?:unknown;tick_id?:unknown;status?:unknown}|null;
    const recorded = !saved.error && receipt?.recorded === true && receipt.tick_id === tickId;
    const confirmed = recorded && receipt?.status === status;
    const body = { expired, pruned, assessmentsScheduled: assessmentsScheduled ?? "unavailable", workflows,
      ...(notices.mode === "disabled" ? { notifications: "disabled" } : { claimed: notices.claimed, accepted: notices.accepted, rejected: notices.rejected, retryRequested: notices.retryRequested, unsaved: notices.unsaved }),
      tick: recorded ? saved.data : { tick_id: tickId, status: "unrecorded" } };
    return confirmed ? json(body, status === "succeeded" ? 200 : 503) : problem(503, "Runtime tick completion was not confirmed", body);
  };
  const expiry = await call("expire_requests");
  if (expiry.error || !counter(expiry.data)) { stages.expiry = "unavailable"; return finish(); }
  expired = expiry.data; stages.expiry = "ok";
  const prune = await call("prune_rate_buckets");
  if (prune.error || !counter(prune.data)) stages.pruning = "unavailable"; else { pruned = prune.data; stages.pruning = "ok"; }
  const assessment = await call("schedule_security_assessments", { p_limit: 50 });
  if (assessment.error || !counter(assessment.data)) stages.assessments = "unavailable"; else { assessmentsScheduled = assessment.data; stages.assessments = "ok"; }
  try {
    const remaining = 45_000 - (performance.now() - started);
    if (remaining <= 0) stages.workflows = "degraded";
    else {
      workflows = await withTransportDeadline(Math.floor(remaining),()=>runWorkflowSteps(db, WORKFLOWS, { limit: 20, concurrency: 5, budgetMs: remaining, workerId: worker, tickId }));
      stages.workflows = workflows.failed || workflows.retried || workflows.unrecorded || workflows.deferred ? "degraded" : "ok";
    }
  } catch { invocation.close();stages.workflows = "unavailable"; }
  if (!apiKey && !sender) { stages.notifications = "disabled"; return finish(); }
  if (!configured || !apiKey || !sender) { notices.mode = "unavailable"; stages.notifications = "unavailable"; return finish(); }
  const claimed = await call("claim_notifications", { p_limit: notificationBatchLimit });
  if (claimed.error || !validDeliveryClaims(claimed.data)) { notices.mode = "unavailable"; stages.notifications = "unavailable"; return finish(); }
  notices.claimed = claimed.data.length;
  const config = { apiKey, sender, workspaceUrl: new URL("/w", site).href };
  const results = await Promise.allSettled(claimed.data.map(async job => {
    const recipient = await call("notification_recipient", { p_delivery: job.delivery_id, p_lease: job.lease_token });
    const email = recipient.data;
    if (recipient.error || (email !== null && (typeof email !== "string" || !recipientAddress.safeParse(email).success))) throw new Error("Recipient eligibility unavailable");
    const outcome = email === null ? { kind: "rejected" as const } : await sendNotification(config, { id: job.delivery_id.toLowerCase(), email });
    const saved = await call("finish_notification", { p_delivery: job.delivery_id, p_lease: job.lease_token, p_result: outcome.kind, p_provider_id: outcome.kind === "accepted" ? outcome.providerId : null });
    if (saved.error || saved.data !== true) throw new Error("Delivery status unavailable");
    return outcome.kind;
  }));
  notices.accepted = results.filter(result => result.status === "fulfilled" && result.value === "accepted").length;
  notices.rejected = results.filter(result => result.status === "fulfilled" && result.value === "rejected").length;
  notices.unsaved = results.filter(result => result.status === "rejected").length;
  notices.retryRequested = results.filter(result => result.status === "fulfilled" && result.value === "retry").length;
  stages.notifications = notices.unsaved || notices.retryRequested || notices.rejected ? "degraded" : "ok";
  return finish();
}
