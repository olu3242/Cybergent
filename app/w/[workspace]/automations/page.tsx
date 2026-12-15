import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { AutomationOperations } from "@/components/workspace/automation-operations";
import { getMyRoles, getRepo } from "@/lib/data";
import { SecurityWorkforce } from "@/components/workspace/security-workforce";

type P = { params: Promise<{ workspace: string }> };
export default async function Automations({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const view = await repo.automations();
  const roles = await getMyRoles(repo.workspace.id);
  return (
    <>
      <PageHeader k="automations" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/policies`}>Set escalation on a review rule</ButtonLink><ButtonLink href={`/w/${s}/approvals`}>Approval inbox</ButtonLink></>} />
      <AutomationOperations view={view} slug={s} sample={repo.workspace.mode === "sample"} />
      <p className="mt-4 text-sm text-ink-faint">Workflows follow scoped policy. They never cast votes, widen reviewer roles, or extend an approval window. Automatic quarantine requires explicit expiring authorization and fresh MFA.</p>
      {repo.workspace.mode === "live" && <div id="security-workforce"><SecurityWorkforce slug={s} canManage={roles.some((role) => role === "owner" || role === "security_admin")} /></div>}
    </>
  );
}
