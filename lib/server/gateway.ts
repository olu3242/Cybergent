import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { parseApiKey, pepperedHash } from "./hash";

/** Authenticate an enforcement point (API gateway / agent runtime) by workspace API key. */
export async function authenticateGateway(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return { ok: false, error: "Live API is not configured on this deployment", status: 503 } as const;
  const parsed = parseApiKey(req.headers.get("authorization"));
  if (!parsed) return { ok: false, error: "Missing or malformed API key", status: 401 } as const;
  const { data: key } = await admin.from("api_keys").select("id, workspace_id, key_hash").eq("prefix", parsed.prefix).is("revoked_at", null).maybeSingle();
  const hash = await pepperedHash(parsed.key);
  if (!key || !timingSafeEqual(hash, key.key_hash)) return { ok: false, error: "Invalid API key", status: 401 } as const;
  void admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id).then(() => {});
  return { ok: true, admin, workspaceId: key.workspace_id as string, keyId: key.id as string } as const;
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
