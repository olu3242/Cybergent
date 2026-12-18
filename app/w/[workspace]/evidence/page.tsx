import { Download } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/primitives";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { dateTime } from "@/lib/format";
import { AuditOperations } from "@/components/workspace/audit-operations";

const A = { verified: "Verified", reported: "Reported", unknown: "Unknown" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Evidence({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const rows = await repo.evidence();
  const n = (a: keyof typeof A) => rows.filter((r) => r.assurance === a).length;
  return (
    <>
      <PageHeader k="evidence" mode={repo.workspace.mode} actions={<><a className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 font-semibold text-on-accent shadow-glow" href={`/api/v1/workspaces/${s}/evidence`} download>
        <Download className="h-4 w-4" />{repo.workspace.mode === "sample" ? "Download sample evidence" : "Export evidence (JSON)"}</a><ButtonLink href={`/w/${s}/integrations`}>Inspect coverage</ButtonLink></>} />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Verified" value={n("verified")} hint="Protected routes and approval records" />
        <Stat label="Reported" value={n("reported")} hint="Labelled by source, never promoted to fact" />
        <Stat label="Unknown" value={n("unknown")} hint="Visibility gaps, not successes" />
      </div>
      <DataPanel title="Evidence register" cols={["Evidence", "Source", "Recorded", "Assurance"]}
        rows={rows.map((r) => [{ text: r.subject, sub: "sha256 " + r.contentHash.slice(0, 12) + "…" }, r.source, dateTime(r.recordedAt), { chip: A[r.assurance] }])} />
      <p className="mt-4 text-sm text-ink-faint">Each record links to the previous hash. This detects ordinary changes, but a privileged database operator could rewrite the chain. Independently retained signed exports extend integrity protection to each exported snapshot. Standards mappings support review and do not establish certification.</p>
      {repo.workspace.mode === "live" && <AuditOperations slug={s} />}
    </>
  );
}
