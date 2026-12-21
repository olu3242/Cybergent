import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/primitives";
import { StatusChip } from "@/components/ui/status-chip";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ReviewActions } from "@/components/workspace/review-actions";
import { AuthorizationControls } from "@/components/workspace/authorization-controls";
import { STATUS_LABEL } from "@/components/workspace/cells";
import { RUN, WorkflowSteps } from "@/components/workspace/workflow-run";
import { getRepo } from "@/lib/data";
import { dateTime, ROLE_LABEL } from "@/lib/format";

export default async function Review({ params }: { params: Promise<{ workspace: string; ref: string }> }) {
  const { workspace, ref } = await params;
  const repo = await getRepo(workspace), s = repo.workspace.slug;
  const r = await repo.request(decodeURIComponent(ref));
  if (!r) notFound();
  const open = r.status === "on_hold" && !!r.expiresAt && new Date(r.expiresAt) > new Date();
  return (
    <>
      <PageHeader k="approvals" mode={repo.workspace.mode} title={`Review ${r.ref}`} intro="Confirm the exact target and destination. Each approval is tied to this request and expires if the proposal changes."
        actions={<><ButtonLink href={`/api/v1/workspaces/${s}/evidence?ref=${encodeURIComponent(r.ref)}`} prefetch={false}>Export request evidence</ButtonLink><ButtonLink href={`/w/${s}/approvals`}>Back to inbox</ButtonLink></>} />
      {(r.status === "expired" || (r.status === "on_hold" && !open)) &&
        <p className="mt-5 text-sm text-ink-muted">The approval window ended. A new request is needed to continue.</p>}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Request" value={r.ref} hint={r.agentName} />
        <Stat label="Independent reviews" value={`${r.approvals} of ${r.requiredApprovals}`} hint={r.approverRoles.map((x) => ROLE_LABEL[x]).join(" and ") || "Standing policy"} data-stat="reviews" />
        <Stat label="Current outcome" value={STATUS_LABEL[r.status]} hint={r.status === "on_hold" ? "Nothing executed" : r.enforcement === "monitor_only" ? "Advisory only" : "Recorded"} data-stat="outcome" />
      </div>
      <DataPanel title="Evidence for the reviewer" cols={["Field", "Requested value", "Assessment"]} rows={[
        ["Action", `${r.action}${r.recordCount ? ` · ${r.recordCount} records` : ""}${r.amount ? ` · ${r.amount}` : ""}`, { chip: r.outcome === "blocked" ? "Blocked" : r.outcome === "review_required" ? "Elevated" : "Allowed" }],
        ["Destination", r.destination ?? "Not applicable", { chip: r.destination ? "Verified" : "Default" }],
        ["Data sensitivity", r.sensitivity.charAt(0).toUpperCase() + r.sensitivity.slice(1), { chip: r.sensitivity === "sensitive" || r.sensitivity === "protected" ? "Restricted" : "Normal" }],
        ["Approval validity", r.expiresAt ? `Until ${dateTime(r.expiresAt)}` : "Not required", { chip: open ? "Pending" : r.status === "on_hold" ? "Expired" : STATUS_LABEL[r.status] }],
        ["Binding hash", r.bindingHash.slice(0, 16) + "…", { chip: "Verified" }],
      ]} />
      <section className="glass mt-6 p-5" aria-labelledby="chk">
        <h2 id="chk" className="text-base font-semibold">Decision checks · policy v{r.policyVersion}</h2>
        <ul className="mt-2 divide-y divide-line">{r.checks.map((c) => <li key={c.key} className="flex items-start justify-between gap-4 py-3"><span><span className="font-medium">{c.label}</span><small className="block text-sm text-ink-muted">{c.detail}</small></span><StatusChip label={c.result} tone={c.tone} /></li>)}</ul>
        {r.reasons.length > 0 && <p className="mt-3 text-sm text-ink-muted">{r.reasons.join(" ")}</p>}
      </section>
      {r.escalation && (
        <section className="glass mt-6 p-5" aria-labelledby="esc">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="esc" className="text-base font-semibold">Escalation schedule</h2>
            <StatusChip label={RUN[r.escalation.status].label} tone={RUN[r.escalation.status].tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">Reminders and escalation change who is told, never who may approve. The deadline stays {r.expiresAt ? dateTime(r.expiresAt) : "as set"}.</p>
          <WorkflowSteps run={r.escalation} />
        </section>
      )}
      {r.outcome === "review_required" && <ReviewActions mode={repo.workspace.mode} slug={s} refId={r.ref} bindingHash={r.bindingHash} approverRoles={r.approverRoles} required={r.requiredApprovals} approvals={r.approvals} open={open} />}
      {repo.workspace.mode==="live"&&<AuthorizationControls slug={s} refId={r.ref}/>}
    </>
  );
}
