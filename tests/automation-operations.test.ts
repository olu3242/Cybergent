import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AutomationOperations } from "@/components/workspace/automation-operations";
import { readAutomationRuntime, workflowSubjectHref } from "@/lib/data/automation-state";
import { schedulerObservation } from "@/lib/data/scheduler-observation";
import type { AutomationsView, AutomationRuntimeState } from "@/lib/data/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseRepo } from "@/lib/data/supabase-repo";

vi.mock("server-only", () => ({}));

const at = "2026-12-15T12:00:00Z";
const observation: AutomationRuntimeState = {
  observed_at: at,
  scheduler: { status: "unobserved", last_started_at: null, last_finished_at: null, last_success_at: null, last_tick_status: null, notification_mode: "unobserved", stale_after_seconds: 180, limitations: ["An invocation is not provider delivery."] },
  runtime: { queue_depth: 3, due: 1, scheduled: 2, leased: 1, expired_leases: 0, retries: 1, dead_letters: 1, oldest_due_at: at, oldest_lag_ms: 0, approval_waiting: 1, oldest_waiting_at: at, last_run_duration_ms: null },
  definitions: [{ key: "approval_escalation", version: 1, registered_handler: false, definition_state: "active", configuration_state: "blocked", blockers: ["No configured tenant review rule"], queued: 3, due: 1, leased: 1, retries: 1, dead_letters: 1, last_started_at: null, last_finished_at: null, next_due_at: at, trigger_verified: false }],
};
const view: AutomationsView = {
  definitions: [{ key: "approval_escalation", version: 1, name: "Approval escalation", description: "Remind eligible reviewers.", trigger: "A configured hold", steps: ["remind"], status: "active" }],
  runs: [{ id: "run-1", definition: "approval_escalation", version: 1, subjectType: "request", subjectId: "request-1", subjectRef: "REQ-1", status: "running", outcome: null, startedAt: at, finishedAt: null, parentRunId: "parent-1", dependsOnRunId: "dependency-1", correlationId: "correlation-1", causeKind: "assessment", causeId: "cause-1", waitingApproval: { requiredApprovals: 2, expiresAt: "2026-12-15T13:00:00Z" }, steps: [{ key: "remind", status: "failed", attempts: 3, dueAt: at, hasError: true, output: { secret: "MUST-NOT-RENDER" } }] }],
  runtime: observation, runtimeUnavailable: null, approvalObservationAvailable: true, advisoryPolicyState: "unconfigured",
};

