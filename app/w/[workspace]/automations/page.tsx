import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { RUN, STEP } from "@/components/workspace/workflow-run";
import { getMyRoles, getRepo } from "@/lib/data";
import { SecurityWorkforce } from "@/components/workspace/security-workforce";
import { ago } from "@/lib/format";

type P = { params: Promise<{ workspace: string }> };
export default async function Automations({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const { definitions, runs } = await repo.automations();
  const roles = await getMyRoles(repo.workspace.id);
  const nameOf = (k: string) => definitions.find((d) => d.key === k)?.name ?? k;
  return (
    <>
      <PageHeader k="automations" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/policies`}>Set escalation on a review rule</ButtonLink><ButtonLink href={`/w/${s}/approvals`}>Approval inbox</ButtonLink></>} />
      <section className="mt-8 grid gap-4 md:grid-cols-3" aria-label="Workflow catalogue">
        {definitions.map((d) => (
          <article key={d.key} className="glass flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold">{d.name}</h2>
              <StatusChip label={d.status === "active" ? "Active" : d.status === "planned" ? "Planned" : "Retired"} tone={d.status === "active" ? "ok" : "mute"} />
            </div>
            <p className="mt-2 text-sm text-ink-muted">{d.description}</p>
            <dl className="mt-auto pt-4 text-sm">
              <dt className="font-mono text-[0.7rem] uppercase tracking-wider text-ink-faint">Starts when</dt><dd className="mb-2">{d.trigger}</dd>
              <dt className="font-mono text-[0.7rem] uppercase tracking-wider text-ink-faint">Steps · v{d.version}</dt><dd>{d.steps.join(" → ")}</dd>
            </dl>
          </article>
        ))}
      </section>
      <DataPanel title="Recent runs" cols={["Workflow", "Subject", "Steps", "Started", "Status"]} empty="No workflow has run yet. Add escalation to a review rule to start one on the next hold."
        rows={runs.map((r) => [
          nameOf(r.definition),
          r.subjectRef ? { text: r.subjectRef, href: `/w/${s}/approvals/${encodeURIComponent(r.subjectRef)}`, sub: r.outcome ? `Outcome: ${r.outcome}` : "" } : "—",
          r.steps.map((x) => `${x.key}: ${STEP[x.status].label.toLowerCase()}`).join(" · "),
          ago(r.startedAt),
          { chip: RUN[r.status].label, tone: RUN[r.status].tone },
        ])} />
      <p className="mt-4 text-sm text-ink-faint">Workflows follow scoped policy. They never cast votes, widen reviewer roles, or extend an approval window. Automatic quarantine requires explicit expiring authorization and fresh MFA.</p>
      {repo.workspace.mode === "live" && <SecurityWorkforce slug={s} canManage={roles.some((role) => role === "owner" || role === "security_admin")} />}
    </>
  );
}
