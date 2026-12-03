import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/primitives";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { dateTime } from "@/lib/format";

export default async function AgentProfile({ params }: { params: Promise<{ workspace: string; agentId: string }> }) {
  const { workspace, agentId } = await params;
  const repo = await getRepo(workspace), s = repo.workspace.slug;
  const a = await repo.agent(decodeURIComponent(agentId));
  if (!a) notFound();
  return (
    <>
      <PageHeader k="agents" mode={repo.workspace.mode} title={a.name} intro="Inspect a stable agent identity, its evidence, current permissions, and credential lifecycle."
        actions={<><ButtonLink variant="primary" href={`/w/${s}/activity`}>Open related activity</ButtonLink><ButtonLink href={`/w/${s}/incidents`}>Incident response</ButtonLink></>} />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Stable ID" value={a.stableId} hint={a.connection ?? "No connection"} />
        <Stat label="Identity" value={{ verified: "Verified", partial: "Partial", unverified: "Unverified" }[a.identity]} hint={a.runtimeBinding ?? "No runtime binding"} />
        <Stat label="Posture" value={{ normal: "Normal", elevated: "Elevated", dormant: "Dormant", insufficient_evidence: "Insufficient" }[a.posture]} hint={a.operator ? `Operator: ${a.operator}` : "No operator on record"} />
      </div>
      <DataPanel title="Delegated authority" cols={["Principal", "Actions", "Resources", "Status"]}
        rows={a.delegations.map((d) => [d.principal, d.actions.join(", "), d.resources.join(", "), { chip: d.active ? "Active" : "Expired" }])} empty="No delegation on record: this agent has no protected authority." />
      <DataPanel title="Credentials" cols={["Kind", "Scope", "Expires", "Status"]}
        rows={a.credentials.map((c) => [c.kind, c.scope.join(", "), dateTime(c.expiresAt), { chip: c.active ? "Active" : "Expired" }])} empty="No credential presented. Self-declared identifiers are not proof." />
    </>
  );
}
