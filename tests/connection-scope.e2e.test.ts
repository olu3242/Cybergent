// Real key hashing, protected routes, rate limits and PostgreSQL-compatible
// functions. Only Supabase network transport is replaced; synthetic records only.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { generateApiKey, hmacHex } from "@/lib/keys";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";
const state = vi.hoisted(() => { process.env.CG_HASH_PEPPER = "connection-bound-synthetic-pepper"; return { client: null as any }; }); // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => state.client }));
import { POST as discovery } from "@/app/api/v1/discovery/events/route";
import { POST as decisions } from "@/app/api/v1/decisions/route";
import { POST as resume } from "@/app/api/v1/requests/[ref]/resume/route";
import { POST as outcome } from "@/app/api/v1/requests/[ref]/outcome/route";
import { POST as check } from "@/app/api/v1/connections/[id]/check/route";

const OWNER = "78000000-0000-4000-8000-000000000001", OTHER = "78000000-0000-4000-8000-000000000002";
let h: Awaited<ReturnType<typeof createDb>>, ws: string, otherWs: string, a: string, b: string, otherConnection: string, key: string, keyId: string, externalRequest: { id: string; ref: string };
const scopes = "{decisions:write,outcomes:write,discovery:write,handshake:write}";
const user = async (fn: string, args: unknown[], userId = OWNER) => (await h.as(userId, () => h.one(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;
const request = (body: unknown, headers: Record<string, string> = {}, apiKey = key) => new Request("https://local.invalid/api", { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "cg-contract":"3","content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const proposal = (connection: string) => ({ connectionId: connection, agent: { id: "BOUND-AGENT" }, action: "load.assign", resource: "loads", sensitivity: "protected", credential: { fingerprint: "bound-synthetic-fingerprint" } });
const observation = (date = new Date().toISOString()) => ({ stableId: "BOUND-AGENT", name: "Synthetic bound agent", origin: "internal", owner: "Synthetic operations", permissions: ["load.assign"], tools: ["load.assign"], confidence: "high", observedAt: date });
async function sqlRpc(fn: string, args: Record<string, unknown> = {}) {
  if (!/^[a-z_]+$/.test(fn) || Object.keys(args).some((n) => !/^p_[a-z_]+$/.test(n))) throw new Error("Invalid controlled SQL identifier");
  const expression = `public.${fn}(${Object.keys(args).map((name, i) => `${name}=>$${i + 1}`).join(",")})`;
  const values = Object.values(args).map((v) => v && typeof v === "object" ? JSON.stringify(v) : v);
  try { return { data: await h.service(async () => fn === "claim_workflow_steps" ? (await h.db.query(`select * from ${expression}`, values)).rows : (await h.one(`select ${expression} r`, values)).r), error: null }; }
  catch (error) { return { data: null, error: { code: (error as { code: string }).code, message: (error as Error).message } }; }
}
async function drain() { for (let n = 0; n < 8; n++) { const result = await runWorkflowSteps({ rpc: sqlRpc }, WORKFLOWS, { limit: 100 }); expect(result.failed + result.retried + result.unrecorded).toBe(0); if (!result.claimed) break; } }
beforeAll(async () => {
  h = await createDb(); await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${OTHER}')`);
  ws = await user("create_workspace", ["bound-key-test", "Synthetic bound keys"]); otherWs = await user("create_workspace", ["bound-key-other", "Other tenant"], OTHER);
  const connection = (workspace: string, name: string, userId = OWNER) => user("admin_save_connection", [workspace, null, JSON.stringify({ name, kind: "api_gateway", can_discover: true, can_verify: true, can_enforce: true })], userId);
  a = (await connection(ws, "Source A")).id; b = (await connection(ws, "Source B")).id; otherConnection = (await connection(otherWs, "Other tenant source", OTHER)).id;
  const g = generateApiKey(); key = g.key;
  keyId = (await user("admin_issue_api_key", [ws, "Bound source A", g.prefix, await hmacHex("connection-bound-synthetic-pepper", g.key), scopes, null, a])).id;
  state.client = { rpc: sqlRpc, from: (table: string) => {
    if (!["action_requests", "connections", "trusted_identity_issuers"].includes(table)) throw new Error("Unexpected controlled table");
    const filters: [string, unknown][] = [];
    const q = { select: () => q, eq: (name: string, value: unknown) => { if (!["id", "workspace_id", "resume_gateway_id", "ref"].includes(name)) throw new Error("Invalid filter"); filters.push([name, value]); return q; }, maybeSingle: async () => ({ data: await h.service(() => h.one(`select * from public.${table} where ${filters.map(([name], i) => `${name}=$${i + 1}`).join(" and ")}`, filters.map(([, value]) => value))), error: null }) };
    return q;
  } };
  const payload = JSON.stringify({ connection_id: b, agent_label: "Synthetic other connector", action: "load.assign", resource: "loads", sensitivity: "protected", binding_hash: "a".repeat(64), idempotency_key: "other-connector-request", outcome: "allowed", enforcement: "enforced", checks: [], reasons: [], matched_rule_ids: [], required_approvals: 0, approver_roles: [], policy_version: 1 });
  externalRequest = (await h.service(() => h.one("select public.record_decision($1,$2::jsonb) r", [ws, payload]))).r.request;
}, 60000);
afterAll(async () => { await h?.db.close(); });

describe("W08/W09 immutable connection-bound gateway authority", () => {
  it("retains the configured deadline on rotation and preserves undated compatibility keys", async () => {
    const first = generateApiKey(), replacement = generateApiKey();
    const { id: expiryConnection } = await user("admin_save_connection", [ws, null, JSON.stringify({ name: "Expiry fixture", kind: "api_gateway", can_enforce: true })]);
    const deadline = new Date(Date.now() + 3_600_000).toISOString();
    const issue = (prefix: string, hash: string, rotate: string | null, expiry: string | null) =>
      user("admin_issue_api_key", [ws, "Bounded synthetic key", prefix, hash, scopes, rotate, expiryConnection, false, expiry]);
    const digest = await hmacHex("connection-bound-synthetic-pepper", first.key);
    await expect(issue(first.prefix, digest, null, "2001-01-01T00:00:00Z")).rejects.toThrow(/expiration/);
    await expect(issue(first.prefix, digest, null, "infinity")).rejects.toThrow(/expiration/);
    const issued = await issue(first.prefix, digest, null, deadline);
    expect(Date.parse(issued.expires_at)).toBe(Date.parse(deadline));
    const secondDigest = await hmacHex("connection-bound-synthetic-pepper", replacement.key);
    await expect(issue(replacement.prefix, secondDigest, issued.id, new Date(Date.parse(deadline) + 60_000).toISOString()))
      .rejects.toThrow(/retain the original expiration/);
    expect((await check(request({}, {}, first.key), { params: Promise.resolve({ id: expiryConnection }) })).status).toBe(200);
    const rotated = await user("admin_issue_api_key", [ws, null, replacement.prefix, secondDigest, null, issued.id]);
    expect(Date.parse(rotated.expires_at)).toBe(Date.parse(deadline));
    expect((await check(request({}, {}, first.key), { params: Promise.resolve({ id: expiryConnection }) })).status).toBe(401);
    expect((await check(request({}, {}, replacement.key), { params: Promise.resolve({ id: expiryConnection }) })).status).toBe(200);
    expect((await h.one("select expires_at from public.api_keys where id=$1", [keyId])).expires_at).toBeNull();
  });

  it("refuses expired keys at lookup and inside gateway writes after a formerly valid lookup", async () => {
    const expiring = generateApiKey();
    const issued = await user("admin_issue_api_key", [
      ws, "Synthetic cutoff", expiring.prefix, await hmacHex("connection-bound-synthetic-pepper", expiring.key),
      scopes, null, b, false, new Date(Date.now() + 3_600_000).toISOString(),
    ]);
    const lookup = await h.service(() => h.one("select public.gateway_key($1) as key", [expiring.prefix]));
    expect(lookup.key.id).toBe(issued.id);
    const requestBefore = await h.one("select status from public.action_requests where id=$1", [externalRequest.id]);
    // Move only this fixture's deadline past the database clock between lookup and write.
    await h.db.query("update public.api_keys set expires_at=clock_timestamp()-interval '1 second' where id=$1", [issued.id]);
    expect((await check(request({}, {}, expiring.key), { params: Promise.resolve({ id: b }) })).status).toBe(401);
    await expect(h.service(() => h.one("select public.gateway_check_connection($1,$2,$3)", [ws,b,issued.id])))
      .rejects.toThrow(/not authorized/);
    await expect(h.service(() => h.one("select public.record_gateway_decision($1,$2,jsonb_build_object('connection_id',$3::uuid))", [ws,issued.id,b])))
      .rejects.toThrow(/not authorized/);
    await expect(h.service(() => h.one("select public.ingest_external_lifecycle_event($1,$2,$3,'{}')", [ws,b,issued.id])))
      .rejects.toThrow(/connection-bound lifecycle source/);
    await expect(h.service(() => h.one("select public.record_external_handshake($1,null,'s','a','j','f',now(),'a',null,null,jsonb_build_object('source_connection_id',$2::uuid),$3)", [ws,b,issued.id])))
      .rejects.toThrow(/not authorized/);
    for (const attempt of [null, externalRequest.id]) {
      await expect(h.service(() => h.one("select public.report_authenticated_gateway_outcome($1,$2,$3,true,'{}',$4,$5)",
        [ws,externalRequest.id,"a".repeat(64),issued.id,attempt]))).rejects.toThrow(/not authorized/);
    }
    expect(await h.one("select status from public.action_requests where id=$1", [externalRequest.id])).toEqual(requestBefore);
    const replacement = generateApiKey();
    await expect(user("admin_issue_api_key", [ws,null,replacement.prefix,await hmacHex("connection-bound-synthetic-pepper",replacement.key),null,issued.id]))
      .rejects.toThrow(/expiration/);
  });
  it("requires a valid tenant binding and keeps broad compatibility explicit", async () => {
    const g = generateApiKey(), hash = await hmacHex("connection-bound-synthetic-pepper", g.key);
    await expect(user("admin_issue_api_key", [ws, "Missing binding", g.prefix, hash, scopes, null, null, false])).rejects.toThrow(/select an active connector/);
    await expect(user("admin_issue_api_key", [ws, "Other tenant binding", g.prefix, hash, scopes, null, otherConnection, false])).rejects.toThrow(/tenant connection/);
    await expect(h.db.query("update public.api_keys set connection_id=$1 where id=$2", [b, keyId])).rejects.toThrow(/immutable/);
    const broad = await user("admin_issue_api_key", [ws, "Explicit legacy compatibility", g.prefix, hash, scopes, null]);
    expect(broad.connection_id).toBeNull(); expect(broad.broad_compatibility).toBe(true);
  });
  it("refuses wrong-connection discovery, decisions, resume, readiness and outcome routes before side effects", async () => {
    expect((await discovery(request(observation(), { "cg-connection-id": b, "idempotency-key": "wrong-source-event" }))).status).toBe(403);
    expect((await decisions(request(proposal(b), { "idempotency-key": "wrong-decision-connection" }))).status).toBe(403);
    expect((await resume(request(proposal(b)), { params: Promise.resolve({ ref: externalRequest.ref }) })).status).toBe(403);
    expect((await check(request({}), { params: Promise.resolve({ id: b }) })).status).toBe(403);
    expect((await outcome(request({ bindingHash: "a".repeat(64), confirmed: true, receipt: { receipt_id: "forged-other-source-receipt" } }), { params: Promise.resolve({ ref: externalRequest.ref }) })).status).toBe(403);
    expect((await h.one("select status from public.action_requests where id=$1", [externalRequest.id])).status).toBe("decided");
    expect((await h.one("select count(*)::int n from public.discovery_events where connection_id=$1", [b])).n).toBe(0);
    expect((await h.one("select verified_at from public.connections where id=$1", [b])).verified_at).toBeNull();
  });
  it("rechecks connection scope in recording, discovery, claim and readiness database functions", async () => {
    await h.service(async () => {
      await expect(h.one("select public.record_gateway_decision($1,$2,$3::jsonb)", [ws, keyId, JSON.stringify({ connection_id: b })])).rejects.toThrow(/not authorized for this connection/);
      await expect(h.one("select public.ingest_discovery_event($1,$2,$3,'{}'::jsonb)", [ws, b, keyId])).rejects.toThrow(/not authorized for this connection/);
      await expect(h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,null,null)", [ws, externalRequest.ref, keyId, b, "a".repeat(64), "synthetic-fingerprint"])).rejects.toThrow(/not authorized for this connection/);
      await expect(h.one("select public.gateway_check_connection($1,$2,$3)", [ws, b, keyId])).rejects.toThrow(/not authorized for this connection/);
    });
    expect((await check(request({}), { params: Promise.resolve({ id: a }) })).status).toBe(200);
  });
  it("does not confuse fresh attempted decisions or another source's telemetry with fresh bound-source discovery", async () => {
    const agent = (await user("admin_save_agent", [ws, null, JSON.stringify({ stable_id: "BOUND-AGENT", name: "Synthetic source-bound agent", owner: "Synthetic operations", connection_id: a, runtime_binding: "synthetic-runtime/v1" })])).id;
    await user("admin_add_credential", [ws, agent, JSON.stringify({ kind: "workload_jwt", fingerprint: "bound-synthetic-fingerprint", scope: ["load.assign"], expires_at: new Date(Date.now() + 3600000).toISOString() })]);
    await user("admin_create_delegation", [ws, agent, JSON.stringify({ principal: "Synthetic operator", actions: ["load.assign"], resources: ["loads"], expires_at: new Date(Date.now() + 3600000).toISOString() })]);
    const stale = new Date(Date.now() - 2 * 86400000).toISOString();
    expect((await discovery(request(observation(stale), { "cg-connection-id": a, "idempotency-key": "bound-stale-telemetry" }))).status).toBe(201);
    const claim = JSON.stringify({ agent_id: agent, connection_id: a, agent_label: "Synthetic activity", action: "load.assign", resource: "loads", sensitivity: "protected", binding_hash: "b".repeat(64), idempotency_key: "activity-does-not-prove-discovery", outcome: "allowed", enforcement: "enforced", checks: [], reasons: [], matched_rule_ids: [], required_approvals: 0, approver_roles: [], policy_version: 1 });
    await h.service(() => h.one("select public.record_decision($1,$2::jsonb)", [ws, claim]));
    const broadKey = (await h.one("select id from public.api_keys where name='Explicit legacy compatibility' and workspace_id=$1", [ws])).id;
    const otherSource = observation();
    await h.service(() => h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)", [ws, b, broadKey, JSON.stringify({ idempotency_key: "other-source-fresh-event", stable_id: otherSource.stableId, name: otherSource.name, origin: otherSource.origin, owner: otherSource.owner, permissions: otherSource.permissions, tools: otherSource.tools, confidence: otherSource.confidence, observed_at: otherSource.observedAt })]));
    await user("request_security_assessment", [ws, agent]); await drain();
    const assessment = await h.one("select classification,evidence from public.security_assessments where agent_id=$1 order by assessed_at desc limit 1", [agent]);
    expect(assessment.classification).toBe("insufficient_evidence"); expect(Date.parse(assessment.evidence.last_authenticated_telemetry_at)).toBe(Date.parse(stale));
    expect(Date.parse(assessment.evidence.last_activity_at)).toBeGreaterThan(Date.parse(stale));
    expect((await discovery(request(observation(), { "cg-connection-id": a, "idempotency-key": "bound-fresh-telemetry" }))).status).toBe(201);
    await drain();
    expect((await h.one("select posture_classification from public.agents where id=$1", [agent])).posture_classification).toBe("low_observed_risk");
  });
  it("processes a genuinely newer permission observation even when later general activity exists", async () => {
    const agent = await h.one("select id from public.agents where workspace_id=$1 and stable_id='BOUND-AGENT'", [ws]);
    const captured = new Date(Date.now() + 1000).toISOString();
    // Synthetic clock skew: general activity is newer than the telemetry capture,
    // while this observation is newer than every prior authenticated observation.
    await h.db.query("update public.agents set last_observed_at=$1::timestamptz where id=$2", [new Date(Date.now() + 2000).toISOString(), agent.id]);
    const permissions = Array.from({ length: 21 }, (_, n) => `synthetic.permission${n}`);
    const response = await discovery(request({ ...observation(captured), permissions }, { "cg-connection-id": a, "idempotency-key": "material-permissions-after-activity" }));
    expect(response.status, await response.clone().text()).toBe(201); expect((await response.json()).stale).not.toBe(true);
    expect((await h.one("select cardinality(observed_permissions) n from public.agents where id=$1", [agent.id])).n).toBe(21);
    expect((await h.one("select severity from public.security_findings where agent_id=$1 and kind='excessive_permissions'", [agent.id])).severity).toBe("high");
    await drain(); expect((await h.one("select posture_classification from public.agents where id=$1", [agent.id])).posture_classification).toBe("high_risk");
  });
  it("retains immutable scope across rotation and revokes the prior credential atomically", async () => {
    const g = generateApiKey(), hash = await hmacHex("connection-bound-synthetic-pepper", g.key);
    await expect(user("admin_issue_api_key", [ws, null, g.prefix, hash, null, keyId, b])).rejects.toThrow(/rotation cannot change/);
    const rotated = await user("admin_issue_api_key", [ws, null, g.prefix, hash, null, keyId, null]); expect(rotated.connection_id).toBe(a);
    expect((await check(request({}), { params: Promise.resolve({ id: a }) })).status).toBe(401);
    expect((await check(request({}, {}, g.key), { params: Promise.resolve({ id: a }) })).status).toBe(200);
    expect((await check(request({}, {}, g.key), { params: Promise.resolve({ id: b }) })).status).toBe(403);
  });
});
