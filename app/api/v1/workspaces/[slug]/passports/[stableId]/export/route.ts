import { canManage } from "@/lib/admin/schemas";
import { env } from "@/lib/env";
import { currentCredentialDeadline, deriveIdentity } from "@/lib/engine/identity";
import { PASSPORT_AUDIENCE, passportKeys, signPassport } from "@/lib/identity/passport";
import { json, problem, sameOrigin } from "@/lib/server/http";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string; stableId: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused", { code: "ORIGIN" });
  const db = await supabaseServer();
  if (!db) return problem(503, "Live workspaces are not configured");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  if (!env.CG_PASSPORT_SIGNING_KEYS) return problem(503, "Independent passport signing keys are not configured");
  const { slug, stableId } = await params;
  const { data: ws } = await db.from("workspaces").select("id,name").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const { data: mine } = await db.from("memberships").select("role").eq("workspace_id", ws.id).eq("user_id", user.id);
  if (!canManage((mine ?? []).map((m) => m.role as string), "agents")) {
    return problem(403, "Your role does not allow passport export", { code: "FORBIDDEN" });
  }
  const { data: agent, error } = await db.from("agents")
    .select("*, organizations(*), delegations(*), agent_credentials(*)")
    .eq("workspace_id", ws.id).eq("stable_id", stableId).maybeSingle();
  if (error) return problem(500, "Unable to read agent passport");
  if (!agent) return problem(404, "Agent not found");

  const now = new Date();
  const credentialDeadline = agent.origin === "internal"
    ? currentCredentialDeadline(agent.agent_credentials ?? [], now.getTime())
    : null;
  const payload = {
    type: "cybergents.agent-security-passport",
    version: 2,
    workspace: { id: ws.id, name: ws.name },
    agent: {
      cybergentsId: agent.id,
      stableId: agent.stable_id,
      name: agent.name,
      origin: agent.origin,
      owner: agent.owner,
      operator: agent.operator,
      representedPrincipal: agent.represented_principal,
      organization: agent.organizations ? { ...agent.organizations,
        effectiveAssurance: agent.organizations.revoked_at || agent.organizations.status !== "verified" || !agent.organizations.expires_at || Date.parse(agent.organizations.expires_at) <= Date.now() ? "OV-0" : agent.organizations.assurance,
        effectiveStatus: agent.organizations.revoked_at ? "revoked" : agent.organizations.expires_at && Date.parse(agent.organizations.expires_at) <= Date.now() ? "expired" : agent.organizations.status } : null,
      identity: agent.origin === "internal"
        ? deriveIdentity({ credentialActive: credentialDeadline !== null, runtimeBinding: agent.runtime_binding })
        : agent.identity,
      posture: agent.posture,
      evidenceConfidence: agent.evidence_confidence,
      lifecycle: agent.status,
      runtimeBinding: agent.runtime_binding,
      lastObservedAt: agent.last_observed_at,
      assessedAt: agent.passport_assessed_at,
      expiresAt: agent.passport_expires_at,
      inventory: { permissions: agent.observed_permissions ?? [], tools: agent.observed_tools ?? [], claimedOwner: agent.observed_owner, confidence: agent.discovery_confidence },
    },
    credentials: (agent.agent_credentials ?? []).map((c: Record<string, unknown>) => ({
      kind: c.kind, scope: c.scope, expiresAt: c.expires_at, revokedAt: c.revoked_at,
      fingerprintTail: typeof c.fingerprint === "string" ? c.fingerprint.slice(-8) : null,
    })),
    delegations: (agent.delegations ?? []).map((d: Record<string, unknown>) => ({
      id: d.id, principal: d.principal, actions: d.actions, resources: d.resources,
      financialLimit: d.financial_limit, destinationRestrictions: d.destination_restrictions,
      sensitivityRestrictions: d.sensitivity_restrictions, expiresAt: d.expires_at, revokedAt: d.revoked_at,
      parentDelegationId: d.parent_delegation_id, chainVerifiedAt: d.chain_verified_at,
    })),
  };
  const exportId = crypto.randomUUID();
  const expiry = Math.min(
    now.getTime() + 3_600_000,
    agent.passport_expires_at ? new Date(agent.passport_expires_at).getTime() : Infinity,
    credentialDeadline ?? Infinity,
  );
  if (expiry <= now.getTime()) return problem(409, "Passport assessment has expired; reassessment is required");
  let signed;
  try {
    signed = await signPassport(payload, { config: passportKeys(env.CG_PASSPORT_SIGNING_KEYS),
      issuer: env.NEXT_PUBLIC_SITE_URL, exportId, signedBy: user.id, now, expiresAt: new Date(expiry) });
  } catch { return problem(503, "Passport signing key configuration is unavailable"); }
  const manifest = { ...payload, id: exportId, payloadHash: signed.payloadHash, signature: signed.token,
    signatureAlgorithm: "ES256", signedAt: signed.signedAt, expiresAt: signed.expiresAt, signedBy: user.id,
    verification: { kid: signed.kid, issuer: env.NEXT_PUBLIC_SITE_URL, audience: PASSPORT_AUDIENCE,
      jwksUri: new URL("/.well-known/cybergents-passport-jwks.json", env.NEXT_PUBLIC_SITE_URL).href,
      limitation: "Verify with independently trusted issuer keys. Signature authenticates the recorded claims, not their underlying truth. Offline verification cannot discover a later per-export revocation." } };
  const { error: insertError } = await db.from("passport_exports").insert({
    id: exportId,
    workspace_id: ws.id,
    agent_id: agent.id,
    version: 2,
    payload: manifest,
    payload_hash: signed.payloadHash,
    signature: signed.token,
    signature_algorithm: "ES256",
    kid: signed.kid,
    expires_at: signed.expiresAt,
    signed_by: user.id,
  });
  if (insertError) return problem(500, "Unable to record passport export");
  return json(manifest, 201);
}
