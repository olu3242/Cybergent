import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { PageHeader } from "@/components/workspace/page-header";
import { OnboardingOperations } from "@/components/workspace/onboarding-operations";
import { ServiceOperations } from "@/components/admin/service-operations";
import { getMyRoles, getRepo } from "@/lib/data";
import { readOnboardingState } from "@/lib/onboarding/read";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ workspace: string }> };
export default async function Setup({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const items = await repo.setup(), done = items.filter((i) => i.status === "Complete").length;
  const roles = await getMyRoles(repo.workspace.id);
  const db = repo.workspace.mode === "live" ? await supabaseServer() : null;
  const onboarding = db ? await readOnboardingState(db, repo.workspace.id) : null;
  return (
    <>
      <PageHeader k="setup" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/policies`}>Review policy modes</ButtonLink><ButtonLink href={`/w/${s}/integrations`}>Inspect connections</ButtonLink></>} />
      <section className="glass mt-8 p-6" aria-labelledby="chk">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="chk" className="text-lg font-semibold">Activation checklist</h2>
          <span className="font-mono text-sm text-ink-muted">{done} of {items.length} complete</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={items.length} aria-label="Activation progress">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
        </div>
        <ol className="mt-6 divide-y divide-line">
          {items.map((i, n) => (
            <li key={i.key} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex items-start gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line font-mono text-sm text-accent">{n + 1}</span>
                <div><div className="font-semibold">{i.requirement}</div><div className="text-sm text-ink-muted">{i.evidence}</div></div>
              </div>
              <StatusChip label={i.status} />
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ink-faint">The checklist summarizes current evidence. Every protected operation still requires current gateway admission. Reachability cannot establish enforcement conformance; hosted validation, T32 acceptance, live enforcement and production remain blocked.</p>
      </section>
      <OnboardingOperations slug={s} roles={roles} sample={repo.workspace.mode === "sample"} initialState={onboarding?.data ?? null} />
      <ServiceOperations slug={s} canManage={roles.includes("owner")} sample={repo.workspace.mode === "sample"} />
    </>
  );
}
