import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";

vi.mock("server-only", () => ({}));
const mocked = vi.hoisted(() => ({ admin: vi.fn(), userClient: vi.fn(), gateway: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: mocked.admin }));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: mocked.userClient }));
vi.mock("@/lib/server/gateway", () => ({ authenticateGateway: mocked.gateway }));

import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { sendNotification } from "@/lib/server/notification-delivery";
import { POST as vote } from "@/app/api/v1/workspaces/[slug]/requests/[ref]/votes/route";
import { POST as decide } from "@/app/api/v1/decisions/route";
import { POST as runJobs } from "@/app/api/internal/reliability/route";

const owner = "41000000-0000-4000-8000-000000000001";
const reviewer = "41000000-0000-4000-8000-000000000002";
const other = "41000000-0000-4000-8000-000000000003";
const binding = "a".repeat(64);
let h: Awaited<ReturnType<typeof createDb>>;
let workspace: string;

beforeAll(async () => {
  h = await createDb();
  for (const [id, email] of [[owner, "owner@example.test"], [reviewer, "reviewer@example.test"], [other, "other@example.test"]]) {
    await h.db.query("insert into auth.users (id,email,email_confirmed_at) values ($1,$2,now())", [id, email]);
  }
  workspace = (await h.as(owner, () => h.one("select public.create_workspace('reliability','Reliability') id"))).id;
  const otherWorkspace = (await h.as(other, () => h.one("select public.create_workspace('unrelated','Unrelated') id"))).id;
  await h.db.query("insert into public.memberships (workspace_id,user_id,role) values ($1,$2,'approver'), ($3,$4,'approver')", [workspace, reviewer, otherWorkspace, other]);
}, 60_000);
afterAll(async () => { await h?.db.close(); });

async function request(key: string) {
  const row = await h.service(() => h.one("select public.record_decision($1,$2::jsonb) result", [workspace, JSON.stringify({
    agent_label: "Synthetic invoice assistant", action: "invoice.export", resource: "invoices", sensitivity: "sensitive",
    binding_hash: binding, idempotency_key: key, outcome: "review_required", enforcement: "enforced",
    checks: [], required_approvals: 1, approver_roles: ["approver"], policy_version: 1,
  })]));
  return row.result.request.id as string;
}

describe("request expiry", () => {
  it("makes a late vote and a scheduler run produce one event and evidence record per request", async () => {
    const late = await request("late-vote");
    const scheduled = await request("scheduler-expiry");
    await h.db.query("update public.action_requests set expires_at=now()-interval '1 second' where id in ($1,$2)", [late, scheduled]);
    const result = await h.as(reviewer, () => h.one("select public.cast_vote($1,'approve',$2,'approver') result", [late, binding]), { aal2: true });
    expect(result.result.status).toBe("expired");
    expect((await h.service(() => h.one("select public.expire_requests() n"))).n).toBe(1);
    expect((await h.service(() => h.one("select public.expire_requests() n"))).n).toBe(0);
    await expect(h.service(() => h.one("select public.report_outcome($1,$2,$3,true,'{}')", [
      workspace, scheduled, "b".repeat(64),
    ]))).rejects.toThrow(/not executable.*expired/);
    for (const id of [late, scheduled]) {
      const counts = await h.one(`select
        (select count(*)::int from public.approval_votes where request_id=$1) as votes,
        (select count(*)::int from public.evidence where request_id=$1 and payload->>'status'='expired') as evidence,
        (select count(*)::int from public.events e join public.notifications n on n.event_id=e.id
          where e.subject_id=$1::text and e.type='request.expired' and n.recipient_role='owner') as notices`, [id]);
      expect(counts).toMatchObject({ votes: 0, evidence: 1, notices: 1 });
    }
  });
});

