// Gateway key format: cg_live_<prefix 8>_<secret 32>. Only the prefix and an HMAC-SHA256 (server pepper) are stored.
// Pure and edge-safe; the pepper is passed in so this module never reads server env itself.
const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const LOWER = "abcdefghijklmnopqrstuvwxyz0123456789";

export const GATEWAY_SCOPES = ["decisions:write", "outcomes:write", "discovery:write", "handshake:write"] as const;
export type GatewayScope = (typeof GATEWAY_SCOPES)[number];

function randomString(alphabet: string, length: number) {
  const out: string[] = [], max = 256 - (256 % alphabet.length);
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < max && out.length < length) out.push(alphabet[b % alphabet.length]!); // rejection sampling: no modulo bias
    }
  }
  return out.join("");
}

export function generateApiKey() {
  const prefix = randomString(LOWER, 8);
  return { prefix, key: `cg_live_${prefix}_${randomString(ALNUM, 32)}` };
}

export function parseApiKey(header: string | null) {
  const m = header?.match(/^Bearer (cg_live_([a-z0-9]{8})_[A-Za-z0-9]{32})$/);
  return m ? { key: m[1]!, prefix: m[2]! } : null;
}

export const maskedKey = (prefix: string) => `cg_live_${prefix}_••••••••`;

export async function hmacHex(pepper: string, value: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison of two hex digests. */
export function sameDigest(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
