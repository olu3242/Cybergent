import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP, BlockList } from "node:net";
import { calculateJwkThumbprint, createLocalJWKSet, decodeProtectedHeader, importJWK, jwtVerify, type JWTPayload } from "jose";
import { z } from "zod";

const prohibited = new BlockList();
const prohibitedV6 = new BlockList();
for (const [network, prefix] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) prohibited.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [["::", 96], ["::ffff:0:0", 96], ["64:ff9b::", 96], ["100::", 64], ["2001::", 23], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8]] as const) prohibitedV6.addSubnet(network, prefix, "ipv6");

export function isPrivateAddress(address: string) {
  const unwrapped = address.replace(/^\[|\]$/g, "");
  const family = isIP(unwrapped);
  return family === 0 || (family === 6 ? prohibitedV6.check(unwrapped, "ipv6") : prohibited.check(unwrapped, "ipv4"));
}

export async function validateTrustedKeyUrl(rawUrl: string) {
  let url: URL;
  try { url = new URL(rawUrl); } catch { return { ok: false as const, error: "Invalid JWKS URL" }; }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || (url.port && url.port !== "443")) {
    return { ok: false as const, error: "JWKS URL must use HTTPS port 443 without credentials, query or fragments" };
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(hostname) ? [{ address: hostname, family: isIP(hostname) }] : await lookup(hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) return { ok: false as const, error: "JWKS host resolves to a prohibited address" };
    return { ok: true as const, url, addresses };
  } catch { return { ok: false as const, error: "JWKS host could not be resolved" }; }
}

// Resolve per fetch, validate every answer, then pin the connection to that IP.
// TLS verifies the original hostname; redirects and global caches are prohibited.
export async function fetchTrustedJwks(rawUrl: string) {
  const target = await validateTrustedKeyUrl(rawUrl);
  if (!target.ok) throw new Error(target.error);
  const selected = target.addresses[0]!;
  const body = await new Promise<string>((resolve, reject) => {
    const req = request(target.url, {
      method: "GET", agent: false, family: selected.family, headers: { accept: "application/jwk-set+json, application/json", "accept-encoding": "identity" },
      lookup: (_host, _options, cb) => cb(null, selected.address, selected.family),
    }, (res) => {
      if (res.statusCode !== 200 || res.headers["content-encoding"] && res.headers["content-encoding"] !== "identity") {
        res.destroy(); reject(new Error("JWKS endpoint rejected (redirects and compression prohibited)")); return;
      }
      if (Number(res.headers["content-length"] ?? 0) > 65536) { res.destroy(); reject(new Error("JWKS response too large")); return; }
      const chunks: Buffer[] = []; let bytes = 0;
      res.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > 65536) { res.destroy(new Error("JWKS response too large")); return; }
        chunks.push(chunk);
      });
      res.on("error", reject); res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    });
    const deadline = setTimeout(() => req.destroy(new Error("JWKS deadline exceeded")), 5000);
    req.on("close", () => clearTimeout(deadline)); req.on("error", reject); req.end();
  });
  const keys = JSON.parse(body);
  if (!keys || !Array.isArray(keys.keys) || keys.keys.length < 1 || keys.keys.length > 32 || keys.keys.some((k: Record<string, unknown>) => k.d || k.k || k.p || k.q)) throw new Error("Invalid public JWKS");
  return createLocalJWKSet(keys);
}

export async function tokenFingerprint(jwt: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jwt));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const SignedDelegation = z.object({
  principal: z.string().trim().min(1).max(120), representedPrincipal: z.string().trim().min(1).max(120),
  actions: z.array(z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/)).min(1).max(20),
  resources: z.array(z.string().regex(/^[a-z0-9_-]+$/)).min(1).max(20),
  parentDelegationId: z.string().uuid().optional(),
}).strict();

export function verifiedDelegation(claims: JWTPayload, requested: unknown, actions: string[], resources: string[]) {
  const signed = claims.cybergents_delegation;
  if (signed === undefined) {
    if (requested !== undefined) throw new Error("Delegation must be included in signed claims");
    return null;
  }
  const delegation = SignedDelegation.parse(signed);
  if (requested !== undefined && JSON.stringify(SignedDelegation.parse(requested)) !== JSON.stringify(delegation)) throw new Error("Requested delegation differs from signed claims");
  if (delegation.actions.some((a) => !actions.includes(a)) || delegation.resources.some((r) => !resources.includes(r))) throw new Error("Delegation exceeds issuer authority");
  return { principal: delegation.principal, represented_principal: delegation.representedPrincipal, actions: delegation.actions, resources: delegation.resources, parent_delegation_id: delegation.parentDelegationId ?? null };
}

export async function verifyProofOfPossession(proof: string | null, accessToken: string, claims: JWTPayload, method: string, rawUrl: string) {
  if (!proof || proof.length > 16384) throw new Error("DPoP proof required");
  const header = decodeProtectedHeader(proof), jwk = header.jwk;
  if (header.typ !== "dpop+jwt" || !jwk || "d" in jwk || "k" in jwk || typeof header.alg !== "string" || !["ES256", "EdDSA", "RS256", "PS256"].includes(header.alg)) throw new Error("Invalid DPoP public key");
  const jkt = await calculateJwkThumbprint(jwk);
  if (!claims.cnf || typeof claims.cnf !== "object" || (claims.cnf as { jkt?: string }).jkt !== jkt) throw new Error("DPoP key does not match credential");
  const verified = await jwtVerify(proof, await importJWK(jwk, header.alg), { algorithms: [header.alg], typ: "dpop+jwt", maxTokenAge: "60s", clockTolerance: 5, requiredClaims: ["iat", "jti", "htm", "htu", "ath"] });
  const p = verified.payload, url = new URL(rawUrl); url.hash = ""; url.search = "";
  if (typeof p.iat !== "number" || Math.abs(Date.now() / 1000 - p.iat) > 65 || typeof p.jti !== "string" || !p.jti || p.jti.length > 200 || p.htm !== method.toUpperCase() || p.htu !== url.toString()) throw new Error("DPoP transaction binding failed");
  const hash = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(accessToken))).toString("base64url");
  if (p.ath !== hash) throw new Error("DPoP token binding failed");
  return { jti: p.jti, jkt };
}
