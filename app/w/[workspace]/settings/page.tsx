import { ServiceOperations } from "@/components/admin/service-operations";
import { PageHeader } from "@/components/workspace/page-header";
import { getMyRoles, getRepo } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { readCommercialData } from "@/lib/commercial/data";
import { ButtonLink } from "@/components/ui/button";

export default async function Settings({ params }: { params: Promise<{ workspace: string }> }) {
  const repo = await getRepo((await params).workspace), roles = await getMyRoles(repo.workspace.id), slug = repo.workspace.slug;
  const db = repo.workspace.mode === "live" ? await supabaseServer() : null;
  const commercial = db ? await readCommercialData(db, repo.workspace.id) : null;
  return <><PageHeader k="settings" mode={repo.workspace.mode} /><div className="mt-8 flex flex-wrap gap-3"><ButtonLink href={`/w/${slug}/setup`}>Resumable onboarding</ButtonLink><ButtonLink href={`/w/${slug}/people`}>People and MFA</ButtonLink><ButtonLink href={`/w/${slug}/keys`}>Gateway keys</ButtonLink></div><ServiceOperations slug={slug} canManage={roles.includes("owner")} sample={repo.workspace.mode === "sample"} view="settings" initialCommercialState={commercial?.data ?? null} /></>;
}
