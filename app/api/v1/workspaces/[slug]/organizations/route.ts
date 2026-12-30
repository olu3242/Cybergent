import { resolveTxt } from "node:dns/promises";
import { z } from "zod";
import { canManage, OrganizationEvidence, OrganizationSave } from "@/lib/admin/schemas";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ slug: string }> };
async function context(params: P["params"]) {
  const db = await supabaseServer();
  if (!db) return { error: problem(503, "Live workspaces are not configured") };
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: problem(401, "Sign in required") };
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", (await params).slug).maybeSingle();
  if (!ws) return { error: problem(404, "Workspace not found") };
  const { data: memberships } = await db.from("memberships").select("role").eq("workspace_id", ws.id).eq("user_id", user.id);
  return { db, ws, user, canEdit: canManage((memberships ?? []).map((m) => m.role), "agents") };
}

export async function GET(_req: Request, { params }: P) {
  const c = await context(params);
  if (c.error) return c.error;
  const { data, error } = await c.db.from("organizations").select("*,organization_evidence(*)").eq("workspace_id", c.ws.id).order("created_at", { ascending: false }).limit(100);
  if (error) return fromPg(error);
  return json({ organizations: data, canEdit: c.canEdit, limitation: "OV-3 independent assurance is unavailable. Expired or revoked evidence cannot establish current assurance." });
}

export async function POST(req: Request, { params }: P) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context(params);
  if (c.error) return c.error;
  if (!c.canEdit) return problem(403, "Owner or security administrator required");
  const body = await req.json().catch(() => null);
  if (!body || typeof body.action !== "string") return problem(422, "Organization action required");
  let name: string;
  let args: Record<string, unknown>;
  if (body.action === "save") {
    const p = OrganizationSave.safeParse(body.record);
    if (!p.success) return problem(422, "Invalid organization record", { issues: p.error.issues });
    name = "save_organization";
    args = { p_workspace: c.ws.id, p_id: p.data.id ?? null, p_name: p.data.name, p_domain: p.data.domain ?? null,
      p_assurance: p.data.assurance, p_status: p.data.status, p_expires_at: p.data.expiresAt ?? null };
  } else if (body.action === "submit") {
    const p = OrganizationEvidence.safeParse(body.record);
    if (!p.success) return problem(422, "Invalid organization evidence", { issues: p.error.issues });
    name = "add_organization_evidence";
    args = { p_workspace: c.ws.id, p_organization: p.data.organizationId, p_kind: p.data.kind,
      p_source: p.data.source, p_reference: p.data.reference, p_assurance: p.data.assurance,
      p_expires_at: p.data.expiresAt ?? null, p_payload: p.data.payload ?? {} };
  } else {
    const id = z.string().uuid().safeParse(body.id);
    if (!id.success) return problem(422, "Valid organization, evidence or challenge ID required");
    if (body.action === "review") {
      if (typeof body.approve !== "boolean") return problem(422, "Review decision required");
      name = "review_organization_evidence"; args = { p_workspace: c.ws.id, p_evidence: id.data, p_approve: body.approve };
    } else if (body.action === "revoke") {
      name = "revoke_organization_evidence"; args = { p_workspace: c.ws.id, p_evidence: id.data };
    } else if (body.action === "domain-start") {
      name = "begin_organization_domain_challenge"; args = { p_workspace: c.ws.id, p_organization: id.data };
    } else if (body.action === "domain-verify") {
      const admin = supabaseAdmin();
      if (!admin) return problem(503, "Domain verifier is not configured");
      const { data: challenge, error } = await c.db.from("organization_domain_challenges").select("id,domain,token,expires_at,verified_at")
        .eq("workspace_id", c.ws.id).eq("id", id.data).maybeSingle();
      if (error) return fromPg(error);
      if (!challenge || challenge.verified_at || Date.parse(challenge.expires_at) <= Date.now()) return problem(409, "Domain challenge expired or unavailable");
      let records: string[][];
      try { records = await resolveTxt(`_cybergents.${challenge.domain}`); }
      catch { return problem(409, "DNS TXT evidence is unavailable; domain control remains unverified"); }
      if (!records.some((parts) => parts.join("") === challenge.token)) return problem(409, "DNS TXT challenge does not match");
      const result = await admin.rpc("complete_organization_domain_challenge", { p_workspace: c.ws.id,
        p_challenge: challenge.id, p_actor: c.user.id, p_txt: challenge.token });
      return result.error ? fromPg(result.error) : json(result.data);
    } else return problem(422, "Unsupported organization action");
  }
  const { data, error } = await c.db.rpc(name, args);
  return error ? fromPg(error) : json(data);
}
