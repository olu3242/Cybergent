import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";
import { assembleDecision, DecisionBody } from "@/lib/gateway/assemble";
import { decide } from "@/lib/engine";

const OWNER = "63000000-0000-4000-8000-000000000001";
const OTHER = "63000000-0000-4000-8000-000000000002";
const MEMBER = "63000000-0000-4000-8000-000000000003";
let h: Awaited<ReturnType<typeof createDb>>;
let ws: string, agent: string, connection: string;
const fingerprint = "sha256:posture-synthetic";

async function drain(allowPendingContainment=false) {
  for (let tick = 0; tick < 6; tick++) {
    const summary = await h.service(() => runWorkflowSteps({ rpc: async (fn, args = {}) => {
      const names = Object.keys(args), values = Object.values(args);
      const expression = `public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(",")})`;
      return { data: fn === "claim_workflow_steps" ? (await h.db.query(`select * from ${expression}`, values)).rows
        : (await h.one(`select ${expression} as r`, values)).r, error: null };
    } }, WORKFLOWS, { limit: 50 }));
    if(!allowPendingContainment)expect(summary.retried).toBe(0);
    expect(summary.failed).toBe(0);
    if (!summary.claimed) return;
  }
  throw new Error("security workflows did not settle within bounded ticks");
}

async function decision() {
  const body = DecisionBody.parse({ agent: { id: "SYNTHETIC-POSTURE" }, credential: { fingerprint }, connectionId: connection,
    action: "load.assign", resource: "loads", sensitivity: "protected" });
  const context = (await h.service(() => h.one("select public.gateway_context($1,$2,$3,$4) as c", [ws, connection, body.agent.id, fingerprint]))).c;
  const assembled = assembleDecision(context, body, new Date());
  if (!assembled.ok) throw new Error(assembled.code);
  return decide(assembled.input);
}