describe("notification delivery", () => {
  it("leases each eligible recipient once, retries, and fences stale acknowledgments", async () => {
    await request("notification-delivery");
    const claim = () => h.service(() => h.db.query("select * from public.claim_notifications(10)"));
    const first = (await claim()).rows as { delivery_id: string; lease_token: string; attempt: number }[];
    const recipients = await Promise.all(first.map((row) => h.one(
      "select public.notification_recipient($1,$2) email", [row.delivery_id, row.lease_token],
    )));
    const item = first[recipients.findIndex((row) => row.email === "reviewer@example.test")]!;
    expect(item.attempt).toBe(1);
    expect(recipients.map((row) => row.email)).not.toContain("other@example.test");
    expect((await claim()).rows).toHaveLength(0);
    const finish = (lease: string, state: string, provider: string | null) => h.service(() => h.one(
      "select public.finish_notification($1,$2,$3,$4) done", [item.delivery_id, lease, state, provider],
    ));
    expect((await finish(item.lease_token, "retry", null)).done).toBe(true);
    expect((await claim()).rows).toHaveLength(0);
    await h.db.query("update app.notification_deliveries set due_at=now() where id=$1", [item.delivery_id]);
    const retry = (await claim()).rows[0] as typeof item;
    expect(retry).toMatchObject({ delivery_id: item.delivery_id, attempt: 2 });
    expect(retry.lease_token).not.toBe(item.lease_token);
    expect((await finish(item.lease_token, "accepted", "stale-id")).done).toBe(false);
    expect((await finish(retry.lease_token, "accepted", "provider-id")).done).toBe(true);
    expect((await h.one("select status from app.notification_deliveries where id=$1", [item.delivery_id])).status).toBe("delivered");
  });

  it("does not reissue work to a removed member or retry a fifth failed attempt", async () => {
    const id = await request("notification-removal");
    const claim = () => h.service(() => h.db.query("select * from public.claim_notifications(10)"));
    const delivery = (await claim()).rows[0] as { delivery_id: string; lease_token: string };
    await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2 and role='approver'", [workspace, reviewer]);
    expect((await h.service(() => h.one("select public.notification_recipient($1,$2) email", [delivery.delivery_id, delivery.lease_token]))).email).toBeNull();
    await h.db.query("update app.notification_deliveries set due_at=now()-interval '1 second' where id=$1", [delivery.delivery_id]);
    expect((await claim()).rows).toHaveLength(0);
    expect((await h.one("select status from app.notification_deliveries where id=$1", [delivery.delivery_id])).status).toBe("failed");
    await h.db.query("update public.action_requests set status='rejected' where id=$1", [id]);
    await h.db.query("insert into public.memberships (workspace_id,user_id,role) values ($1,$2,'approver')", [workspace, reviewer]);
    await request("notification-terminal");
    const terminal = (await claim()).rows[0] as typeof delivery;
    await h.db.query("update app.notification_deliveries set attempts=5 where id=$1", [terminal.delivery_id]);
    expect((await h.service(() => h.one("select public.finish_notification($1,$2,'retry') done", [terminal.delivery_id, terminal.lease_token]))).done).toBe(true);
    expect((await h.one("select status from app.notification_deliveries where id=$1", [terminal.delivery_id])).status).toBe("failed");
    expect(await h.as(reviewer, () => h.one("select has_function_privilege(current_user,'public.claim_notifications(int)','execute') allowed"))).toMatchObject({ allowed: false });
  });

  it("reuses provider idempotency and excludes event details from the email", async () => {
    const mail = { apiKey: "fake", sender: "test@example.test", workspaceUrl: "https://example.test/w" };
    const item = { id: "delivery-1", email: "reviewer@example.test" };
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ id: "sent-1" }));
    expect(await sendNotification(mail, item, transport)).toEqual({ kind: "retry" });
    expect(await sendNotification(mail, item, transport)).toEqual({ kind: "accepted", providerId: "sent-1" });
    expect(transport.mock.calls[0]?.[1]?.headers).toEqual(transport.mock.calls[1]?.[1]?.headers);
    expect(transport.mock.calls[0]?.[1]?.body).toEqual(transport.mock.calls[1]?.[1]?.body);
    expect(String(transport.mock.calls[0]?.[1]?.body)).not.toContain("invoice");
  });
});

describe("shared rate limiter", () => {
  it("consumes one budget across independent clients and separates different operations", async () => {
    function client() {
      return { rpc: async (_name: string, args: { p_operation: string; p_principal: string }) => ({
        data: (await h.service(() => h.one("select public.consume_rate_limit($1,$2) result", [args.p_operation, args.p_principal]))).result,
        error: null,
      }) } as unknown as NonNullable<Parameters<typeof protectRateLimit>[2]>;
    }
    const a = client(), b = client();
    for (let i = 0; i < 10; i++) expect(await protectRateLimit("connection_check", owner, i % 2 ? a : b)).toBeNull();
    expect((await protectRateLimit("connection_check", owner, b))?.status).toBe(429);
    expect(await protectRateLimit("vote", owner, b)).toBeNull();
    expect(await protectRateLimit("connection_check", other, a)).toBeNull();
  });

  it("stops HTTP decisions and votes before business writes if the rate store fails", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ error: { code: "service_unavailable" } }), from: vi.fn() };
    const userDb = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: owner } } }) }, from: vi.fn() };
    mocked.admin.mockReturnValue(db);
    mocked.userClient.mockReturnValue(userDb);
    mocked.gateway.mockResolvedValue({ ok: true, keyId: owner, workspaceId: workspace, admin: db });
    const input = () => new Request("https://example.test", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const rejectedVote = await vote(input(), { params: Promise.resolve({ slug: "reliability", ref: "REQ-example" }) });
    const rejectedDecision = await decide(input());
    expect(rejectedVote.status).toBe(503);
    expect(rejectedDecision.status).toBe(503);
    expect(rejectedDecision.headers.get("retry-after")).toBe("5");
    expect(userDb.from).not.toHaveBeenCalled();
    expect(db.from).not.toHaveBeenCalled();
    expect(db.rpc.mock.calls.map(([name]) => name)).toEqual(["consume_rate_limit", "consume_rate_limit"]);
  });
});

