import { ButtonLink } from "@/components/ui/button";
import { PassportExport } from "./passport-export";
import { SecurityPosture } from "./security-posture";
import { PageHeader } from "./page-header";
import { canManage } from "@/lib/admin/schemas";
import { getMyRoles, getRepo } from "@/lib/data";

export async function AgentAssurance({ workspace, selected, kind }: { workspace: string; selected?: string; kind: "passports" | "posture" }) {
  const repo = await getRepo(workspace), agents = await repo.agents(), roles = await getMyRoles(repo.workspace.id), slug = repo.workspace.slug;
  const agent = selected ? agents.find((item) => item.stableId === selected) : null;
  return <><PageHeader k={kind} mode={repo.workspace.mode} /><section className="glass mt-8 p-6" aria-label="Choose a scoped agent"><h2 className="text-lg font-semibold">Registered workloads</h2><p className="mt-2 text-sm text-ink-muted">Choose a workload to read its {kind === "passports" ? "passport provenance and export controls" : "current posture and attributable findings"}.</p><ul className="mt-4 grid gap-3 md:grid-cols-2">{agents.map((item) => <li key={item.id} className="min-w-0"><ButtonLink href={`/w/${slug}/${kind}?agent=${encodeURIComponent(item.stableId)}`} className="w-full justify-start overflow-hidden"><span className="truncate">{item.name} · {item.stableId}</span></ButtonLink></li>)}</ul>{!agents.length && <p className="mt-4 text-sm text-ink-muted">No registered agents are visible in this workspace. Configure scoped discovery in Integrations.</p>}{selected && !agent && <p role="status" className="mt-4 text-sm text-warn">This workload is unavailable in the current workspace.</p>}</section>{agent && (repo.workspace.mode === "sample" ? <p className="glass mt-6 p-6 text-sm text-ink-muted">Sample record: {agent.name}. No signed passport or current external posture verification is asserted.</p> : kind === "posture" ? <SecurityPosture slug={slug} stableId={agent.stableId} canManage={canManage(roles, "agents")} /> : canManage(roles, "agents") ? <PassportExport slug={slug} stableId={agent.stableId} /> : <p className="glass mt-6 p-6 text-sm text-ink-muted">Passport export requires a current owner or security administrator. You can inspect this workload in the registry.</p>)}</>;
}
