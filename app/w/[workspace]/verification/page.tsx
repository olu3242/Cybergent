import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { OUTCOME_LABEL, OUTCOME_TONE } from "@/lib/engine/status";

type P = { params: Promise<{ workspace: string }> };
export default async function Verification({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const r = await repo.verification();
  return (
    <>
      <PageHeader k="verification" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={r ? `/w/${s}/approvals/${r.ref}` : `/w/${s}/approvals`}>Open review</ButtonLink><ButtonLink href={`/w/${s}/integrations`}>View issuer integrations</ButtonLink></>} />
      {!r ? <p className="glass mt-8 p-8 text-center text-ink-muted">No external agent has requested protected access yet.</p> : (
        <section className="glass-strong ring-gradient mt-8 p-6" aria-labelledby="hs">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="hs" className="text-xl font-semibold">{r.agentName} · handshake</h2>
            <span className="font-mono text-xs text-ink-faint">{r.ref} · policy v{r.policyVersion}</span>
          </div>
          <p className="mt-1 text-ink-muted">Requested <b className="text-ink">{r.action}</b> on {r.resource}{r.recordCount ? ` (${r.recordCount} records)` : ""}{r.destination ? ` to ${r.destination}` : ""}.</p>
          <ul className="mt-4 divide-y divide-line">
            {r.checks.map((c) => <li key={c.key} className="flex items-start justify-between gap-4 py-3"><span><span className="font-medium">{c.label}</span><small className="block text-sm text-ink-muted">{c.detail}</small></span><StatusChip label={c.result} tone={c.tone} /></li>)}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white/[0.02] p-4">
            <StatusChip label={OUTCOME_LABEL[r.outcome]} tone={OUTCOME_TONE[r.outcome]} />
            <span className="text-ink-muted">{r.reasons.join(" ")}</span>
          </div>
        </section>
      )}
    </>
  );
}
