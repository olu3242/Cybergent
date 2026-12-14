import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { json } from "./http";

type Operation = "decision" | "outcome" | "connection_check" | "discovery_ingest" | "handshake" | "vote" | "admin";

// Run as a separate transaction so a later, rejected write does not refund its budget.
export async function protectRateLimit(operation: Operation, principal: string, db = supabaseAdmin()) {
  let retryAfter = 5;
  try {
    const result = await db?.rpc("consume_rate_limit", { p_operation: operation, p_principal: principal });
    if (result && !result.error) {
      const value = result.data;
      if (value?.allowed === true) return null;
      if (value?.allowed === false && Number.isInteger(value.retry_after) && value.retry_after > 0) {
        retryAfter = value.retry_after;
        return json({ error: "Rate limit exceeded", retryAfter }, 429, { "retry-after": String(retryAfter) });
      }
    }
  } catch {
    // Use the same retry response for transport and database failures.
  }
  return json({ error: "Rate limit temporarily unavailable", retryAfter }, 503, { "retry-after": String(retryAfter) });
}
