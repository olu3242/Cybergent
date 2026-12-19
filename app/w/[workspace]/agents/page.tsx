import { RegisterAgentForm } from "@/components/admin/agent-admin";
import { ReadOnlyNote } from "@/components/admin/kit";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ButtonLink } from "@/components/ui/button";
import { canManage } from "@/lib/admin/schemas";
import { getMyRoles, getRepo } from "@/lib/data";
import { ago, titleCase } from "@/lib/format";
import { SecurityInventory } from "@/components/workspace/security-inventory";
import {OperationalStatePanel} from "@/components/workspace/operational-state";

const ID = { verified: "Verified", partial: "Partial", unverified: "Unverified" } as const;
const POSTURE = { normal: "Normal", elevated: "Elevated", dormant: "Dormant", insufficient_evidence: "Insufficient evidence" } as const;
const LIFECYCLE = { active: "Active", suspended: "Suspended", retired: "Retired" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Agents({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug, mode = repo.workspace.mode;
  const [agents, roles, connections, operational] = await Promise.all([repo.agents(), getMyRoles(repo.workspace.id), repo.connections(),repo.operationalState()]);
  const canEdit = mode === "live" && canManage(roles, "agents");
  return (
    <>
      <PageHeader k="agents" mode={mode} actions={<ButtonLink href={`/w/${s}/verification`}>View verification</ButtonLink>} />
      {canEdit ? <RegisterAgentForm slug={s} connections={connections.map((c) => ({ id: c.id, name: c.name, status: c.status }))} />
        : <ReadOnlyNote mode={mode} allowed="workspace owners and security administrators" what="register agents and manage their credentials and delegations" />}
      <DataPanel title="Observed and registered agents" cols={["Agent", "Origin", "Lifecycle", "Identity", "Posture", "Last observed"]}
        rows={agents.map((a) => [{ text: a.name, href: `/w/${s}/agents/${encodeURIComponent(a.stableId)}`, sub: `${a.stableId}${a.owner ? " · " + a.owner : a.operator ? " · " + a.operator : ""}` }, titleCase(a.origin), { chip: LIFECYCLE[a.status], tone: a.status === "active" ? undefined : a.status === "retired" ? "mute" : "warn" }, { chip: ID[a.identity], tone: a.identity === "unverified" ? "unk" : undefined }, { chip: POSTURE[a.posture] }, a.lastObservedAt ? ago(a.lastObservedAt) : "Never"])}
        empty={canEdit ? "No agents yet. Register the internal agent you want to protect." : "No agents yet."} />
      <p className="mt-4 text-sm text-ink-faint">Identity, authorization and posture are separate labels. A verified identity never implies permission, and registration alone never verifies identity.</p>
      <OperationalStatePanel view={operational}/>
      {mode === "live" && <SecurityInventory slug={s} canEdit={canEdit} />}
    </>
  );
}
