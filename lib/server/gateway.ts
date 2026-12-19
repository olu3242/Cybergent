import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { parseApiKey, sameDigest, type GatewayScope } from "@/lib/keys";
import { pepperedHash } from "./hash";

/**
 * Authenticate an enforcement point (API gateway / agent runtime) by workspace API key, and require a scope.
 * The database filters revoked and expired keys before lookup and rechecks gateway authority on writes.
 */
export async function authenticateGateway(req: Request, scope: GatewayScope) {
  const admin = supabaseAdmin();
  if (!admin) return { ok: false, error: "Live API is not configured on this deployment", status: 503 } as const;
  const parsed = parseApiKey(req.headers.get("authorization"));
  if (!parsed) return { ok: false, error: "Missing or malformed API key", status: 401 } as const;
  const [{ data: key }, hash] = await Promise.all([admin.rpc("gateway_key", { p_prefix: parsed.prefix }), pepperedHash(parsed.key)]);
  if (!key || !sameDigest(hash, key.key_hash)) return { ok: false, error: "Invalid API key", status: 401 } as const;
  if (key.binding_version !== 1 || !("connection_id" in key)) return { ok: false, error: "Gateway binding verification is not configured", status: 503 } as const;
  if (!("expires_at" in key)) return { ok: false, error: "Gateway expiration verification is not configured", status: 503 } as const;
  if (key.expires_at !== null && !(typeof key.expires_at === "string" && Date.parse(key.expires_at) > Date.now())) {
    return { ok: false, error: "Invalid API key", status: 401 } as const;
  }
  if (!(key.scopes as string[]).includes(scope)) return { ok: false, error: `This key lacks the ${scope} scope`, status: 403 } as const;
  return { ok: true, admin, workspaceId: key.workspace_id as string, keyId: key.id as string, connectionId: key.connection_id as string | null } as const;
}
