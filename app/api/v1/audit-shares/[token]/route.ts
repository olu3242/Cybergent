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
  const limited = await protectRateLimit("admin", `audit-share:${hash.slice(0, 24)}`, admin);
  if (limited) return limited;
  const { data, error } = await admin.rpc("read_audit_share", { p_token_hash: hash });
  if (error) return problem(404, "Audit share unavailable");
  return json(data, 200, { "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow", "content-disposition": "attachment; filename=cybergents-redacted-audit.json" });
}
