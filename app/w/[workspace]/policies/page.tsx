import { ReadOnlyNote } from "@/components/admin/kit";
import { PolicyAdmin } from "@/components/admin/policy-admin";
import { AggregationPolicies } from "@/components/workspace/aggregation-policies";
import { ConsentControls } from "@/components/workspace/consent-controls";
import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { canManage } from "@/lib/admin/schemas";
import { getMyRoles, getRepo } from "@/lib/data";
import { ROLE_LABEL } from "@/lib/format";

const RESP = { allow: "Allowed", review: "Review required", block: "Blocked", monitor: "Monitor only", restricted: "Restricted" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Policies({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug, mode = repo.workspace.mode;
  const [view, roles, agents] = await Promise.all([repo.policyAdmin(), getMyRoles(repo.workspace.id), repo.agents()]);
  const canEdit = mode === "live" && canManage(roles, "policies"), p = view.active;
  return (
    <>
      <PageHeader k="policies" mode={mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/approvals`}>Inspect pending decisions</ButtonLink><ButtonLink href={`/w/${s}/integrations`}>Review enforcement coverage</ButtonLink></>} />
      {p && <p className="mt-6 text-sm text-ink-muted"><b className="text-ink">{p.name}</b> · version {p.version} · active. Active versions are immutable: changes create a new draft, so every decision can cite the exact rules it used.</p>}
      {!canEdit && <ReadOnlyNote mode={mode} allowed="workspace owners and security administrators" what="draft, preview and publish policy versions" />}
      <DataPanel title={p ? `Active rules · v${p.version}` : "Active rules"} cols={["Rule", "Condition", "Reviewers", "Response"]}
        rows={(p?.rules ?? []).map((r) => [r.name, r.condition, r.required_approvals ? `${r.required_approvals} · ${r.approver_roles.map((x) => ROLE_LABEL[x]).join(" + ")}` : "None", { chip: r.required_approvals >= 2 ? `${r.required_approvals} approvals` : RESP[r.response], tone: r.required_approvals >= 2 ? "warn" : undefined }])}
        empty="No active policy. Complete workspace setup to install the starter policy." />
      <PolicyAdmin slug={s} view={view} canEdit={canEdit} agents={agents.filter((a) => a.status === "active").map((a) => ({ stableId: a.stableId, name: a.name }))} />
      {mode==="live"&&<AggregationPolicies slug={s} canManage={canEdit}/>}
      {mode==="live"&&<ConsentControls slug={s}/>}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[["Deterministic", "Rules decide. AI may summarize and recommend, never authorize."], ["Fail closed", "Protected actions require verified identity and covering delegated authority. Human review cannot expand that authority."], ["Hard limits", "Emergency review is narrow and logged; mandatory restrictions still apply."]].map(([t, b]) => (
          <div key={t} className="glass p-5"><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm text-ink-muted">{b}</p></div>
        ))}
      </div>
    </>
  );
}
