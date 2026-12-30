import { PageHeader } from "@/components/workspace/page-header";
import { SecurityWorkforce } from "@/components/workspace/security-workforce";
import { getMyRoles, getRepo } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { readWorkforceData } from "@/lib/workforce/data";

export default async function Workforce({ params }: { params: Promise<{ workspace: string }> }) {
  const repo = await getRepo((await params).workspace), roles = await getMyRoles(repo.workspace.id);
  const db = repo.workspace.mode === "live" ? await supabaseServer() : null, user = db ? await db.auth.getUser() : null;
  const data = db && user?.data.user ? await readWorkforceData(db, repo.workspace.id, user.data.user.id) : null;
  return <><PageHeader k="workforce" mode={repo.workspace.mode} />{repo.workspace.mode === "live" ? <div className="mt-8"><SecurityWorkforce slug={repo.workspace.slug} canManage={roles.some((role) => role === "owner" || role === "security_admin")} initialData={data && !data.error ? data.data : null} /></div> : <p className="glass mt-8 p-6 text-sm text-ink-muted">Sample workspace. No deployed workforce, provider usage or customer outcomes are asserted. Open a provisioned workspace to inspect scoped responsibilities and tasks.</p>}</>;
}
