import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { createDb } from "../scripts/db-harness.mjs";
import { decide, type DecisionInput } from "@/lib/engine";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";

const backend = process.env.CG_TEST_DATABASE_URL ? "postgresql" : "pglite";
const owner = "91111111-1111-4111-8111-111111111111";
let h: Awaited<ReturnType<typeof createDb>>, ws: string, agent: string;
const metrics: Record<string, unknown> = { environment: `controlled local ${backend}; synthetic records and authentication claims`,
  limitations: ["Single process and tiny dataset; no concurrency capacity or production SLO is inferred.","Pure engine latency excludes HTTP, identity crypto, database and external service time.","Notification timing ends at durable outbox creation, not provider delivery.","Lease expiry is forced in the fixture; measured recovery excludes the configured lease timeout.","MFA claims in this harness are controlled authentication fixtures, not a live identity-provider exercise."] };
const percentiles = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b), at = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
  return { samples: values.length, meanMs: values.reduce((a, b) => a + b, 0) / values.length, p50Ms: at(.5), p95Ms: at(.95), p99Ms: at(.99), maxMs: sorted.at(-1) };
};
async function tick() {
  return h.service(() => runWorkflowSteps({ rpc: async (name, args = {}) => {
    const expression = `public.${name}(${Object.keys(args).map((key, i) => `${key}=>$${i + 1}`).join(",")})`;
    try {
      return { data: name === "claim_workflow_steps" ? (await h.db.query(`select * from ${expression}`, Object.values(args))).rows
        : (await h.one(`select ${expression} r`, Object.values(args))).r, error: null };
    } catch { return { data: null, error: { message: "controlled SQL workflow failure" } }; }
  } }, WORKFLOWS, { limit: 50 }));
}
async function drain(allowPendingContainment=false) {
  let completed = 0;
  for (let i = 0; i < 8; i++) {
    const r = await tick(); expect(r.failed + r.unrecorded+(allowPendingContainment?0:r.retried)).toBe(0); completed += r.completed;
    if (!r.claimed) return completed;
  }
  throw new Error("Workflow queue did not settle in bounded ticks");
}
beforeAll(async () => {
  h = await createDb();
  await h.db.query("insert into auth.users(id) values($1)", [owner]);
  ws = (await h.as(owner, () => h.one("select public.create_workspace('performance-synthetic','Synthetic performance rehearsal') id"))).id;
  const connection = (await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Synthetic performance boundary','api_gateway',true,true) returning id", [ws])).id;
  agent = (await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id,last_observed_at) values($1,'PERF-SYNTHETIC','Synthetic performance agent','internal','Synthetic owner',true,'synthetic-runtime',$2,clock_timestamp()) returning id", [ws, connection])).id;
  await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','synthetic-performance-credential',array['load.assign'],now()+interval '1 day')", [ws, agent]);
  await h.db.query("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic dispatcher',array['load.assign'],array['loads'],now()+interval '1 day')", [ws, agent]);
  await h.as(owner, () => h.one("select public.configure_security_response($1,true,'critical',clock_timestamp()+interval '1 day')", [ws]), { aal2: true });
}, 60_000);
afterAll(async () => {
  await mkdir(".verification", { recursive: true });
  await writeFile(`.verification/performance-${backend}.json`, JSON.stringify({ measuredAt: new Date().toISOString(), ...metrics }, null, 2) + "\n");
  await h?.db.close();
});

describe("W09/W10 controlled performance observations", () => {
  it("measures deterministic allowed and denied decisions without defining a production threshold", () => {
    const now = new Date(), future = new Date(now.getTime() + 86_400_000).toISOString();
    const input: DecisionInput = { now, policyVersion: 1, enforceable: true, rules: [],
      agent: { id: "performance-agent", name: "Synthetic", origin: "internal", identity: "verified", operatorVerified: true, posture: "normal", credential: { scope: ["load.assign"], expiresAt: future } },
      delegations: [{ id: "performance-delegation", actions: ["load.assign"], resources: ["loads"], expiresAt: future }],
      proposal: { action: "load.assign", resource: "loads", sensitivity: "protected" } };
    for (let i = 0; i < 500; i++) decide(input);
    const samples: number[] = []; let allowed = 0, blocked = 0;
    for (let i = 0; i < 10_000; i++) {
      const scenario = i % 2 ? { ...input, delegations: [] } : input;
      const start = performance.now(), result = decide(scenario); samples.push(performance.now() - start);
      if (result.outcome === "allowed") allowed++; if (result.outcome === "blocked") blocked++;
    }
    expect(allowed).toBe(5000); expect(blocked).toBe(5000);
    metrics.pureDecision = { ...percentiles(samples), allowed, blocked, warmupCallsExcluded: 500 };
  });
  it("measures real assessment, local suspension and pending-containment notification without claiming downstream success", async () => {
    const initial = performance.now(), initialCompleted = await drain();
    expect((await h.one("select count(*)::int n from security_assessments where agent_id=$1", [agent])).n).toBeGreaterThan(0);
    metrics.initialAssessment = { elapsedMs: performance.now() - initial, completedSteps: initialCompleted };
    const eventStart = performance.now();
    await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,'PERF-SYNTHETIC','excessive_permissions','critical','{\"synthetic\":true}')", [ws, agent]);
    const eventCommitMs = performance.now() - eventStart;
    const completed = await drain(true);
    const state = await h.one("select status from agents where id=$1", [agent]);
    expect(state.status).toBe("suspended");
    expect((await h.one("select count(*)::int n from agent_credentials where agent_id=$1 and revoked_at is null", [agent])).n).toBe(0);
    const notification = await h.one("select extract(epoch from (n.created_at-i.opened_at))*1000 delay_ms from notifications n join incidents i on n.dedupe_key='fence-pending:'||i.id::text where i.workspace_id=$1", [ws]);
    expect(notification).toBeDefined();
    expect((await h.one("select fencing_state,status,connector_ack_at from public.incidents where workspace_id=$1 and agent_id=$2",[ws,agent]))).toMatchObject({fencing_state:"pending",status:"open",connector_ack_at:null});
    metrics.criticalFindingToLocalBlockPendingAcknowledgement = { elapsedMs: performance.now() - eventStart, eventCommitMs, completedSteps: completed,
      credentialsRevoked: true, agentSuspended: true, downstreamContainment:"pending: no control target configured",incidentToDurableNotificationMs: Number(notification.delay_ms), providerDelivery: "not measured" };
  });
  it("measures recovery after an interrupted workflow lease and rejects the stale lease", async () => {
    await h.as(owner, () => h.one("select public.request_security_assessment($1,$2)", [ws, agent]));
    const claimed = await h.service(() => h.db.query<{ step_id: string; lease_token: string }>("select * from public.claim_workflow_steps(50)"));
    const lease = claimed.rows[0]; if (!lease) throw new Error("Expected a claimed assessment");
    await h.db.query("update workflow_steps set lease_until=clock_timestamp()-interval '1 second' where workspace_id=$1 and status='leased'", [ws]);
    const start = performance.now(), completed = await drain();
    const stale = await h.service(() => h.one("select public.wf_security_assess($1,$2) r", [lease.step_id, lease.lease_token]));
    expect(stale.r.fenced).toBe(true);
    metrics.forcedLeaseExpiryRecovery = { elapsedMs: performance.now() - start, completedSteps: completed, staleLeaseFenced: true, configuredLeaseWaitExcluded: true };
  });
});