describe("Automations operational observation boundary", () => {
  it("triages a due queue without claiming an observed scheduler or running expired work", () => {
    const runtime = { ...observation, runtime: { ...observation.runtime, expired_leases: 1 },
      notifications: { queued: 1, failed: 0, oldest_due_at: at } };
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view: { ...view, runtime }, slug: "synthetic" }));
    expect(html).toContain("No worker invocation recorded");
    expect(html).toContain("1 due step needs review");
    expect(html).toContain("Reconcile possible downstream effects");
    expect(html).toContain("Check delivery settings");
    expect(html).toMatch(/Unexpired leases<\/dt><dd[^>]*>0<\/dd>/);
    expect(renderToStaticMarkup(createElement(AutomationOperations, { view, slug: "demo", sample: true }))).not.toContain("Queue backlog");
  });
  it("ages successful evidence separately from the page snapshot and work awaiting recovery", () => {
    const start = "2026-12-15T11:58:00Z", current = Date.parse(at);
    const recent = { ...observation, scheduler: { ...observation.scheduler, last_started_at: start, last_success_at: start,
      last_finished_at: start, last_tick_status: "succeeded", status: "healthy" as const } };
    expect(schedulerObservation(recent).title).toContain("Recent successful");
    expect(schedulerObservation(recent).alerts.join(" ")).toContain("failed steps");
    expect(schedulerObservation(recent, current + 60_000).title).toContain("stale");
    expect(schedulerObservation(recent, current + 180_000).title).toBe("Snapshot expired");
    expect(schedulerObservation(recent, current + 180_000).alerts).toHaveLength(1);
  });
  it("rejects contradictory tick and queue totals before presenting operational advice", () => {
    for (const runtime of [{ due: 3 }, { leased: 2 }, { expired_leases: 2 }, { oldest_due_at: null }, { retries: 3 }]) {
      expect(readAutomationRuntime({ ...observation, runtime: { ...observation.runtime, ...runtime } })).toBeNull();
    }
    for (const scheduler of [{ status: "healthy" }, { last_tick_status: "succeeded" }, { stale_after_seconds: 0 }]) {
      expect(readAutomationRuntime({ ...observation, scheduler: { ...observation.scheduler, ...scheduler } })).toBeNull();
    }
  });
  it("refuses worker events later than their database observation instead of presenting successful freshness", () => {
    const future = "2026-12-15T12:01:00Z";
    const current: AutomationRuntimeState = { ...observation, scheduler: { ...observation.scheduler,
      status: "healthy", last_tick_status: "succeeded", last_started_at: at, last_finished_at: at, last_success_at: at } };
    expect(readAutomationRuntime(current)).not.toBeNull();
    for (const field of ["last_started_at", "last_finished_at", "last_success_at"] as const) {
      const inconsistent = { ...current, scheduler: { ...current.scheduler, [field]: future } };
      expect(readAutomationRuntime(inconsistent)).toBeNull();
      expect(schedulerObservation(inconsistent).title).toBe("Observation time is unverified");
    }
  });
  it("rejects reversed completion order and impossible queue observation times", () => {
    const reversed: AutomationRuntimeState = { ...observation, scheduler: { ...observation.scheduler,
      status: "degraded", last_tick_status: "failed", last_started_at: at, last_finished_at: "2026-12-15T11:59:00Z" } };
    expect(readAutomationRuntime(reversed)).toBeNull();
    for (const field of ["oldest_due_at", "oldest_waiting_at"] as const) {
      expect(readAutomationRuntime({ ...observation, runtime: { ...observation.runtime, [field]: "2026-12-15T12:01:00Z" } })).toBeNull();
    }
  });
  it("does not hide a device clock discrepancy by advancing the observed browser time", () => {
    const current: AutomationRuntimeState = { ...observation, scheduler: { ...observation.scheduler,
      status: "healthy", last_tick_status: "succeeded", last_started_at: at, last_finished_at: at, last_success_at: at } };
    expect(schedulerObservation(current, Date.parse(at) - 1).title).toBe("Observation time is unverified");
    expect(schedulerObservation(current, Number.NaN).title).toBe("Observation time is unverified");
    expect(schedulerObservation(current, Date.parse(at)).title).toBe("Recent successful worker invocation");
    expect(schedulerObservation(current, Date.parse(at) + 180_000).title).toBe("Snapshot expired");
  });
  it("keeps a registered active definition separate from configuration, handler and trigger observations", () => {
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view, slug: "synthetic" }));
    expect(html).toContain("Definition registered");
    expect(html).toContain("Not registered in the last observed tick");
    expect(html).toContain("Tenant configuration");
    expect(html).toContain("No configured tenant review rule");
    expect(html).toContain("No workspace run observed");
    expect(html).not.toContain(">Active<");
  });
  it("shows actual approval waiting, retry/deadletter and causal evidence without emitting untrusted output", () => {
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view, slug: "synthetic" }));
    expect(html).toContain("Review hold requires 2 independent approvals in total");
    expect(html).toContain("Latest finished run duration");
    expect(html).not.toContain("Last completed run duration");
    expect(html).toContain("Failed / dead letter");
    expect(html).toContain("3 attempt(s)");
    expect(html).toContain("dependency-1");
    expect(html).toContain("correlation-1");
    expect(html).toContain("Worker failure recorded");
    expect(html).not.toContain("MUST-NOT-RENDER");
    expect(html).not.toContain("<button");
  });
  it("renders unavailable metrics as unknown rather than zero or healthy", () => {
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view: { ...view, runtime: null, runtimeUnavailable: "Staff observation unavailable" }, slug: "synthetic" }));
    expect(html).toContain("Staff observation unavailable");
    expect(html).toContain("Configuration and dependency readiness have not been observed");
    expect(html).toContain("Trigger observation unavailable");
    expect(html).not.toContain("Queue backlog");
    expect(html).not.toContain("scheduler Healthy");
  });
  it("never promotes sample runs to runtime verification", () => {
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view: { ...view, runtime: null }, slug: "demo", sample: true }));
    expect(html).toContain("Illustrative sample runs");
    expect(html).toContain("No scheduler, tenant configuration or downstream effect is verified");
  });
  it("accepts honest unobserved state, strips undeclared fields and rejects malformed counters", () => {
    expect(readAutomationRuntime(observation)?.scheduler.notification_mode).toBe("unobserved");
    const parsed = readAutomationRuntime({ ...observation, lease_token: "SECRET", other_tenant_count: 15 });
    expect(parsed).not.toHaveProperty("lease_token");
    expect(parsed).not.toHaveProperty("other_tenant_count");
    expect(readAutomationRuntime({ ...observation, runtime: { ...observation.runtime, queue_depth: -1 } })).toBeNull();
    expect(readAutomationRuntime({ scheduler: { status: "healthy" } })).toBeNull();
  });
  it("routes only explicitly typed requests to approval details", () => {
    expect(workflowSubjectHref("synthetic", { subjectType: "request", subjectRef: "REQ/1" })).toBe("/w/synthetic/approvals/REQ%2F1");
    expect(workflowSubjectHref("synthetic", { subjectType: "incident", subjectRef: "INC-1", subjectId: "incident-1" })).toBe("/w/synthetic/incidents#inc-incident-1");
    expect(workflowSubjectHref("synthetic", { subjectType: "external_lifecycle_event", subjectRef: "REQ-1" })).toBe("/w/synthetic/activity");
    expect(workflowSubjectHref("synthetic", { subjectType: "specialist_analysis", subjectRef: "SENTINEL" })).toBe("/w/synthetic/automations#security-workforce");
    expect(workflowSubjectHref("synthetic", { subjectType: "automatic_security_advisory", subjectRef: "SENTINEL" })).toBe("/w/synthetic/automations#security-workforce");
    expect(workflowSubjectHref("synthetic", { subjectType: "untrusted", subjectRef: "REQ-1" })).toBeNull();
  });
  it("keeps active specialist identities separate from enabled or expired automatic advisory policy", () => {
    const specialist: AutomationsView = { ...view, definitions: [{ ...view.definitions[0]!, key: "specialist_analysis", name: "Security specialists" }], advisoryPolicyState: "configured", advisoryPolicy: { enabled: false, enabledUntil: "2026-12-15T13:00:00Z" } };
    const disabled = renderToStaticMarkup(createElement(AutomationOperations, { view: specialist, slug: "synthetic" }));
    expect(disabled).toContain("Automatic advisory events");
    expect(disabled).toContain("Disabled");
    const expired = renderToStaticMarkup(createElement(AutomationOperations, { view: { ...specialist, advisoryPolicy: { enabled: true, enabledUntil: "2026-12-15T11:59:59Z" } }, slug: "synthetic" }));
    expect(expired).toContain("Expired; new automatic analysis blocked");
    expect(expired).not.toContain("Enabled until");
  });
  it("distinguishes expired unsettled holds from proposals still waiting for human approval", () => {
    const expired = { ...view, runs: [{ ...view.runs[0]!, waitingApproval: { requiredApprovals: 2, expiresAt: at } }] };
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view: expired, slug: "synthetic" }));
    expect(html).toContain("Approval deadline passed; awaiting settlement");
    expect(html).not.toContain("Review hold requires 2 independent approvals in total");
  });
  it("distinguishes an absent advisory policy from a failed policy observation", () => {
    const specialist: AutomationsView = { ...view, definitions: [{ ...view.definitions[0]!, key: "specialist_analysis", name: "Security specialists" }], advisoryPolicy: null };
    const unconfigured = renderToStaticMarkup(createElement(AutomationOperations, { view: specialist, slug: "synthetic" }));
    expect(unconfigured).toContain("Unconfigured; automatic advisory events disabled");
    const unavailable = renderToStaticMarkup(createElement(AutomationOperations, { view: { ...specialist, advisoryPolicyState: "unavailable" }, slug: "synthetic" }));
    expect(unavailable).toContain("Policy observation unavailable");
    expect(unavailable).not.toContain("Unconfigured; automatic advisory events disabled");
  });
  it("preserves unavailable human approval observations instead of implying no waiting dependency", () => {
    const unavailable: AutomationsView = { ...view, approvalObservationAvailable: false, runs: [{ ...view.runs[0]!, waitingApproval: null }] };
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view: unavailable, slug: "synthetic" }));
    expect(html).toContain("Per-run human approval observations are unavailable");
    expect(html).toContain("Human approval state unavailable");
    expect(html).not.toContain("No terminal business outcome");
  });
});

