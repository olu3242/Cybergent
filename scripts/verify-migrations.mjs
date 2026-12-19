// Applies supabase/migrations/*.sql to an in-process Postgres (PGlite) with a stubbed Supabase auth schema,
// then exercises tenancy isolation, the decision → approval → outcome flow, and append-only guarantees.
// Run: npm run test:db
import assert from "node:assert/strict";
import { createDb } from "./db-harness.mjs";

const U1 = "11111111-1111-1111-1111-111111111111"; // owner + approver of ws1
const U2 = "22222222-2222-2222-2222-222222222222"; // security_admin of ws1
const U3 = "33333333-3333-3333-3333-333333333333"; // owner of ws2 (other tenant)

let namedChecks = 0;
const rejects = async (p, re, label) => { await assert.rejects(p, re, label); namedChecks++; console.log("  ✓", label); };
const ok = (cond, label) => { assert.ok(cond, label); namedChecks++; console.log("  ✓", label); };

process.on("unhandledRejection", (e) => { console.error("\n✗", e.message, e.where ? `\n  at ${e.where}` : ""); process.exit(1); });
const { db, as, one } = await createDb({ log: console.log, beforeMigration: async ({ db, file }) => {
  if (file !== "20261219014000_application_table_privileges.sql") return;
  // Disposable fixture models managed-platform defaults and existing grants.
  // Verify metadata only, without exercising any structural privilege.
  const version = (await db.query("show server_version_num")).rows[0].server_version_num;
  const structural = Number(version) >= 170000 ? "TRUNCATE, TRIGGER, REFERENCES, MAINTAIN" : "TRUNCATE, TRIGGER, REFERENCES";
  await db.exec(`
    create table app.table_acl_fixture (id integer);
    alter default privileges in schema app, public grant ${structural} on tables to public, anon, authenticated;
    alter default privileges in schema app grant select on tables to authenticated;
    grant trigger on app.table_acl_fixture to public;
    grant ${structural} on public.workspaces to authenticated with grant option;
    grant references (id) on app.table_acl_fixture to anon with grant option;
  `);
} });
await db.exec("create table public.future_acl_fixture (id integer); create table app.future_acl_fixture (id integer);");
const privileges = await one(`
  with inspected(relation) as (values ('app.table_acl_fixture'::regclass), ('public.workspaces'::regclass),
    ('app.future_acl_fixture'::regclass), ('public.future_acl_fixture'::regclass)),
  callers(name) as (values ('anon'::name), ('authenticated'::name))
  select (
    select bool_and(not has_table_privilege(callers.name, relation, case
      when current_setting('server_version_num')::integer >= 170000 then 'TRUNCATE, TRIGGER, REFERENCES, MAINTAIN'
      else 'TRUNCATE, TRIGGER, REFERENCES' end)
      and not has_any_column_privilege(callers.name, relation, 'REFERENCES'))
    from inspected cross join callers
  ) as structurally_restricted,
  has_table_privilege('authenticated', 'app.future_acl_fixture', 'SELECT') as future_read,
  has_table_privilege('authenticated', 'public.workspaces', 'SELECT') as workspace_read,
  has_table_privilege('service_role', 'public.workspaces', 'TRUNCATE') as service_grant
`);
ok(privileges.structurally_restricted, "end users lack structural privileges on existing and future app and public relations");
ok(privileges.future_read && privileges.workspace_read && privileges.service_grant, "ordinary application access, scoped read defaults and service grants survive structural hardening");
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
await rejects(as(U1, () => db.query(`insert into public.agents (workspace_id, stable_id, name, origin) values ('${ws1}', 'AGT-T1', 'x', 'internal')`)), /permission denied/, "direct table writes are refused, even for owners (admin functions only)");
const rules = await as(U1, () => db.query(`select r.* from public.policy_rules r join public.policies p on p.id = r.policy_id where p.workspace_id = '${ws1}' and p.status = 'active'`));
ok(rules.rows.length === 4, "starter policy v1 active with 4 rules");
await rejects(db.query(`update public.policy_rules set response = 'allow' where workspace_id = '${ws1}'`), /immutable/, "active policy rules are immutable, even to the table owner");

console.log("discovery ingestion");
await db.exec("set role service_role");
const discoveryConnection = (await one(`insert into public.connections
  (workspace_id, name, kind, can_discover, can_verify, can_enforce)
  values ('${ws1}', 'I-WAY telemetry', 'activity_feed', true, false, false)
  returning id`)).id;
const discoveryKey = (await one(`insert into public.api_keys
  (workspace_id, name, prefix, key_hash, scopes)
  values ('${ws1}', 'Discovery', 'disc0001', 'fixture-hash', array['discovery:write'])
  returning id`)).id;
