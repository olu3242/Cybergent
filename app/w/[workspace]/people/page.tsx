import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { ROLE_LABEL } from "@/lib/format";

const AUTH: Record<string, string> = {
  owner: "Configure business policies", security_admin: "Agents, policies and containment", analyst: "Investigate and contain incidents",
  approver: "Decide on scoped requests", integration_admin: "Connections and identity issuers", auditor: "Read-only evidence and reports",
  external_contact: "View explicitly shared case updates",
};

type P = { params: Promise<{ workspace: string }> };
export default async function People({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const list = await repo.people();
  return (
    <>
      <PageHeader k="people" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/setup`}>Open workspace setup</ButtonLink><ButtonLink href={`/w/${s}/notifications`}>Review notifications</ButtonLink></>} />
      <DataPanel title={repo.workspace.mode === "sample" ? "Workspace roles · sample people" : "Workspace roles"} cols={["Person", "Roles", "Authority", "MFA"]}
        rows={list.map((m) => [m.name, m.roles.map((r) => ROLE_LABEL[r]).join(", "), m.roles.map((r) => AUTH[r]).join("; "), { chip: m.mfaEnrolled ? "Enrolled" : "Required" }])} />
      <p className="mt-4 text-sm text-ink-faint">Separation of duties: one person cannot fill two approval slots on the same request, even when they hold both roles.</p>
    </>
  );
}
