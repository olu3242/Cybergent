import { importJWK, jwtVerify, SignJWT, type JWK } from "jose";
import { canonical } from "@/lib/engine";

export const PASSPORT_AUDIENCE = "cybergents-passport";
export const PASSPORT_TYPE = "cg-passport+jwt";
export type PassportKeys = { activeKid: string; keys: JWK[] };

/** Keep retired public keys until their last passport expires. Removing one revokes its verification. */
export function passportKeys(raw: string): PassportKeys {
  const input = JSON.parse(raw) as PassportKeys;
  if (!input || typeof input.activeKid !== "string" || !Array.isArray(input.keys) || !input.keys.length || input.keys.length > 20) throw new Error("Invalid passport key configuration");
  const ids = new Set<string>();
  for (const key of input.keys) {
    if (!key.kid || key.kid.length > 100 || ids.has(key.kid) || key.kty !== "EC" || key.crv !== "P-256" || !key.x || !key.y || (key.alg && key.alg !== "ES256")) throw new Error("Invalid passport verification key");
    ids.add(key.kid);
  }
  if (!input.keys.find((k) => k.kid === input.activeKid && k.d)) throw new Error("Active passport private key unavailable");
  return input;
}

export function passportPublicKeys(config: PassportKeys) {
  return { keys: config.keys.map(({ kid, kty, crv, x, y }) => ({ kid, kty, crv, x, y, alg: "ES256", use: "sig" })) };
}

export async function passportDigest(payload: unknown) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(payload)));
  return [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, "0")).join("");
}

export async function signPassport(passport: Record<string, unknown>, options: {
  config: PassportKeys; issuer: string; exportId: string; signedBy: string; now?: Date; expiresAt?: Date;
  documentType?: "cg-passport+jwt" | "cg-audit+jwt";
}) {
  const now = options.now ?? new Date();
  const expiresAt = options.expiresAt ?? new Date(now.getTime() + 3_600_000);
  if (expiresAt.getTime() <= now.getTime() || expiresAt.getTime() > now.getTime() + 86_400_000) throw new Error("Passport expiry must be within 24 hours");
  const key = options.config.keys.find((k) => k.kid === options.config.activeKid && k.d);
  if (!key) throw new Error("Active passport private key unavailable");
  const payloadHash = await passportDigest(passport);
  const token = await new SignJWT({ passport, payloadHash, signedBy: options.signedBy })
    .setProtectedHeader({ alg: "ES256", kid: key.kid, typ: options.documentType ?? PASSPORT_TYPE })
    .setIssuer(options.issuer).setAudience(options.documentType === "cg-audit+jwt" ? "cybergents-audit" : PASSPORT_AUDIENCE).setJti(options.exportId)
    .setIssuedAt(Math.floor(now.getTime() / 1000)).setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(await importJWK(key, "ES256"));
  return { token, payloadHash, kid: key.kid!, expiresAt: expiresAt.toISOString(), signedAt: now.toISOString() };
}

/** The caller supplies independently trusted issuer keys; keys embedded in a downloaded package confer no trust. */
export async function verifyPassport(token: string, trusted: { issuer: string; keys: JWK[]; now?: Date; revokedExportIds?: ReadonlySet<string>; documentType?: "cg-passport+jwt" | "cg-audit+jwt" }) {
  const typ = trusted.documentType ?? PASSPORT_TYPE;
  const result = await jwtVerify(token, async (header) => {
    if (header.alg !== "ES256" || !header.kid || header.typ !== typ) throw new Error("Unsupported document signature");
    const matches = trusted.keys.filter((k) => k.kid === header.kid);
    const key = matches[0];
    if (matches.length !== 1 || !key || key.d) throw new Error("Trusted public passport key unavailable");
    return importJWK(key, "ES256");
  }, { issuer: trusted.issuer, audience: typ === "cg-audit+jwt" ? "cybergents-audit" : PASSPORT_AUDIENCE, algorithms: ["ES256"], typ,
    requiredClaims: ["exp", "iat", "jti", "iss", "aud"], currentDate: trusted.now });
  if (!result.payload.jti || trusted.revokedExportIds?.has(result.payload.jti)) throw new Error("Passport revoked");
  if (!result.payload.passport || result.payload.payloadHash !== await passportDigest(result.payload.passport)) throw new Error("Passport digest mismatch");
  return result;
}
