import { ServiceOperations } from "@/components/admin/service-operations";
import { PageHeader } from "@/components/workspace/page-header";
import { getMyRoles, getRepo } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { readCommercialData } from "@/lib/commercial/data";

export default async function Support({ params }: { params: Promise<{ workspace: string }> }) {
  const repo = await getRepo((await params).workspace), roles = await getMyRoles(repo.workspace.id);
  const db = repo.workspace.mode === "live" ? await supabaseServer() : null;
  const commercial = db ? await readCommercialData(db, repo.workspace.id) : null;
  return <><PageHeader k="support" mode={repo.workspace.mode} /><ServiceOperations slug={repo.workspace.slug} canManage={roles.includes("owner")} sample={repo.workspace.mode === "sample"} view="support" initialCommercialState={commercial?.data ?? null} /></>;
}
