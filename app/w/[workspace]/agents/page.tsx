import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ButtonLink } from "@/components/ui/button";
import { getRepo } from "@/lib/data";
import { ago, titleCase } from "@/lib/format";

const ID = { verified: "Verified", partial: "Partial", unverified: "Unverified" } as const;
const POSTURE = { normal: "Normal", elevated: "Elevated", dormant: "Dormant", insufficient_evidence: "Insufficient evidence" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Agents({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const agents = await repo.agents();
  return (
    <>
      <PageHeader k="agents" mode={repo.workspace.mode} actions={<ButtonLink href={`/w/${s}/verification`}>View verification</ButtonLink>} />
      <DataPanel title="Observed and registered agents" cols={["Agent", "Origin", "Identity", "Posture", "Last observed"]}
        rows={agents.map((a) => [{ text: a.name, href: `/w/${s}/agents/${encodeURIComponent(a.stableId)}`, sub: `${a.stableId}${a.operator ? " · " + a.operator : ""}` }, titleCase(a.origin), { chip: ID[a.identity], tone: a.identity === "unverified" ? "unk" : undefined }, { chip: POSTURE[a.posture] }, a.lastObservedAt ? ago(a.lastObservedAt) : "Never"])} />
      <p className="mt-4 text-sm text-ink-faint">Identity, authorization and posture are separate labels. A verified identity never implies permission.</p>
    </>
  );
}
