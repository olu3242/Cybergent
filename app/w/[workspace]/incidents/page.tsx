import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { IncidentFacts } from "@/components/workspace/incident-facts";
import { PageHeader } from "@/components/workspace/page-header";
import { getMyRoles,getRepo } from "@/lib/data";
import {ReviewedRecovery} from "@/components/workspace/reviewed-recovery";
import { titleCase } from "@/lib/format";

const STEP = { pending: "Pending", complete: "Complete", blocked: "Blocked", on_hold: "On hold", review_required: "Review required" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Incidents({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const [list,agents,roles] = await Promise.all([repo.incidents(),repo.agents(),getMyRoles(repo.workspace.id)]);
  return (
    <>
      <PageHeader k="incidents" mode={repo.workspace.mode} actions={<ButtonLink href={`/w/${s}/notifications`}>Open notifications</ButtonLink>} />
      <ReviewedRecovery slug={s} agents={agents} roles={roles} sample={repo.workspace.mode === "sample"}/>
      {list.length === 0 && <p className="glass mt-8 p-8 text-center text-ink-muted">No incidents. Blocked protected requests open one automatically.</p>}
      {list.map((i) => (
        <section key={i.id} className="mt-8" aria-labelledby={"inc-" + i.id}>
          <h2 id={"inc-" + i.id} className="text-xl font-semibold">Incident {i.ref} · <span className="text-ink-muted">{i.title}</span></h2>
          <p className="mb-4 mt-1 text-sm text-ink-faint">Severity {i.severity} · {titleCase(i.status)}. Four facts are tracked separately; a local stop is never presented as provider confirmation.</p>
          <IncidentFacts incident={i} mode={repo.workspace.mode} />
          <DataPanel title="Response steps" cols={["Response step", "Evidence", "Status"]} rows={i.steps.map((x) => [titleCase(x.step), x.evidence || "Not started", { chip: STEP[x.status] }])} />
        </section>
      ))}
    </>
  );
}
