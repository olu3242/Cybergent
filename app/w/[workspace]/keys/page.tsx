import { KeysAdmin } from "@/components/admin/keys-admin";
import { ReadOnlyNote } from "@/components/admin/kit";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { canManage } from "@/lib/admin/schemas";
import { getMyRoles, getRepo } from "@/lib/data";
import { env } from "@/lib/env";

type P = { params: Promise<{ workspace: string }> };
export default async function Keys({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug, mode = repo.workspace.mode;
  const roles = await getMyRoles(repo.workspace.id);
  const allowed = canManage(roles, "keys"), canEdit = mode === "live" && allowed;
  // Non-key-managers cannot read key rows at all (RLS); show why instead of an empty list.
  const keys = mode === "sample" || allowed ? await repo.apiKeys() : [];
  const connections = await repo.connections();
  return (
    <>
      <PageHeader k="keys" mode={mode} actions={<ButtonLink href={`/w/${s}/integrations`}>Connections</ButtonLink>} />
      {!canEdit && <ReadOnlyNote mode={mode} allowed="workspace owners and integration administrators" what="view, issue, rotate and revoke gateway keys" />}
      {(mode === "sample" || allowed) && <KeysAdmin slug={s} keys={keys} connections={connections.map((c) => ({ id: c.id, name: c.name, status: c.status }))} canEdit={canEdit} issuable={!!env.CG_HASH_PEPPER} />}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="glass p-5"><h3 className="font-semibold">Shown once</h3><p className="mt-1 text-sm text-ink-muted">Only the issuance or rotation response contains the key. Cybergents keeps a peppered one-way hash that no signed-in user can read.</p></div>
        <div className="glass p-5"><h3 className="font-semibold">Rotation</h3><p className="mt-1 text-sm text-ink-muted">One transaction issues the new key and revokes the old one. There is no overlap window, and a second rotation of the same key is refused.</p></div>
        <div className="glass p-5"><h3 className="font-semibold">Use</h3><p className="mt-1 text-sm text-ink-muted">Send <code>Authorization: Bearer &lt;key&gt;</code> to <code>/api/v1/decisions</code> with an <code>Idempotency-Key</code>, and report results to <code>/api/v1/requests/:ref/outcome</code>.</p></div>
      </div>
    </>
  );
}
