import { ButtonLink } from "@/components/ui/button";
import { DataPanel } from "@/components/workspace/data-panel";
import { PageHeader } from "@/components/workspace/page-header";
import { getRepo } from "@/lib/data";
import { ago, ROLE_LABEL } from "@/lib/format";

const ST = { queued: "Pending", scheduled: "Scheduled", delivered: "Accepted by provider", failed: "Failed" } as const;

type P = { params: Promise<{ workspace: string }> };
export default async function Notifications({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const list = await repo.notifications();
  return (
    <>
      <PageHeader k="notifications" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={`/w/${s}/incidents`}>Open incident case</ButtonLink><ButtonLink href={`/w/${s}/people`}>Review people and roles</ButtonLink></>} />
      <DataPanel title="Recent notifications" cols={["Event", "Recipient role", "Created", "Delivery"]}
        rows={list.map((n) => [n.title, ROLE_LABEL[n.recipientRole] ?? n.recipientRole, ago(n.createdAt), { chip: ST[n.status] }])} />
      <p className="mt-4 text-sm text-ink-faint">Email goes to confirmed staff in the listed workspace role. Provider acceptance does not verify inbox delivery.</p>
    </>
  );
}