type FixtureRow = Record<string, unknown>;
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function automationRepoFixture(runRows: FixtureRow[], holdRows: FixtureRow[], holdFailure = false) {
  const workspace = uuid(9999), reads: { table: string; ids: string[] | null; filters: [string, unknown][]; limit: number | null }[] = [];
  const db = {
    rpc: async () => ({ data: observation, error: null }),
    from(table: string) {
      const filters: [string, unknown][] = [];
      let ids: string[] | null = null, maximum: number | null = null;
      const read = async () => {
        reads.push({ table, ids, filters, limit: maximum });
        if (table === "action_requests" && holdFailure) return { data: null, error: { message: "Synthetic read interruption" } };
        let rows = table === "workflow_runs" ? runRows : table === "action_requests" ? holdRows : table === "workflow_definitions" ? [] : [];
        rows = rows.filter(row => filters.every(([key, value]) => row[key] === value) && (!ids || ids.includes(String(row.id))));
        // Model the Data API row cap: unrelated holds can fill this before a missing bounded filter is noticed.
        return { data: rows.slice(0, maximum ?? 1000), error: null };
      };
      const query = {
        select: () => query,
        eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
        in: (key: string, values: string[]) => { if (key !== "id") throw new Error("Only exact request IDs expected"); ids = values; return query; },
        order: () => query,
        limit: (value: number) => { maximum = value; return query; },
        maybeSingle: async () => ({ data: null, error: null }),
        then: (yes: (value: Awaited<ReturnType<typeof read>>) => unknown, no: (error: unknown) => unknown) => read().then(yes, no),
      };
      return query;
    },
  };
  return { repo: createSupabaseRepo(db as unknown as SupabaseClient, { id: workspace, slug: "synthetic", name: "Synthetic", mode: "live" }), workspace, reads };
}
function fixtureRun(n: number, workspace: string, subjectType = "request"): FixtureRow {
  return { id: uuid(100 + n), workspace_id: workspace, definition_key: "approval_escalation", definition_version: 1, subject_type: subjectType, subject_id: uuid(n), subject_ref: `REQ-${n}`, status: "running", outcome: null, started_at: at, finished_at: null, workflow_steps: [] };
}