describe("follow-up gaps", () => {
  it("prunes only rate buckets idle for more than a day", async () => {
    await h.service(() => h.one("select public.consume_rate_limit('admin', $1) r", [reviewer]));
    await h.db.query("insert into app.rate_buckets values ('admin', $1, 3, now() - interval '2 days')", [other]);
    const pruned = await h.service(() => h.one("select public.prune_rate_buckets() n"));
    expect(pruned.n).toBe(1);
    const left = await h.one("select array_agg(principal::text order by principal) p from app.rate_buckets where operation = 'admin'");
    expect(left.p).toContain(reviewer);
    expect(left.p).not.toContain(other);
    await expect(h.as(owner, () => h.one("select public.prune_rate_buckets()"))).rejects.toThrow(/permission denied/);
  });

  it("answers a vote on an expired request with 409, never success", async () => {
    const chain = (data: unknown) => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data }) }), maybeSingle: async () => ({ data }) }) }) });
    const userDb = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: owner } } }) },
      from: vi.fn((table: string) => chain(table === "workspaces" ? { id: workspace } : { id: "req-1" })),
      rpc: vi.fn().mockResolvedValue({ data: { status: "expired" }, error: null }),
    };
    mocked.userClient.mockReturnValue(userDb);
    mocked.admin.mockReturnValue({ rpc: vi.fn().mockResolvedValue({ data: { allowed: true, retry_after: 0 }, error: null }) });
    const res = await vote(new Request("https://example.test", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision: "approve", bindingHash: binding, slotRole: "approver" }),
    }), { params: Promise.resolve({ slug: "reliability", ref: "REQ-1" }) });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("EXPIRED");
    expect(userDb.rpc).toHaveBeenCalledWith("cast_vote", expect.objectContaining({ p_decision: "approve" }));
  });
});

it("authenticates the scheduled invocation and runs expiry with email disabled", async () => {
  vi.stubEnv("CG_RELIABILITY_SECRET", "synthetic-scheduler-secret");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("CG_NOTIFICATION_FROM", "");
  const tickId="41000000-0000-4000-8000-000000000099";
  const rpc = vi.fn(async (fn: string,args?:Record<string,unknown>) => ({ data: fn === "begin_reliability_tick" ? {tick_id:tickId}
    :fn === "finish_reliability_tick"?{recorded:true,tick_id:tickId,status:(args!.p_summary as {status:string}).status}:fn === "claim_workflow_steps" ? [] : 2, error: null }));
  mocked.admin.mockReturnValue({ rpc });
  const post = (authorization: string) => runJobs(new Request("https://example.test/api/internal/reliability", {
    method: "POST", headers: { authorization },
  }));
  try {
    expect((await post("Bearer wrong")).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
    const response = await post("Bearer synthetic-scheduler-secret");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ expired: 2, pruned: 2, assessmentsScheduled: 2, notifications: "disabled",
      workflows: { claimed: 0, completed: 0, rescheduled: 0, retried: 0, failed: 0, fenced: 0, unrecorded: 0 },tick:{recorded:true,tick_id:tickId,status:"succeeded"} });
    expect(rpc.mock.calls.map(([name])=>name)).toEqual(["begin_reliability_tick","expire_requests","prune_rate_buckets","schedule_security_assessments","claim_workflow_steps","finish_reliability_tick"]);
    expect(rpc.mock.calls[0]![1]).toMatchObject({p_notification_configured:false,p_registered_handlers:expect.arrayContaining(["security_assessment.assess"])});
  } finally {
    vi.unstubAllEnvs();
  }
});
