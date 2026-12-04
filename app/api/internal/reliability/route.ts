import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { json, problem } from "@/lib/server/http";
import { sendNotification } from "@/lib/server/notification-delivery";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

export async function POST(req: Request) {
  const secret = process.env.CG_RELIABILITY_SECRET;
  const db = supabaseAdmin();
  if (!secret || !db) return problem(503, "Scheduler is not configured");
  if (!timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return problem(401, "Unauthorized");
  }

  const { data: expired, error: expiryError } = await db.rpc("expire_requests");
  if (expiryError) return problem(503, "Approval expiry is temporarily unavailable");
  // Housekeeping only: a failed prune never blocks expiry or delivery.
  const { data: pruned } = await db.rpc("prune_rate_buckets");

  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.CG_NOTIFICATION_FROM;
  if (!apiKey && !sender) return json({ expired, pruned, notifications: "disabled" });
  const site = new URL(env.NEXT_PUBLIC_SITE_URL);
  if (!apiKey || !sender || site.protocol !== "https:") {
    return problem(503, "Notification delivery is not fully configured", { expired });
  }

  const { data, error } = await db.rpc("claim_notifications", { p_limit: 10 });
  if (error || !Array.isArray(data)) return problem(503, "Notification queue is temporarily unavailable", { expired });

  const config = { apiKey, sender, workspaceUrl: new URL("/w", site).href };
  const results = await Promise.allSettled(data.map(async (job) => {
    const { data: email, error: recipientError } = await db.rpc("notification_recipient", {
      p_delivery: job.delivery_id, p_lease: job.lease_token,
    });
    if (recipientError) throw new Error("Recipient eligibility check failed");
    const outcome = typeof email === "string" ? await sendNotification(config, { id: job.delivery_id, email })
      : { kind: "rejected" as const };
    const { data: saved, error: saveError } = await db.rpc("finish_notification", {
      p_delivery: job.delivery_id,
      p_lease: job.lease_token,
      p_result: outcome.kind,
      p_provider_id: outcome.kind === "accepted" ? outcome.providerId : null,
    });
    if (saveError || saved !== true) throw new Error("Delivery status was not recorded");
    return outcome.kind;
  }));

  const accepted = results.filter((result) => result.status === "fulfilled" && result.value === "accepted").length;
  const unsaved = results.filter((result) => result.status === "rejected").length;
  const pendingRetry = results.filter((result) => result.status === "fulfilled" && result.value === "retry").length;
  return json({ expired, pruned, claimed: data.length, accepted, retryRequested: pendingRetry, unsaved }, unsaved ? 503 : 200);
}
