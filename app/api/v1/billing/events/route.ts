import { BillingEvent, billingPayloadDigest, boundedRequestText, verifyBillingSignature } from "@/lib/commercial/billing";
import { env } from "@/lib/env";
import { fromPg, json, problem } from "@/lib/server/http";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export async function POST(req: Request) {
  const secret = env.CG_BILLING_WEBHOOK_SECRET;
  if (!secret || secret.length < 32) return problem(503, "Billing adapter is not configured; paid activation unavailable");
  let text: string;
  try { text = await boundedRequestText(req); } catch { return problem(413, "Billing event exceeds size limit"); }
  if (!verifyBillingSignature(text, req.headers.get("cg-billing-timestamp"), req.headers.get("cg-billing-signature"), secret)) return problem(401, "Billing signature invalid or stale");
  let payload: unknown;
  try { payload = JSON.parse(text); } catch { return problem(422, "Invalid billing event JSON"); }
  const event = BillingEvent.safeParse(payload);
  if (!event.success) return problem(422, "Invalid billing event");
  const db = supabaseAdmin();
  if (!db) return problem(503, "Billing persistence unavailable");
  const b = event.data;
  const { data, error } = await db.rpc("apply_billing_event", { p_workspace: b.workspaceId, p_event: b.eventId, p_type: b.type, p_plan: b.plan,
    p_subscription: b.subscriptionRef, p_period_end: b.periodEnd, p_digest: billingPayloadDigest(text) });
  return error ? fromPg(error) : json(data);
}
