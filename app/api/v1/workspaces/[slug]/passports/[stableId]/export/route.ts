import { canManage } from "@/lib/admin/schemas";
import { env } from "@/lib/env";
import { PASSPORT_AGENT_SELECT } from "@/lib/data/agent-projections";
import { currentAgentIdentity } from "@/lib/engine/identity";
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
    .select(PASSPORT_AGENT_SELECT)
    .eq("workspace_id", ws.id).eq("stable_id", stableId).maybeSingle();
  if (error) return problem(500, "Unable to read agent passport");
  if (!agent) return problem(404, "Agent not found");

  const now = new Date();
  const { identity, deadline: identityDeadline } = currentAgentIdentity(agent, now.getTime());
  const org = agent.organizations;
  const orgExpiry = Date.parse(org?.expires_at ?? "");
  const orgCurrent = org?.status === "verified" && org.revoked_at === null &&
    (org.assurance === "OV-1" || org.assurance === "OV-2") && orgExpiry > now.getTime();
  const organization = org ? { ...org, effectiveAssurance: orgCurrent ? org.assurance : "OV-0",
    effectiveStatus: org.revoked_at ? "revoked" : orgExpiry <= now.getTime() ? "expired" :
      org.status === "verified" && !orgCurrent ? "unverified" : org.status } : null;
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
      organization,
      identity,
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
    identityDeadline ?? Infinity,
    orgCurrent ? orgExpiry : Infinity,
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
