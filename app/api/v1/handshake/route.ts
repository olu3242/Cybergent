import { boundedJson } from "@/lib/security/metadata";
import { z } from "zod";
import { errors, jwtVerify } from "jose";
import { authenticateGateway } from "@/lib/server/gateway";
import { fromPg, json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { fetchTrustedJwks, SignedDelegation, tokenFingerprint, verifiedDelegation, verifyProofOfPossession } from "@/lib/identity/handshake";

export const runtime = "nodejs";

const Body = z.object({
  issuerId: z.string().uuid(),
  jwt: z.string().min(20).max(16384),
  stableId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  delegation: SignedDelegation.optional(),
}).strict();

export async function POST(req: Request) {
  const auth = await authenticateGateway(req, "handshake:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("handshake", auth.keyId, auth.admin);
  if (limited) return limited;
  if (auth.connectionId) {
    const { data: source, error } = await auth.admin.from("connections").select("id,status,can_verify").eq("workspace_id", auth.workspaceId).eq("id", auth.connectionId).maybeSingle();
    if (error || !source || source.status !== "active" || !source.can_verify) return problem(403, "Bound identity-verification connection is unavailable");
  }
  const parsed = Body.safeParse(await boundedJson(req));
  if (!parsed.success) return problem(422, "Invalid external handshake", { issues: parsed.error.issues });
  const b = parsed.data;
  const { data: issuer, error } = await auth.admin
    .from("trusted_identity_issuers")
    .select("id,issuer,audience,jwks_uri,algorithms,status,revoked_at,allowed_actions,allowed_resources,require_dpop,revision")
    .eq("workspace_id", auth.workspaceId).eq("id", b.issuerId)
    .maybeSingle();
  if (error) return fromPg(error);
  if (!issuer || issuer.status !== "active" || issuer.revoked_at) {
    return problem(404, "Trusted issuer unavailable");
  }
  let verified;
  try {
    verified = await jwtVerify(
      b.jwt,
      await fetchTrustedJwks(issuer.jwks_uri),
      {
        issuer: issuer.issuer,
        audience: issuer.audience,
        algorithms: issuer.algorithms,
        clockTolerance: 0,
        requiredClaims: ["sub", "jti", "exp", "iat"],
        maxTokenAge: "1h",
      },
    );
  } catch (e) {
    if (e instanceof errors.JWTExpired) return problem(401, "Credential expired", { code: "CREDENTIAL_EXPIRED" });
    if (e instanceof errors.JOSEError) {
      return problem(401, "Cryptographic identity verification failed", { code: "IDENTITY_UNVERIFIED" });
    }
    return problem(503, "Identity verification provider unavailable", { code: "PROVIDER_UNAVAILABLE" });
  }

  const claims = verified.payload;
  if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 300 || typeof claims.jti !== "string" || !claims.jti || claims.jti.length > 200) {
    return problem(401, "Credential requires sub and jti claims", { code: "IDENTITY_UNVERIFIED" });
  }
  if (typeof claims.exp !== "number") {
    return problem(401, "Credential requires exp", { code: "CREDENTIAL_EXPIRATION_REQUIRED" });
  }
  let delegation, proof;
  try {
    delegation = verifiedDelegation(claims, b.delegation, issuer.allowed_actions, issuer.allowed_resources);
    proof = issuer.require_dpop || claims.cnf ? await verifyProofOfPossession(req.headers.get("DPoP"), b.jwt, claims, req.method, req.url) : null;
  } catch {
    return problem(401, "Signed delegated authority or proof of possession invalid", { code: "AUTHORITY_UNVERIFIED" });
  }
  // Subject identities are issuer-scoped and cannot alias an existing internal agent.
  const stableId = `EXT-${(await tokenFingerprint(`${b.issuerId}:${claims.sub}`)).slice(0, 48)}`;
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
    p_delegation: delegation,
    p_verification: { issuer_revision: issuer.revision, proof_jti: proof?.jti ?? null, proof_jkt: proof?.jkt ?? null, source_connection_id: auth.connectionId ?? null },
    p_key: auth.keyId,
  });
  if (rpcError) {
    if (rpcError.code === "23505") return problem(401, "Replayed credential or proof rejected", { code: "CREDENTIAL_REPLAY" });
    if (rpcError.code === "28000") return problem(401, "Credential or delegated authority unavailable", { code: "CREDENTIAL_REVOKED" });
    return fromPg(rpcError);
  }
  return json(data, 201);
}
