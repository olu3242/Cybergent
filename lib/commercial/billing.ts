import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { safeOperationalMetadata } from "@/lib/security/metadata";

export const BillingEvent = z.object({
  eventId: z.string().min(1).max(200), workspaceId: z.string().uuid(),
  type: z.enum(["activated", "renewed", "cancelled", "payment_failed"]),
  plan: z.enum(["standard", "managed"]).nullable(), subscriptionRef: z.string().min(1).max(200),
  periodEnd: z.string().datetime({ offset: true }).nullable(),
}).strict();

/** New inbound HTTP contract: lifecycle and invoice assertions are ordered per
 * tenant, version-pinned and never initiate a provider payment operation. */
export const OrderedBillingEvent = z.object({
  version: z.literal(2), eventId: z.string().regex(/^[A-Za-z0-9_.:-]{1,200}$/), workspaceId: z.string().uuid(),
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), occurredAt: z.string().datetime({ offset: true }),
  type: z.enum(["activated", "renewed", "cancelled", "payment_failed", "invoice_issued", "invoice_paid", "invoice_void"]),
  plan: z.enum(["standard", "managed"]).nullable(), planVersion: z.number().int().positive().nullable(),
  subscriptionRef: z.string().regex(/^[A-Za-z0-9_.:-]{1,200}$/), periodEnd: z.string().datetime({ offset: true }).nullable(),
  invoice: z.object({ ref: z.string().regex(/^[A-Za-z0-9_.:-]{1,200}$/), status: z.enum(["issued", "paid", "void"]),
    amount_minor: z.number().int().min(0).max(1_000_000_000), currency: z.string().regex(/^[A-Z]{3}$/) }).strict().nullable(),
}).strict().refine(value => safeOperationalMetadata(value));

// Provider-neutral inbound adapter. No charge, purchase or subscription-creation
// calls exist here. A customer owner's request and a signed provider event are
// both required before local paid entitlements can activate.
export function verifyBillingSignature(body: string, timestamp: string | null, signature: string | null, secret: string, now = Date.now()) {
  if (secret.length < 32 || !timestamp || !/^\d{10,12}$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300 || !signature || !/^v1=[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(3), "hex"));
}
export const billingPayloadDigest = (body: string) => createHash("sha256").update(body).digest("hex");

export async function boundedRequestText(req: Request, limit = 65536) {
  if (Number(req.headers.get("content-length") ?? 0) > limit || !req.body) throw new Error("Invalid request size");
  const reader = req.body.getReader(), chunks: Uint8Array[] = []; let length = 0;
  while (true) {
    const chunk = await reader.read(); if (chunk.done) break;
    length += chunk.value.length;
    if (length > limit) { await reader.cancel(); throw new Error("Invalid request size"); }
    chunks.push(chunk.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
