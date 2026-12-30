import Link from "next/link";
import type { AutomationsView, WorkflowRunView } from "@/lib/data/types";
import { workflowSubjectHref } from "@/lib/data/automation-state";
import { dateTime, titleCase } from "@/lib/format";
import { DataPanel, type Cell } from "./data-panel";
import { SchedulerObservation } from "./scheduler-observation";

const when = (value?: string | null) => value ? dateTime(value) : "Not observed";
const duration = (value?: number | null) => value == null ? "Not observed" : value < 1000 ? `${value} ms` : `${Math.round(value / 1000)} s`;
const stepLabels = { scheduled: "Scheduled", leased: "Running (leased)", done: "Completed", skipped: "Skipped", cancelled: "Cancelled", failed: "Failed / dead letter" };
const definitionLabel = { active: "Definition registered", planned: "Planned", retired: "Retired" };

export function AutomationOperations({ view, slug, sample = false }: { view: AutomationsView; slug: string; sample?: boolean }) {
  const { definitions, runs } = view;
  const observed = sample ? null : view.runtime;
  const base = `/w/${encodeURIComponent(slug)}`;
  const snapshotTime = observed ? Date.parse(observed.observed_at) : Date.now();
  const reviewState = (run: WorkflowRunView) => !view.approvalObservationAvailable && run.subjectType === "request" && run.status === "running"
    ? "Human approval state unavailable"
    : run.waitingApproval
    ? run.waitingApproval.expiresAt && Date.parse(run.waitingApproval.expiresAt) <= snapshotTime
      ? "Approval deadline passed; awaiting settlement"
      : `Review hold requires ${run.waitingApproval.requiredApprovals} independent approvals in total · deadline ${when(run.waitingApproval.expiresAt)}`
    : null;
  const subject = (run: WorkflowRunView): Cell => {
    const href = workflowSubjectHref(slug, run), text = run.subjectRef ?? run.subjectId ?? "No subject reference";
    return href ? { text, href, sub: titleCase(run.subjectType ?? "Unclassified subject") } : { text, sub: titleCase(run.subjectType ?? "Unclassified subject") };
  };
  return <>
    <section className="glass mt-8 p-5" aria-labelledby="operations-title">
      <h2 id="operations-title" className="text-lg font-semibold">Runtime and scheduler</h2>
      <p className="mt-2 text-sm text-ink-muted">Workflow definitions describe available logic. Tenant configuration, runtime observations and protected execution authority are separate checks.</p>
      <p className="mt-2 text-sm text-ink-muted">Worker invocations cover the shared service. Queue counts cover this workspace. Recurring scheduling and downstream outcomes need separate evidence.</p>
      {!view.approvalObservationAvailable && <p role="status" className="mt-3 rounded-lg border border-line p-3 text-sm">Per-run human approval observations are unavailable. Workflow progress does not establish execution authority.</p>}
      {sample && <p className="mt-3 rounded-lg border border-line p-3 text-sm">Illustrative sample runs. No scheduler, tenant configuration or downstream effect is verified by this workspace.</p>}
      {!observed ? <p role="status" className="mt-4 rounded-lg border border-line p-4 text-sm">{view.runtimeUnavailable ?? "Operational observations unavailable. Scheduler health and queue depth are unknown."}</p> : <>
        <SchedulerObservation snapshot={observed} />
        <p className="mt-3 text-sm text-ink-muted">At capture {when(observed.observed_at)} · scheduler {titleCase(observed.scheduler.status)}</p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label="Queue backlog" value={observed.runtime.queue_depth} detail={`${observed.runtime.due} due · ${observed.runtime.scheduled} scheduled (includes due)`} />
          <Fact label="Unexpired leases" value={observed.runtime.leased - observed.runtime.expired_leases} detail={`${observed.runtime.expired_leases} expired leases awaiting recovery`} />
          <Fact label="Retries / dead letters" value={`${observed.runtime.retries} / ${observed.runtime.dead_letters}`} detail="Retained in the existing workflow queue" />
          <Fact label="Human approval holds" value={observed.runtime.approval_waiting} detail={`Includes unsettled expired holds · oldest ${when(observed.runtime.oldest_waiting_at)}`} />
          <Fact label="Oldest due step" value={when(observed.runtime.oldest_due_at)} detail={`Queue lag: ${duration(observed.runtime.oldest_lag_ms)}`} />
          <Fact label="Last scheduler success" value={when(observed.scheduler.last_success_at)} detail={`Latest tick: ${titleCase(observed.scheduler.last_tick_status ?? "unobserved")}`} />
          <Fact label="Latest invocation" value={when(observed.scheduler.last_started_at)} detail={`Finished: ${when(observed.scheduler.last_finished_at)} · freshness limit ${observed.scheduler.stale_after_seconds}s`} />
          <Fact label="Notification delivery mode" value={titleCase(observed.scheduler.notification_mode)} detail={observed.notifications ? `${observed.notifications.queued} queued · ${observed.notifications.failed} failed · oldest ${when(observed.notifications.oldest_due_at)}` : "Workspace delivery counts unavailable"} />
        </dl>
        <p className="mt-4 text-sm text-ink-muted">Latest finished run duration: {duration(observed.runtime.last_run_duration_ms)}. A scheduled step is waiting until its due time; a leased step is running. Human holds do not become approvals through runtime progress.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">{[...new Set([...observed.scheduler.limitations, ...(observed.limitations ?? [])])].map((limit) => <li key={limit}>{limit}</li>)}</ul>
      </>}
      <nav aria-label="Operational dependencies" className="mt-4 flex flex-wrap gap-4 text-sm underline underline-offset-4">
        <Link href={`${base}/integrations`}>Connection readiness</Link><Link href={`${base}/policies`}>Policy and approval configuration</Link><Link href={`${base}/approvals`}>Human approval inbox</Link><Link href={`${base}/notifications`}>Delivery evidence</Link><Link href={`${base}/evidence`}>Audit evidence</Link>
      </nav>
    </section>
    <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Automation catalogue">
      {definitions.map((definition) => {
        const state = observed?.definitions.find((item) => item.key === definition.key && item.version === definition.version);
        const policy = view.advisoryPolicy;
        const automaticAdvisory = view.advisoryPolicyState === "unconfigured" ? "Unconfigured; automatic advisory events disabled" : view.advisoryPolicyState === "unavailable" || !policy ? "Policy observation unavailable" : !policy.enabled ? "Disabled" : Date.parse(policy.enabledUntil) <= snapshotTime ? "Expired; new automatic analysis blocked" : `Enabled until ${when(policy.enabledUntil)}; quotas and evidence restrictions still apply`;
        return <article key={`${definition.key}-${definition.version}`} className="glass flex min-w-0 flex-col p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="text-base font-semibold">{definition.name}</h2><span className="rounded-full border border-line px-2 py-1 text-xs">{definitionLabel[definition.status]}</span></div>
          <p className="mt-2 text-sm text-ink-muted">{definition.description}</p>
          <dl className="mt-4 space-y-2 text-sm">
            <Item label="Handler registration" value={state ? state.registered_handler ? "Registered in observed runtime" : "Not registered in the last observed tick" : "Not observed"} />
            <Item label="Tenant configuration" value={state ? titleCase(state.configuration_state) : "Unobserved"} />
            {definition.key === "specialist_analysis" && <Item label="Automatic advisory events" value={automaticAdvisory} />}
            <Item label="Trigger" value={definition.trigger} />
            <Item label="Trigger / run observation" value={state ? state.trigger_verified ? "Workspace run recorded; outcome assurance is separate" : "No workspace run observed" : "Trigger observation unavailable"} />
            <Item label={`Steps · v${definition.version}`} value={definition.steps.join(" → ")} />
            <Item label="Last started / finished" value={state ? `${when(state.last_started_at)} / ${when(state.last_finished_at)}` : "Not observed"} />
            <Item label="Next queued step" value={state ? state.next_due_at ? when(state.next_due_at) : "No queued due time observed" : "Unavailable"} />
            <Item label="Backlog / due / running" value={state ? `${state.queued} / ${state.due} / ${state.leased}` : "Unavailable"} />
            <Item label="Retries / dead letters" value={state ? `${state.retries} / ${state.dead_letters}` : "Unavailable"} />
          </dl>
          <div className="mt-4 border-t border-line pt-3 text-sm"><p className="font-semibold">Dependencies and blockers</p>{state?.blockers.length ? <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-muted">{state.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul> : <p className="mt-1 text-ink-muted">{state ? "No catalogue blocker recorded. Check connection readiness and the operation’s current authority before execution." : "Configuration and dependency readiness have not been observed."}</p>}</div>
        </article>;
      })}
    </section>
    <DataPanel title="Recent workflow runs" cols={["Workflow", "Subject", "Business state", "Steps", "Started", "Run state"]} empty="No workspace runs recorded. Configure the applicable trigger and dependencies; a registered definition alone does not establish an active automation."
      rows={runs.map((run) => [definitions.find((item) => item.key === run.definition)?.name ?? run.definition, subject(run), reviewState(run) ?? (run.outcome ? titleCase(run.outcome) : "No terminal business outcome"), run.steps.map((step) => `${step.key}: ${stepLabels[step.status]}${step.attempts > 1 ? ` (${step.attempts} attempts)` : ""}`).join(" · "), when(run.startedAt), titleCase(run.status)])} />
    {!!runs.length && <section className="mt-6" aria-labelledby="run-evidence-title">
      <h2 id="run-evidence-title" className="text-lg font-semibold">Run ordering and evidence</h2>
      <p className="mt-2 text-sm text-ink-muted">Latest 50 runs. Correlation and dependency identifiers record causality; they do not grant execution permission. Worker failure text and untrusted output bodies are omitted.</p>
      <div className="mt-4 space-y-3">{runs.map((run) => <details key={run.id} id={`run-${run.id}`} className="glass p-4">
        <summary className="cursor-pointer break-words text-sm font-medium">{definitions.find((item) => item.key === run.definition)?.name ?? run.definition} · {run.subjectRef ?? run.id} · {reviewState(run) ?? titleCase(run.status)}</summary>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <Item label="Run ID" value={run.id} /><Item label="Correlation" value={run.correlationId ?? "Not recorded"} />
          <Item label="Parent run" value={run.parentRunId ?? "No parent recorded"} /><Item label="Depends on run" value={run.dependsOnRunId ?? "No dependency recorded"} />
          <Item label="Trigger cause" value={run.causeKind ? `${titleCase(run.causeKind)} · ${run.causeId ?? "No source ID"}` : "Legacy run; source cause not recorded"} />
          <Item label="Started / finished" value={`${when(run.startedAt)} / ${when(run.finishedAt)}`} />
        </dl>
        <ul className="mt-3 space-y-2">{run.steps.map((step) => <li key={step.key} className="rounded-lg border border-line p-3 text-sm"><p className="font-medium">{step.key} · {stepLabels[step.status]} · {step.attempts} attempt(s)</p><p className="mt-1 text-ink-muted">Due {when(step.dueAt)} · lease ends {when(step.leaseUntil)} · finished {when(step.finishedAt)}{step.hasError ? " · Worker failure recorded; inspect authorized audit evidence" : ""}</p></li>)}</ul>
        <Link href={`${base}/activity`} className="mt-3 inline-block text-sm underline underline-offset-4">Open attributable activity</Link>
      </details>)}</div>
    </section>}
  </>;
}

function Fact({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="min-w-0 border-l border-line pl-3"><dt className="text-xs text-ink-muted">{label}</dt><dd className="mt-1 break-words text-lg font-semibold">{value}</dd><dd className="mt-1 text-xs text-ink-faint">{detail}</dd></div>;
}
function Item({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="font-mono text-[0.65rem] uppercase tracking-wider text-ink-faint">{label}</dt><dd className="mt-0.5 break-words">{value}</dd></div>;
}
