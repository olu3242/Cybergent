import "server-only";
import { discardResponseBody, readTransportJson, withTransportDeadline } from "@/lib/security/transport-deadline";
import { safeOperationalMetadata } from "@/lib/security/metadata";

type Result = { kind: "accepted"; providerId: string } | { kind: "retry" | "rejected" };
type MailConfig = { apiKey: string; sender: string; workspaceUrl: string };

export async function sendNotification(
  config: MailConfig,
  delivery: { id: string; email: string },
  transport = fetch,
): Promise<Result> {
  try {
    return await withTransportDeadline(8_000, async signal => {
    const response = await transport("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": `cybergents/notification/${delivery.id}`,
      },
      body: JSON.stringify({
        from: config.sender,
        to: [delivery.email],
        subject: "Cybergents workspace notification",
        text: `A workspace event may need your attention. Sign in to review it: ${config.workspaceUrl}`,
      }),
      signal,
      redirect: "error",
    });
    try {
      if (response.ok) {
        const raw = await readTransportJson(response, signal, 16_384, false);
        const id = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>).id : null;
        return typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(id) && safeOperationalMetadata(id)
          && !id.includes(config.apiKey)
          ? { kind: "accepted" as const, providerId: id } : { kind: "retry" as const };
      }
      return response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500
        ? { kind: "retry" as const } : { kind: "rejected" as const };
    } finally { discardResponseBody(response); }
    });
  } catch {
    // The provider might have accepted the message before the connection failed.
    return { kind: "retry" };
  }
}
