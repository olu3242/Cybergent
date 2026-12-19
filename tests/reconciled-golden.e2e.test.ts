// Newly reconciled GS21 and GS24 coverage. Real migrated SQL/workflow state;
// issuer and organizational assertions are controlled fixtures, not hosted identity/UAT.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";
import { supplyChainDigest } from "@/lib/security/supply-chain";
import { createHash } from "node:crypto";

const owner = "a1111111-1111-4111-8111-111111111111", other = "a2222222-2222-4222-8222-222222222222";
let h: Awaited<ReturnType<typeof createDb>>, ws: string, otherWs: string;
const rpc = async (actor: string, name: string, args: unknown[]) => (await h.as(actor, () => h.one(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;
async function drain() {
  await h.service(async () => {
    for (let i = 0; i < 12; i++) {
      const result = await runWorkflowSteps({ rpc: async (name, args = {}) => {
        const expression = `public.${name}(${Object.keys(args).map((key, j) => `${key}=>$${j + 1}`).join(",")})`;
        const values = Object.values(args).map((v) => typeof v === "object" && v !== null ? JSON.stringify(v) : v);
        return { data: name === "claim_workflow_steps" ? (await h.db.query(`select * from ${expression}`, values)).rows : (await h.one(`select ${expression} r`, values)).r, error: null };
      } }, WORKFLOWS, { limit: 100 });
      expect(result.failed + result.retried + result.unrecorded).toBe(0);
      if (!result.claimed) return;
    }
    throw new Error("Golden scenario workflow queue did not settle");
  });
}
beforeAll(async () => {
  h = await createDb();
  await h.db.query("insert into auth.users(id) values($1),($2)", [owner, other]);
  ws = await rpc(owner, "create_workspace", ["golden-enterprise-a", "Synthetic enterprise A"]);
  otherWs = await rpc(other, "create_workspace", ["golden-enterprise-b", "Synthetic enterprise B"]);
}, 60_000);
afterAll(async () => { await h?.db.close(); });

describe("reconciled golden scenarios with meaningful joined workflows", () => {
  it("GS21 propagates attributed provider compromise only to explicit current dependencies in the same tenant/source and handles expiry/revocation", async () => {
    const source = await rpc(owner, "admin_security_intelligence_source", [ws, null, "Synthetic provider inventory authority", "https://source.example/provider-directory", "{provider_risk}", "active"]);
    const secondSource = await rpc(owner, "admin_security_intelligence_source", [ws, null, "Independent source scope", "https://other-source.example/providers", "{provider_risk}", "active"]);
    const outsiderSource = await rpc(other, "admin_security_intelligence_source", [otherWs, null, "Synthetic provider inventory authority", "https://source.example/provider-directory", "{provider_risk}", "active"]);
    const members: { id: string; ws: string; actor: string; source: string; ref: string }[] = [];
    for (const [index, tenant, actor, src, ref] of [
      [1, ws, owner, source.id, "provider:runtime-42"], [2, ws, owner, source.id, "provider:runtime-42"],
      [3, ws, owner, source.id, "provider:unrelated-77"], [4, ws, owner, secondSource.id, "provider:runtime-42"],
      [5, otherWs, other, outsiderSource.id, "provider:runtime-42"],
    ] as const) {
      const connection = (await rpc(actor, "admin_save_connection", [tenant, null, JSON.stringify({ name: `Provider probe ${index}`, kind: "api_gateway", can_discover: true, can_enforce: true })])).id;
      const agent = await rpc(actor, "admin_save_agent", [tenant, null, JSON.stringify({ stable_id: `GS21-AGENT-${index}`, name: `Synthetic provider agent ${index}`, owner: "Synthetic owner", runtime_binding: "synthetic-worker", connection_id: connection })]);
      await rpc(actor, "admin_add_credential", [tenant, agent.id, JSON.stringify({ kind: "workload_jwt", fingerprint: `gs21-synthetic-credential-${index}`, scope: ["load.read"], expires_at: new Date(Date.now() + 3_600_000).toISOString() })]);
      await rpc(actor, "admin_create_delegation", [tenant, agent.id, JSON.stringify({ principal: "Synthetic dispatch", actions: ["load.read"], resources: ["loads"], expires_at: new Date(Date.now() + 3_600_000).toISOString() })]);
      const telemetryKey = await rpc(actor, "admin_issue_api_key", [tenant, "Golden scenario telemetry", `gs21000${index}`, "f".repeat(64), "{discovery:write}", null, connection, false]);
      await h.service(() => h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)", [tenant, connection, telemetryKey.id, JSON.stringify({
        idempotency_key: `gs21-authenticated-telemetry-${index}`, stable_id: `GS21-AGENT-${index}`, name: `Synthetic provider agent ${index}`,
        origin: "internal", owner: "Synthetic owner", permissions: ["load.read"], tools: ["load.read"], confidence: "high", observed_at: new Date().toISOString(), payload: { synthetic: true },
      })]));
      members.push({ id: agent.id, ws: tenant, actor, source: src, ref });
    }
    const observed = new Date(Date.now() - 10_000).toISOString(), expires = new Date(Date.now() + 300_000).toISOString();
    const submit = (member: typeof members[number], event: string, severity: string, time: string, expiry: string, providerRef = member.ref) => {
      const payload = { provider: "Same display name does not confer a dependency", providerRef, summary: "Controlled source observation", severity, reference: "https://source.example/observations/controlled" };
      return rpc(member.actor, "ingest_security_intelligence", [member.ws, member.id, member.source, event, "provider_risk", time, expiry, supplyChainDigest(JSON.stringify(payload)), JSON.stringify(payload)]);
    };
    for (const [index, member] of members.entries()) await submit(member, `gs21-membership-${index}`, "low", observed, expires);
    await drain();
    const before = new Map((await h.db.query("select id,security_revision,posture_classification from agents where id=any($1::uuid[])", [members.map((m) => m.id)])).rows.map((a) => [String(a.id), { security_revision: a.security_revision, posture_classification: a.posture_classification }]));
    for (const member of members) expect(before.get(member.id)?.posture_classification).toBe("low_observed_risk");
    const primary = members[0]!, dependent = members[1]!, riskExpiry = new Date(Date.now() + 60_000).toISOString();
    await submit(primary, "gs21-provider-compromised", "critical", new Date(Date.now() - 2000).toISOString(), riskExpiry);
    expect((await h.one("select posture_valid_until from agents where id=$1", [dependent.id])).posture_valid_until).toBeNull();
    await drain();
    for (const member of [primary, dependent]) {
      const state = await h.one("select posture_classification,posture_valid_until from agents where id=$1", [member.id]);
      expect(state.posture_classification).toBe("critical_risk");
      expect(Date.parse(state.posture_valid_until)).toBeLessThanOrEqual(Date.parse(riskExpiry));
      const finding = await h.one("select evidence from security_findings where agent_id=$1 and kind='provider_risk'", [member.id]);
      expect(finding.evidence.observations.some((o: { origin_agent_id: string; source_id: string }) => o.origin_agent_id === primary.id && o.source_id === source.id)).toBe(true);
    }
    for (const unrelated of members.slice(2)) {
      const state = await h.one("select security_revision,posture_classification from agents where id=$1", [unrelated.id]);
      expect(state.posture_classification).toBe("low_observed_risk"); expect(state.security_revision).toBe(before.get(unrelated.id)?.security_revision);
      expect((await h.one("select count(*)::int n from security_findings where agent_id=$1 and kind='provider_risk'", [unrelated.id])).n).toBe(0);
    }
    await submit(primary, "gs21-expired-provider-observation", "low", new Date(Date.now() - 1000).toISOString(), new Date(Date.now() - 500).toISOString());
    await drain();
    expect((await h.one("select app.supply_chain_missing($1,$2) missing", [ws, dependent.id])).missing).toBe(true);
    expect((await h.one("select posture_classification from agents where id=$1", [dependent.id])).posture_classification).not.toBe("low_observed_risk");
    await rpc(owner, "admin_security_intelligence_source", [ws, source.id, source.name, source.reference, "{provider_risk}", "revoked"]);
    await drain();
    expect((await h.one("select app.supply_chain_missing($1,$2) missing", [ws, dependent.id])).missing).toBe(true);
    await expect(submit(primary, "gs21-revoked-source", "low", new Date().toISOString(), expires)).rejects.toThrow(/unavailable/);
  }, 60_000);

  it("GS24 lets two tenant owners establish distinct bounded issuer/organization records without shared data or expanded delegated authority", async () => {
    const organizationA = await rpc(owner, "save_organization", [ws, null, "Synthetic enterprise A organization", "enterprise-a.example", "OV-0", "under_review", null]);
    const organizationB = await rpc(other, "save_organization", [otherWs, null, "Synthetic enterprise B organization", "enterprise-b.example", "OV-0", "under_review", null]);
    const issuerConfig = (audience: string, action: string) => ({ name: "Explicitly selected partner", issuer: "https://partner.example", audience,
      jwks_uri: "https://partner.example/.well-known/jwks.json", algorithms: ["ES256"], allowed_actions: [action], allowed_resources: ["loads"], require_dpop: true });
    const a = await rpc(owner, "admin_save_trusted_issuer", [ws, null, JSON.stringify(issuerConfig("tenant-a-only", "load.read"))]);
    const b = await rpc(other, "admin_save_trusted_issuer", [otherWs, null, JSON.stringify(issuerConfig("tenant-b-only", "load.assign"))]);
    expect(a.id).not.toBe(b.id);
    const record = (workspace: string, issuer: string, audience: string, action: string, ref: string, parent?: string) => h.service(async () => (await h.one(
      "select public.record_external_handshake($1,$2,'same-partner-subject',$3,$4,$5,$6,'SAME-EXTERNAL-ID','Synthetic partner agent',$7::jsonb,$8::jsonb) r",
      [workspace, issuer, audience, ref, createHash("sha256").update(workspace + ref).digest("hex"), new Date(Date.now() + 300_000).toISOString(),
        JSON.stringify({ principal: "Synthetic partner principal", represented_principal: "Synthetic business principal", actions: [action], resources: ["loads"], ...(parent ? { parent_delegation_id: parent } : {}) }),
        JSON.stringify({ issuer_revision: 1, proof_jti: ref, proof_jkt: "controlled-proof-key-fixture" })],
    )).r);
    const agentA = await record(ws, a.id, "tenant-a-only", "load.read", "gs24-proof-a");
    const agentB = await record(otherWs, b.id, "tenant-b-only", "load.assign", "gs24-proof-b");
    expect(agentA.agent_id).not.toBe(agentB.agent_id);
    expect((await h.as(owner, () => h.db.query("select id from agents where workspace_id=$1", [otherWs]))).rows).toHaveLength(0);
    expect((await h.as(other, () => h.db.query("select id from organizations where workspace_id=$1", [ws]))).rows).toHaveLength(0);
    await expect(rpc(other, "admin_save_trusted_issuer", [ws, a.id, JSON.stringify(issuerConfig("tenant-a-only", "load.assign"))])).rejects.toThrow(/requires one/);
    await expect(record(otherWs, a.id, "tenant-a-only", "load.read", "gs24-cross-tenant-issuer")).rejects.toThrow(/issuer unavailable/);
    await expect(record(ws, a.id, "tenant-a-only", "load.assign", "gs24-authority-expansion")).rejects.toThrow(/exceeds issuer authority/);
    const delegationA = await h.one("select id from delegations where agent_id=$1", [agentA.agent_id]);
    await expect(record(otherWs, b.id, "tenant-b-only", "load.assign", "gs24-cross-tenant-parent", delegationA.id)).rejects.toThrow(/originating authority/);
    await expect(h.db.query("update agents set organization_id=$1 where id=$2", [organizationB.id, agentA.agent_id])).rejects.toThrow(/foreign key/);
    await h.db.query("update agents set organization_id=$1 where id=$2", [organizationA.id, agentA.agent_id]);
    expect((await h.one("select assurance,status from organizations where id=$1", [organizationA.id]))).toEqual({ assurance: "OV-0", status: "under_review" });
    // Explicit issuer trust does not promote unsupported organization evidence.
    expect((await h.one("select actions from delegations where agent_id=$1", [agentA.agent_id])).actions).toEqual(["load.read"]);
  });
});
