import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { admin, send } = vi.hoisted(() => ({ admin: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: admin }));
vi.mock("@/lib/server/notification-delivery", () => ({ sendNotification: send }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_SITE_URL: "https://synthetic.example.test" } }));

import { POST } from "@/app/api/internal/reliability/route";

const tick = "f1000000-0000-4000-8000-000000000001";
const first = { delivery_id: "a1000000-0000-4000-8000-000000000001", lease_token: "b1000000-0000-4000-8000-000000000001", attempt: 1 };
const second = { delivery_id: "a2000000-0000-4000-8000-000000000002", lease_token: "b2000000-0000-4000-8000-000000000002", attempt: 5 };

async function invoke(claims: unknown, recipients: Record<string, unknown> = {}) {
  const rpc = vi.fn(async (name: string, args?: Record<string, unknown>) => {
    let data: unknown;
    switch (name) {
      case "begin_reliability_tick": data = { tick_id: tick }; break;
      case "expire_requests":
      case "prune_rate_buckets":
      case "schedule_security_assessments": data = 0; break;
      case "claim_workflow_steps": data = []; break;
      case "claim_notifications": data = claims; break;
      case "notification_recipient": data = recipients[String(args?.p_delivery)]; break;
      case "finish_notification": data = true; break;
      case "finish_reliability_tick":
        data = { tick_id: tick, recorded: true, status: (args?.p_summary as { status: string }).status };
        break;
      default: throw Error("Unexpected runtime RPC");
    }
    return { data, error: null };
  });
  admin.mockReturnValue({ rpc });
  const response = await POST(new Request("https://synthetic.example.test/api/internal/reliability", {
    method: "POST", headers: { authorization: "Bearer synthetic-scheduler-secret" },
  }));
  return { status: response.status, body: await response.json(), calls: rpc.mock.calls };
}

beforeEach(() => {
  vi.stubEnv("CG_DEPLOYMENT_MODE", "normal");
  vi.stubEnv("NEXT_PUBLIC_CG_DEPLOYMENT_MODE", "normal");
  vi.stubEnv("CG_RELIABILITY_SECRET", "synthetic-scheduler-secret");
  vi.stubEnv("RESEND_API_KEY", "fixture-mail-key");
  vi.stubEnv("CG_NOTIFICATION_FROM", "sender@example.test");
  send.mockResolvedValue({ kind: "accepted", providerId: "provider-fixture-id" });
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });

describe("notification dispatch receipts", () => {
  it.each([
    ["duplicate delivery", { ...second, delivery_id: first.delivery_id.toUpperCase() }],
    ["invalid lease", { ...second, lease_token: "" }],
    ["missing row", null],
    ["out-of-range attempt", { ...second, attempt: 6 }],
    ["string attempt", { ...second, attempt: "1" }],
  ])("rejects the entire batch before recipient lookup or send for %s", async (_reason, invalid) => {
    const result = await invoke([first, invalid], { [first.delivery_id]: "first@example.test" });
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ claimed: 0, accepted: 0, tick: { status: "degraded" } });
    expect(result.calls.some(([name]) => name === "notification_recipient" || name === "finish_notification")).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([{ email: "broken@example.test" }, "", undefined, "unconfirmed", "one@example.test, two@example.test"])("leaves malformed eligibility %j unacknowledged while a valid sibling completes", async malformed => {
    const result = await invoke([first, second], { [first.delivery_id]: malformed, [second.delivery_id]: "second@example.test" });
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ claimed: 2, accepted: 1, rejected: 0, unsaved: 1, tick: { status: "degraded" } });
    expect(send).toHaveBeenCalledTimes(1);
    expect(result.calls.filter(([name]) => name === "finish_notification")).toEqual([["finish_notification", {
      p_delivery: second.delivery_id, p_lease: second.lease_token, p_result: "accepted", p_provider_id: "provider-fixture-id",
    }]]);
  });

  it("uses one canonical provider idempotency key across alternate UUID casing", async () => {
    for (const delivery_id of [first.delivery_id, first.delivery_id.toUpperCase()]) {
      const result = await invoke([{ ...first, delivery_id }], { [delivery_id]: "first@example.test" });
      expect(result.status).toBe(200);
    }
    expect(send.mock.calls.map(([, delivery]) => delivery.id)).toEqual([first.delivery_id, first.delivery_id]);
  });

  it("records an explicit null eligibility result against its lease without sending", async () => {
    const result = await invoke([first], { [first.delivery_id]: null });
    expect(result.body).toMatchObject({ claimed: 1, accepted: 0, rejected: 1, unsaved: 0 });
    expect(result.calls).toContainEqual(["finish_notification", {
      p_delivery: first.delivery_id, p_lease: first.lease_token, p_result: "rejected", p_provider_id: null,
    }]);
    expect(send).not.toHaveBeenCalled();
  });
});
