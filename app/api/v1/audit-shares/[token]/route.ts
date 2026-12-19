import { passportDigest } from "@/lib/identity/passport";
import { json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return problem(404, "Audit share unavailable");
  const admin = supabaseAdmin();
  if (!admin) return problem(503, "Audit sharing is unavailable");
  const hash = await passportDigest(token);
  // The shared SQL limiter accepts UUID principals. Derive a stable, purpose-bound
  // UUIDv8 from the share digest; it is a bucket identity, never authorization.
  // Neither the bearer token nor its lookup digest enters the rate-limit key.
  const bucket = await passportDigest(`cybergents:audit-share-rate-limit:v1:${hash}`);
  const principal = `${bucket.slice(0, 8)}-${bucket.slice(8, 12)}-8${bucket.slice(13, 16)}-${((parseInt(bucket.charAt(16), 16) & 3) | 8).toString(16)}${bucket.slice(17, 20)}-${bucket.slice(20, 32)}`;
  const limited = await protectRateLimit("admin", principal, admin);
  if (limited) return limited;
  const { data, error } = await admin.rpc("read_audit_share", { p_token_hash: hash });
  if (error) return problem(404, "Audit share unavailable");
  return json(data, 200, { "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow", "content-disposition": "attachment; filename=cybergents-redacted-audit.json" });
}
