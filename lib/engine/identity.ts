// Identity under the current gateway trust model (Phase 0-2): the enforcement point verifies the agent's
// credential (mTLS, workload JWT, SPIFFE) and passes its fingerprint. Cybergents matches it to a registered,
// unexpired, unrevoked credential. A runtime binding ties that credential to one deployment.
// Direct verification of partner-issued credentials (JWKS/OIDC/SPIFFE federation) is Phase 3.
import type { IdentityStatus } from "./types";

/** The evidence that an agent has a current credential lasts until the last such credential expires. */
export function currentCredentialDeadline(
  credentials: ReadonlyArray<{ revoked_at: string | null; expires_at: string }>,
  now: number,
): number | null {
  let deadline: number | null = null;
  for (const credential of credentials) {
    if (credential.revoked_at !== null) continue;
    const expiry = Date.parse(credential.expires_at);
    if (expiry > now && (deadline === null || expiry > deadline)) deadline = expiry;
  }
  return deadline;
}

export function deriveIdentity(e: { credentialActive: boolean; runtimeBinding: string | null | undefined }): IdentityStatus {
  if (!e.credentialActive) return "unverified";
  return e.runtimeBinding ? "verified" : "partial";
}
