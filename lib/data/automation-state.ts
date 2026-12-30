import { z } from "zod";
import type { AutomationRuntimeState, WorkflowRunView } from "./types";
import { schedulerTimesConsistent } from "./scheduler-observation";

const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value))).nullable();
const count = z.number().int().nonnegative();
const runtimeSchema = z.object({
  observed_at: timestamp.refine((value) => value !== null),
  scheduler: z.object({
    status: z.enum(["healthy", "degraded", "blocked", "unavailable", "unobserved"]),
    last_started_at: timestamp, last_finished_at: timestamp, last_success_at: timestamp,
    last_tick_status: z.enum(["running", "succeeded", "degraded", "failed", "interrupted"]).nullable(), notification_mode: z.enum(["disabled", "configured", "unavailable", "unobserved"]),
    stale_after_seconds: count.positive(), limitations: z.array(z.string()),
  }),
  runtime: z.object({
    queue_depth: count, due: count, scheduled: count, leased: count, expired_leases: count,
    retries: count, dead_letters: count, oldest_due_at: timestamp, oldest_lag_ms: z.number().nonnegative().nullable(),
    approval_waiting: count, oldest_waiting_at: timestamp, last_run_duration_ms: z.number().nonnegative().nullable(),
  }),
  definitions: z.array(z.object({
    key: z.string(), version: count, registered_handler: z.boolean(), definition_state: z.string(),
    configuration_state: z.enum(["configured", "blocked", "planned", "unobserved"]), blockers: z.array(z.string()),
    queued: count, due: count, leased: count, retries: count, dead_letters: count,
    last_started_at: timestamp, last_finished_at: timestamp, next_due_at: timestamp, trigger_verified: z.boolean(),
  })),
  notifications: z.object({ queued: count, failed: count, oldest_due_at: timestamp }).optional(),
  limitations: z.array(z.string()).optional(),
});

/** Reject unavailable/malformed observations rather than inventing zero backlog or healthy state. */
export function readAutomationRuntime(value: unknown): AutomationRuntimeState | null {
  const parsed = runtimeSchema.safeParse(value);
  if (!parsed.success) return null;
  if (!schedulerTimesConsistent(parsed.data as AutomationRuntimeState)) return null;
  const { runtime, scheduler } = parsed.data;
  if (runtime.queue_depth !== runtime.scheduled + runtime.leased || runtime.due > runtime.scheduled
    || runtime.retries > runtime.scheduled || runtime.expired_leases > runtime.leased
    || (runtime.due > 0) !== (runtime.oldest_due_at !== null)) return null;
  if ((scheduler.last_tick_status === null) !== (scheduler.last_started_at === null)
    || (scheduler.status === "unobserved") !== (scheduler.last_tick_status === null)
    || (scheduler.status === "healthy" && (!scheduler.last_success_at
      || !["running", "succeeded"].includes(scheduler.last_tick_status ?? "")))) return null;
  return parsed.data as AutomationRuntimeState;
}

/** A subject reference is a label, never an instruction to route to the approvals workspace. */
export function workflowSubjectHref(slug: string, run: Pick<WorkflowRunView, "subjectType" | "subjectRef" | "subjectId">): string | null {
  const base = `/w/${encodeURIComponent(slug)}`;
  if (run.subjectType === "request" && run.subjectRef) return `${base}/approvals/${encodeURIComponent(run.subjectRef)}`;
  if (run.subjectType === "incident") return `${base}/incidents${run.subjectId ? `#inc-${encodeURIComponent(run.subjectId)}` : ""}`;
  if (["agent", "assessment", "observation"].includes(run.subjectType ?? "")) return `${base}/agents`;
  if (run.subjectType === "external_lifecycle_event") return `${base}/activity`;
  if (run.subjectType === "specialist_analysis" || run.subjectType === "automatic_security_advisory") return `${base}/automations#security-workforce`;
  return null;
}
