// Applies supabase/migrations/*.sql to an in-process Postgres (PGlite) with a stubbed Supabase auth schema,
// then exercises tenancy isolation, the decision → approval → outcome flow, and append-only guarantees.
// Run: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const dir = join(import.meta.dirname, "..", "supabase", "migrations");
const db = new PGlite();

const AUTH_STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text);
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users, status text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
`;

const U1 = "11111111-1111-1111-1111-111111111111"; // owner + approver of ws1
const U2 = "22222222-2222-2222-2222-222222222222"; // security_admin of ws1
const U3 = "33333333-3333-3333-3333-333333333333"; // owner of ws2 (other tenant)

async function as(user, fn, { aal2 = false, mfaAgeSeconds = 30 } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const claims = user ? { sub: user, role: "authenticated", aal: aal2 ? "aal2" : "aal1", amr: aal2 ? [{ method: "totp", timestamp: now - mfaAgeSeconds }] : [{ method: "otp", timestamp: now }] } : {};
  await db.exec(`set role ${user ? "authenticated" : "anon"}; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`); }
}
const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const rejects = async (p, re, label) => { await assert.rejects(p, re, label); console.log("  ✓", label); };
const ok = (cond, label) => { assert.ok(cond, label); console.log("  ✓", label); };

process.on("unhandledRejection", (e) => { console.error("\n✗", e.message, e.where ? `\n  at ${e.where}` : ""); process.exit(1); });
await db.exec(AUTH_STUB);
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(readFileSync(join(dir, f), "utf8"));
  console.log("applied", f);
}
await db.exec(`insert into auth.users (id) values ('${U1}'), ('${U2}'), ('${U3}');
  insert into auth.mfa_factors (user_id, status) values ('${U1}', 'verified');`);

console.log("tenancy");
const ws1 = (await as(U1, () => one("select public.create_workspace('acme', 'Acme Ltd') as id"))).id;
await as(U3, () => one("select public.create_workspace('globex', 'Globex') as id")); // second tenant
await db.exec(`insert into public.memberships (workspace_id, user_id, role) values ('${ws1}', '${U1}', 'approver'), ('${ws1}', '${U1}', 'security_admin'), ('${ws1}', '${U2}', 'security_admin');`);
ok((await as(U1, () => db.query("select * from public.workspaces"))).rows.length === 1, "member sees only own workspace");
ok((await as(U3, () => db.query(`select * from public.policies where workspace_id = '${ws1}'`))).rows.length === 0, "other tenant cannot read policies");
await rejects(as(null, () => db.query("select * from public.workspaces")), /permission denied/, "anon has no table access");
await rejects(as(null, () => db.query("select * from public.early_access_leads")), /permission denied/, "anon cannot read leads");
await rejects(db.query("insert into public.workspaces (slug, name) values ('demo', 'x')"), /check constraint/, "slug 'demo' is reserved");
await rejects(as(null, () => db.query("select public.create_workspace('anonco', 'Anon')")), /permission denied/, "anon cannot create workspaces");
await rejects(as(null, () => db.query("select * from public.member_security($1)", [ws1])), /permission denied/, "anon cannot read member security");
await as(U1, () => db.query(`insert into public.agents (workspace_id, stable_id, name, origin) values ('${ws1}', 'AGT-T1', 'Write-policy probe', 'internal')`)).then(() => console.log("  ✓ owner can write agents (split policies)"));
await rejects(as(U3, () => db.query(`insert into public.agents (workspace_id, stable_id, name, origin) values ('${ws1}', 'AGT-T2', 'x', 'internal')`)), /row-level security/, "other tenant cannot write agents");
const rules = await as(U1, () => db.query(`select r.* from public.policy_rules r join public.policies p on p.id = r.policy_id where p.workspace_id = '${ws1}' and p.status = 'active'`));
ok(rules.rows.length === 4, "starter policy v1 active with 4 rules");
await rejects(as(U1, () => db.query(`update public.policy_rules set response = 'allow' where workspace_id = '${ws1}'`)), /immutable/, "active policy rules are immutable");

console.log("decision → approval → outcome");
const binding = "a".repeat(64);
const decisionPayload = (key, extra = {}) => JSON.stringify({
  agent_label: "Invoice intake assistant", action: "invoice.export", resource: "invoices", sensitivity: "sensitive",
  destination: "partner-storage", record_count: 37, binding_hash: binding, idempotency_key: key,
  outcome: "review_required", enforcement: "enforced", checks: [], reasons: ["Sensitive export"], matched_rule_ids: [],
  required_approvals: 2, approver_roles: ["approver", "security_admin"], policy_version: 1, ...extra,
});
await rejects(as(U1, () => db.query("select public.record_decision($1, $2::jsonb)", [ws1, decisionPayload("key-00000001")])), /permission denied/, "users cannot record decisions directly");
await db.exec("set role service_role");
const d1 = (await one("select public.record_decision($1, $2::jsonb) as r", [ws1, decisionPayload("key-00000001")])).r;
const d1b = (await one("select public.record_decision($1, $2::jsonb) as r", [ws1, decisionPayload("key-00000001")])).r;
await db.exec("reset role");
ok(d1.request.status === "on_hold" && d1.request.ref.startsWith("REQ-"), "review_required is put on hold");
ok(d1b.replay === true && d1b.request.id === d1.request.id, "idempotency key replays the same request");
const reqId = d1.request.id;
ok((await one(`select count(*)::int n from public.notifications where workspace_id = '${ws1}'`)).n === 2, "one notification per approver role");

await rejects(as(U1, () => db.query("select public.cast_vote($1, 'approve', $2, 'approver')", [reqId, binding])), /multifactor/, "vote without fresh MFA is refused");
await rejects(as(U1, () => db.query("select public.cast_vote($1, 'approve', $2, 'approver')", [reqId, binding]), { aal2: true, mfaAgeSeconds: 601 }), /multifactor/, "AAL2 with a stale TOTP check is refused");
await rejects(as(U1, () => db.query("select public.cast_vote($1, 'approve', $2, 'approver')", [reqId, "b".repeat(64)]), { aal2: true }), /exact request/, "vote for a different binding is refused");
await rejects(as(U3, () => db.query("select public.cast_vote($1, 'approve', $2, 'owner')", [reqId, binding]), { aal2: true }), /do not hold/, "other tenant cannot vote");
const v1 = (await as(U1, () => one("select public.cast_vote($1, 'approve', $2, 'approver') as r", [reqId, binding]), { aal2: true })).r;
ok(v1.status === "on_hold" && v1.approvals === 1, "first approval keeps the hold (1 of 2)");
await rejects(as(U1, () => db.query("select public.cast_vote($1, 'approve', $2, 'security_admin')", [reqId, binding]), { aal2: true }), /duplicate key/, "same person cannot fill a second slot, even holding both roles");
const v2 = (await as(U2, () => one("select public.cast_vote($1, 'approve', $2, 'security_admin') as r", [reqId, binding]), { aal2: true })).r;
ok(v2.status === "approved", "second independent approval approves");

await db.exec("set role service_role");
const voided = (await one("select public.report_outcome($1, $2, $3, true, '{}'::jsonb) as r", [ws1, reqId, "c".repeat(64)])).r;
ok(voided.status === "voided", "executing a different payload voids the request");
const d2 = (await one("select public.record_decision($1, $2::jsonb) as r", [ws1, decisionPayload("key-00000002", { outcome: "allowed", required_approvals: 0, approver_roles: [] })])).r;
const out = (await one("select public.report_outcome($1, $2, $3, false, '{}'::jsonb) as r", [ws1, d2.request.id, binding])).r;
ok(out.status === "outcome_unknown", "unconfirmed outcome is recorded as unknown, never success");
const d3 = (await one("select public.record_decision($1, $2::jsonb) as r", [ws1, decisionPayload("key-00000003", { outcome: "blocked", agent_label: "Unattributed caller", resource: "customers", open_incident: true, required_approvals: 0, approver_roles: [] })])).r;
await db.exec("reset role");
const inc = await one(`select * from public.incidents where request_id = '${d3.request.id}'`);
ok(inc && inc.local_block_at && !inc.provider_revoked_at, "blocked protected request opens incident; local block ≠ provider revocation");

await db.exec("set role service_role");
const approvedRequest = (await one("select public.record_decision($1, $2::jsonb) as r", [ws1, decisionPayload("key-reviewed-outcome")])).r.request;
await db.exec("reset role");
await as(U1, () => one("select public.cast_vote($1, 'approve', $2, 'approver')", [approvedRequest.id, binding]), { aal2: true });
await as(U2, () => one("select public.cast_vote($1, 'approve', $2, 'security_admin')", [approvedRequest.id, binding]), { aal2: true });
await db.exec("set role service_role");
const confirmed = (await one("select public.report_outcome($1, $2, $3, true, $4::jsonb) as r", [
  ws1, approvedRequest.id, binding, JSON.stringify({ receipt_id: "staging-example" }),
])).r;
await db.exec("reset role");
ok(confirmed.status === "executed", "a confirmed outcome is recorded after two approvals");
const receiptTrail = await as(U1, () => db.query(
  "select source, payload from public.evidence where workspace_id = $1 and request_id = $2 order by id",
  [ws1, approvedRequest.id],
));
assert.equal(receiptTrail.rows.length, 4);
assert.deepEqual(receiptTrail.rows.slice(1, 3).map(({ payload }) => [payload.slot, payload.status]), [
  ["approver", "on_hold"], ["security_admin", "approved"],
]);
ok(receiptTrail.rows[3].payload.receipt_id === "staging-example", "request evidence links the decision, two distinct approvals, and outcome receipt");

console.log("evidence integrity");
const chain = (await db.query(`select prev_hash, content_hash from public.evidence where workspace_id = '${ws1}' order by id`)).rows;
ok(chain.length >= 5 && chain.every((r, i) => i === 0 ? r.prev_hash === null : r.prev_hash === chain[i - 1].content_hash), "evidence rows form a hash chain");
await rejects(db.query(`update public.evidence set assurance = 'verified' where workspace_id = '${ws1}'`), /append-only/, "evidence is append-only");
await rejects(db.query(`delete from public.events where workspace_id = '${ws1}'`), /append-only/, "events are append-only");
ok((await as(U3, () => db.query(`select * from public.evidence where workspace_id = '${ws1}'`))).rows.length === 0, "other tenant cannot read evidence");
const sec = await as(U1, () => db.query("select * from public.member_security($1)", [ws1]));
ok(sec.rows.find((r) => r.user_id === U1)?.mfa_enrolled === true && sec.rows.length === 2, "member security lists MFA readiness");

console.log("\nAll database checks passed.");
