import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { z } from "zod";
import { authenticateGateway } from "@/lib/server/gateway";
import { gatewayConnectionAllowed } from "@/lib/gateway/scope";
import { fromPg, json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";

const Body = z.object({
  stableId: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  origin: z.enum(["internal", "external", "unknown"]),
  owner: z.string().trim().min(1).max(120).nullable().optional(),
  permissions: z.array(z.string().trim().min(1).max(200)).max(500).default([]),
  tools: z.array(z.string().trim().min(1).max(200)).max(500).default([]),
  confidence: z.enum(["high", "medium", "low"]),
  observedAt: z.string().datetime(),
  payload: z.record(z.string(), z.unknown()).refine(safeOperationalMetadata,"Raw credentials or oversized metadata are not accepted").optional(),
});

export async function POST(req: Request) {
  const auth = await authenticateGateway(req, "discovery:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const limited = await protectRateLimit("discovery_ingest", auth.keyId, auth.admin);
  if (limited) return limited;
  const idem = req.headers.get("idempotency-key");
  if (!idem || idem.length < 8 || idem.length > 200) {
    return problem(400, "Idempotency-Key header (8-200 chars) is required");
  }
  const parsed = Body.safeParse(await boundedJson(req));
  if (!parsed.success) return problem(422, "Invalid discovery event", { issues: parsed.error.issues });

  const connectionId = req.headers.get("cg-connection-id");
  if (!connectionId || !/^[0-9a-f-]{36}$/i.test(connectionId)) {
    return problem(400, "cg-connection-id header is required");
  }
  if (!gatewayConnectionAllowed(auth, connectionId)) return problem(403, "Discovery key is bound to a different source connection");
  const b = parsed.data;
  const { data, error } = await auth.admin.rpc("ingest_discovery_event", {
    p_workspace: auth.workspaceId,
    p_connection: connectionId,
    p_key: auth.keyId,
    p_event: {
      idempotency_key: idem,
      stable_id: b.stableId,
      name: b.name,
      origin: b.origin,
      owner: b.owner ?? null,
      permissions: b.permissions,
      tools: b.tools,
      confidence: b.confidence,
      observed_at: b.observedAt,
      payload: b.payload ?? {},
    },
  });
  if (error) return fromPg(error);
  return json(data, data.replay ? 200 : 201);
}
