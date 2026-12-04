// Workflow OS runtime: claims due steps (leased in Postgres), dispatches each to its registered handler,
// and records the result. Durable state, retries and fencing live in the database; this loop is stateless,
// so any scheduler tick (pg_cron → /api/internal/reliability) can run it and a crash only delays work.

export interface RpcClient {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

export interface StepContext {
  stepId: string;
  lease: string;
  runId: string;
  workspaceId: string;
  definitionKey: string;
  stepKey: string;
  attempt: number;
}

/** A handler either reports a result for the runtime to record, or completed the step itself in the same transaction as its work. */
export type StepOutcome =
  | { result: "done" | "skipped" | "retry" | "failed"; output?: Record<string, unknown>; error?: string }
  | { completed: true; fenced?: boolean; output?: unknown };

export type StepHandler = (db: RpcClient, ctx: StepContext) => Promise<StepOutcome>;
export type Registry = Record<string, StepHandler>;

export interface RunSummary { claimed: number; completed: number; retried: number; failed: number; fenced: number; unrecorded: number }

const handlerKey = (definition: string, step: string) => `${definition}.${step}`;

/** A step implemented as one SECURITY DEFINER function that verifies the lease, does the work and finishes the step atomically. */
export function sqlStep(fn: string): StepHandler {
  return async (db, ctx) => {
    const { data, error } = await db.rpc(fn, { p_step: ctx.stepId, p_lease: ctx.lease });
    if (error) throw new Error(`${fn} failed`);
    const out = (data ?? {}) as Record<string, unknown>;
    return { completed: true, fenced: out.fenced === true, output: out };
  };
}

export function defineWorkflow(definition: string, steps: Record<string, StepHandler>): Registry {
  return Object.fromEntries(Object.entries(steps).map(([step, h]) => [handlerKey(definition, step), h]));
}

interface ClaimedRow { step_id: string; lease_token: string; run_id: string; workspace_id: string; definition_key: string; step_key: string; attempt: number }

export async function runWorkflowSteps(db: RpcClient, registry: Registry, { limit = 10 } = {}): Promise<RunSummary> {
  const { data, error } = await db.rpc("claim_workflow_steps", { p_limit: limit });
  if (error || !Array.isArray(data)) throw new Error("Workflow queue is temporarily unavailable");
  const rows = data as ClaimedRow[];
  const summary: RunSummary = { claimed: rows.length, completed: 0, retried: 0, failed: 0, fenced: 0, unrecorded: 0 };

  // Steps of different runs are independent; one failure never blocks the rest of the batch.
  await Promise.all(rows.map(async (row) => {
    const ctx: StepContext = { stepId: row.step_id, lease: row.lease_token, runId: row.run_id, workspaceId: row.workspace_id,
      definitionKey: row.definition_key, stepKey: row.step_key, attempt: row.attempt };
    const handler = registry[handlerKey(ctx.definitionKey, ctx.stepKey)];
    let outcome: StepOutcome;
    try {
      outcome = handler ? await handler(db, ctx) : { result: "failed", error: "no_handler" };
    } catch (e) {
      // Error text from handlers is ours, never provider payloads; keep it short and free of request data.
      outcome = { result: "retry", error: e instanceof Error ? e.message.slice(0, 200) : "handler_error" };
    }
    if ("completed" in outcome) {
      if (outcome.fenced) summary.fenced++; else summary.completed++;
      return;
    }
    const { data: saved, error: saveError } = await db.rpc("complete_workflow_step", {
      p_step: ctx.stepId, p_lease: ctx.lease, p_result: outcome.result, p_output: outcome.output ?? {}, p_error: outcome.error ?? null,
    });
    if (saveError) { summary.unrecorded++; return; }
    if (saved !== true) { summary.fenced++; return; }
    if (outcome.result === "retry") summary.retried++;
    else if (outcome.result === "failed") summary.failed++;
    else summary.completed++;
  }));
  return summary;
}