beforeAll(async () => {
  h = await createDb();
  await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${OTHER}'),('${MEMBER}')`);
  ws = (await h.as(OWNER, () => h.one("select public.create_workspace('posture-test','Synthetic posture test') as id"))).id;
  await h.as(OTHER, () => h.one("select public.create_workspace('posture-other','Other synthetic tenant')"));
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')", [ws, MEMBER]);
  connection = (await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Synthetic controlled app','api_gateway',true,true) returning id", [ws])).id;
  agent = (await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id,last_observed_at) values($1,'SYNTHETIC-POSTURE','Synthetic agent','internal','Synthetic owner',true,'synthetic-runtime',$2,clock_timestamp()) returning id", [ws, connection])).id;
  await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt',$3,array['load.assign'],clock_timestamp()+interval '1 day')", [ws, agent, fingerprint]);
  await h.db.query("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic dispatcher',array['load.assign'],array['loads'],clock_timestamp()+interval '1 day')", [ws, agent]);
  const telemetryKey=(await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Posture telemetry fixture','posture01','fixture',array['discovery:write']) returning id",[ws])).id;
  await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,connection,telemetryKey,JSON.stringify({idempotency_key:"posture-authenticated-telemetry",stable_id:"SYNTHETIC-POSTURE",name:"Synthetic agent",origin:"internal",owner:"Synthetic owner",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));
}, 60000);
afterAll(async () => { await h?.db.close(); });

describe("W03/W05 integrated security operations on PostgreSQL migrations", () => {
  it("blocks protected operations before current assessment and preserves four separate classifications", async () => {
    expect((await decision()).outcome).toBe("blocked");
    await drain();
    expect((await decision()).outcome).toBe("allowed");
    const assessment = await h.one("select * from public.security_assessments where agent_id=$1 order by assessed_at desc limit 1", [agent]);
    expect(assessment).toMatchObject({ identity_assurance: "unverified", authorization_status: "delegated", classification: "low_observed_risk", confidence: "reported", engine_version: 1 });
    // Identity is verified at execution by the presented credential and runtime binding,
    // while the assessment faithfully retains the registry's earlier identity observation.
    expect(assessment.evidence.supply_chain_intelligence).toBeDefined();
  });

  it("invalidates immediately on a material permission finding, automatically creates an incident, and escalates without response authority", async () => {
    await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,'SYNTHETIC-POSTURE','excessive_permissions','critical','{\"source\":\"synthetic trusted telemetry\"}')", [ws, agent]);
    expect((await decision()).outcome).toBe("blocked");
    await drain();
    expect((await decision()).outcome).toBe("blocked");
    expect((await h.one("select count(*)::int n from public.incidents where workspace_id=$1 and agent_id=$2", [ws, agent])).n).toBe(1);
    expect((await h.one("select status from public.agents where id=$1", [agent])).status).toBe("active");
    expect((await h.one("select count(*)::int n from public.notifications where workspace_id=$1 and dedupe_key like 'contain-review:%'", [ws])).n).toBe(1);
  });

  it("rejects unauthorized, cross-tenant, stale-MFA and future-MFA containment policy changes", async () => {
    const call = () => h.one("select public.configure_security_response($1,true,'critical',clock_timestamp()+interval '1 day')", [ws]);
    await expect(h.as(MEMBER, call, { aal2: true })).rejects.toThrow(/requires one of these roles/);
    await expect(h.as(OTHER, call, { aal2: true })).rejects.toThrow(/requires one of these roles/);
    await expect(h.as(OWNER, call)).rejects.toThrow(/multifactor/);
    await expect(h.as(OWNER, call, { aal2: true, mfaAgeSeconds: 1000 })).rejects.toThrow(/multifactor/);
    await expect(h.as(OWNER, call, { aal2: true, mfaAgeSeconds: -1000 })).rejects.toThrow(/multifactor/);
  });

  it("authorized local containment stays pending without downstream acknowledgment and deduplicates recovery ticks", async () => {
    await h.as(OWNER, () => h.one("select public.configure_security_response($1,true,'critical',clock_timestamp()+interval '1 day')", [ws]), { aal2: true });
    await drain(true);
    expect((await h.one("select status from public.agents where id=$1", [agent])).status).toBe("suspended");
    expect((await h.one("select count(*)::int n from public.agent_credentials where agent_id=$1 and revoked_at is null", [agent])).n).toBe(0);
    expect((await decision()).outcome).toBe("blocked");
    const incident = await h.one("select * from public.incidents where workspace_id=$1 and agent_id=$2", [ws, agent]);
    expect(incident.status).toBe("open");
    expect(incident.fencing_state).toBe("pending");
    expect(incident.connector_ack_at).toBeNull();
    expect(incident.local_block_at).not.toBeNull();
    expect(incident.provider_revoked_at).toBeNull();
    await drain(true);
    expect((await h.one("select count(*)::int n from public.evidence where incident_id=$1 and source='Workflow: incident containment'", [incident.id])).n).toBe(0);
    expect((await h.one("select count(*)::int n from app.binding_fence_requests where incident_id=$1",[incident.id])).n).toBe(1);
    expect((await h.one("select count(*)::int n from public.notifications where workspace_id=$1 and dedupe_key='fence-pending:'||$2::text",[ws,incident.id])).n).toBe(1);
  });

  it("refuses incident closure without verified remediation and recovery evidence", async () => {
    await expect(h.db.query("update public.incidents set status='closed' where workspace_id=$1 and agent_id=$2", [ws, agent])).rejects.toThrow(/verified remediation and recovery evidence/);
  });

  it("isolates assessment history and denies direct changes to evidence and runtime handlers", async () => {
    expect((await h.as(OTHER, () => h.db.query("select * from public.security_assessments where workspace_id=$1", [ws]))).rows).toHaveLength(0);
    await expect(h.as(OWNER, () => h.db.query("select public.wf_security_assess(gen_random_uuid(),gen_random_uuid())"))).rejects.toThrow(/permission denied/);
    await expect(h.db.query("update public.security_assessments set classification='low_observed_risk' where agent_id=$1", [agent])).rejects.toThrow(/append-only/);
  });

  it("recovers interrupted assessment leases without duplicating assessment history", async () => {
    await h.as(OWNER, () => h.one("select public.request_security_assessment($1,$2)", [ws, agent]));
    const claimed = await h.service(() => h.db.query<{ step_id: string; lease_token: string }>("select * from public.claim_workflow_steps(50)"));
    expect(claimed.rows.length).toBeGreaterThan(0);
    await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where workspace_id=$1 and status='leased'", [ws]);
    await drain();
    const revision = (await h.one("select security_revision from public.agents where id=$1", [agent])).security_revision;
    expect((await h.one("select count(*)::int n from public.security_assessments where agent_id=$1 and security_revision=$2", [agent, revision])).n).toBe(1);
    const stale = claimed.rows[0];
    if (!stale) throw new Error("no leased assessment step");
    const result = await h.service(() => h.one("select public.wf_security_assess($1,$2) as r", [stale.step_id, stale.lease_token]));
    expect(result.r.fenced).toBe(true);
  });
});
