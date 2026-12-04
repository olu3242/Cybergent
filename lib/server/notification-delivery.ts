import "server-only";

type Result = { kind: "accepted"; providerId: string } | { kind: "retry" | "rejected" };
type MailConfig = { apiKey: string; sender: string; workspaceUrl: string };

export async function sendNotification(
  config: MailConfig,
  delivery: { id: string; email: string },
  transport = fetch,
): Promise<Result> {
  try {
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
      signal: AbortSignal.timeout(8_000),
      redirect: "error",
    });
    if (response.ok) {
      const result = await response.json();
      return typeof result?.id === "string" && result.id.length > 0 && result.id.length <= 128
        ? { kind: "accepted", providerId: result.id } : { kind: "retry" };
    }
    return response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500
      ? { kind: "retry" } : { kind: "rejected" };
  } catch {
    // The provider might have accepted the message before the connection failed.
    return { kind: "retry" };
  }
}
