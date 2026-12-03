import "server-only";
import { env } from "@/lib/env";

/** HMAC-SHA256 with the server pepper. Used for gateway API keys and lead IP hashing. */
export async function pepperedHash(value: string) {
  if (!env.CG_HASH_PEPPER) throw new Error("CG_HASH_PEPPER is not set");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.CG_HASH_PEPPER), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Gateway key format: cg_live_<prefix 8>_<secret 32>. Only the prefix and the peppered hash are stored. */
export function parseApiKey(header: string | null) {
  const m = header?.match(/^Bearer (cg_live_([a-z0-9]{8})_[A-Za-z0-9]{32})$/);
  return m ? { key: m[1]!, prefix: m[2]! } : null;
}
