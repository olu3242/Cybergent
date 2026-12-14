import { z } from "zod";
import { validateTrustedKeyUrl } from "@/lib/identity/handshake";
import { DEMO_SLUG } from "@/lib/nav";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.object({
  id: z.string().uuid().optional(), name: z.string().trim().min(1).max(120),
  issuer: z.url().max(500).refine((v) => new URL(v).protocol === "https:"),
  audience: z.string().trim().min(1).max(300), jwksUri: z.url().max(1000),
  algorithms: z.array(z.enum(["ES256", "RS256", "PS256", "EdDSA"])).min(1).max(4),
  allowedActions: z.array(z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/)).max(20).default([]),
  allowedResources: z.array(z.string().regex(/^[a-z0-9_-]+$/)).max(20).default([]),
  requireDpop: z.boolean().default(true), status: z.enum(["active", "disabled", "revoked"]).default("active"),
}).strict();

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  if (slug === DEMO_SLUG) return problem(403, "Sample workspace is read-only");
  const db = await supabaseServer();
  if (!db) return problem(503, "Live workspace unavailable");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const { data: roles } = await db.from("memberships").select("role").eq("workspace_id", ws.id).eq("user_id", user.id);
  if (!(roles ?? []).some((r) => ["owner", "security_admin"].includes(r.role))) return problem(403, "Workspace owner or security administrator required");
  const limited = await protectRateLimit("admin", user.id);
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid trusted issuer configuration", { issues: parsed.error.issues });
  const b = parsed.data, target = await validateTrustedKeyUrl(b.jwksUri);
  if (!target.ok) return problem(422, target.error);
  const { data, error } = await db.rpc("admin_save_trusted_issuer", { p_workspace: ws.id, p_id: b.id ?? null, p: {
    name: b.name, issuer: b.issuer, audience: b.audience, jwks_uri: b.jwksUri, algorithms: b.algorithms,
    allowed_actions: b.allowedActions, allowed_resources: b.allowedResources, require_dpop: b.requireDpop, status: b.status,
  } });
  return error ? fromPg(error) : json(data, b.id ? 200 : 201);
}
