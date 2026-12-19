import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import { createDb } from "../scripts/db-harness.mjs";
import { generateApiKey, hmacHex } from "@/lib/keys";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";
import { captureRc1Case } from "./rc1-capture";
import { captureActualBrowser, renderActualPage } from "./rc1-browser";

const state = vi.hoisted(() => ({ admin: null as unknown, user: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => state.admin }));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => state.user }));
vi.mock("@/lib/env", () => ({ env: { CG_HASH_PEPPER: "lifecycle-fixture-pepper" } }));
import { POST as ingestPost } from "@/app/api/v1/lifecycle/events/route";
import { GET as activityGet } from "@/app/api/v1/workspaces/[slug]/activity/route";
import ActivityPage from "@/app/w/[workspace]/activity/page";

const OWNER = "99500000-0000-4000-8000-000000000001", FOREIGN = "99500000-0000-4000-8000-000000000002";
let h: Awaited<ReturnType<typeof createDb>>, server: Server, base: string;
let serviceQueue: Promise<unknown> = Promise.resolve();
type Source = { workspace: string; slug: string; connection: string; keyId: string; key: string };
async function userRpc(actor: string, fn: string, args: unknown[]) {
  try { return (await h.as(actor, () => h.one(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args), { aal2: true })).r; }
  catch (error) { const e = error as Error & { where?: string }; throw new Error(`${fn}: ${e.message}${e.where ? ` (${e.where})` : ""}`); }
}
async function sqlRpc(fn: string, args: Record<string, unknown> = {}) {
  if (!/^[a-z_]+$/.test(fn) || Object.keys(args).some(key => !/^p(?:_[a-z_]+)?$/.test(key))) throw new Error("Unexpected RPC");
  const values = Object.values(args).map(value => value !== null && typeof value === "object" ? JSON.stringify(value) : value);
  const expression = `public.${fn}(${Object.keys(args).map((name, i) => `${name} => $${i + 1}`).join(",")})`;
  const work = serviceQueue.then(() => h.service(async () => fn === "claim_workflow_steps"
    ? (await h.db.query(`select * from ${expression}`, values)).rows : (await h.one(`select ${expression} r`, values)).r));
  serviceQueue = work.then(() => undefined, () => undefined);
  try { return { data: await work, error: null }; }
  catch (error) { const e = error as Error & { code?: string }; return { data: null, error: { message: e.message, code: e.code } }; }
}
async function source(name: string): Promise<Source> {
  const slug = `lifecycle-${name}`, workspace = await userRpc(OWNER, "create_workspace", [slug, `Synthetic ${name}`]);
  const connection = (await userRpc(OWNER, "admin_save_connection", [workspace, null, JSON.stringify({ name: "Synthetic lifecycle source", kind: "activity_feed", can_discover: true })])).id;
  const generated = generateApiKey();
  const keyId = (await userRpc(OWNER, "admin_issue_api_key", [workspace, "Lifecycle source", generated.prefix,
    await hmacHex("lifecycle-fixture-pepper", generated.key), ["discovery:write"], null, connection])).id;
  return { workspace, slug, connection, keyId, key: generated.key };
}
async function deliver(s: Source, sourceEventId: string, body: Record<string, unknown>, overrides: Record<string, string> = {}) {
  const result = await fetch(new URL("/api/v1/lifecycle/events", base), { method: "POST", headers: {
    authorization: `Bearer ${s.key}`, "cg-connection-id": s.connection, "idempotency-key": sourceEventId,
    "content-type": "application/json", ...overrides }, body: JSON.stringify(body) });
  return { status: result.status, body: await result.json() };
}
const event = (run: string, type: string, occurredAt: string | null, rest: Record<string, unknown> = {}) =>
  ({ externalRunId: run, agentId: "SYNTHETIC-T04-SOURCE", eventType: type, occurredAt, ...rest });
