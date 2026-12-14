import { z } from "zod";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { authenticateGateway } from "@/lib/server/gateway";
import { fromPg, json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { tokenFingerprint, validateTrustedKeyUrl } from "@/lib/identity/handshake";

export const runtime = "nodejs";

const Body = z.object({
  issuerId: z.string().uuid(),
  jwt: z.string().min(20).max(16384),
  stableId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  delegation: z.object({
    principal: z.string().trim().min(1).max(120).optional(),
    representedPrincipal: z.string().trim().min(1).max(120).optional(),
    actions: z.array(z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/)).min(1).max(20),
    resources: z.array(z.string().regex(/^[a-z0-9_-]+$/)).min(1).max(20),
  }).optional(),
});

export async function POST(req: Request) {
  const auth = await authenticateGateway(req, "handshake:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("handshake", auth.keyId, auth.admin);
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid external handshake", { issues: parsed.error.issues });
  const b = parsed.data;
  const { data: issuer, error } = await auth.admin
    .from("trusted_identity_issuers")
    .select("id,issuer,audience,jwks_uri,algorithms,status,revoked_at")
    .eq("workspace_id", auth.workspaceId).eq("id", b.issuerId)
    .maybeSingle();
  if (error) return fromPg(error);
  if (!issuer || issuer.status !== "active" || issuer.revoked_at) {
    return problem(404, "Trusted issuer unavailable");
  }
  const host = await validateTrustedKeyUrl(issuer.jwks_uri);
  if (!host.ok) return problem(400, host.error, { code: "UNSAFE_JWKS_URL" });

  let verified;
  try {
    verified = await jwtVerify(
      b.jwt,
      createRemoteJWKSet(host.url),
      {
        issuer: issuer.issuer,
        audience: issuer.audience,
        algorithms: issuer.algorithms,
        clockTolerance: 30,
      },
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (/expired/i.test(message)) return problem(401, "Credential expired", { code: "CREDENTIAL_EXPIRED" });
    if (/audience|issuer|signature|jws/i.test(message)) {
      return problem(401, "Cryptographic identity verification failed", { code: "IDENTITY_UNVERIFIED" });
    }
    return problem(503, "Identity verification provider unavailable", { code: "PROVIDER_UNAVAILABLE" });
  }

  const claims = verified.payload;
  if (typeof claims.sub !== "string" || !claims.sub || typeof claims.jti !== "string" || !claims.jti) {
    return problem(401, "Credential requires sub and jti claims", { code: "IDENTITY_UNVERIFIED" });
  }
  if (typeof claims.exp !== "number") {
    return problem(401, "Credential requires exp", { code: "CREDENTIAL_EXPIRATION_REQUIRED" });
  }
  const stableId = b.stableId ?? `EXT-${claims.sub.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 54)}`;
  const fingerprint = await tokenFingerprint(b.jwt);
  const { data, error: rpcError } = await auth.admin.rpc("record_external_handshake", {
    p_workspace: auth.workspaceId,
    p_issuer: b.issuerId,
    p_subject: claims.sub,
    p_audience: issuer.audience,
    p_jti: claims.jti,
    p_fingerprint: fingerprint,
    p_expires_at: new Date(claims.exp * 1000).toISOString(),
    p_stable_id: stableId,
    p_name: b.name ?? null,
    p_delegation: b.delegation ?? null,
  });
  if (rpcError) return fromPg(rpcError);
  return json(data, data.replay ? 200 : 201, data.replay ? { "idempotent-replay": "true" } : undefined);
}