describe("Automations bounded actual repository approval mapping", () => {
  it("reads only unique request subjects from the 50-run page so unrelated holds cannot hide their approval dependency", async () => {
    const workspace = uuid(9999);
    const runs = Array.from({ length: 70 }, (_, i) => fixtureRun(i + 1, workspace, i === 0 ? "incident" : "request"));
    runs[2] = { ...runs[2], subject_id: uuid(2) };
    runs[5] = { ...runs[5], status: "completed" };
    const unrelated = Array.from({ length: 1005 }, (_, i) => ({ id: uuid(2000 + i), workspace_id: workspace, status: "on_hold", required_approvals: 99, expires_at: at }));
    const matching = Array.from({ length: 70 }, (_, i) => ({ id: uuid(i + 1), workspace_id: workspace, status: "on_hold", required_approvals: 2, expires_at: "2026-12-15T13:00:00Z" }));
    const otherTenant = { ...matching[1], workspace_id: uuid(9998), required_approvals: 88 };
    const { repo, reads } = automationRepoFixture(runs, [...unrelated, otherTenant, ...matching]);
    const result = await repo.automations();
    const holdRead = reads.find(read => read.table === "action_requests")!;
    expect(result.runs).toHaveLength(50);
    expect(reads.find(read => read.table === "workflow_runs")?.limit).toBe(50);
    expect(holdRead.ids).toEqual([...new Set(runs.slice(0, 50).filter(row => row.subject_type === "request").map(row => row.subject_id))]);
    expect(holdRead.ids!.length).toBeLessThanOrEqual(50);
    expect(holdRead.ids).not.toContain(uuid(1));
    expect(holdRead.ids).not.toContain(uuid(51));
    expect(holdRead.filters).toContainEqual(["workspace_id", workspace]);
    expect(holdRead.filters).toContainEqual(["status", "on_hold"]);
    expect(result.runs[1]?.waitingApproval?.requiredApprovals).toBe(2);
    expect(result.runs[0]?.waitingApproval).toBeNull();
    expect(result.runs[5]?.waitingApproval).toBeNull();
    expect(result.advisoryPolicyState).toBe("unconfigured");
    expect(result.approvalObservationAvailable).toBe(true);
  });
  it("skips the hold query when the page has no request subjects", async () => {
    const { repo, reads } = automationRepoFixture([fixtureRun(1, uuid(9999), "incident")], []);
    const result = await repo.automations();
    expect(reads.some(read => read.table === "action_requests")).toBe(false);
    expect(result.approvalObservationAvailable).toBe(true);
    expect(result.runs[0]?.waitingApproval).toBeNull();
  });
  it("preserves unavailable approval dependency when the bounded read fails", async () => {
    const { repo } = automationRepoFixture([fixtureRun(1, uuid(9999))], [], true);
    const result = await repo.automations();
    expect(result.approvalObservationAvailable).toBe(false);
    const html = renderToStaticMarkup(createElement(AutomationOperations, { view: result, slug: "synthetic" }));
    expect(html).toContain("Human approval state unavailable");
    expect(html).not.toContain("No terminal business outcome");
  });
});