async function worker() {
  const summaries = [];
  for (let i = 0; i < 10; i++) {
    const summary = await runWorkflowSteps({ rpc: sqlRpc }, WORKFLOWS, { limit: 50 });
    summaries.push(summary); expect(summary.failed + summary.retried + summary.unrecorded).toBe(0);
    if (!summary.claimed) return summaries;
  }
  throw new Error("Lifecycle worker did not settle");
}
async function history(s: Source, occurrence: string | null = null, knowledge: string | null = null) {
  return userRpc(OWNER, "external_lifecycle_history", [s.workspace, s.connection, null, occurrence, knowledge, 100]);
}
async function activity(s: Source, query = "") {
  const response = await fetch(new URL(`/api/v1/workspaces/${s.slug}/activity${query}`, base), { headers: { "x-fixture-actor": OWNER } });
  return { status: response.status, body: await response.json() };
}

beforeAll(async () => {
  h = await createDb(); await h.db.query("insert into auth.users(id) values($1),($2)", [OWNER, FOREIGN]);
  state.admin = { rpc: sqlRpc };
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url!, base); let response: Response;
      if (req.method === "POST" && url.pathname === "/api/v1/lifecycle/events") {
        const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
        response = await ingestPost(new Request(url, { method: "POST", headers: req.headers as Record<string, string>, body: Buffer.concat(chunks) }));
      } else if (req.method === "GET" && url.pathname.endsWith("/activity")) {
        state.user = createScopedSupabaseFixture(h, String(req.headers["x-fixture-actor"] ?? FOREIGN));
        response = await activityGet(new Request(url), { params: Promise.resolve({ slug: decodeURIComponent(url.pathname.split("/")[4]!) }) });
      } else response = new Response("Missing", { status: 404 });
      res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text());
    } catch (error) { res.writeHead(500); res.end(JSON.stringify({ error: (error as Error).message })); }
  });
  await new Promise<void>(done => server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}, 60_000);
afterAll(async () => { await new Promise<void>((done, reject) => server?.close(error => error ? reject(error) : done())); await h?.db.close(); });

