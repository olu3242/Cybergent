// End-to-end: the invoice-export workflow (REQ-104 analogue) on real migrations in PGlite.
// Console → admin_* functions; gateway → gateway_key/gateway_context → assembleDecision → decide → record_decision;
// reviewers → cast_vote (fresh MFA from JWT); gateway → report_outcome; auditor → evidence. Synthetic data only.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { resumeHeldAction } from "@/lib/gateway/resume-client";
import { POST as resumePost } from "@/app/api/v1/requests/[ref]/resume/route";
import { POST as admitPost } from "@/app/api/v1/requests/[ref]/admit/route";
import { POST as outcomePost } from "@/app/api/v1/requests/[ref]/outcome/route";

const gatewayMock = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/gateway", () => ({ authenticateGateway: gatewayMock }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: async () => null }));
import { createDb } from "../scripts/db-harness.mjs";
import { bindingHash, decide, type Decision } from "@/lib/engine";
import { assembleDecision, DecisionBody, decisionPayload, type GatewayContext } from "@/lib/gateway/assemble";
import { generateApiKey, hmacHex, parseApiKey, sameDigest } from "@/lib/keys";
import { INVOICE_EXPORT_SCENARIO } from "@/lib/admin/schemas";
import {createGovernedFixture} from "./governance-fixture";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";

const PEPPER = "test-pepper-not-a-secret";
const OWNER = "10000000-0000-4000-8000-000000000001";      // owner + approver + security_admin (holds both reviewer roles)
const SECADMIN = "10000000-0000-4000-8000-000000000002";   // security_admin
const APPROVER = "10000000-0000-4000-8000-000000000003";   // approver only
const INTEG = "10000000-0000-4000-8000-000000000004";      // integration_admin only
const OTHER = "10000000-0000-4000-8000-000000000005";      // owner of another workspace
const inDays = (d: number, from = Date.now()) => new Date(from + d * 86_400_000).toISOString();

let h: Awaited<ReturnType<typeof createDb>>;
let ws: string, ws2: string, conn: string, monitorConn: string, agentId: string, key: string, keyId: string;
let assignmentParams:Record<string,unknown>={};
const FINGERPRINT = "sha256:" + "ab".repeat(32);

const q = <T = any>(user: string, sql: string, params: unknown[] = [], aal2 = false) => h.as(user, () => h.one<T>(sql, params), { aal2 }); // eslint-disable-line @typescript-eslint/no-explicit-any
const rpc = async (user: string, fn: string, args: unknown[], aal2 = false) => {
  const ph = args.map((_, i) => `$${i + 1}`).join(", ");
  const result = (await q(user, `select public.${fn}(${ph}) as r`, args, aal2)).r;
  return result;
};

