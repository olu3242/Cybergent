import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const BillingEvent = z.object({
  eventId: z.string().min(1).max(200), workspaceId: z.string().uuid(),
  type: z.enum(["activated", "renewed", "cancelled", "payment_failed"]),
  plan: z.enum(["standard", "managed"]).nullable(), subscriptionRef: z.string().min(1).max(200),
  periodEnd: z.string().datetime({ offset: true }).nullable(),
}).strict();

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
