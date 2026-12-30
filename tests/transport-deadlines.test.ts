import { afterEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { dispatchFence } from "@/lib/integrations/fencing-dispatch";
import { dispatchRecovery } from "@/lib/integrations/recovery-dispatch";
import { sendNotification } from "@/lib/server/notification-delivery";
import type { FenceRequest } from "@/lib/integrations/fencing-protocol";
import type { RecoveryRequest } from "@/lib/integrations/operations-protocol";
import { withTransportDeadline } from "@/lib/security/transport-deadline";

vi.mock("server-only", () => ({}));
const secret = "synthetic-control-key-at-least-thirty-two-bytes", keyId = "fixture-control";
const fence: FenceRequest = { contract: 3, action: "hold", requestId: randomUUID(), nonce: randomUUID(), workspaceId: randomUUID(), connectionId: randomUUID(), agentId: "SYNTHETIC-DEADLINE", epoch: "2", incidentRef: "INC-SYNTHETIC" };
const recovery: RecoveryRequest = { protocol: 1, kind: "recovery", action: "inspect", requestId: randomUUID(), nonce: randomUUID(), workspaceId: fence.workspaceId, connectionId: fence.connectionId, agentId: fence.agentId, proposalHash: "a".repeat(64) };
const fenceConfig = JSON.stringify({ [fence.connectionId]: { endpoint: "https://control.example.test/api/ops/security/fence", keyId, secret } });
const recoveryConfig = JSON.stringify({ [fence.workspaceId]: { [fence.connectionId]: { endpoint: "https://control.example.test/api/ops/security/recovery", keyId, secret } } });
const mail = { apiKey: "synthetic-notification-provider-secret", sender: "synthetic@example.test", workspaceUrl: "https://example.test/w" };
const delivery = { id: randomUUID(), email: "synthetic-reviewer@example.test" };
const operations = [
  { name: "fencing", run: (transport: typeof fetch) => dispatchFence(fence, fenceConfig, transport), keyHeader: "cg-fence-key-id" },
  { name: "recovery", run: (transport: typeof fetch) => dispatchRecovery(recovery, recoveryConfig, transport), keyHeader: "cg-control-key-id" },
];
afterEach(() => { vi.useRealTimers();vi.restoreAllMocks(); });

describe("B59/B69 whole-exchange network deadlines", () => {
  it("rejects a late result when an elapsed clock precedes a delayed timeout callback", async () => {
    let clock=0;vi.spyOn(performance,"now").mockImplementation(()=>clock);
    await expect(withTransportDeadline(8000,async()=>{clock=8001;return "late authority";})).rejects.toThrow("Transport deadline exceeded");
  });
  it.each(operations)("bounds $name transport that ignores abort", async ({ run }) => {
    vi.useFakeTimers();let signal: AbortSignal | undefined;
    const transport = vi.fn<typeof fetch>((_url, init) => { signal = init?.signal ?? undefined; return new Promise<Response>(() => {}); });
    const result = run(transport).then(() => "unexpected success", () => "unavailable");
    await vi.advanceTimersByTimeAsync(8_001);
    expect(await result).toBe("unavailable");expect(signal?.aborted).toBe(true);expect(transport).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(operations)("bounds $name body/cancellation that never settle", async ({ run, keyHeader }) => {
    vi.useFakeTimers();const cancelled = vi.fn(() => new Promise<void>(() => {}));
    const transport = vi.fn<typeof fetch>(async () => new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('{"incomplete":')); }, cancel: cancelled }), { headers: { "content-type": "application/json", [keyHeader]: keyId } }));
    const result = run(transport).then(() => "unexpected success", () => "unavailable");
    await vi.advanceTimersByTimeAsync(8_001);
    expect(await result).toBe("unavailable");expect(cancelled).toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
  });
  it("shares the notification's eight-second bound between headers and streamed body", async () => {
    vi.useFakeTimers();let pending = true;const cancelled = vi.fn(() => new Promise<void>(() => {}));
    const transport = vi.fn<typeof fetch>(() => new Promise<Response>(resolve => setTimeout(() => resolve(new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('{"id":"sent-1"}')); }, cancel: cancelled }))), 6_000)));
    const result = sendNotification(mail, delivery, transport).then(value => { pending = false; return value; });
    await vi.advanceTimersByTimeAsync(6_001);expect(pending).toBe(true);
    await vi.advanceTimersByTimeAsync(2_000);expect(await result).toEqual({ kind: "retry" });
    expect(cancelled).toHaveBeenCalled();expect(transport).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);
  });
  it("discards a late notification response and preserves an uncertain outcome", async () => {
    vi.useFakeTimers();const cancelled = vi.fn();
    const transport = vi.fn<typeof fetch>(() => new Promise<Response>(resolve => setTimeout(() => resolve(new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('{"id":"sent-1"}')); }, cancel: cancelled }))), 9_000)));
    const result = sendNotification(mail, delivery, transport);
    await vi.advanceTimersByTimeAsync(8_001);expect(await result).toEqual({ kind: "retry" });
    await vi.advanceTimersByTimeAsync(1_000);expect(cancelled).toHaveBeenCalled();expect(transport).toHaveBeenCalledOnce();
  });
  it("refuses oversized or credential-bearing provider receipt IDs without changing valid legacy receipts", async () => {
    for (const id of [mail.apiKey, "Bearer synthetic-reusable-secret", "cg_live_fixture_reusable", "bad\nid"]) {
      expect(await sendNotification(mail, delivery, async () => Response.json({ id }))).toEqual({ kind: "retry" });
    }
    expect(await sendNotification(mail, delivery, async () => Response.json({ id: "sent-1", padding: "x".repeat(16_384) }))).toEqual({ kind: "retry" });
    expect(await sendNotification(mail, delivery, async () => Response.json({ id: "sent-1" }))).toEqual({ kind: "accepted", providerId: "sent-1" });
  });
});
