// Authenticated manual evidence from a checked public advisory and synthetic
// inventory. No vulnerable package is installed and no live customer/feed claim.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createDb } from "../scripts/db-harness.mjs";
import { normalizeSbom, supplyChainDigest } from "@/lib/security/supply-chain";
import { runWorkflowSteps, WORKFLOWS } from "@/lib/workflows";
import { assembleDecision, DecisionBody, type GatewayContext } from "@/lib/gateway/assemble";
import { decide } from "@/lib/engine";

const OWNER = "77000000-0000-4000-8000-000000000001", MEMBER = "77000000-0000-4000-8000-000000000002", OTHER = "77000000-0000-4000-8000-000000000003";
const observed = new Date(Date.now() - 5000).toISOString(), expires = new Date(Date.now() + 300000).toISOString(), fingerprint = "synthetic-supply-chain-credential";
let h: Awaited<ReturnType<typeof createDb>>, ws: string, agent: string, conn: string, source: string;
const userRpc = async (user: string, fn: string, args: unknown[]) => (await h.as(user, () => h.one(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;
const sbom = (version: string) => normalizeSbom({ bomFormat: "CycloneDX", specVersion: "1.6", components: [{ "bom-ref": "component-1", name: "lodash", version, purl: `pkg:npm/lodash@${version}` }] });
const ingest = (kind: string, event: string, payload: object, target: string | null = agent, time = observed, expiry = expires, digest?: string, user = OWNER) => userRpc(user, "ingest_security_intelligence", [ws, target, source, event, kind, time, expiry, digest ?? supplyChainDigest(JSON.stringify(payload)), JSON.stringify(payload)]);
async function drain() {
  await h.service(async () => {
    for (let n = 0; n < 8; n++) {
      const result = await runWorkflowSteps({ rpc: async (fn: string, args: Record<string, unknown> = {}) => {
        const names = Object.keys(args), expression = `public.${fn}(${names.map((name, i) => `${name}=>$${i + 1}`).join(",")})`;
        const values = Object.values(args).map((v) => v !== null && typeof v === "object" ? JSON.stringify(v) : v);
        return { data: fn === "claim_workflow_steps" ? (await h.db.query(`select * from ${expression}`, values)).rows : (await h.one(`select ${expression} r`, values)).r, error: null };
      } }, WORKFLOWS, { limit: 100 });
      expect(result.failed + result.retried + result.unrecorded).toBe(0); if (!result.claimed) break;
    }
  });
}
async function decision() {
  const body = DecisionBody.parse({ connectionId: conn, agent: { id: "SUPPLY-AGENT" }, credential: { fingerprint }, action: "load.assign", resource: "loads", sensitivity: "protected" });
  const context = (await h.service(() => h.one("select public.gateway_context($1,$2,$3,$4) c", [ws, conn, body.agent.id, fingerprint]))).c as GatewayContext;
  const assembled = assembleDecision(context, body, new Date()); if (!assembled.ok) throw new Error(assembled.error);
  return decide(assembled.input);
}
beforeAll(async () => {
  h = await createDb(); await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${MEMBER}'),('${OTHER}')`);
  ws = await userRpc(OWNER, "create_workspace", ["supply-chain-test", "Synthetic supply-chain test"]);
  await userRpc(OTHER, "create_workspace", ["supply-chain-other", "Other synthetic tenant"]);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')", [ws, MEMBER]);
  conn = (await userRpc(OWNER, "admin_save_connection", [ws, null, JSON.stringify({ name: "Synthetic protected app", kind: "api_gateway", can_discover: true, can_enforce: true })])).id;
  agent = (await userRpc(OWNER, "admin_save_agent", [ws, null, JSON.stringify({ stable_id: "SUPPLY-AGENT", name: "Synthetic supply agent", owner: "Synthetic operations", runtime_binding: "synthetic-runtime/v1", connection_id: conn })])).id;
  await userRpc(OWNER, "admin_add_credential", [ws, agent, JSON.stringify({ kind: "workload_jwt", fingerprint, scope: ["load.assign"], expires_at: new Date(Date.now() + 3600000).toISOString() })]);
  await userRpc(OWNER, "admin_create_delegation", [ws, agent, JSON.stringify({ principal: "Synthetic operations", actions: ["load.assign"], resources: ["loads"], expires_at: new Date(Date.now() + 3600000).toISOString() })]);
  const key = await userRpc(OWNER, "admin_issue_api_key", [ws, "Synthetic telemetry", "supchain", "a".repeat(64), "{discovery:write}", null]);
  await h.service(() => h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)", [ws, conn, key.id, JSON.stringify({ idempotency_key: "supply-telemetry-1", stable_id: "SUPPLY-AGENT", name: "Synthetic supply agent", origin: "internal", owner: "Synthetic operations", permissions: ["load.assign"], tools: ["load.assign"], confidence: "high", observed_at: observed, payload: {} })]));
  const draft = await userRpc(OWNER, "admin_create_policy_draft", [ws]);
  await userRpc(OWNER, "admin_save_policy_draft", [ws, draft.id, draft.revision, "Controlled assignment", JSON.stringify([{ name: "Controlled assignment", condition: "Synthetic protected app", priority: 1, match: { actions: ["load.assign"] }, response: "allow", required_approvals: 0, approver_roles: [] }])]);
  await userRpc(OWNER, "admin_publish_policy", [ws, draft.id, 1]);
  source = (await userRpc(OWNER, "admin_security_intelligence_source", [ws, null, "Controlled authenticated-source fixture", "https://github.com/advisories/GHSA-35jh-r3h4-6jhm", "{sbom,vulnerabilities,provider_risk}", "active"])).id;
  await drain();
}, 60000);
afterAll(async () => { await h?.db.close(); });

describe("W03 supply-chain evidence changes protected-action eligibility", () => {
  it("rejects unauthorized sources and deduplicates authenticated inventory events", async () => {
    await expect(ingest("sbom", "unauthorized-inventory", sbom("4.17.20"), agent, observed, expires, undefined, MEMBER)).rejects.toThrow(/requires one/);
    await expect(ingest("sbom", "cross-tenant-inventory", sbom("4.17.20"), agent, observed, expires, undefined, OTHER)).rejects.toThrow(/requires one/);
    const first = await ingest("sbom", "synthetic-inventory-1", sbom("4.17.20")), replay = await ingest("sbom", "synthetic-inventory-1", sbom("4.17.20"));
    expect(first.replay).toBe(false); expect(replay.replay).toBe(true);
    await expect(ingest("sbom", "synthetic-inventory-1", sbom("4.17.21"))).rejects.toThrow(/conflicting/);
    await drain(); expect((await decision()).outcome).toBe("allowed");
  });
  it("matches actual stored component inventory against attributed exact-version vulnerability evidence and blocks protected execution", async () => {
    const vulnerability = { advisories: JSON.parse(readFileSync(new URL("./fixtures/lodash-ghsa-35jh-r3h4-6jhm.json", import.meta.url), "utf8")).advisories };
    await ingest("vulnerabilities", "synthetic-advisory-1", vulnerability, null);
    expect((await h.one("select posture_valid_until from public.agents where id=$1", [agent])).posture_valid_until).toBeNull();
    await drain();
    const finding = await h.one("select severity,evidence from public.security_findings where agent_id=$1 and kind='supply_chain_vulnerability'", [agent]);
    expect(finding.severity).toBe("high"); expect(finding.evidence.matches[0].advisory_id).toBe("GHSA-35jh-r3h4-6jhm"); expect(finding.evidence.matches[0].source_id).toBe(source);
    expect((await decision()).outcome).toBe("blocked");
    const assessment = await h.one("select classification,evidence,expires_at from public.security_assessments where agent_id=$1 order by assessed_at desc limit 1", [agent]);
    expect(assessment.classification).toBe("high_risk"); expect(assessment.evidence.supply_chain_intelligence.matched_vulnerabilities).toHaveLength(1);
    expect(new Date(assessment.expires_at).getTime()).toBeLessThanOrEqual(Date.parse(expires));
  });
  it("does not let stale clean inventory overwrite newer vulnerable inventory or erase findings", async () => {
    const stale = await ingest("sbom", "stale-clean-inventory", sbom("4.17.21"), agent, new Date(Date.parse(observed) - 1000).toISOString()); expect(stale.stale).toBe(true);
    await drain(); expect((await decision()).outcome).toBe("blocked");
    expect((await h.one("select count(*)::int n from public.agent_dependency_inventories where agent_id=$1", [agent])).n).toBe(2);
    await expect(h.db.query("update public.agent_dependency_inventories set components='[]' where agent_id=$1", [agent])).rejects.toThrow(/append-only/);
  });
  it("rejects a forged payload digest and direct malformed inventory instead of trusting HTTP validation alone", async () => {
    await expect(ingest("sbom", "synthetic-inventory-1", sbom("4.17.21"), agent, observed, expires, supplyChainDigest(JSON.stringify(sbom("4.17.20"))))).rejects.toThrow(/conflicting/);
    await expect(ingest("sbom", "malformed-inventory-direct", { ...sbom("4.17.20"), components: [{ ref: "component", name: "lodash", version: "4.17.20", purl: "pkg:npm/lodash@4.17.20", command: "untrusted-data-is-not-a-tool" }] })).rejects.toThrow(/invalid normalized component/);
  });
  it("preserves newer state at equal timestamps and treats expired inventory as missing evidence", async () => {
    const equal = await ingest("sbom", "equal-time-inventory", sbom("4.17.21")); expect(equal.stale).toBe(true);
    expect((await h.one("select jsonb_array_length(app.supply_chain_matches($1,$2)) n", [ws, agent])).n).toBe(1);
    await ingest("sbom", "expired-inventory-source", sbom("4.17.20"), agent, new Date(Date.parse(observed) + 2000).toISOString(), new Date(Date.now() - 1000).toISOString());
    await drain();
    expect((await h.one("select app.supply_chain_missing($1,$2) missing", [ws, agent])).missing).toBe(true);
    expect((await decision()).outcome).toBe("blocked");
  });
  it("attributes provider risk and treats source revocation as missing evidence rather than verified safety", async () => {
    await ingest("provider_risk", "synthetic-provider-1", { provider: "Synthetic runtime provider", summary: "Controlled source reports an unresolved high-severity dependency exposure", severity: "high", reference: "https://synthetic-intelligence.invalid/provider/1" });
    await drain(); expect((await h.one("select severity from public.security_findings where agent_id=$1 and kind='provider_risk'", [agent])).severity).toBe("high");
    await userRpc(OWNER, "admin_security_intelligence_source", [ws, source, "Controlled authenticated-source fixture", "https://github.com/advisories/GHSA-35jh-r3h4-6jhm", "{sbom,vulnerabilities,provider_risk}", "revoked"]);
    await drain();
    const assessment = await h.one("select evidence from public.security_assessments where agent_id=$1 order by assessed_at desc limit 1", [agent]);
    expect(assessment.evidence.supply_chain_intelligence.missing_or_expired).toBe(true);
    expect((await decision()).outcome).toBe("blocked");
    await expect(ingest("sbom", "revoked-source-inventory", sbom("4.17.21"))).rejects.toThrow(/unavailable/);
  });
});
