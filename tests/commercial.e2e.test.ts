import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";

const OWNER = "75000000-0000-4000-8000-000000000001", MEMBER = "75000000-0000-4000-8000-000000000002", OTHER = "75000000-0000-4000-8000-000000000003", MSP = "75000000-0000-4000-8000-000000000004";
let h: Awaited<ReturnType<typeof createDb>>, ws: string, otherWs: string, connection: string;
const rpc = async (user: string, fn: string, args: unknown[], mfa = false) => (await h.as(user, () => h.one(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args.map((value) => Array.isArray(value) ? `{${value.join(",")}}` : value)), { aal2: mfa })).r;
const report = () => rpc(OWNER, "customer_service_report", [ws]);
const addConnection = (name: string, enforce = false) => rpc(OWNER, "admin_save_connection", [ws, null, JSON.stringify({ name, kind: "api_gateway", can_discover: true, can_enforce: enforce })]);
const billing = (event: string, type: string, plan = "standard", subscription = "synthetic-provider-subscription", digest = "b".repeat(64)) => h.service(() => h.one("select public.apply_billing_event($1,$2,$3,$4,$5,$6,$7) r", [ws, event, type, plan, subscription, new Date(Date.now() + 86400000).toISOString(), digest]));
beforeAll(async () => {
  h = await createDb(); await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${MEMBER}'),('${OTHER}'),('${MSP}')`);
  ws = await rpc(OWNER, "create_workspace", ["commercial-test", "Synthetic commercial test"]);
  otherWs = await rpc(OTHER, "create_workspace", ["commercial-other", "Other synthetic tenant"]);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')", [ws, MEMBER]);
  connection = (await addConnection("Synthetic protected connector", true)).id;
}, 60000);
afterAll(async () => { await h?.db.close(); });

