import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { decisionCell, reviewers } from "@/components/workspace/cells";
import { getRepo } from "@/lib/data";

type P = { params: Promise<{ workspace: string }> };
export default async function Approvals({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const reqs = await repo.requests();
  const pending = reqs.filter((r) => r.status === "on_hold"), first = pending[0];
  return (
    <>
      <PageHeader k="approvals" mode={repo.workspace.mode} actions={<>{first && <ButtonLink variant="primary" href={`/w/${s}/approvals/${first.ref}`}>Open {first.ref}</ButtonLink>}<ButtonLink href={`/w/${s}/policies`}>Inspect approval policy</ButtonLink></>} />
      <DataPanel title={`Pending reviews · ${pending.length}`} cols={["Request", "Policy", "Required reviewers", "Progress", "Status"]}
        rows={pending.map((r) => [{ text: `${r.action} · ${r.ref}`, href: `/w/${s}/approvals/${r.ref}`, sub: r.agentName }, `v${r.policyVersion}`, reviewers(r), `${r.approvals} of ${r.requiredApprovals}`, decisionCell(r)])} empty="Nothing is waiting for review." />
      <DataPanel title="Completed, expired, and automatic decisions" cols={["Request", "Policy", "Required reviewers", "Status"]}
        rows={reqs.filter((r) => r.status !== "on_hold").map((r) => [{ text: `${r.action} · ${r.ref}`, href: `/w/${s}/approvals/${r.ref}`, sub: r.agentName }, `v${r.policyVersion}`, reviewers(r), decisionCell(r)])} />
    </>
  );
}