/** What POST /api/v1/decisions does, minus HTTP. */
type GatewayResult = { status: number; code?: string; decision?: undefined; request?: undefined; proceed?: undefined } | { status: number; code?: undefined; decision: Decision; request: any; proceed: boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function gatewayDecide(apiKey: string, body: Record<string, unknown>, idem: string, now = new Date()): Promise<GatewayResult> {
  const parsed = parseApiKey(`Bearer ${apiKey}`);
  if (!parsed) return { status: 401 };
  const k = (await h.service(() => h.one("select public.gateway_key($1) as k", [parsed.prefix]))).k;
  if (!k || !sameDigest(await hmacHex(PEPPER, apiKey), k.key_hash)) return { status: 401 };
  const b = DecisionBody.parse(body);
  // Exercise the real durable assessment workflow after fixture evidence changes.
  // Fresh telemetry is ingested once during setup; reassessment never fabricates visibility.
  await h.service(() => runWorkflowSteps({ rpc: async (fn, args = {}) => {
    const vals = Object.values(args), names = Object.keys(args);
    try { return { data: fn === "claim_workflow_steps"
      ? (await h.db.query(`select * from public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(",")})`, vals)).rows
      : (await h.one(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(",")}) as r`, vals)).r, error: null }; }
    catch (e) { throw e; }
  } }, WORKFLOWS, { limit: 50 }));
  const ctx = (await h.service(() => h.one("select public.gateway_context($1, $2, $3, $4) as c", [k.workspace_id, b.connectionId, b.agent.id ?? "", b.credential?.fingerprint ?? ""]))).c as GatewayContext;
  const a = assembleDecision(ctx, b, new Date(Math.max(now.getTime(), Date.now())));
  if (!a.ok) return { status: a.status, code: a.code };
  if (ctx.agent && ctx.agent.posture_assessed_revision !== ctx.agent.security_revision) {
    throw new Error(JSON.stringify((await h.db.query("select step_key,last_error,output,status from public.workflow_steps where workspace_id=$1", [ws])).rows));
  }
  const d = decide(a.input);
  const hash = await bindingHash(a.input.agent.id, a.input.proposal);
  const payload = JSON.stringify(decisionPayload(a, d, b, hash, idem));
  const r = (await h.service(() => b.autoResume
    ? h.one("select public.record_gateway_decision($1, $2, $3::jsonb) as r", [k.workspace_id, k.id, payload])
    : h.one("select public.record_decision($1, $2::jsonb) as r", [k.workspace_id, payload]))).r;
  return { status: r.replay ? 200 : 201, decision: d, request: r.request, proceed: r.request.outcome === "allowed" && r.request.enforcement === "enforced" };
}
const exportBody = (extra: Record<string, unknown> = {}) => ({
  agent: { id: "AGT-INV-01" }, credential: { fingerprint: FINGERPRINT }, connectionId: conn, ...INVOICE_EXPORT_SCENARIO,params:assignmentParams, ...extra,
});

beforeAll(async () => {
  h = await createDb();
  await h.db.exec(`insert into auth.users (id) values ('${OWNER}'), ('${SECADMIN}'), ('${APPROVER}'), ('${INTEG}'), ('${OTHER}')`);
  ws = await rpc(OWNER, "create_workspace", ["acme-e2e", "Acme E2E"]);
  ws2 = await rpc(OTHER, "create_workspace", ["globex-e2e", "Globex"]);
  for (const action of ["invoice.read","invoice.export"]) await rpc(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action,resource:"invoices",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic invoice records in this test suite contain no real personal data; the fixture owner explicitly reviews this basis.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})],true);
  await h.db.exec(`insert into public.memberships (workspace_id, user_id, role) values
    ('${ws}', '${OWNER}', 'approver'), ('${ws}', '${OWNER}', 'security_admin'), ('${ws}', '${SECADMIN}', 'security_admin'),
    ('${ws}', '${APPROVER}', 'approver'), ('${ws}', '${INTEG}', 'integration_admin')`);
}, 60_000);

describe("1 · owner configures the workflow through the console", () => {
  it("adds an enforcing connection that stays unverified until a gateway check passes", async () => {
    const c = await rpc(OWNER, "admin_save_connection", [ws, null, JSON.stringify({ name: "Invoice API gateway", kind: "api_gateway", can_discover: true, can_enforce: true, can_confirm: true })]);
    conn = c.id;
    expect(c.coverage).toBe("enforced");
    expect(c.verified_at).toBeNull();
    const m = await rpc(OWNER, "admin_save_connection", [ws, null, JSON.stringify({ name: "Invoice activity feed", kind: "activity_feed", can_discover: true })]);
    monitorConn = m.id;
    expect(m.coverage).toBe("monitor_only");
    const readinessKey = await rpc(OWNER, "admin_issue_api_key", [ws, "Synthetic readiness key", "ready001", "a".repeat(64), "{decisions:write}", null, conn]);
    const chk = (await h.service(() => h.one("select public.gateway_check_connection($1, $2, $3) as r", [ws, conn, readinessKey.id]))).r;
    expect(chk.verified_at).not.toBeNull();
  });

  it("registers an internal agent, its credential and a narrow, expiring delegation", async () => {
    const a = await rpc(OWNER, "admin_save_agent", [ws, null, JSON.stringify({ stable_id: "AGT-INV-01", name: "Invoice export agent", owner: "Finance ops", runtime_binding: "prod · invoice-worker v4", connection_id: conn })]);
    agentId = a.id;
    expect([a.origin, a.identity, a.status, a.operator_verified]).toEqual(["internal", "unverified", "active", true]);
    await rpc(OWNER, "admin_add_credential", [ws, agentId, JSON.stringify({ kind: "workload_jwt", fingerprint: FINGERPRINT, scope: ["invoice.read", "invoice.export"], expires_at: inDays(30) })]);
    const d = await rpc(OWNER, "admin_create_delegation", [ws, agentId, JSON.stringify({ principal: "Finance manager", actions: ["invoice.read", "invoice.export"], resources: ["invoices"], expires_at: inDays(30) })]);
    expect(d.actions).toEqual(["invoice.read", "invoice.export"]);
    const telemetryKey = (await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Synthetic telemetry','e2etelemetry','fixture-only',array['discovery:write']) returning id", [ws])).id;
    await h.service(() => h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb) as r", [ws, conn, telemetryKey,
      JSON.stringify({ idempotency_key: "e2e-agent-telemetry-01", stable_id: "AGT-INV-01", name: "Invoice export agent", origin: "internal", owner: "Finance ops", permissions: ["invoice.read", "invoice.export"], tools: ["invoice.read", "invoice.export"], confidence: "high", observed_at: new Date().toISOString() })]));
    assignmentParams=(await createGovernedFixture(h,ws,OWNER,agentId,{actions:["invoice.read","invoice.export"],resources:["invoices"],destinations:["Approved partner storage"]})).params;
    await expect(rpc(OWNER, "admin_create_delegation", [ws, agentId, JSON.stringify({ principal: "x", actions: ["invoice.*"], resources: ["invoices"], expires_at: inDays(30) })])).rejects.toThrow(/no wildcards/);
    await expect(rpc(OWNER, "admin_create_delegation", [ws, agentId, JSON.stringify({ principal: "x", actions: ["invoice.read"], resources: ["invoices"] })])).rejects.toThrow(/expiry is required/);
  });

  it("issues a gateway key whose hash never reaches the browser", async () => {
    const g = generateApiKey();
    const r = await rpc(OWNER, "admin_issue_api_key", [ws, "Invoice gateway", g.prefix, await hmacHex(PEPPER, g.key), null, null]);
    key = g.key; keyId = r.id;
    expect(r).not.toHaveProperty("key_hash");
    await expect(q(OWNER, "select key_hash from public.api_keys")).rejects.toThrow(/permission denied/);
    expect((await q(OWNER, "select prefix from public.api_keys where id = $1", [keyId])).prefix).toBe(g.prefix);
  });

  it("drafts, edits and publishes policy v2 with a *.export two-person review", async () => {
    const draft = await rpc(OWNER, "admin_create_policy_draft", [ws]);
    expect([draft.version, draft.status, draft.rules.length]).toEqual([2, "draft", 4]);
    const rules = [
      { name: "Invoice export", condition: "Sensitive export of 10+ invoices", priority: 10, match: { actions: ["*.export"], sensitivity: ["sensitive", "protected"], minRecords: 10 }, response: "review", required_approvals: 2, approver_roles: ["approver", "security_admin"] },
      { name: "Higher-value transfer", condition: "≥ 5,000", priority: 10, match: { actions: ["payment.*"], minAmount: 5000 }, response: "review", required_approvals: 1, approver_roles: ["owner"] },
    ];
    const saved = await rpc(OWNER, "admin_save_policy_draft", [ws, draft.id, draft.revision, "Invoice controls", JSON.stringify(rules)]);
    expect(saved.revision).toBe(1);
    await expect(rpc(OWNER, "admin_save_policy_draft", [ws, draft.id, 0, "stale", JSON.stringify(rules)])).rejects.toThrow(/changed by someone else/);
    await expect(rpc(OWNER, "admin_save_policy_draft", [ws, draft.id, 1, "bad", JSON.stringify([{ ...rules[0], approver_roles: ["approver"] }])])).rejects.toThrow(/one role per slot/);
    const pub = await rpc(OWNER, "admin_publish_policy", [ws, draft.id, 1]);
    expect(pub).toMatchObject({ version: 2, previous_version: 1 });
    expect((await q(OWNER, "select count(*)::int n from public.policies where workspace_id = $1 and status = 'active'", [ws])).n).toBe(1);
  });
});

let hold: { id: string; ref: string; binding_hash: string };
describe("2-4 · gateway submits, two independent reviewers approve, gateway reports, evidence links it all", () => {
  it("puts the synthetic invoice export on hold under the active policy version", async () => {
    const r = await gatewayDecide(key, exportBody(), "e2e-export-0001");
    expect(r.status).toBe(201);
    if (!r.decision) throw new Error("no request");
    expect(r.decision.outcome, JSON.stringify(r.decision)).toBe("review_required");
    expect(r.decision.checks.find((c) => c.key === "identity")?.result).toBe("Verified"); // registered credential + runtime binding
    expect(r.request).toMatchObject({ status: "on_hold", policy_version: 2, required_approvals: 2, approver_roles: ["approver", "security_admin"] });
    expect(r.proceed).toBe(false);
    hold = r.request;
    expect(hold.ref).toMatch(/^REQ-\d+$/);
    const replay = await gatewayDecide(key, exportBody(), "e2e-export-0001");
    expect(replay.status).toBe(200);
  });

  it("refuses votes without fresh MFA, keeps the hold after one, and blocks the same person from a second slot", async () => {
    await expect(rpc(OWNER, "cast_vote", [hold.id, "approve", hold.binding_hash, "approver"])).rejects.toThrow(/fresh multifactor/);
    await expect(h.as(OWNER, () => h.one("select public.cast_vote($1, 'approve', $2, 'approver')", [hold.id, hold.binding_hash]), { aal2: true, mfaAgeSeconds: 900 })).rejects.toThrow(/fresh multifactor/);
    const v1 = await rpc(OWNER, "cast_vote", [hold.id, "approve", hold.binding_hash, "approver"], true);
    expect(v1).toMatchObject({ status: "on_hold", approvals: 1 });
    await expect(rpc(OWNER, "cast_vote", [hold.id, "approve", hold.binding_hash, "security_admin"], true)).rejects.toThrow(/duplicate key/);
    const v2 = await rpc(SECADMIN, "cast_vote", [hold.id, "approve", hold.binding_hash, "security_admin"], true);
    expect(v2.status).toBe("approved");
  });

  it("does not let a changed request reuse the approval", async () => {
    const changed = await gatewayDecide(key, exportBody({ recordCount: 38 }), "e2e-export-0002");
    if (!("request" in changed)) throw new Error("no request");
    expect(changed.request.binding_hash).not.toBe(hold.binding_hash);
    expect(changed.request.status).toBe("on_hold");
    await expect(gatewayDecide(key, exportBody({ recordCount: 39 }), "e2e-export-0001")).rejects.toThrow(/idempotency key reused/);
  });

  it("records the matching simulated receipt and exports one linked evidence trail", async () => {
    const out = (await h.service(() => h.one("select public.report_outcome($1, $2, $3, true, $4::jsonb) as r", [ws, hold.id, hold.binding_hash, JSON.stringify({ synthetic: true, receipt_id: "SIM-0001", records: 37 })]))).r;
    expect(out.status).toBe("executed");
    const trail = await h.as(SECADMIN, () => h.db.query<{ source: string; payload: any }>("select source, payload from public.evidence where workspace_id = $1 and request_id = $2 order by id", [ws, hold.id])); // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(trail.rows.map((r) => r.source)).toEqual(["Protected route decision", "Approval record", "Approval record", "Gateway-reported system of record receipt"]);
    expect(trail.rows[0]!.payload.policy_version).toBe(2);
    expect(trail.rows.slice(1, 3).map((r) => r.payload.slot)).toEqual(["approver", "security_admin"]);
    expect(trail.rows[3]!.payload.receipt_id).toBe("SIM-0001");
    const votes = await h.as(SECADMIN, () => h.db.query("select approver_id from public.approval_votes where request_id = $1", [hold.id]));
    expect(new Set(votes.rows.map((v: any) => v.approver_id)).size).toBe(2); // eslint-disable-line @typescript-eslint/no-explicit-any
  });
});

describe("gateway resume", () => {
  function wireGateway() {
    // Approved synthetic control configuration only; actual HMAC/downstream proof
    // is exercised by the separate cross-application suite.
    process.env.CG_FENCING_CONNECTORS=JSON.stringify({[conn]:{endpoint:"https://synthetic-control.invalid/api/ops/security/fence",keyId:"fixture-control",secret:"synthetic-workflow-control-secret-at-least-32-bytes"}});
    const admin = {
      from: () => ({
        select: () => {
          const filters = new Map<string, string>();
          const filter = {
            eq: (column: string, value: string) => { filters.set(column, value); return filter; },
            maybeSingle: async () => {
              const row = await h.service(() => h.one(
                "select to_jsonb(action_requests) as request from public.action_requests where workspace_id=$1 and ref=$2 and ($3::uuid is null or resume_gateway_id=$3)",
                [filters.get("workspace_id"), filters.get("ref"), filters.get("resume_gateway_id") ?? null],
              ));
              return { data: row?.request };
            },
          };
          return filter;
        },
      }),
      rpc: async (name: string, args: Record<string, unknown>) => {
        const params = Object.values(args).map((value) => typeof value === "object" && value !== null
          ? JSON.stringify(value) : value);
        // The route intentionally sends JSON false to represent a failed revalidation.
        if (name === "claim_gateway_resume" && args.p_context === false) params[7] = "false";
        const calls: Record<string, string> = {
          gateway_context: "select public.gateway_context($1,$2,$3,$4) as data",
          claim_gateway_resume: "select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8) as data",
          admit_gateway_execution:"select public.admit_gateway_execution($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) as data",
          report_authenticated_gateway_outcome: "select public.report_authenticated_gateway_outcome($1,$2,$3,$4,$5,$6,$7) as data",
        };
        try {
          return await h.service(() => h.one(calls[name]!, params));
        } catch (error) {
          return { error };
        }
      },
    };
    gatewayMock.mockImplementation(async (_req, scope) => ({
      ok: true, workspaceId: ws, keyId, admin, scope,
    }));
  }

  it("resumes automatically after two approvals and reconciles an uncertain outcome without executing again", async () => {
    wireGateway();
    const proposal = DecisionBody.parse(exportBody({ autoResume: true }));
    const decision = await gatewayDecide(key, proposal, "e2e-auto-resume");
    if (!decision.request) throw new Error("missing request");
    const id = decision.request.id;
    const hash: string = decision.request.binding_hash;
    const job = { baseUrl: "https://staging.example.test", decisionsKey: key, outcomesKey: key,
      ref: decision.request.ref, bindingHash: hash, proposal };
    const transport: typeof fetch = async (url, options) => {
      const request = new Request(url, options);
      const params = Promise.resolve({ ref: job.ref });
      return request.url.endsWith("/resume") ? resumePost(request, { params }) : request.url.endsWith("/admit")?admitPost(request,{params}):outcomePost(request, { params });
    };
    const execute = vi.fn(async () => null);
    const lookupReceipt = vi.fn(async () => ({ receipt_id: "SIM-RESUMED" }));
    const adapter = { execute, lookupReceipt };
    expect((await resumeHeldAction(job, adapter, transport)).state).toBe("on_hold");
    await rpc(OWNER, "cast_vote", [id, "approve", hash, "approver"], true);
    expect((await resumeHeldAction(job, adapter, transport)).state).toBe("on_hold");
    expect(execute).not.toHaveBeenCalled();
    await rpc(SECADMIN, "cast_vote", [id, "approve", hash, "security_admin"], true);
    await expect(h.service(() => h.one("select public.report_outcome($1,$2,$3,true,'{}')", [ws, id, hash])))
      .rejects.toThrow(/attempt is required/);
    expect((await resumeHeldAction({ ...job, proposal: { ...proposal, recordCount: 38 } }, adapter, transport)).state)
      .toBe("refused");
    expect((await resumeHeldAction(job, adapter, transport)).state).toBe("reconciliation_required");
    expect(execute).toHaveBeenCalledTimes(1);
    expect((await resumeHeldAction(job, adapter, transport)).state).toBe("executed");
    expect(execute).toHaveBeenCalledTimes(1);
    expect(lookupReceipt).toHaveBeenCalledTimes(1);
    const { rows } = await h.as(OWNER, () => h.db.query(
      "select subject, assurance from public.evidence where request_id=$1 order by id", [id],
    ));
    expect(rows).toHaveLength(6);
    expect(rows.at(-1)).toMatchObject({ assurance: "reported" });
  });

  it("never reissues a dispatch when a response was lost", async () => {
    wireGateway();
    const proposal = DecisionBody.parse(exportBody({ autoResume: true }));
    const decision = await gatewayDecide(key, proposal, "e2e-auto-resume-lost");
    if (!decision.request) throw new Error("missing request");
    const { id, binding_hash: hash, ref } = decision.request;
    await rpc(OWNER, "cast_vote", [id, "approve", hash, "approver"], true);
    await rpc(SECADMIN, "cast_vote", [id, "approve", hash, "security_admin"], true);
    const post = async () => resumePost(new Request("https://example.test/resume", {
      method: "POST", headers:{"cg-contract":"3"},body: JSON.stringify(proposal),
    }), { params: Promise.resolve({ ref }) });
    const first = await (await post()).json();
    expect(first).toMatchObject({ status: "dispatch_granted", proceed: true });
    expect(await (await post()).json()).toMatchObject({
      status: "dispatch_claimed", proceed: false, attemptId: first.attemptId,
    });
    await h.db.query("update app.execution_attempts set valid_until=now()-interval '1 second' where request_id=$1", [id]);
    expect(await (await post()).json()).toMatchObject({
      status: "reconciliation_required", proceed: false, attemptId: first.attemptId,
    });
  });

  it("refuses dispatch after the original approval deadline or a loss of enforcement", async () => {
    wireGateway();
    const proposal = DecisionBody.parse(exportBody({ autoResume: true }));
    const makeApproved = async (idem: string) => {
      const decision = await gatewayDecide(key, proposal, idem);
      if (!decision.request) throw new Error("missing request");
      const { id, binding_hash, ref } = decision.request;
      await rpc(OWNER, "cast_vote", [id, "approve", binding_hash, "approver"], true);
      await rpc(SECADMIN, "cast_vote", [id, "approve", binding_hash, "security_admin"], true);
      return { id, ref };
    };
    const call = async (ref: string) => resumePost(new Request("https://example.test/resume", {
      method: "POST", headers:{"cg-contract":"3"},body: JSON.stringify(proposal),
    }), { params: Promise.resolve({ ref }) });
    const stale = await makeApproved("e2e-auto-resume-stale");
    await h.db.query("update public.action_requests set expires_at=now()-interval '1 second' where id=$1", [stale.id]);
    expect(await (await call(stale.ref)).json()).toMatchObject({ status: "approval_window_ended", proceed: false });
    const disabled = await makeApproved("e2e-auto-resume-disabled");
    await h.db.query("update public.connections set status='disabled' where id=$1", [conn]);
    try {
      expect((await call(disabled.ref)).status).toBe(409);
    } finally {
      await h.db.query("update public.connections set status='active' where id=$1", [conn]);
    }
    expect((await h.one("select count(*)::int n from app.execution_attempts where request_id in ($1,$2)",
      [stale.id, disabled.id])).n).toBe(0);
  });
});

describe("5 · negative cases", () => {
  it("isolates workspaces for reads and writes", async () => {
    await expect(rpc(OTHER, "admin_save_connection", [ws, null, JSON.stringify({ name: "x", kind: "api_gateway" })])).rejects.toThrow(/requires one of these roles/);
    expect((await h.as(OTHER, () => h.db.query("select * from public.connections where workspace_id = $1", [ws]))).rows).toHaveLength(0);
    await expect(rpc(OTHER, "admin_create_delegation", [ws2, agentId, JSON.stringify({ principal: "x", actions: ["invoice.read"], resources: ["invoices"], expires_at: inDays(5) })])).rejects.toThrow(/agent not found/);
    await expect(rpc(OTHER, "admin_save_agent", [ws2, null, JSON.stringify({ stable_id: "AGT-X", name: "x", connection_id: conn })])).rejects.toThrow(/not in this workspace/);
    await expect(h.db.query(`insert into public.delegations (workspace_id, agent_id, principal, actions, resources) values ('${ws2}', '${agentId}', 'x', '{a.b}', '{c}')`)).rejects.toThrow(/delegations_agent_same_ws/);
  });

  it("denies admin actions to roles without that permission", async () => {
    await expect(rpc(APPROVER, "admin_save_agent", [ws, null, JSON.stringify({ stable_id: "AGT-Z", name: "z" })])).rejects.toThrow(/requires one of these roles/);
    await expect(rpc(APPROVER, "admin_revoke_api_key", [ws, keyId])).rejects.toThrow(/requires one of these roles/);
    await expect(rpc(APPROVER, "admin_create_policy_draft", [ws])).rejects.toThrow(/requires one of these roles/);
    await expect(rpc(INTEG, "admin_create_policy_draft", [ws])).rejects.toThrow(/requires one of these roles/);
    await expect(rpc(SECADMIN, "admin_save_connection", [ws, null, JSON.stringify({ name: "x", kind: "api_gateway" })])).rejects.toThrow(/requires one of these roles/);
    await expect(q(APPROVER, "select key_hash from public.api_keys")).rejects.toThrow(/permission denied/);
    expect((await h.as(APPROVER, () => h.db.query("select id from public.api_keys"))).rows).toHaveLength(0); // keys list is owner/integration admin only
  });

  it("marks monitor-only coverage as advisory and never proceeds", async () => {
    const r = await gatewayDecide(key, exportBody({ connectionId: monitorConn, action: "invoice.read", sensitivity: "internal" }), "e2e-monitor-01");
    if (!("request" in r)) throw new Error("no request");
    expect(r.request.enforcement).toBe("monitor_only");
    expect(r.proceed).toBe(false);
  });

  it("blocks after a delegation expires or is revoked, and when the agent is suspended", async () => {
    const inScope = { action: "invoice.read", sensitivity: "protected", recordCount: 1, destination: null };
    const ok = await gatewayDecide(key, exportBody(inScope), "e2e-read-0001");
    expect("request" in ok && ok.request.outcome).toBe("allowed");
    const expired = await gatewayDecide(key, exportBody(inScope), "e2e-read-0002", new Date(Date.now() + 31 * 86_400_000));
    expect(expired.decision?.reasons).toContain("Protected target requires a fresh scoped credential.");
    const dels = await h.as(OWNER, () => h.db.query<{ id: string }>("select id from public.delegations where agent_id = $1", [agentId]));
    for (const d of dels.rows) await rpc(OWNER, "admin_revoke_delegation", [ws, d.id]);
    const revoked = await gatewayDecide(key, exportBody(inScope), "e2e-read-0003");
    expect(revoked.decision?.outcome).toBe("blocked");
    expect(revoked.decision?.reasons).toContain("No active delegation for this agent.");
    await rpc(OWNER, "admin_save_agent", [ws, agentId, JSON.stringify({ name: "Invoice export agent", runtime_binding: "prod · invoice-worker v4", connection_id: conn, status: "suspended" })]);
    const suspended = await gatewayDecide(key, exportBody({ ...inScope, sensitivity: "internal" }), "e2e-read-0004");
    expect(suspended.decision?.reasons).toContain("Agent is suspended in the registry.");
  });

  it("refuses rotated and revoked keys, and a second rotation of the same key", async () => {
    const g = generateApiKey();
    await rpc(INTEG, "admin_issue_api_key", [ws, null, g.prefix, await hmacHex(PEPPER, g.key), null, keyId]);
    expect((await gatewayDecide(key, exportBody(), "e2e-rotated-01")).status).toBe(401);
    const g2 = generateApiKey();
    await expect(rpc(OWNER, "admin_issue_api_key", [ws, null, g2.prefix, await hmacHex(PEPPER, g2.key), null, keyId])).rejects.toThrow(/already revoked or rotated/);
    expect((await q(OWNER, "select count(*)::int n from public.api_keys where prefix = $1", [g2.prefix])).n).toBe(0); // no partial rotation
    const fresh = await q(OWNER, "select id from public.api_keys where prefix = $1", [g.prefix]);
    await rpc(OWNER, "admin_revoke_api_key", [ws, fresh.id]);
    expect((await gatewayDecide(g.key, exportBody(), "e2e-revoked-01")).status).toBe(401);
    key = g.key; // keep the latest (now revoked) for the record; later tests issue their own
  });

  it("voids an execution whose payload differs from the approved binding", async () => {
    const g = generateApiKey();
    await rpc(OWNER, "admin_issue_api_key", [ws, "Second gateway", g.prefix, await hmacHex(PEPPER, g.key), null, null]);
    key = g.key;
    const fixture = { ...hold, idempotency_key: "e2e-mismatched-outcome" };
    const decision = await h.service(() => h.one(
      "select public.record_decision($1,$2::jsonb) as r", [ws, JSON.stringify(fixture)],
    ));
    const { id, binding_hash } = decision.r.request;
    await rpc(OWNER, "cast_vote", [id, "approve", binding_hash, "approver"], true);
    await rpc(SECADMIN, "cast_vote", [id, "approve", binding_hash, "security_admin"], true);
    const report = (requestId: string) => h.service(() => h.one(
      "select public.report_outcome($1, $2, $3, true, '{}'::jsonb) as r", [ws, requestId, "f".repeat(64)],
    ));
    expect((await report(id)).r.status).toBe("voided");
    await expect(report(hold.id)).rejects.toThrow(/not executable.*executed/);
  });

  it("refuses decisions on a disabled connection while keeping its history", async () => {
    await rpc(INTEG, "admin_set_connection_status", [ws, conn, "disabled"]);
    expect(await gatewayDecide(key, exportBody(), "e2e-disabled-1")).toMatchObject({ status: 409, code: "CONNECTION_DISABLED" });
    expect((await q(OWNER, "select count(*)::int n from public.action_requests where connection_id = $1", [conn])).n).toBeGreaterThan(0);
  });

  it("serializes conflicting policy publications", async () => {
    const d = await rpc(SECADMIN, "admin_create_policy_draft", [ws]);
    expect(d.version).toBe(3);
    expect((await rpc(OWNER, "admin_create_policy_draft", [ws])).existing).toBe(true); // one draft per workspace
    await expect(rpc(SECADMIN, "admin_publish_policy", [ws, d.id, 1])).rejects.toThrow(/active version changed to v2/);
    await rpc(SECADMIN, "admin_publish_policy", [ws, d.id, 2]);
    await expect(rpc(OWNER, "admin_publish_policy", [ws, d.id, 2])).rejects.toThrow(/already active/);
    const versions = await q(OWNER, "select string_agg(version || ':' || status, ',' order by version) s from public.policies where workspace_id = $1", [ws]);
    expect(versions.s).toBe("1:retired,2:retired,3:active");
  });

  it("audits administrative changes without key material", async () => {
    const ev = await h.as(OWNER, () => h.db.query<{ type: string; actor_id: string; payload: unknown }>("select type, actor_id, payload from public.events where workspace_id = $1 and type like 'admin.%'", [ws]));
    const types = new Set(ev.rows.map((e) => e.type));
    for (const t of ["admin.connection.created", "admin.agent.registered", "admin.delegation.granted", "admin.delegation.revoked", "admin.api_key.issued", "admin.api_key.rotated", "admin.api_key.revoked", "admin.policy.published", "admin.connection.disabled"]) expect(types).toContain(t);
    const blob = JSON.stringify(ev.rows);
    expect(blob).not.toContain("cg_live_");
    expect(blob).not.toMatch(/key_hash/);
  });
});
