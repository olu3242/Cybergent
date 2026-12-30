"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ago, ROLE_LABEL } from "@/lib/format";
import { confirmsInboxChange, notificationDeliveryLabel, type InboxChange, type InboxState } from "@/lib/data/notification-inbox";
import { DataPanel, type Cell } from "./data-panel";

export function NotificationInbox({ slug, state }: { slug: string; state: InboxState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  function save(change: InboxChange) {
    setFeedback("");
    startTransition(async () => {
      try {
        const response = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/notifications`, {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(change),
        });
        if (!response.ok || !confirmsInboxChange(change, await response.json())) throw Error();
        setFeedback(change.operation === "set_view" ? "Inbox view saved." : "Notification acknowledged.");
        router.refresh();
      } catch { setFeedback("Could not confirm the update. Refresh the inbox to check its current state."); }
    });
  }
  const rows: Cell[][] = state.rows.map(n => [n.title, ROLE_LABEL[n.recipientRole] ?? n.recipientRole, ago(n.createdAt),
    { chip: notificationDeliveryLabel[n.status] }, n.acknowledgedAt ? { text: "Acknowledged", sub: ago(n.acknowledgedAt) } :
      n.canAcknowledge ? { text: "Acknowledge", label: `Acknowledge ${n.title}`, actionId: n.id, disabled: pending } : "—"]);
  return <>
    <label className="mt-6 flex flex-wrap items-center gap-3 text-sm font-semibold">My inbox view
      <select className="min-h-11 rounded-md border border-field-line bg-surface px-3 text-ink" value={state.view} disabled={pending}
        onChange={event => save({ operation: "set_view", view: event.target.value === "awaiting" ? "awaiting" : "all" })}>
        <option value="all">All visible notifications</option><option value="awaiting">Awaiting my acknowledgment</option>
      </select>
    </label>
    <p role="status" className="mt-2 text-sm text-ink-muted">{feedback}</p>
    <DataPanel title="Recent notifications" cols={["Event", "Recipient role", "Created", "Delivery", "My acknowledgment"]} rows={rows}
      empty={state.view === "awaiting" ? "No notifications await your acknowledgment." : "No notifications to show."}
      onRowAction={notificationId => save({ operation: "acknowledge", notificationId })} />
  </>;
}
