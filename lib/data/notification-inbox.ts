import { z } from "zod";

const View = z.enum(["all", "awaiting"]);
export const notificationDeliveryLabel = { queued: "Pending", scheduled: "Scheduled", delivered: "Accepted by provider", failed: "Failed" } as const;
export const InboxChange = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("acknowledge"), notificationId: z.uuid().toLowerCase() }).strict(),
  z.object({ operation: z.literal("set_view"), view: View }).strict(),
]);
const timestamp = z.iso.datetime({ offset: true });
export const InboxState = z.object({
  view: View,
  rows: z.array(z.object({
    id: z.uuid(), title: z.string(), recipientRole: z.string(), channel: z.string(),
    status: z.enum(["queued", "scheduled", "delivered", "failed"]), createdAt: timestamp,
    canAcknowledge: z.boolean(), acknowledgedAt: timestamp.nullable(),
  })).max(100),
});
export type InboxState = z.infer<typeof InboxState>;
export type InboxChange = z.infer<typeof InboxChange>;

export function confirmsInboxChange(change: InboxChange, receipt: unknown): boolean {
  if (!receipt || typeof receipt !== "object") return false;
  if (change.operation === "set_view") return "view" in receipt && receipt.view === change.view;
  return "notificationId" in receipt && receipt.notificationId === change.notificationId
    && "acknowledgedAt" in receipt && timestamp.safeParse(receipt.acknowledgedAt).success;
}
