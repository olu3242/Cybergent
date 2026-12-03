import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/primitives";
import { StatusChip } from "@/components/ui/status-chip";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { decisionCell } from "@/components/workspace/cells";
import { getRepo } from "@/lib/data";
import { ago } from "@/lib/format";

type P = { params: Promise<{ workspace: string }> };
export default async function Overview({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const [o, conns] = await Promise.all([repo.overview(), repo.connections()]);
  return (
    <>
      <PageHeader k="overview" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/approvals`}>Review approvals</ButtonLink><ButtonLink href={`/w/${s}/activity`}>Inspect activity</ButtonLink></>} />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Observed agents" value={o.agents.total} hint={`${o.agents.internal} internal · ${o.agents.external} external · ${o.agents.unknown} unknown`} />
        <Stat label="Awaiting review" value={o.awaitingReview} hint={o.awaitingTwo ? `${o.awaitingTwo} require two reviewers` : "No dual reviews pending"} />
        <Stat label="Protected systems" value={`${o.protectedSystems.enforced} of ${o.protectedSystems.total}`} hint={o.protectedSystems.monitorOnly ? `${o.protectedSystems.monitorOnly} connection is monitor-only` : "All connections enforce"} />
        <Stat label="Open incidents" value={o.openIncidents} hint="Contained, awaiting provider" />
      </div>
      <div className="mt-2 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <DataPanel title="Recent decisions" cols={["Agent", "Requested action", "When", "Decision"]}
          rows={o.recent.map((r) => [{ text: r.agentName, sub: r.ref }, { text: r.action, href: `/w/${s}/approvals/${r.ref}` }, ago(r.decidedAt), decisionCell(r)])} />
        <section className="glass mt-6 p-5" aria-labelledby="cov">
          <h2 id="cov" className="text-base font-semibold">Coverage</h2>
          <p className="mt-1 text-sm text-ink-muted">Monitoring is never counted as protection.</p>
          <ul className="mt-4 space-y-3">
            {conns.map((c) => {
              const caps = [c.discover, c.verify, c.enforce, c.confirm].filter(Boolean).length;
              return (
                <li key={c.id}>
                  <div className="flex items-center justify-between gap-2 text-sm"><span className="font-medium">{c.name}</span><StatusChip label={{ enforced: "Enforced", verified: "Verified", monitor_only: "Monitor only", none: "Unknown" }[c.coverage]} /></div>
                  <div className="mt-2 flex gap-1" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < caps ? "bg-accent" : "bg-white/10"}`} />)}</div>
                </li>
              );
            })}
          </ul>
          <ButtonLink href={`/w/${s}/integrations`} variant="ghost" size="sm" className="mt-4 px-0">Inspect connections <ArrowRight className="h-4 w-4" /></ButtonLink>
        </section>
      </div>
    </>
  );
}
