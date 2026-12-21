import { INSTALLATION_METHODS, installationDiagnostics } from "@/lib/integrations/installation";
import { z } from "zod";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const db = await supabaseServer();
  if (!db) return problem(503, "Installation diagnostics unavailable");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const { slug } = await params;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const [connections, telemetry, requests, service] = await Promise.all([
    db.from("connections").select("id,name,status,can_enforce,verified_at,last_seen_at,disconnected_at,installation_method").eq("workspace_id", ws.id),
    db.from("discovery_events").select("connection_id,observed_at").eq("workspace_id", ws.id).order("observed_at", { ascending: false }).limit(1000),
    db.from("action_requests").select("connection_id,outcome,status,outcome_confirmed_at").eq("workspace_id", ws.id).order("decided_at", { ascending: false }).limit(1000),
    db.rpc("customer_service_report", { p_workspace: ws.id }),
  ]);
  if (connections.error || telemetry.error || requests.error || service.error) return problem(503, "Installation evidence unavailable; coverage remains unverified");
  return json({ catalogue: INSTALLATION_METHODS, service: service.data, sample: false,
    connections: (connections.data ?? []).map((c) => ({ id: c.id, name: c.name, installationMethod: c.installation_method,
      ...installationDiagnostics({ status: c.status, disconnectedAt: c.disconnected_at, canEnforce: c.can_enforce, verifiedAt: c.verified_at, lastSeenAt: c.last_seen_at,
        latestTelemetryAt: telemetry.data?.find((e) => e.connection_id === c.id)?.observed_at,
        successfulReceipts: requests.data?.filter((r) => r.connection_id === c.id && r.status === "executed" && r.outcome_confirmed_at).length ?? 0,
        blockedDecisions: requests.data?.filter((r) => r.connection_id === c.id && r.outcome === "blocked").length ?? 0,
      }),
    })), evidenceWindow: "At most the latest 1000 telemetry and decision rows; diagnostics do not claim total route coverage.",
  });
}

const Change = z.object({ connectionId: z.string().uuid(), operation: z.enum(["configure", "disconnect", "rollback", "reconnect"]), method: z.enum(["application_sdk", "api_gateway", "server_middleware", "agent_runtime", "identity_provider", "telemetry"]).optional() }).strict();
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return problem(403, "Cross-origin request refused");
  const db = await supabaseServer();
  if (!db) return problem(503, "Installation service unavailable");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const { slug } = await params;
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (!ws) return problem(404, "Workspace not found");
  const limited = await protectRateLimit("admin", user.id);
  if (limited) return limited;
  const parsed = Change.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Invalid installation change");
  const b = parsed.data;
  const { data, error } = await db.rpc("admin_installation_action", { p_workspace: ws.id, p_connection: b.connectionId, p_operation: b.operation, p_method: b.method ?? null });
  return error ? fromPg(error) : json(data);
}
