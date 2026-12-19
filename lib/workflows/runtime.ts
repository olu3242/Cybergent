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
  /** Authenticated invocation correlation only; never an execution capability. */
  workerId?: string;
}

/** A handler either reports a result for the runtime to record, or completed the step itself in the same transaction as its work. */
export type StepOutcome =
  | { result: "done" | "skipped" | "retry" | "failed"; output?: Record<string, unknown>; error?: string }
  | { completed: true; fenced?: boolean; rescheduled?: boolean; retryScheduled?: boolean; retryExhausted?: boolean; output?: unknown };

export type StepHandler = (db: RpcClient, ctx: StepContext) => Promise<StepOutcome>;
export type Registry = Record<string, StepHandler>;

export interface RunSummary { claimed: number; completed: number; rescheduled: number; retried: number; failed: number; fenced: number; unrecorded: number; deferred?: number }

const handlerKey = (definition: string, step: string) => `${definition}.${step}`;

/** Only an explicit SQL acknowledgment can be counted as atomic completion. */
export function atomicStepResult(data: unknown): StepOutcome {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid atomic workflow acknowledgment");
  const out = data as Record<string, unknown>;
  if (out.fenced !== true && out.completed !== true && out.rescheduled !== true) throw new Error("Invalid atomic workflow acknowledgment");
  return { completed: true, fenced: out.fenced === true,
    ...(out.rescheduled === true ? {rescheduled:true} : {}),
    ...(out.retry_scheduled === true ? {retryScheduled:true} : {}),
    ...(out.retry_exhausted === true ? {retryExhausted:true} : {}),output: out };
}

/** A step implemented as one function that verifies and commits its current lease atomically. */
export function sqlStep(fn: string): StepHandler {
  return async (db, ctx) => {
    const { data, error } = await db.rpc(fn, { p_step: ctx.stepId, p_lease: ctx.lease });
    if (error) throw new Error(`${fn} failed`);
    return atomicStepResult(data);
  };
}

export function defineWorkflow(definition: string, steps: Record<string, StepHandler>): Registry {
  return Object.fromEntries(Object.entries(steps).map(([step, h]) => [handlerKey(definition, step), h]));
}

interface ClaimedRow { step_id: string; lease_token: string; run_id: string; workspace_id: string; definition_key: string; step_key: string; attempt: number }

