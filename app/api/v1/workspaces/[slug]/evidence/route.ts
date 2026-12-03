import { createSampleRepo } from "@/lib/data/sample";
import { DEMO_SLUG } from "@/lib/nav";
import { supabaseServer } from "@/lib/supabase/server";
import { json, problem } from "@/lib/server/http";

// GET /api/v1/workspaces/:slug/evidence — machine-readable evidence package (RLS-scoped). Includes the hash chain.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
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
  const { data, error } = await db.from("evidence").select("id, subject, source, assurance, request_id, incident_id, payload, prev_hash, content_hash, recorded_at").eq("workspace_id", ws.id).order("id");
  if (error) return problem(500, "Could not read evidence");
  return json({
    workspace: { slug: ws.slug, name: ws.name }, generatedAt, exportedBy: user.id,
    limitations: ["Evidence labelled 'reported' is an assertion by its source, not an independent confirmation.", "'Unknown' marks a visibility gap, not a success.", "This package supports review; it is not a certification or a legal finding."],
    chain: { algorithm: "sha256(prev_hash|subject|source|assurance|request_id|payload|recorded_at)", records: data.length },
    records: data,
  }, 200, attach(`cybergents-evidence-${ws.slug}-${generatedAt.slice(0, 10)}.json`));
}
