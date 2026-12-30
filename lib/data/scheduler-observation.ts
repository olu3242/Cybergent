import type { AutomationRuntimeState } from "./types";

/** Worker times must describe events already observable in this snapshot. */
export function schedulerTimesConsistent(snapshot: AutomationRuntimeState) {
  const observed = Date.parse(snapshot.observed_at);
  const { last_started_at: started, last_finished_at: finished, last_success_at: succeeded } = snapshot.scheduler;
  if (!Number.isFinite(observed)) return false;
  for (const value of [started, finished, succeeded, snapshot.runtime.oldest_due_at, snapshot.runtime.oldest_waiting_at]) {
    if (value !== null && (!Number.isFinite(Date.parse(value)) || Date.parse(value) > observed)) return false;
  }
  if (finished !== null && (started === null || Date.parse(finished) < Date.parse(started))) return false;
  if (started === null && (finished !== null || succeeded !== null)) return false;
  return true;
}

// Invocation freshness is shared across tenants. Only the local queue may supply counts.
export function schedulerObservation(snapshot: AutomationRuntimeState, now = Date.parse(snapshot.observed_at)) {
  const { scheduler, runtime, notifications } = snapshot;
  const at = Date.parse(snapshot.observed_at);
  const windowMs = scheduler.stale_after_seconds * 1000;
  const started = scheduler.last_started_at ? Date.parse(scheduler.last_started_at) : null;
  const success = scheduler.last_success_at ? Date.parse(scheduler.last_success_at) : null;
  const expires = Math.min(at, started ?? at, scheduler.status === "healthy" ? success ?? at : at) + windowMs;
  const alerts: string[] = [];
  // A client clock behind the database clock cannot establish current freshness.
  // This read-only presentation never changes worker or authorization deadlines.
  if (!schedulerTimesConsistent(snapshot) || !Number.isFinite(now) || now < at) {
    return { title: "Observation time is unverified", expires,
      alerts: ["The worker, observation or device times disagree. Check the clocks and refresh before relying on worker freshness."] };
  }
  if (now >= at + windowMs) {
    return { title: "Snapshot expired", expires, alerts: ["Refresh this page to check current worker and queue state."] };
  }
  let title: string;
  if (started === null) {
    title = "No worker invocation recorded";
    alerts.push("Ask platform operations to confirm the scheduled caller and a recorded application tick. Database cron history alone cannot confirm worker activity.");
  } else if (now >= expires) {
    title = "Worker evidence is stale";
    alerts.push("Check the last successful invocation and the scheduler before attempting recovery.");
  } else if (scheduler.status !== "healthy") {
    title = "Worker needs attention";
    alerts.push("Inspect the latest tick and dependency status. Confirm outstanding effects before any retry.");
  } else {
    title = "Recent successful worker invocation";
  }
  if (runtime.due > 0 && (started === null || now >= expires || (runtime.oldest_lag_ms ?? 0) >= windowMs)) {
    alerts.push(`${runtime.due} due ${runtime.due === 1 ? "step needs" : "steps need"} review in this workspace. Check the queued workflows and their dependencies below.`);
  }
  if (runtime.expired_leases) alerts.push("Expired leases await recovery. Reconcile possible downstream effects before redispatch.");
  if (runtime.dead_letters) alerts.push("Review failed steps in the run evidence and resolve their recorded causes.");
  if (notifications?.failed || (notifications?.queued && scheduler.notification_mode !== "configured")) {
    alerts.push("Check delivery settings and receipts for outstanding workspace notifications.");
  }
  return { title, expires, alerts };
}
