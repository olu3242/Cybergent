import { ServiceOperations } from "@/components/admin/service-operations";
import { WorkspaceSettingsPanel } from "@/components/admin/workspace-settings";
import { PageHeader } from "@/components/workspace/page-header";
import { ButtonLink } from "@/components/ui/button";
import { WorkspaceSettingsReport } from "@/lib/admin/schemas";
import { readCommercialData } from "@/lib/commercial/data";
import { getMyRoles, getRepo } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Settings({ params, searchParams }: {
  params: Promise<{ workspace: string }>;
  searchParams?: Promise<{ before?: string | string[] }>;
}) {
  const repo = await getRepo((await params).workspace);
  const roles = await getMyRoles(repo.workspace.id);
  const { id, slug, mode } = repo.workspace;
  const db = mode === "live" ? await supabaseServer() : null;
  const canEdit = roles.includes("owner");
  const canReview = roles.some(role => ["owner", "security_admin", "auditor"].includes(role));
  const param = (await searchParams)?.before;
  const before = typeof param === "string" && /^\d{1,10}$/.test(param) && Number(param) <= 2147483647 && Number(param) > 0 ? Number(param) : null;
  const [commercial, revisions] = await Promise.all([
    db ? readCommercialData(db, id) : null,
    db && canReview ? db.rpc("workspace_settings_history", { p_workspace: id, p_before: before }) : null,
  ]);
  const settings = WorkspaceSettingsReport.safeParse(revisions?.data);

  return <>
    <PageHeader k="settings" mode={mode} />
    <div className="mt-8 flex flex-wrap gap-3">
      <ButtonLink href={`/w/${slug}/setup`}>Resumable onboarding</ButtonLink>
      <ButtonLink href={`/w/${slug}/people`}>People and MFA</ButtonLink>
      <ButtonLink href={`/w/${slug}/keys`}>Gateway keys</ButtonLink>
    </div>
    {settings.success ? <WorkspaceSettingsPanel slug={slug} settings={settings.data} canEdit={canEdit} browsingHistory={before !== null} />
      : <section className="glass mt-6 p-5">
        <h2 className="text-lg font-semibold">Workspace display name</h2>
        <p className="mt-1">{repo.workspace.name}</p>
        <p className="mt-2 text-sm text-ink-muted">{mode === "sample" ? "The sample workspace is read-only."
          : canReview ? "Revision history is unavailable. Reload to check again."
          : "Workspace owners, security administrators and auditors can review revision history."}</p>
      </section>}
    <ServiceOperations slug={slug} canManage={canEdit} sample={mode === "sample"} view="settings" initialCommercialState={commercial?.data ?? null} />
  </>;
}