describe("W08 service entitlements, installation and safe transitions (local fixtures)", () => {
  it("enforces tenant isolation and permits no direct customer subscription changes", async () => {
    expect((await report()).effective_status).toBe("trial");
    await expect(rpc(OTHER, "customer_service_report", [ws])).rejects.toThrow(/requires one/);
    await expect(h.as(OWNER, () => h.one("update public.tenant_subscriptions set plan_id='managed' where workspace_id=$1", [ws]))).rejects.toThrow(/permission denied/);
    await expect(rpc(MEMBER, "admin_service_transition", [ws, "request_plan", "standard"])).rejects.toThrow(/requires one/);
    expect((await h.as(OTHER, () => h.db.query("select * from public.tenant_subscriptions where workspace_id=$1", [ws]))).rows).toHaveLength(0);
  });

  it("bounds new installations server-side without converting mandatory enforcement to monitor-only", async () => {
    await h.db.query("update public.service_plans set integration_limit=1 where id='trial'");
    await expect(addConnection("Over quota")).rejects.toThrow(/installation unavailable/);
    await expect(rpc(OWNER, "admin_save_connection", [ws, connection, JSON.stringify({ name: "Downgraded mandatory connector", kind: "api_gateway", can_enforce: false })])).rejects.toThrow(/cannot become monitor-only/);
    expect((await h.one("select can_enforce,status from public.connections where id=$1", [connection])).can_enforce).toBe(true);
    await h.db.query("update public.service_plans set integration_limit=10 where id='trial'");
  });

  it("meters decisions and protected actions once, including denied requests", async () => {
    const p = JSON.stringify({ agent_label: "Synthetic customer agent", connection_id: connection, action: "load.assign", resource: "loads", sensitivity: "protected", binding_hash: "a".repeat(64), idempotency_key: "commercial-denied-request", outcome: "blocked", enforcement: "enforced", checks: [], reasons: ["Controlled negative test"], matched_rule_ids: [], required_approvals: 0, approver_roles: [], policy_version: 1 });
    await h.service(async () => { await h.one("select public.record_decision($1,$2::jsonb)", [ws, p]); await h.one("select public.record_decision($1,$2::jsonb)", [ws, p]); });
    const usage = (await report()).usage;
    expect(usage.decision).toBe(1); expect(usage.protected_action).toBe(1); expect(usage.integration).toBe(1);
  });

  it("treats trial expiry as a service transition while preserving protection and export", async () => {
    await h.db.query("update public.tenant_subscriptions set trial_expires_at=clock_timestamp()-interval '1 second' where workspace_id=$1", [ws]);
    const r = await report(); expect(r.effective_status).toBe("transition"); expect(r.mandatory_protection).toBe(true); expect(r.can_install).toBe(false);
    await expect(addConnection("Expired trial connector")).rejects.toThrow(/installation unavailable/);
    expect((await h.one("select status,can_enforce from public.connections where id=$1", [connection]))).toMatchObject({ status: "active", can_enforce: true });
    expect((await h.one("select app.has_entitlement($1,'data_export') allowed", [ws])).allowed).toBe(true);
  });

  it("requires current owner authorization before a signed-provider fixture can activate paid entitlements", async () => {
    await expect(billing("unauthorized-billing", "activated")).rejects.toThrow(/owner authorization/);
    await rpc(OWNER, "admin_service_transition", [ws, "request_plan", "standard"]);
    expect((await report()).subscription.plan_id).toBe("trial");
    const activation = await billing("authorized-billing", "activated"); expect(activation.r.replay).toBe(false);
    expect((await report()).subscription.plan_id).toBe("standard");
    expect((await billing("authorized-billing", "activated")).r.replay).toBe(true);
    await expect(billing("authorized-billing", "activated", "standard", "synthetic-provider-subscription", "c".repeat(64))).rejects.toThrow(/conflicting billing/);
    expect((await h.db.query("select * from public.memberships where workspace_id=$1 and user_id=$2", [ws, MSP])).rows).toHaveLength(0);
  });

  it("grants managed service reviewers explicit tenant-limited roles and requires fresh MFA", async () => {
    await expect(rpc(OWNER, "admin_managed_access", [ws, MSP, ["auditor"], false], true)).rejects.toThrow(/entitlement/);
    await rpc(OWNER, "admin_service_transition", [ws, "request_plan", "managed"]); await billing("managed-activation", "activated", "managed");
    await expect(rpc(OWNER, "admin_managed_access", [ws, MSP, ["auditor"], false])).rejects.toThrow(/multifactor/);
    await expect(rpc(OWNER, "admin_managed_access", [ws, MSP, ["owner"], false], true)).rejects.toThrow(/limited/);
    await rpc(OWNER, "admin_managed_access", [ws, MSP, ["auditor"], false], true);
    expect((await h.as(MSP, () => h.db.query("select * from public.workspaces"))).rows.map((r) => (r as { id: string }).id)).toEqual([ws]);
    await expect(rpc(MSP, "customer_service_report", [otherWs])).rejects.toThrow(/requires one/);
    await rpc(OWNER, "admin_managed_access", [ws, MSP, ["auditor"], true], true);
    expect((await h.as(MSP, () => h.db.query("select * from public.workspaces"))).rows).toHaveLength(0);
  });

  it("provides durable support and safe rollback without deleting evidence or making a connector advisory", async () => {
    const support = await rpc(MEMBER, "admin_support_case", [ws, "installation", "Synthetic connector diagnostics review"]); expect(support.status).toBe("open");
    await expect(rpc(OTHER, "admin_support_case", [ws, "installation", "Cross-tenant attempt"])).rejects.toThrow(/requires one/);
    await rpc(OWNER, "admin_installation_action", [ws, connection, "rollback", null]);
    expect(await h.one("select status,can_enforce,disconnected_at from public.connections where id=$1", [connection])).toMatchObject({ status: "disabled", can_enforce: true });
    await rpc(OWNER, "admin_installation_action", [ws, connection, "reconnect", null]);
    expect(await h.one("select status,verified_at,disconnected_at from public.connections where id=$1", [connection])).toMatchObject({ status: "active", verified_at: null, disconnected_at: null });
  });

  it("preserves protection through payment failure and requires fresh MFA for offboarding", async () => {
    await billing("payment-failure", "payment_failed", "managed");
    expect((await report()).mandatory_protection).toBe(true); expect((await report()).effective_status).toBe("transition");
    expect((await h.one("select can_enforce,status from public.connections where id=$1", [connection]))).toMatchObject({ can_enforce: true, status: "active" });
    await expect(rpc(OWNER, "admin_service_transition", [ws, "offboard", null])).rejects.toThrow(/multifactor/);
    const before = (await h.one("select count(*)::int n from public.evidence where workspace_id=$1", [ws])).n;
    await rpc(OWNER, "admin_service_transition", [ws, "offboard", null], true);
    expect((await h.one("select can_enforce,status from public.connections where id=$1", [connection]))).toMatchObject({ can_enforce: true, status: "disabled" });
    expect((await h.one("select count(*)::int n from public.evidence where workspace_id=$1", [ws])).n).toBeGreaterThanOrEqual(before);
    await expect(billing("renew-offboarded", "renewed", "managed")).rejects.toThrow(/owner authorization/);
  });
});