export async function runWorkflowSteps(db: RpcClient, registry: Registry, { limit = 10, concurrency = 5, budgetMs = 45_000, workerId, tickId }: {
  limit?: number; concurrency?: number; budgetMs?: number; workerId?: string; tickId?: string;
} = {}): Promise<RunSummary> {
  const batch = Number.isInteger(limit) ? Math.max(1, Math.min(limit, 50)) : 10;
  const workers = Number.isInteger(concurrency) ? Math.max(1, Math.min(concurrency, 10)) : 5;
  const budget = Number.isFinite(budgetMs) ? Math.max(1, Math.min(budgetMs, 55_000)) : 45_000;
  const started = performance.now();
  let claimed: Awaited<ReturnType<RpcClient["rpc"]>>;
  try { claimed = await db.rpc("claim_workflow_steps", { p_limit: batch }); }
  catch { throw new Error("Workflow queue is temporarily unavailable"); }
  const { data, error } = claimed;
  if (error || !Array.isArray(data)) throw new Error("Workflow queue is temporarily unavailable");
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (data.length > batch || new Set(data.map(row => row?.step_id)).size !== data.length || data.some(row => !row || ![row.step_id,row.lease_token,row.run_id,row.workspace_id].every(value => typeof value === "string" && uuid.test(value))
    || ![row.definition_key,row.step_key].every(value => typeof value === "string" && /^[a-z][a-z0-9_]{0,79}$/.test(value))
    || !Number.isInteger(row.attempt) || row.attempt < 1 || row.attempt > 10)) throw new Error("Workflow queue returned an invalid claim");
  const rows = data as ClaimedRow[];
  if (tickId && rows.length) {
    try {
      if (!uuid.test(tickId)) throw new Error("Invalid tick identifier");
      const receipt = await db.rpc("record_workflow_claims", { p_tick: tickId, p_claims: rows.map(row => ({ step_id: row.step_id, lease_token: row.lease_token })) });
      const recorded = receipt.data as { recorded?: boolean; claims?: number; tick_id?: string; worker_id?: string } | null;
      if (receipt.error || recorded?.recorded !== true || recorded.claims !== rows.length || recorded.tick_id !== tickId || (workerId && recorded.worker_id !== workerId)) throw new Error("Claim attribution unavailable");
    } catch { throw new Error("Workflow claim attribution is temporarily unavailable"); }
  }
  const summary: RunSummary = { claimed: rows.length, completed: 0, rescheduled: 0, retried: 0, failed: 0, fenced: 0, unrecorded: 0 };

  // Steps of different runs are independent; one failure never blocks the rest of the batch.
  const execute = async (row: ClaimedRow) => {
    const ctx: StepContext = { stepId: row.step_id, lease: row.lease_token, runId: row.run_id, workspaceId: row.workspace_id,
      definitionKey: row.definition_key, stepKey: row.step_key, attempt: row.attempt, workerId };
    const handler = registry[handlerKey(ctx.definitionKey, ctx.stepKey)];
    let outcome: StepOutcome;
    try {
      outcome = handler ? await handler(db, ctx) : { result: "failed", error: "no_handler" };
      if (!outcome || typeof outcome !== "object" || ("completed" in outcome ? outcome.completed !== true : !["done", "skipped", "retry", "failed"].includes(outcome.result))) throw new Error("Invalid handler acknowledgment");
    } catch {
      // Transport/provider exceptions may contain URLs, credentials or tenant data.
      outcome = { result: "retry", error: "handler_failed" };
    }
    if ("completed" in outcome) {
      if (outcome.fenced) summary.fenced++;
      else if(outcome.retryExhausted) summary.failed++;
      else if(outcome.retryScheduled) summary.retried++;
      else if (outcome.rescheduled) summary.rescheduled++;
      else summary.completed++;
      return;
    }
    let saved: unknown;
    try {
      const result = await db.rpc("complete_workflow_step_receipt", {
        p_step: ctx.stepId, p_lease: ctx.lease, p_result: outcome.result, p_output: outcome.output ?? {},
        p_error: outcome.error === "no_handler" ? "no_handler" : outcome.error ? "handler_failed" : null,
      });
      if (result.error) { summary.unrecorded++; return; }
      saved = result.data;
    } catch { summary.unrecorded++; return; }
    const receipt = saved && typeof saved === "object" && !Array.isArray(saved) ? saved as Record<string, unknown> : null;
    if (!receipt || receipt.version !== 1 || receipt.step_id !== ctx.stepId) { summary.unrecorded++; return; }
    if (receipt.recorded === false && receipt.fenced === true && receipt.state === "fenced") { summary.fenced++; return; }
    if (receipt.recorded !== true || receipt.fenced !== false) { summary.unrecorded++; return; }
    // Only persisted SQL state distinguishes a scheduled retry from exhaustion.
    // Attempt numbers do not reveal a step's configured maximum attempts.
    if (outcome.result === "retry" && receipt.state === "scheduled" && receipt.retry_scheduled === true && receipt.retry_exhausted === false) summary.retried++;
    else if ((outcome.result === "retry" || outcome.result === "failed") && receipt.state === "failed"
      && receipt.retry_scheduled === false && receipt.retry_exhausted === (outcome.result === "retry")) summary.failed++;
    else if ((outcome.result === "done" || outcome.result === "skipped") && receipt.state === outcome.result
      && receipt.retry_scheduled === false && receipt.retry_exhausted === false) summary.completed++;
    else summary.unrecorded++;
  };
  // The budget is cooperative: stop dispatching new handlers, await every started
  // handler, and leave unstarted leases for normal fenced recovery. No hard SQL
  // cancellation or rollback is claimed. Existing transport timeouts still apply.
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(workers, rows.length) }, async () => {
    while (next < rows.length) {
      if (performance.now() - started >= budget) { summary.deferred = (summary.deferred ?? 0) + rows.length - next; next = rows.length; return; }
      const row = rows[next++]!;
      await execute(row);
    }
  }));
  return summary;
}
