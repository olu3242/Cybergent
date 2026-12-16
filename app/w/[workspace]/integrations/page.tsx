import { ConnectionsAdmin } from "@/components/admin/connections-admin";
import { ReadOnlyNote } from "@/components/admin/kit";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { canManage } from "@/lib/admin/schemas";
import { getMyRoles, getRepo } from "@/lib/data";
import { env } from "@/lib/env";
import {ConnectorLifecycleConsole} from "@/components/connectors/lifecycle-console";
import {ProviderActionsConsole} from "@/components/connectors/provider-actions-console";
import {readProviderActions} from "@/lib/connectors/read-provider-actions";

type P = { params: Promise<{ workspace: string }> };
export default async function Integrations({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug, mode = repo.workspace.mode;
  const [list, roles] = await Promise.all([repo.connections(), getMyRoles(repo.workspace.id)]);
  const canEdit = mode === "live" && canManage(roles, "connections");
  const providerActions=mode==='live'?await readProviderActions(repo.workspace.id):{available:true,actions:[],reviews:[]};
  return (
    <>
      <PageHeader k="integrations" mode={mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/keys`}>Gateway keys</ButtonLink><ButtonLink href={`/w/${s}/setup`}>Review setup</ButtonLink></>} />
      {!canEdit && <ReadOnlyNote mode={mode} allowed="workspace owners and integration administrators" what="add, edit and disable connections" />}
      <ConnectionsAdmin slug={s} connections={list} canEdit={canEdit} />
      <ConnectorLifecycleConsole slug={s} connections={list} canEdit={canEdit} sample={mode === "sample"} />
      <ProviderActionsConsole slug={s} connections={list} initial={providerActions} sample={mode==='sample'} owner={mode==='live'&&roles.includes('owner')} security={mode==='live'&&roles.includes('security_admin')} />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="glass min-w-0 p-5"><h3 className="font-semibold">Monitor-only vs enforced</h3><p className="mt-1 text-sm text-ink-muted">Monitor-only connections observe and record. Their decisions are advisory and never counted as protection. Enforced connections can hold or block an action before it runs.</p></div>
        <div className="glass min-w-0 p-5"><h3 className="font-semibold">Configured vs verified</h3><p className="mt-1 text-sm text-ink-muted">Checkboxes record what a connection is configured to do. Readiness comes from evidence: a passing gateway check, then decisions and confirmed receipts. Changing the type or Enforce resets readiness.</p></div>
        <div className="glass min-w-0 p-5"><h3 className="font-semibold">Gateway check</h3><p className="mt-1 text-sm text-ink-muted">From your gateway, call the check with a key that has <code>decisions:write</code>:</p>
          <pre role="region" aria-label="Connection check command example" tabIndex={0} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent mt-2 overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-[0.72rem] text-ink-muted">{`curl -X POST ${env.NEXT_PUBLIC_SITE_URL}/api/v1/connections/<connection-id>/check \\
  -H "Authorization: Bearer $CYBERGENTS_KEY"`}</pre></div>
      </div>
      <p className="mt-4 text-sm text-ink-faint">Integrations are designed but none has been verified live in production. A passing check proves key scope and reachability, not that every route is protected.</p>
    </>
  );
}
