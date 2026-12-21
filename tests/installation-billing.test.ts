import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { billingPayloadDigest, boundedRequestText, verifyBillingSignature } from "@/lib/commercial/billing";
import { AuthenticatedTelemetryConnector, installationDiagnostics } from "@/lib/integrations/installation";

describe("W08 installation and billing adapter boundaries", () => {
  it("authenticates billing payload integrity and freshness without a paid-provider call", () => {
    const body = '{"eventId":"synthetic-event"}', secret = "synthetic-billing-secret-at-least-32-characters", time = String(Math.floor(Date.now() / 1000));
    const signature = "v1=" + createHmac("sha256", secret).update(`${time}.${body}`).digest("hex");
    expect(verifyBillingSignature(body, time, signature, secret)).toBe(true);
    expect(verifyBillingSignature(body + " ", time, signature, secret)).toBe(false);
    expect(verifyBillingSignature(body, time, signature, secret, Date.now() + 301000)).toBe(false);
    expect(verifyBillingSignature(body, time, signature, "short")).toBe(false);
    expect(verifyBillingSignature(body, time, "v1=not-hex", secret)).toBe(false);
    expect(billingPayloadDigest(body)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("bounds billing input before JSON parsing", async () => {
    await expect(boundedRequestText(new Request("https://local.invalid", { method: "POST", body: "a".repeat(100) }), 32)).rejects.toThrow();
    expect(await boundedRequestText(new Request("https://local.invalid", { method: "POST", body: "{}" }), 32)).toBe("{}");
  });
  it("separates installation states and never upgrades reported receipts into independently verified enforcement", () => {
    const now = Date.now(), recent = new Date(now - 1000).toISOString(), stale = new Date(now - 86400001).toISOString();
    const empty = { status: "active", canEnforce: true, successfulReceipts: 2, blockedDecisions: 2 };
    expect(installationDiagnostics(empty, now).state).toBe("configured");
    expect(installationDiagnostics({ ...empty, lastSeenAt: recent }, now).state).toBe("connected");
    expect(installationDiagnostics({ ...empty, verifiedAt: recent }, now).state).toBe("authenticated");
    expect(installationDiagnostics({ ...empty, verifiedAt: recent, latestTelemetryAt: recent }, now).state).toBe("telemetry_verified");
    expect(installationDiagnostics({ ...empty, verifiedAt: stale }, now).state).toBe("degraded");
    expect(installationDiagnostics({ ...empty, status: "disabled", latestTelemetryAt: recent }, now).state).toBe("disconnected");
    expect(installationDiagnostics({ ...empty, latestTelemetryAt: recent }, now).enforcementVerified).toBe(false);
  });
  it("submits source-attributed telemetry through the authenticated ingestion contract", async () => {
    let captured: RequestInit | undefined;
    const connector = new AuthenticatedTelemetryConnector("https://local.invalid", "connection-fixture", "synthetic-secret", async (_url, init) => { captured = init; return Response.json({ replay: false }); });
    const observation = { stableId: "synthetic-agent", name: "Synthetic", origin: "internal" as const, permissions: ["load.assign"], tools: ["load.assign"], confidence: "high" as const, observedAt: new Date().toISOString() };
    expect((await connector.observe(observation, "synthetic-event-id")).accepted).toBe(true);
    expect(captured?.redirect).toBe("error"); expect(new Headers(captured?.headers).get("cg-connection-id")).toBe("connection-fixture");
    expect(JSON.parse(captured?.body as string)).toEqual(observation);
    const unavailable = new AuthenticatedTelemetryConnector("https://local.invalid", "connection-fixture", "synthetic-secret", async () => { throw new Error("Offline"); });
    expect((await unavailable.observe(observation, "synthetic-event-id")).accepted).toBe(false);
  });
});
