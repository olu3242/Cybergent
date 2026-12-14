import { canManage } from "@/lib/admin/schemas";
import { canonical } from "@/lib/engine";
import { env } from "@/lib/env";
import { hmacHex } from "@/lib/keys";
import { json, problem, sameOrigin } from "@/lib/server/http";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string; stableId: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused", { code: "ORIGIN" });
  const db = await supabaseServer();
  if (!db) return problem(503, "Live workspaces are not configured");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  if (!env.CG_HASH_PEPPER) return problem(503, "Passport signing needs CG_HASH_PEPPER");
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

  const payload = {
    type: "cybergents.agent-security-passport",
    version: 1,
    workspace: { id: ws.id, name: ws.name },
    agent: {
      cybergentsId: agent.id,
      stableId: agent.stable_id,
      name: agent.name,
      origin: agent.origin,
      owner: agent.owner,
      operator: agent.operator,
      representedPrincipal: agent.represented_principal,
      organization: agent.organizations ?? null,
      identity: agent.identity,
      posture: agent.posture,
      evidenceConfidence: agent.evidence_confidence,
      lifecycle: agent.status,
      runtimeBinding: agent.runtime_binding,
      lastObservedAt: agent.last_observed_at,
      assessedAt: agent.passport_assessed_at,
      expiresAt: agent.passport_expires_at,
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
  const canonicalPayload = canonical(payload);
  const payloadHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalPayload));
  const hashHex = [...new Uint8Array(payloadHash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const signature = await hmacHex(env.CG_HASH_PEPPER, canonicalPayload);
  const manifest = { ...payload, payloadHash: hashHex, signature, signatureAlgorithm: "HMAC-SHA256", signedAt: new Date().toISOString(), signedBy: user.id };
  const { error: insertError } = await db.from("passport_exports").insert({
    workspace_id: ws.id,
    agent_id: agent.id,
    version: 1,
    payload: manifest,
    payload_hash: hashHex,
    signature,
    signed_by: user.id,
  });
  if (insertError) return problem(500, "Unable to record passport export");
  return json(manifest, 201);
}
