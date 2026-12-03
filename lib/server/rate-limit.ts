import "server-only";

// Token bucket per key, in memory. MVP-safe on a single instance; per-instance on serverless.
// Future: move to Postgres (unlogged table) or Upstash for a global limit.
const buckets = new Map<string, { tokens: number; at: number }>();

export function rateLimit(key: string, capacity = 60, refillPerSec = 1): boolean {
  const now = Date.now(), b = buckets.get(key) ?? { tokens: capacity, at: now };
  b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / 1000) * refillPerSec);
  b.at = now;
  if (b.tokens < 1) { buckets.set(key, b); return false; }
  b.tokens -= 1;
  buckets.set(key, b);
  if (buckets.size > 10_000) buckets.delete(buckets.keys().next().value!);
  return true;
}