const discoveryEvent = JSON.stringify({
  idempotency_key: "discover-key-0001",
  stable_id: "GUARDIAN-1",
  name: "GUARDIAN",
  origin: "internal",
  owner: null,
  permissions: Array.from({ length: 21 }, (_, i) => `tool:${i}`),
  tools: ["load.read", "load.assign"],
  confidence: "high",
  observed_at: "2026-12-14T14:00:00Z",
  payload: { source: "fixture" },
});
const discoveryOne = (await one(
  "select public.ingest_discovery_event($1, $2, $3, $4::jsonb) as r",
  [ws1, discoveryConnection, discoveryKey, discoveryEvent],
)).r;
const discoveryReplay = (await one(
  "select public.ingest_discovery_event($1, $2, $3, $4::jsonb) as r",
  [ws1, discoveryConnection, discoveryKey, discoveryEvent],
)).r;
await db.exec("reset role");
ok(discoveryOne.replay === false && discoveryOne.findings >= 2, "authenticated discovery creates agent and security findings");
ok(discoveryReplay.replay === true && discoveryReplay.agent === "GUARDIAN-1", "duplicate discovery ingestion is replayed");
ok((await one(`select count(*)::int n from public.discovery_events where workspace_id = '${ws1}' and stable_id = 'GUARDIAN-1'`)).n === 1, "discovery events are deduplicated");
ok((await one(`select count(*)::int n from public.security_findings where workspace_id = '${ws1}' and stable_id = 'GUARDIAN-1'`)).n >= 2, "unmanaged and excessive-permission findings are recorded");

console.log("security passport");
const passportOrg = (await as(U1, () => one(
  "select public.save_organization($1, null, 'Illustrative Holdings', 'illustrative.example', 'OV-0', 'under_review', null) as r",
  [ws1],
))).r;
const passportEvidence = (await as(U1, () => one(
  "select public.add_organization_evidence($1, $2, 'business_registration', 'Controlled fixture', 'REG-1042', 'reported', '2027-12-14T00:00:00Z', '{}'::jsonb) as r",
  [ws1, passportOrg.id],
))).r;
ok(passportOrg.assurance === "OV-0" && passportOrg.status === "under_review", "unreviewed organization remains OV-0");
ok(passportEvidence.assurance === "reported", "submitted organization evidence cannot assert verification");
await rejects(as(U1, () => one("select public.review_organization_evidence($1,$2,true)", [ws1,passportEvidence.id])), /independent reviewer/, "organization evidence cannot be self-approved");
await as(U2, () => one("select public.review_organization_evidence($1,$2,true)", [ws1,passportEvidence.id]));
ok((await one("select assurance from organization_evidence where id=$1", [passportEvidence.id])).assurance === "verified", "a distinct authorized reviewer can verify organizational evidence");

console.log("external handshake");
const issuer = (await as(U1, () => one("select public.admin_save_trusted_issuer($1,null,$2::jsonb) as r", [ws1,JSON.stringify({
  name: "Controlled issuer", issuer: "https://issuer.illustrative.invalid", audience: "cybergents-controlled",
  jwks_uri: "https://issuer.illustrative.invalid/.well-known/jwks.json", allowed_actions: ["load.assign"], allowed_resources: ["loads"], require_dpop: true,
})]))).r.id;
const handshakePayload = JSON.stringify({
  principal: "Illustrative operator",
  represented_principal: "Illustrative principal",
  actions: ["load.assign"],
  resources: ["loads"],
});
await db.exec("set role service_role");
const handshakeOne = (await one(
  "select public.record_external_handshake($1, $2, 'sub-1042', 'cybergents-controlled', 'jti-1042', $3, clock_timestamp()+interval '10 minutes', 'EXT-GUARDIAN-1', 'Controlled external agent', $4::jsonb, '{\"issuer_revision\":1,\"proof_jti\":\"proof-1042\",\"proof_jkt\":\"controlled-proof-key\"}'::jsonb) as r",
  [ws1, issuer, "b".repeat(64), handshakePayload],
)).r;
await rejects(one(
  "select public.record_external_handshake($1, $2, 'sub-1042', 'cybergents-controlled', 'jti-1042', $3, clock_timestamp()+interval '10 minutes', 'EXT-GUARDIAN-1', 'Controlled external agent', $4::jsonb, '{\"issuer_revision\":1,\"proof_jti\":\"proof-1042\",\"proof_jkt\":\"controlled-proof-key\"}'::jsonb) as r",
  [ws1, issuer, "b".repeat(64), handshakePayload],
), /duplicate key/, "replayed external credential and proof rejected atomically");
await db.exec("reset role");
ok(handshakeOne.replay === false && handshakeOne.identity === "verified" && handshakeOne.delegation_recorded === true, "verified external identity can carry explicit delegation");
ok((await one("select count(*)::int n from public.external_handshakes where workspace_id=$1 and jti='jti-1042'",[ws1])).n === 1, "replay creates no duplicate identity or authority records");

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

console.log(JSON.stringify({ namedDatabaseChecks: namedChecks, backend: process.env.CG_TEST_DATABASE_URL ? "PostgreSQL" : "PGlite" }));
