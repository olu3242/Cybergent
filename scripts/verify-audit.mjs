// Independent verifier: requires an explicitly trusted JWKS file, never trust package-supplied keys.
// node scripts/verify-audit.mjs report.json trusted-jwks.json https://expected-issuer.example
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { importJWK, jwtVerify } from "jose";

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
}
const [reportPath, keysPath, issuer] = process.argv.slice(2);
if (!reportPath || !keysPath || !issuer) {
  console.error("Usage: node scripts/verify-audit.mjs report.json independently-trusted-jwks.json expected-issuer");
  process.exit(2);
}
try {
  const report = JSON.parse(readFileSync(reportPath, "utf8")), jwks = JSON.parse(readFileSync(keysPath, "utf8"));
  const result = await jwtVerify(report.signature, async (header) => {
    if (header.typ !== "cg-audit+jwt" || header.alg !== "ES256" || !header.kid) throw new Error("Unsupported audit signature");
    const matches = jwks.keys.filter((key) => key.kid === header.kid);
    if (matches.length !== 1 || matches[0].d) throw new Error("Trusted public key missing or ambiguous");
    return importJWK(matches[0], "ES256");
  }, { issuer, audience: "cybergents-audit", algorithms: ["ES256"], typ: "cg-audit+jwt", requiredClaims: ["iss", "aud", "jti", "iat", "exp"] });
  const hash = createHash("sha256").update(canonical(report.payload)).digest("hex");
  if (hash !== report.payloadHash || hash !== result.payload.payloadHash || canonical(result.payload.passport) !== canonical(report.payload)) throw new Error("Package payload mismatch");
  console.log(`Verified signed audit snapshot ${result.payload.jti}. Source assertions and pre-export history are not independently certified.`);
} catch (e) {
  console.error(`Audit verification failed: ${e.message}`);
  process.exit(1);
}
