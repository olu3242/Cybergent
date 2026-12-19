import { z } from "zod";
import { collectAudit, redactAudit, signAudit } from "@/lib/audit/package";
import { auditPdf } from "@/lib/audit/pdf";
import { env } from "@/lib/env";
import { passportDigest, passportKeys } from "@/lib/identity/passport";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ slug: string }> };
async function context(params: P["params"]) {
  const db = await supabaseServer();
  if (!db) return { error: problem(503, "Live workspaces are not configured") };
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: problem(401, "Sign in required") };
  const { data: ws } = await db.from("workspaces").select("id,name").eq("slug", (await params).slug).maybeSingle();
  if (!ws) return { error: problem(404, "Workspace not found") };
  const { data: roles } = await db.from("memberships").select("role").eq("workspace_id", ws.id).eq("user_id", user.id);
  if (!(roles ?? []).some((r) => ["owner", "security_admin", "auditor"].includes(r.role))) return { error: problem(403, "Authorized evidence reviewer required") };
  return { db, ws, user, owner: (roles ?? []).some((r) => r.role === "owner") };
}

export async function GET(req: Request, { params }: P) {
  const c = await context(params);
  if (c.error) return c.error;
  const url = new URL(req.url), id = url.searchParams.get("id");
  if (id) {
    if (!z.string().uuid().safeParse(id).success) return problem(422, "Valid report ID required");
    const { data: report, error } = await c.db.from("audit_reports").select("id,version,redacted,payload,payload_hash,signature,kid,expires_at,provenance").eq("workspace_id", c.ws.id).eq("id", id).maybeSingle();
    if (error) return fromPg(error);
    if (!report) return problem(404, "Report not found");
    if (report.provenance !== "server_generated_v1") return problem(409, "Report must be regenerated before distribution");
    const { error: accessError } = await c.db.rpc("record_evidence_access", { p_workspace: c.ws.id, p_report: id, p_action: url.searchParams.get("format") === "pdf" ? "pdf" : "read" });
    if (accessError) return fromPg(accessError);
    const output = { id: report.id, version: report.version, redacted: report.redacted, payload: report.payload,
      payloadHash: report.payload_hash, signature: report.signature, kid: report.kid, expiresAt: report.expires_at };
    if (url.searchParams.get("format") === "pdf") {
      const bytes = await auditPdf(output);
      return new Response(Buffer.from(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="cybergents-audit-${id}.pdf"`, "cache-control": "no-store" } });
    }
    return json(output, 200, { "content-disposition": `attachment; filename="cybergents-audit-${id}.json"` });
  }
  const [reports, shares, retention] = await Promise.all([
    c.db.from("audit_reports").select("id,version,redacted,payload_hash,kid,created_at,expires_at").eq("workspace_id", c.ws.id).eq("provenance", "server_generated_v1").order("created_at", { ascending: false }).limit(100),
    c.db.from("audit_shares").select("id,report_id,expires_at,revoked_at,created_at").eq("workspace_id", c.ws.id).order("created_at", { ascending: false }).limit(100),
    c.db.from("evidence_retention_policies").select("retention_days,legal_hold,legal_hold_reason,changed_at").eq("workspace_id", c.ws.id).maybeSingle(),
  ]);
  if (reports.error || shares.error || retention.error) return fromPg(reports.error ?? shares.error ?? retention.error!);
  return json({ reports: reports.data, shares: shares.data, retention: retention.data, owner: c.owner, purgingEnabled: false });
}

export async function POST(req: Request, { params }: P) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context(params);
  if (c.error) return c.error;
  const input = await boundedJson(req);
  if (input !== null && !safeOperationalMetadata(input)) return problem(422, "Use bounded opaque references; reusable credentials do not belong in audit metadata.");
  const parsed = z.record(z.string(), z.unknown()).safeParse(input);
  if (!parsed.success || typeof parsed.data.action !== "string") return problem(422, "Audit action required");
  const body = parsed.data;
  const limited = await protectRateLimit("admin", c.user.id);
  if (limited) return limited;
  if (body.action === "generate") {
    if (!env.CG_PASSPORT_SIGNING_KEYS) return problem(503, "Independent evidence signing keys are not configured");
    if (typeof body.redacted !== "boolean") return problem(422, "Report redaction selection required");
    const storage = supabaseAdmin();
    if (!storage) return problem(503, "Audit report storage is not configured");
    let signed;
    try {
      const audit = await collectAudit(c.db, c.ws);
      signed = await signAudit(body.redacted ? redactAudit(audit) : audit, { config: passportKeys(env.CG_PASSPORT_SIGNING_KEYS),
        issuer: env.NEXT_PUBLIC_SITE_URL, id: crypto.randomUUID(), signedBy: c.user.id });
    } catch (e) { return problem(503, e instanceof Error && e.message.startsWith("Audit source unavailable") ? e.message : "Audit generation or signing is unavailable"); }
    const { error } = await storage.rpc("store_generated_audit_report", { p_workspace: c.ws.id, p_actor: c.user.id, p_id: signed.id, p_redacted: body.redacted,
      p_payload: signed.payload, p_payload_hash: signed.payloadHash, p_signature: signed.signature, p_kid: signed.kid, p_expires_at: signed.expiresAt });
    if (error) return fromPg(error);
    return json(signed, 201);
  }
  if (body.action === "share") {
    const p = z.object({ reportId: z.string().uuid(), expiresAt: z.string().datetime() }).safeParse(body);
    if (!p.success) return problem(422, "Report ID and expiry required");
    const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
    const { data, error } = await c.db.rpc("create_audit_share", { p_workspace: c.ws.id, p_report: p.data.reportId, p_token_hash: await passportDigest(token), p_expires_at: p.data.expiresAt });
    return error ? fromPg(error) : json({ ...data, url: new URL(`/api/v1/audit-shares/${token}`, env.NEXT_PUBLIC_SITE_URL).href,
      notice: "Anyone possessing this link may read only this redacted report until expiry or revocation. Store the link securely; it is shown only now." }, 201);
  }
  if (body.action === "revoke") {
    if (!z.string().uuid().safeParse(body.id).success) return problem(422, "Share ID required");
    const { data, error } = await c.db.rpc("revoke_audit_share", { p_workspace: c.ws.id, p_share: body.id });
    return error ? fromPg(error) : json(data);
  }
  if (body.action === "retention") {
    const p = z.object({ days: z.number().int().min(30).max(3650), legalHold: z.boolean(), reason: z.string().max(1000) }).safeParse(body);
    if (!p.success) return problem(422, "Valid retention policy required");
    const { data, error } = await c.db.rpc("set_evidence_retention", { p_workspace: c.ws.id, p_days: p.data.days, p_legal_hold: p.data.legalHold, p_reason: p.data.reason });
    return error ? fromPg(error) : json(data);
  }
  return problem(422, "Unsupported audit action");
}
