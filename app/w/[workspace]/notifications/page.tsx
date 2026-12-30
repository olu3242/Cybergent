import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { NotificationInbox } from "@/components/workspace/notification-inbox";
import { getRepo } from "@/lib/data";
import { InboxState, notificationDeliveryLabel } from "@/lib/data/notification-inbox";
import { ago, ROLE_LABEL } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ workspace: string }> };
export default async function Notifications({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const sample = repo.workspace.mode === "sample";
  const list = sample ? await repo.notifications() : [];
  const db = sample ? null : await supabaseServer();
  const result = db ? await db.rpc("notification_inbox", { p_workspace: repo.workspace.id }) : null;
  const inbox = !result?.error ? InboxState.safeParse(result?.data) : null;
  return (
    <>
      <PageHeader k="notifications" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/incidents`}>Open incident case</ButtonLink><ButtonLink href={`/w/${s}/people`}>Review people and roles</ButtonLink></>} />
      {sample ? <DataPanel title="Recent notifications" cols={["Event", "Recipient role", "Created", "Delivery"]}
        rows={list.map((n) => [n.title, ROLE_LABEL[n.recipientRole] ?? n.recipientRole, ago(n.createdAt), { chip: notificationDeliveryLabel[n.status] }])} /> :
        inbox?.success ? <NotificationInbox slug={s} state={inbox.data} /> :
          <p role="status" className="glass mt-6 p-6 text-sm text-ink-muted">Notification inbox unavailable. Refresh to try again.</p>}
      <p className="mt-4 text-sm text-ink-faint">Email goes to confirmed staff in the listed workspace role. Provider acceptance does not verify inbox delivery. Acknowledgment records a personal response to the notice. Approval requests require a separate decision.</p>
    </>
  );
}
