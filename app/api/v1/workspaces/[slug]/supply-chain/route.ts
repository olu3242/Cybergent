import { z } from "zod";
import { normalizeSbom, SourceEvidence, supplyChainDigest, Vulnerability } from "@/lib/security/supply-chain";
import { boundedRequestText } from "@/lib/commercial/billing";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const reference = z.url().max(1000).refine((v) => new URL(v).protocol === "https:");
const Payload = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("source"), id: z.string().uuid().optional(), name: z.string().trim().min(1).max(200), reference, kinds: z.array(z.enum(["sbom", "vulnerabilities", "provider_risk"])).min(1).max(3), status: z.enum(["active", "revoked"]) }).strict(),
  SourceEvidence.extend({ operation: z.literal("sbom"), agent: z.string().min(1).max(100), document: z.unknown() }).strict(),
  SourceEvidence.extend({ operation: z.literal("vulnerabilities"), advisories: z.array(Vulnerability).min(1).max(100) }).strict(),
  SourceEvidence.extend({ operation: z.literal("provider_risk"), agent: z.string().min(1).max(100), provider: z.string().trim().min(1).max(200), providerRef: z.string().min(8).max(200).regex(/^[A-Za-z0-9][A-Za-z0-9:._/-]+$/).optional(), summary: z.string().trim().min(1).max(500), severity: z.enum(["low", "medium", "high", "critical"]), reference }).strict(),
]);
async function context(slug: string) {
  const db = await supabaseServer();
  if (!db) return { response: problem(503, "Supply-chain evidence service unavailable") } as const;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { response: problem(401, "Sign in required") } as const;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return { response: problem(404, "Workspace not found") } as const;
  return { db, ws, user } as const;
}
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const c = await context((await params).slug); if ("response" in c) return c.response;
  const stable = new URL(req.url).searchParams.get("agent");
  if (!stable || stable.length > 100) return problem(400, "Agent stable ID required");
  const { data: agent } = await c.db.from("agents").select("id,stable_id").eq("workspace_id", c.ws.id).eq("stable_id", stable).maybeSingle();
  if (!agent) return problem(404, "Agent not found");
  const [sources, inventory, vulnerability, provider] = await Promise.all([
    c.db.from("security_intelligence_sources").select("id,name,reference,allowed_kinds,status,revision").eq("workspace_id", c.ws.id).order("created_at", { ascending: false }).limit(100),
    c.db.from("agent_dependency_inventories").select("id,source_id,format,components,dependencies,limitations,observed_at,expires_at").eq("workspace_id", c.ws.id).eq("agent_id", agent.id).order("observed_at", { ascending: false }).limit(25),
    c.db.from("security_vulnerability_evidence").select("id,source_id,advisory_id,title,severity,reference,affected,withdrawn,observed_at,expires_at").eq("workspace_id", c.ws.id).order("observed_at", { ascending: false }).limit(100),
    c.db.from("provider_security_evidence").select("id,source_id,provider,provider_ref,summary,severity,reference,observed_at,expires_at").eq("workspace_id", c.ws.id).eq("agent_id", agent.id).order("observed_at", { ascending: false }).limit(25),
  ]);
  const error = sources.error ?? inventory.error ?? vulnerability.error ?? provider.error;
  if (error) return fromPg(error);
  return json({ agent, sources: sources.data, inventories: inventory.data, vulnerabilities: vulnerability.data, providerObservations: provider.data,
    confidence: "reported", limitations: ["Authenticated source assertions are not independent cybersecurity certification or provider reputation.", "Exact PURL and version matching only. Inventory coverage and version ranges may be incomplete.", "Expired or revoked evidence cannot establish safety. Existing findings require independently verified remediation."] });
}
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const c = await context((await params).slug); if ("response" in c) return c.response;
  const { data: roles } = await c.db.from("memberships").select("role").eq("workspace_id", c.ws.id).eq("user_id", c.user.id);
  if (!(roles ?? []).some((r) => ["owner", "security_admin"].includes(r.role))) return problem(403, "Owner or security administrator required");
  const limited = await protectRateLimit("admin", c.user.id); if (limited) return limited;
  let text: string;
  try { text = await boundedRequestText(req, 262144); } catch { return problem(413, "Supply-chain document exceeds 256 KiB limit"); }
  let payload: unknown;
  try { payload = JSON.parse(text); } catch { return problem(422, "Invalid JSON document"); }
  const parsed = Payload.safeParse(payload); if (!parsed.success) return problem(422, "Invalid supply-chain evidence", { issues: parsed.error.issues });
  const b = parsed.data;
  if (b.operation === "source") {
    const { data, error } = await c.db.rpc("admin_security_intelligence_source", { p_workspace: c.ws.id, p_id: b.id ?? null, p_name: b.name, p_reference: b.reference, p_kinds: b.kinds, p_status: b.status });
    return error ? fromPg(error) : json(data, b.id ? 200 : 201);
  }
  let agentId: string | null = null;
  if (b.operation !== "vulnerabilities") {
    const { data: agent } = await c.db.from("agents").select("id").eq("workspace_id", c.ws.id).eq("stable_id", b.agent).maybeSingle();
    if (!agent) return problem(404, "Agent not found"); agentId = agent.id;
  }
  let normalized: unknown;
  try { normalized = b.operation === "sbom" ? normalizeSbom(b.document) : b.operation === "vulnerabilities" ? { advisories: b.advisories } : { provider: b.provider, ...(b.providerRef ? { providerRef: b.providerRef } : {}), summary: b.summary, severity: b.severity, reference: b.reference }; }
  catch (error) { return problem(422, error instanceof Error ? error.message : "Unsupported inventory"); }
  const { data, error } = await c.db.rpc("ingest_security_intelligence", { p_workspace: c.ws.id, p_agent: agentId, p_source: b.sourceId, p_event: b.eventId, p_kind: b.operation,
    p_observed: b.observedAt, p_expires: b.expiresAt, p_digest: supplyChainDigest(text), p_payload: normalized });
  return error ? fromPg(error) : json(data, data.replay ? 200 : 201);
}
