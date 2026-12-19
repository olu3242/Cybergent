import { createSampleRepo } from "@/lib/data/sample";
import { DEMO_SLUG } from "@/lib/nav";
import { supabaseServer } from "@/lib/supabase/server";
import { json, problem } from "@/lib/server/http";

// GET /api/v1/workspaces/:slug/evidence — machine-readable evidence package (RLS-scoped). Includes the hash chain.
// ?ref=REQ-123 narrows the package to one request: its decision, every vote, the outcome, and their evidence rows.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ref = new URL(req.url).searchParams.get("ref");
  if (ref && !/^REQ-\d{1,12}$/.test(ref)) return problem(400, "ref must look like REQ-123");
  const generatedAt = new Date().toISOString();
  const attach = (name: string) => ({ "content-disposition": `attachment; filename="${name}"` });

  if (slug === DEMO_SLUG) {
    const records = await createSampleRepo().evidence();
    return json({ sample: true, note: "Illustrative prototype data. Not real evidence.", generatedAt, records }, 200, attach("cybergents-sample-evidence.json"));
  }
  const db = await supabaseServer();
  if (!db) return problem(503, "Live workspaces are not configured on this deployment");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const { data: ws } = await db.from("workspaces").select("id, slug, name").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const { data: memberships } = await db.from("memberships").select("role").eq("workspace_id", ws.id).eq("user_id", user.id);
  if (!(memberships ?? []).some((m) => ["owner", "security_admin", "auditor"].includes(m.role))) return problem(403, "Authorized evidence reviewer required");
  let request: Record<string, unknown> | null = null;
  if (ref) {
    const { data: r } = await db.from("action_requests")
      .select("id, ref, agent_label, action, resource, sensitivity, destination, record_count, amount, binding_hash, outcome, enforcement, status, policy_version, required_approvals, approver_roles, decided_at, expires_at, executed_at, outcome_assurance, approval_votes(slot_role, decision, binding_hash, mfa_verified_at, decided_at, approver_id)")
      .eq("workspace_id", ws.id).eq("ref", ref).maybeSingle();
    if (!r) return problem(404, "Request not found");
    request = r;
  }
  let query = db.from("evidence").select("id, subject, source, assurance, request_id, incident_id, payload, prev_hash, content_hash, recorded_at").eq("workspace_id", ws.id);
  if (request) query = query.eq("request_id", request.id as string);
  const { data, error } = await query.order("id");
  if (error) return problem(500, "Could not read evidence");
  const access = await db.rpc("record_evidence_access", { p_workspace: ws.id, p_report: null, p_action: "export" });
  if (access.error) return problem(503, "Evidence access auditing is unavailable");
  return json({
    workspace: { slug: ws.slug, name: ws.name }, generatedAt, exportedBy: user.id,
    ...(request ? { request, scope: `Evidence rows for ${ref} only. The chain links to rows outside this scope; export without ref to verify the full chain.` } : {}),
    limitations: ["Evidence labelled 'reported' is an assertion by its source, not an independent confirmation.", "'Unknown' marks a visibility gap, not a success.", "This package supports review; it is not a certification or a legal finding."],
    chain: { algorithm: "sha256(prev_hash|subject|source|assurance|request_id|payload|recorded_at)", records: data.length },
    records: data,
  }, 200, attach(`cybergents-evidence-${ws.slug}${ref ? "-" + ref : ""}-${generatedAt.slice(0, 10)}.json`));
}