describe("T04 authenticated external lifecycle projection", () => {
  it("delivers closure before an earlier step and replay, projects with the real worker, and reconstructs both clocks", async () => {
    const s = await source("t04-original"), run = `T04-${randomUUID()}`, now = Date.now();
    const closeAt = new Date(now - 60_000).toISOString(), stepAt = new Date(now - 120_000).toISOString();
    const close = await deliver(s, "t04-source-closure", event(run, "run.closed", closeAt, { terminalState: "completed" }));
    expect(close.status).toBe(201);
    expect((await h.one("select state,terminal from public.external_lifecycle_runs where id=$1", [close.body.runId]))).toMatchObject({ state: "pending", terminal: false });
    const closureWorker = await worker();
    const terminalBeforeLate = await h.one("select state,terminal,event_count from public.external_lifecycle_runs where id=$1", [close.body.runId]);
    expect(terminalBeforeLate).toMatchObject({ state: "completed", terminal: true, event_count: 1 });
    const stepInput = event(run, "run.step", stepAt);
    const step = await deliver(s, "t04-source-earlier-step", stepInput), replay = await deliver(s, "t04-source-earlier-step", stepInput);
    expect(step.status).toBe(201); expect(replay.status).toBe(200); expect(replay.body.replay).toBe(true);
    const lateWorker = await worker();
    const persisted = (await h.db.query("select e.id,e.source_event_id,e.occurred_at,e.known_at,p.disposition,p.projected_at from public.external_lifecycle_events e join app.external_lifecycle_projections p on p.event_id=e.id where e.workspace_id=$1 order by e.known_at,e.id", [s.workspace])).rows;
    expect(persisted).toHaveLength(2); expect(persisted[1]!.disposition).toBe("historical");
    expect(new Date(persisted[0]!.known_at).getTime()).toBeLessThan(new Date(persisted[1]!.known_at).getTime());
    const cutoff = (await h.one("select (min(known_at)+(max(known_at)-min(known_at))/2)::text t from public.external_lifecycle_events where workspace_id=$1", [s.workspace])).t;
    const occurrenceCutoff = new Date(now - 90_000).toISOString();
    const occurrenceView = await history(s, occurrenceCutoff), knowledgeView = await history(s, null, cutoff), currentView = await history(s);
    expect(occurrenceView.records).toHaveLength(1); expect(occurrenceView.records[0].sourceEventId).toBe("t04-source-earlier-step");
    expect(occurrenceView.runs[0]).toMatchObject({ state: "running", terminal: false });
    expect(knowledgeView.records).toHaveLength(1); expect(knowledgeView.records[0].sourceEventId).toBe("t04-source-closure");
    expect(knowledgeView.runs[0]).toMatchObject({ state: "completed", terminal: true });
    expect(currentView.runs[0]).toMatchObject({ state: "completed", terminal: true, eventCount: 2, grantsExecutionAuthority: false });
    const terminalAfterLate = await h.one("select state,terminal,event_count from public.external_lifecycle_runs where id=$1", [close.body.runId]);
    expect(terminalAfterLate).toMatchObject({ state: "completed", terminal: true, event_count: 2 });
    const appCurrent = await activity(s), appOccurrence = await activity(s, `?occurredBefore=${encodeURIComponent(occurrenceCutoff)}`), appKnowledge = await activity(s, `?knownBefore=${encodeURIComponent(cutoff)}`);
    expect(appCurrent.status).toBe(200); expect(appOccurrence.status).toBe(200); expect(appKnowledge.status).toBe(200);
    expect(appCurrent.body.externalLifecycle.runs[0]).toMatchObject({ state: "completed", terminal: true, eventCount: 2 });
    expect(appOccurrence.body.externalLifecycle.records.map((r: { sourceEventId: string }) => r.sourceEventId)).toEqual(["t04-source-earlier-step"]);
    expect(appKnowledge.body.externalLifecycle.records.map((r: { sourceEventId: string }) => r.sourceEventId)).toEqual(["t04-source-closure"]);
    state.user = createScopedSupabaseFixture(h, OWNER);
    const currentHtml = renderActualPage(await ActivityPage({ params: Promise.resolve({ workspace: s.slug }) }));
    const occurrenceHtml = renderActualPage(await ActivityPage({ params: Promise.resolve({ workspace: s.slug }), searchParams: Promise.resolve({ occurredBefore: occurrenceCutoff }) }));
    const knowledgeHtml = renderActualPage(await ActivityPage({ params: Promise.resolve({ workspace: s.slug }), searchParams: Promise.resolve({ knownBefore: cutoff }) }));
    expect(currentHtml).toContain(`${run}: completed`); expect(currentHtml).toContain("2 distinct source events");
    expect(occurrenceHtml).toContain(`${run}: running`); expect(occurrenceHtml).toContain("t04-source-earlier-step");
    expect(knowledgeHtml).toContain(`${run}: completed`); expect(knowledgeHtml).toContain("t04-source-closure");
    const browser = await captureActualBrowser("T04", [
      { name: "current-terminal-after-late-step", html: currentHtml, requiredText: [`${run}: completed`, "2 distinct source events", "Terminal", "t04-source-earlier-step"] },
      { name: "occurrence-cutoff-before-closure", html: occurrenceHtml, requiredText: [`${run}: running`, "1 distinct source events", "t04-source-earlier-step"] },
      { name: "knowledge-cutoff-before-late-step", html: knowledgeHtml, requiredText: [`${run}: completed`, "1 distinct source events", "t04-source-closure"] },
    ]);
    await captureRc1Case("T04", {
      description: "Authenticated closure-before-earlier-step delivery, durable worker projection and identical source replay",
      originalAcceptance: { stimulus: "Deliver closure before earlier step event; then resend the step", expected: "Timeline reconstructs both modes; state stays terminal; event appears once", evidence: "Times, record count and projected state" },
      startingDisposition: "UNMET", environment: "Isolated migrated SQL/RLS; actual lifecycle ingress and Activity API handlers over loopback HTTP; actual registered Workflow OS handlers; synthetic API keys and Auth claims",
      actors: [{ id: OWNER, role: "synthetic workspace owner" }, { id: s.keyId, role: "actual connection-bound telemetry API key" }],
      prerequisites: ["All additive migrations applied", "Actual gateway key verification and source connection binding", "No source-inserted terminal projection fixture"],
      steps: ["Send run.closed over actual authenticated HTTP ingress", "Assert pending source projection before worker", "Run the actual registered worker and read completed terminal state", "Deliver earlier occurrence run.step and identical replay over HTTP", "Run the actual worker again", "Read actual current, occurrence-cutoff and knowledge-cutoff Activity API responses", "Inspect immutable source records and one projection receipt per event"],
      expected: "Both historical modes reconstruct; current terminal state remains completed; each source event is persisted and projected once",
      actual: { workspace: s.workspace, connection: s.connection, externalRunId: run, sourceTimes: { closeAt, stepAt, occurrenceCutoff, knowledgeCutoff: cutoff },
        close, step, replay, closureWorker, lateWorker, terminalBeforeLate, terminalAfterLate, persisted,
        applicationOutput: { current: appCurrent, occurrence: appOccurrence, knowledge: appKnowledge }, browser,
        predicates: { bothClocks: true, terminalStateProjectedByWorker: true, lateStepCannotReopen: true, oneRecordPerSourceEvent: true, oneProjectionPerSourceEvent: true, grantsExecutionAuthority: false } },
      localVerification: "LOCAL_PASS", evidenceClass: "AUTHENTICATED_HTTP_DURABLE_WORKFLOW_TEMPORAL_APPLICATION_READ",
      independentReview: "NOT RUN", limitations: ["Synthetic claims and API keys in isolated SQL are not hosted identity-provider verification or human acceptance.", "External run status is source reported and cannot grant action authority or independently verify business mutation.", "Browser screenshots render actual SQL-backed server components in Chromium using static SSR transport; no client hydration or real sign-in journey is asserted."] });
  });

  it("rejects source identity conflicts, unauthorized connections, unknown authority fields and immutable-log mutation", async () => {
    const s = await source("t04-security"), other = await source("t04-foreign-source"), run = "stable-run";
    const authorityTables = ["agents", "action_requests", "assignment_runs", "agent_credentials", "delegations"];
    const authorityBefore = Object.fromEntries(await Promise.all(authorityTables.map(async table => [table, (await h.one(`select count(*)::int n from public.${table} where workspace_id=$1`, [s.workspace])).n])));
    const input = event(run, "run.started", new Date().toISOString());
    expect((await deliver(s, "t04-security-first", input, { authorization: "Bearer invalid" })).status).toBe(401);
    expect((await deliver(s, "t04-security-first", input, { "cg-connection-id": other.connection })).status).toBe(403);
    expect((await deliver(s, "t04-security-first", { ...input, executionAuthorized: true })).status).toBe(422);
    expect((await deliver(s, "t04-security-first", { ...input, metadata: { authorization: "secret" } })).status).toBe(422);
    expect((await deliver(s, "t04-security-future", { ...input, occurredAt: new Date(Date.now() + 600_000).toISOString() })).status).toBe(422);
    const broad = generateApiKey();
    await userRpc(OWNER, "admin_issue_api_key", [s.workspace, "Explicit broad compatibility fixture", broad.prefix,
      await hmacHex("lifecycle-fixture-pepper", broad.key), ["discovery:write"], null]);
    expect((await deliver(s, "t04-security-broad", input, { authorization: `Bearer ${broad.key}` })).status).toBe(403);
    const accepted = await deliver(s, "t04-security-first", input); expect(accepted.status).toBe(201);
    expect((await deliver(s, "t04-security-first", { ...input, eventType: "run.waiting" })).status).toBe(409);
    expect((await deliver(s, "t04-security-rebind", { ...input, agentId: "OTHER-AGENT" })).status).toBe(409);
    await expect(h.service(() => h.one("select public.ingest_external_lifecycle_event($1,$2,$3,$4)", [other.workspace, s.connection, s.keyId, JSON.stringify({ source_event_id: "cross-tenant-id", external_run_id: run, agent_id: "A", event_type: "run.started", occurred_at: null, terminal_state: null, metadata: {} })]))).rejects.toThrow(/connection-bound/);
    await expect(h.as(OWNER, () => h.db.query("insert into public.external_lifecycle_runs(workspace_id,connection_id,external_run_id,agent_id) values($1,$2,'forged','A')", [s.workspace, s.connection]))).rejects.toThrow(/permission denied/);
    await expect(h.db.query("update public.external_lifecycle_events set event_type='run.waiting' where id=$1", [accepted.body.eventId])).rejects.toThrow(/append-only/);
    expect((await h.as(FOREIGN, () => h.db.query("select * from public.external_lifecycle_events where workspace_id=$1", [s.workspace]))).rows).toEqual([]);
    expect((await h.as(FOREIGN, () => h.db.query("select * from public.external_lifecycle_runs where workspace_id=$1", [s.workspace]))).rows).toEqual([]);
    await expect(userRpc(FOREIGN, "external_lifecycle_history", [s.workspace])).rejects.toThrow(/staff access/);
    await expect(h.as(null, () => h.one("select public.external_lifecycle_history($1)", [s.workspace]))).rejects.toThrow(/permission denied/);
    await worker();
    expect((await h.one("select count(*)::int n from public.agents where workspace_id=$1 and stable_id='SYNTHETIC-T04-SOURCE'", [s.workspace])).n).toBe(0);
    for (const table of authorityTables) expect((await h.one(`select count(*)::int n from public.${table} where workspace_id=$1`, [s.workspace])).n).toBe(authorityBefore[table]);
    await userRpc(OWNER, "admin_revoke_api_key", [s.workspace, s.keyId]);
    expect((await deliver(s, "t04-security-revoked", input)).status).toBe(401);
  });

  it("preserves terminal state against new events, distinguishes unknown clocks and recovers an interrupted worker without duplicate projection", async () => {
    const s = await source("t04-recovery"), run = "recovery-run";
    const closed = await deliver(s, "t04-recovery-close", event(run, "run.closed", null, { terminalState: "failed" })); expect(closed.status).toBe(201);
    const claimed = await h.service(() => h.db.query("select * from public.claim_workflow_steps(50)"));
    const lease = claimed.rows.find(row => row.definition_key === "external_lifecycle_projection"); expect(lease).toBeDefined();
    await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where id=$1", [lease!.step_id]);
    const stale = await sqlRpc("wf_project_external_lifecycle", { p_step: lease!.step_id, p_lease: lease!.lease_token }); expect(stale.data).toEqual({ fenced: true });
    expect((await h.one("select state from public.external_lifecycle_runs where id=$1", [closed.body.runId])).state).toBe("pending");
    await worker();
    const later = await deliver(s, "t04-recovery-later", event(run, "run.started", new Date().toISOString())); expect(later.status).toBe(201);
    const conflictingClose = await deliver(s, "t04-recovery-conflicting", event(run, "run.closed", new Date().toISOString(), { terminalState: "completed" })); expect(conflictingClose.status).toBe(201);
    await worker(); await worker();
    const view = await history(s); expect(view.runs[0]).toMatchObject({ state: "failed", terminal: true, eventCount: 3 });
    expect(view.records.find((row: { sourceEventId: string }) => row.sourceEventId === "t04-recovery-close").clockStatus).toBe("source_clock_unknown");
    expect(view.records.find((row: { sourceEventId: string }) => row.sourceEventId === "t04-recovery-conflicting").projectionDisposition).toBe("conflicting_terminal");
    expect(view.records.find((row: { sourceEventId: string }) => row.sourceEventId === "t04-recovery-later").projectionDisposition).toBe("terminal_preserved");
    const cutoff = await history(s, new Date(Date.now() + 1000).toISOString());
    expect(cutoff.unknownOccurrenceRecords).toBe(1); expect(cutoff.unknownOccurrenceExcluded).toBe(true); expect(cutoff.records).toHaveLength(2);
    expect((await h.one("select count(*)::int n from app.external_lifecycle_projections p join public.external_lifecycle_events e on e.id=p.event_id where e.workspace_id=$1", [s.workspace])).n).toBe(3);
  });
});
