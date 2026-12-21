import { z } from "zod";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { authenticateGateway } from "@/lib/server/gateway";
import { fromPg, json, problem } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";

const Body = z.object({
  externalRunId: z.string().trim().min(1).max(200),
  agentId: z.string().trim().min(1).max(100),
  eventType: z.enum(["run.started", "run.step", "run.waiting", "run.closed"]),
  occurredAt: z.string().datetime({ offset: true }).nullable(),
  terminalState: z.enum(["completed", "failed", "cancelled"]).optional(),
  metadata: z.record(z.string(), z.unknown()).refine(safeOperationalMetadata, "Unsafe operational metadata").default({}),
}).strict().refine(value => (value.eventType === "run.closed") === (value.terminalState !== undefined), {
  message: "Only closure events require a terminal state",
});

/** This route records source reports. It cannot mutate governed run or action authority. */
export async function POST(req: Request) {
  const auth = await authenticateGateway(req, "discovery:write");
  if (!auth.ok) return problem(auth.status, auth.error);
  const connectionId = req.headers.get("cg-connection-id");
  if (!connectionId || !z.string().uuid().safeParse(connectionId).success) return problem(400, "cg-connection-id header is required");
  if (!auth.connectionId || auth.connectionId !== connectionId) return problem(403, "Lifecycle events require an exact connection-bound source key");
  const limited = await protectRateLimit("discovery_ingest", auth.keyId, auth.admin);
  if (limited) return limited;
  const sourceEventId = req.headers.get("idempotency-key");
  if (!sourceEventId || sourceEventId.length < 8 || sourceEventId.length > 200) return problem(400, "Idempotency-Key header (8-200 chars) is required");
  const parsed = Body.safeParse(await boundedJson(req, 65_536));
  if (!parsed.success) return problem(422, "Invalid external lifecycle event", { issues: parsed.error.issues });
  const body = parsed.data;
  const { data, error } = await auth.admin.rpc("ingest_external_lifecycle_event", {
    p_workspace: auth.workspaceId, p_connection: connectionId, p_key: auth.keyId,
    p_event: { source_event_id: sourceEventId, external_run_id: body.externalRunId, agent_id: body.agentId,
      event_type: body.eventType, occurred_at: body.occurredAt, terminal_state: body.terminalState ?? null, metadata: body.metadata },
  });
  if (error) return fromPg(error);
  return json(data, data.replay ? 200 : 201);
}
