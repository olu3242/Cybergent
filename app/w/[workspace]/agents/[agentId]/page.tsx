import { notFound } from "next/navigation";
import { AgentAdmin } from "@/components/admin/agent-admin";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/primitives";
import { PageHeader } from "@/components/workspace/page-header";
import { canManage } from "@/lib/admin/schemas";
import { getMyRoles, getRepo } from "@/lib/data";
import { PassportExport } from "@/components/workspace/passport-export";
import { SecurityPosture } from "@/components/workspace/security-posture";
import {AssignmentControls} from "@/components/workspace/assignment-controls";
import { SupplyChain } from "@/components/workspace/supply-chain";

export default async function AgentProfile({ params }: { params: Promise<{ workspace: string; agentId: string }> }) {
  const { workspace, agentId } = await params;
  const repo = await getRepo(workspace), s = repo.workspace.slug, mode = repo.workspace.mode;
  const [a, roles, connections] = await Promise.all([repo.agent(decodeURIComponent(agentId)), getMyRoles(repo.workspace.id), repo.connections()]);
  if (!a) notFound();
  const canEdit = mode === "live" && canManage(roles, "agents") && a.origin === "internal";
  return (
    <>
      <PageHeader k="agents" mode={mode} title={a.name} intro="Inspect a stable agent identity, its evidence, current permissions, and credential lifecycle."
        actions={<><ButtonLink variant="primary" href={`/w/${s}/activity`}>Open related activity</ButtonLink><ButtonLink href={`/w/${s}/agents`}>All agents</ButtonLink></>} />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Stable ID" value={a.stableId} hint={`${a.origin === "internal" ? "Internal" : a.origin === "external" ? "External" : "Unknown origin"} · ${a.connection ?? "No connection"}`} />
        <Stat label="Lifecycle" value={{ active: "Active", suspended: "Suspended", retired: "Retired" }[a.status]} hint={a.owner ? `Owner: ${a.owner}` : "No owner on record"} />
        <Stat label="Identity" value={{ verified: "Verified", partial: "Partial", unverified: "Unverified" }[a.identity]} hint={a.runtimeBinding ?? "No deployment reference"} />
        <Stat label="Posture" value={{ normal: "Normal", elevated: "Elevated", dormant: "Dormant", insufficient_evidence: "Insufficient" }[a.posture]} hint={a.operator ? `Operator: ${a.operator}` : "No operator on record"} />
      </div>
      {mode === "live" && !canManage(roles, "agents") && <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-muted">You can view this agent. Only workspace owners and security administrators can change it.</p>}
      {mode === "live" && canManage(roles, "agents") && a.origin !== "internal" && <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-muted">External agents are verified through a partner issuer and are not edited here.</p>}
      {mode === "live" && canManage(roles, "agents") && <PassportExport slug={s} stableId={a.stableId} />}
      {mode === "live" && <SecurityPosture slug={s} stableId={a.stableId} canManage={canManage(roles, "agents")} />}
      {mode === "live" && <AssignmentControls slug={s} stableId={a.stableId}/>}
      {mode === "live" && <SupplyChain slug={s} stableId={a.stableId} canManage={canManage(roles, "agents")} />}
      <AgentAdmin slug={s} agent={a} connections={connections.map((c) => ({ id: c.id, name: c.name, status: c.status }))} canEdit={canEdit} />
    </>
  );
}
