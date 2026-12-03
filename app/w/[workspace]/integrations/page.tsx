import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";

const yes = (b: boolean) => (b ? "Yes" : "No");
const COV = { enforced: "Enforced", verified: "Verified", monitor_only: "Monitor only", none: "Unknown" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Integrations({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const list = await repo.connections();
  return (
    <>
      <PageHeader k="integrations" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/setup`}>Review setup</ButtonLink><ButtonLink href={`/w/${s}/overview`}>Open security overview</ButtonLink></>} />
      <DataPanel title={repo.workspace.mode === "sample" ? "Connected systems · illustrative" : "Connected systems"} cols={["Connection", "Primary capability", "Discover", "Verify", "Enforce", "Confirm", "Coverage"]}
        rows={list.map((c) => [c.name, c.capability, yes(c.discover), yes(c.verify), yes(c.enforce), yes(c.confirm), { chip: COV[c.coverage] }])} empty="No connections yet." />
      <p className="mt-4 text-sm text-ink-faint">Integrations are in design. None has been verified live yet. A connection that can only observe is labeled monitor-only and never counted as enforcement.</p>
    </>
  );
}
