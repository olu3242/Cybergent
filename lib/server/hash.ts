import "server-only";
import { env } from "@/lib/env";
import { hmacHex } from "@/lib/keys";

export { parseApiKey } from "@/lib/keys";

/** HMAC-SHA256 with the server pepper. Used for gateway API keys and lead IP hashing. */
export async function pepperedHash(value: string) {
  if (!env.CG_HASH_PEPPER) throw new Error("CG_HASH_PEPPER is not set");
  return hmacHex(env.CG_HASH_PEPPER, value);
}
