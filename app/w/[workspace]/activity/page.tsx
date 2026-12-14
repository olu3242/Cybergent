import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { time } from "@/lib/format";
import {TemporalActivity} from "@/components/workspace/temporal-activity";

type P = { params: Promise<{ workspace: string }> };
export default async function ActivityPage({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const events = await repo.activity();
  return (
    <>
      <PageHeader k="activity" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/incidents`}>Investigate incident</ButtonLink><ButtonLink href={`/w/${s}/evidence`}>Open audit evidence</ButtonLink></>} />
      <TemporalActivity slug={s} sample={repo.workspace.mode==="sample"}/>
      <section className="glass mt-8 p-6" aria-labelledby="tl">
        <h2 id="tl" className="text-base font-semibold">Latest activity</h2>
        {events.length === 0 ? <p className="py-8 text-center text-ink-muted">No activity yet.</p> : (
          <ol className="relative mt-6 space-y-6 border-l border-line pl-6">
            {events.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-void bg-accent shadow-[0_0_12px_var(--accent)]" aria-hidden="true" />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><span className="font-mono text-xs text-ink-faint">{time(e.at)} · {e.type}</span><div className="font-medium">{e.summary}</div></div>
                  {e.outcome && <StatusChip label={e.outcome} />}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
