import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { ROLE_LABEL } from "@/lib/format";

const RESP = { allow: "Allowed", review: "Review required", block: "Blocked", monitor: "Monitor only", restricted: "Restricted" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Policies({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const p = await repo.policy();
  return (
    <>
      <PageHeader k="policies" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/approvals`}>Inspect pending decisions</ButtonLink><ButtonLink href={`/w/${s}/integrations`}>Review enforcement coverage</ButtonLink></>} />
      {p && <p className="mt-6 text-sm text-ink-muted"><b className="text-ink">{p.name}</b> · version {p.version} · {p.status}. Active versions are immutable: changes create a new draft, so every decision can cite the exact rules it used.</p>}
      <DataPanel title="Policy rules" cols={["Rule", "Condition", "Reviewers", "Response"]}
        rows={(p?.rules ?? []).map((r) => [r.name, r.condition, r.requiredApprovals ? `${r.requiredApprovals} · ${r.approverRoles.map((x) => ROLE_LABEL[x]).join(" + ")}` : "None", { chip: r.requiredApprovals >= 2 ? "Two approvals" : RESP[r.response], tone: r.requiredApprovals >= 2 ? "warn" : undefined }])}
        empty="No active policy. Complete workspace setup to install the starter policy." />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[["Deterministic", "Rules decide. AI may summarize and recommend, never authorize."], ["Fail closed", "Unknown identity on a protected target blocks; outside delegation needs people."], ["Hard limits", "Emergency exceptions are narrow and logged; restrictions still apply."]].map(([t, b]) => (
          <div key={t} className="glass p-5"><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm text-ink-muted">{b}</p></div>
        ))}
      </div>
    </>
  );
}
