// Identity under the current gateway trust model (Phase 0-2): the enforcement point verifies the agent's
// credential (mTLS, workload JWT, SPIFFE) and passes its fingerprint. Cybergents matches it to a registered,
// unexpired, unrevoked credential. A runtime binding ties that credential to one deployment.
import type { IdentityStatus } from "./types";

type Credential = { revoked_at: string | null; expires_at: string; kind?: string; fingerprint?: string };
type Binding = { issuer_id: string; subject: string };
type Handshake = Binding & {
  audience: string; identity_assurance: string; evidence: { issuer_revision?: number } | null;
  token_fingerprint: string; revoked_at: string | null; expires_at: string;
  trusted_identity_issuers: { status: string; revoked_at: string | null; revision: number; audience: string } | null;
};

/** The evidence that an agent has a current credential lasts until the last such credential expires. */
export function currentCredentialDeadline(
  credentials: ReadonlyArray<Credential>,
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

/** Read the evidence written by record_external_handshake; a recorded agent
 * label, a different signed request or an inventory observation cannot attest it. */
export function currentAgentIdentity(agent: {
  origin?: string; status?: string; runtime_binding?: string | null; passport_expires_at?: string | null;
  agent_credentials?: Credential[]; external_identity_bindings?: Binding | Binding[] | null;
  external_handshakes?: Handshake[];
}, now: number): { identity: IdentityStatus; deadline: number | null } {
  const credentials = agent.agent_credentials ?? [];
  if (agent.origin === "internal") {
    const deadline = currentCredentialDeadline(credentials, now);
    return { identity: deriveIdentity({ credentialActive: deadline !== null, runtimeBinding: agent.runtime_binding }), deadline };
  }
  const bindings = agent.external_identity_bindings;
  const binding = Array.isArray(bindings) ? bindings.length === 1 && bindings[0] : bindings;
  if (agent.origin !== "external" || agent.status !== "active" || !binding) return { identity: "unverified", deadline: null };
  const signedRequests = new Map(credentials.filter(c => c.kind === "signed_request" && c.revoked_at === null)
    .map(c => [c.fingerprint, Date.parse(c.expires_at)]));
  let deadline: number | null = null;
  for (const receipt of agent.external_handshakes ?? []) {
    const issuer = receipt.trusted_identity_issuers;
    if (receipt.identity_assurance !== "verified" || receipt.revoked_at !== null || receipt.subject !== binding.subject ||
        receipt.issuer_id !== binding.issuer_id || issuer?.status !== "active" || issuer.revoked_at !== null ||
        !Number.isInteger(issuer.revision) || issuer.revision !== receipt.evidence?.issuer_revision || issuer.audience !== receipt.audience) continue;
    const expiry = Math.min(Date.parse(receipt.expires_at), signedRequests.get(receipt.token_fingerprint) ?? 0,
      Date.parse(agent.passport_expires_at ?? ""));
    if (expiry > now && (deadline === null || expiry > deadline)) deadline = expiry;
  }
  return { identity: deadline === null ? "unverified" : "verified", deadline };
}
