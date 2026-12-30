import { StatusChip } from "@/components/ui/status-chip";
import type { Tone } from "@/lib/engine/types";
import type { WorkflowRunView, WorkflowStepStatus } from "@/lib/data/types";
import { dateTime } from "@/lib/format";

export const STEP: Record<WorkflowStepStatus, { label: string; tone: Tone }> = {
  scheduled: { label: "Scheduled", tone: "mute" }, leased: { label: "Running", tone: "warn" }, done: { label: "Done", tone: "ok" },
  skipped: { label: "Skipped", tone: "mute" }, cancelled: { label: "Not needed", tone: "mute" }, failed: { label: "Failed", tone: "bad" },
};
export const RUN: Record<WorkflowRunView["status"], { label: string; tone: Tone }> = {
  running: { label: "Running", tone: "warn" }, completed: { label: "Completed", tone: "ok" }, failed: { label: "Failed", tone: "bad" }, cancelled: { label: "Cancelled", tone: "mute" },
};
const STEP_TEXT: Record<string, string> = {
  remind: "Remind reviewers who have not voted", escalate: "Notify backup reviewers (no vote granted)", settle: "Expire at the original deadline if still waiting",
};
const result = (o: Record<string, unknown>) =>
  typeof o.reminded === "number" ? `${o.reminded} reminded` : typeof o.escalated === "number" ? `${o.escalated} notified` :
  o.expired ? "Expired" : typeof o.reason === "string" ? o.reason : typeof o.skipped === "string" ? o.skipped : "";

/** Step timeline for one run. Status is glyph + text + color, never color alone. */
export function WorkflowSteps({ run }: { run: WorkflowRunView }) {
  return (
    <ol className="mt-2 divide-y divide-line">
      {run.steps.map((s) => (
        <li key={s.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
          <span>
            <span className="font-medium">{STEP_TEXT[s.key] ?? s.key}</span>
            <small className="block text-sm text-ink-muted">
              Due {dateTime(s.dueAt)}{s.attempts > 1 ? ` · ${s.attempts} attempts` : ""}{result(s.output) ? ` · ${result(s.output)}` : ""}
            </small>
          </span>
          <StatusChip label={STEP[s.status].label} tone={STEP[s.status].tone} />
        </li>
      ))}
    </ol>
  );
}
