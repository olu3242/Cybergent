import { beforeAll, describe, expect, it } from "vitest";
import { exportJWK, generateKeyPair } from "jose";
import { PDFDocument } from "pdf-lib";
import { collectAudit, redactAudit, scrubAudit, signAudit, verifyAudit, type AuditData } from "@/lib/audit/package";
import type { SupabaseClient } from "@supabase/supabase-js";
import { execFile } from "node:child_process";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { auditPdf } from "@/lib/audit/pdf";
import { passportKeys, passportPublicKeys } from "@/lib/identity/passport";
import { createDb } from "../scripts/db-harness.mjs";

const audit: AuditData = { type: "cybergents.accountability-audit", version: 1, generatedAt: new Date().toISOString(),
  workspace: { id: "private-workspace", name: "Private customer" }, records: {
    decisions: [{ outcome: "blocked", principal: "private@example.test", destination: "private.example", token: "secret" }],
    findings: [{ severity: "high", evidence: { private: "data" } }], agents: [], incidents: [] },
  coverage: { decisions: { exported: 1, total: 1, truncated: false } }, controls: [], limitations: ["Synthetic test data only"] };

describe("signed accountability packages", () => {
  let config: ReturnType<typeof passportKeys>;
  beforeAll(async () => {
    const pair = await generateKeyPair("ES256", { extractable: true });
    config = passportKeys(JSON.stringify({ activeKid: "audit-key", keys: [{ ...await exportJWK(pair.privateKey), kid: "audit-key" }] }));
  });
  it("redacts by allowlist rather than leaking identifiers or arbitrary evidence", () => {
    const external = redactAudit(audit), text = JSON.stringify(external);
    for (const privateValue of ["Private customer", "private-workspace", "private@example.test", "private.example", '"secret"', '"data"']) expect(text).not.toContain(privateValue);
    expect(external.distributions.decisions).toEqual({ blocked: 1 });
    expect(scrubAudit({ token: "secret", nested: { password: "secret", note: "Bearer credentials" } })).toEqual({ token: "[redacted]", nested: { password: "[redacted]", note: "[redacted credential]" } });
  });
  it("authenticates the exact exported payload and rejects changed packages and document types", async () => {
    const signed = await signAudit(redactAudit(audit), { config, issuer: "https://audit.example", id: crypto.randomUUID(), signedBy: "synthetic-reviewer" });
    const trusted = { issuer: "https://audit.example", keys: passportPublicKeys(config).keys };
    await expect(verifyAudit(signed, trusted)).resolves.toBeDefined();
    await expect(verifyAudit({ ...signed, payload: { altered: true } }, trusted)).rejects.toThrow(/modified/);
    await expect(verifyAudit(signed, { ...trusted, issuer: "https://attacker.example" })).rejects.toThrow();
  });
  it("produces a parseable multipage PDF companion without substituting it for the signed JSON", async () => {
    const signed = await signAudit(redactAudit(audit), { config, issuer: "https://audit.example", id: crypto.randomUUID(), signedBy: "synthetic-reviewer" });
    const bytes = await auditPdf({ ...signed, payload: { ...signed.payload, limitations: Array.from({ length: 80 }, (_, i) => `Synthetic limitation ${i}: a reported outcome does not establish an independently verified system of record effect.`) } });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getTitle()).toContain("accountability");
  });
  it("verifies through the standalone public-key CLI and rejects a modified exported file", async () => {
    const signed = await signAudit(redactAudit(audit), { config, issuer: "https://audit.example", id: crypto.randomUUID(), signedBy: "synthetic-reviewer" });
    const directory = await mkdtemp(join(tmpdir(), "cybergents-audit-verifier-"));
    const reportPath = join(directory, "report.json"), keysPath = join(directory, "trusted-public-keys.json");
    try {
      await writeFile(reportPath, JSON.stringify(signed)); await writeFile(keysPath, JSON.stringify(passportPublicKeys(config)));
      const run = promisify(execFile);
      const verified = await run(process.execPath, ["scripts/verify-audit.mjs", reportPath, keysPath, "https://audit.example"]);
      expect(verified.stdout).toContain("Verified signed audit snapshot");
      await writeFile(reportPath, JSON.stringify({ ...signed, payload: { tampered: true } }));
      await expect(run(process.execPath, ["scripts/verify-audit.mjs", reportPath, keysPath, "https://audit.example"])).rejects.toThrow(/Package payload mismatch/);
    } finally { await unlink(reportPath); await unlink(keysPath); await rmdir(directory); }
  });
});

describe("audit sharing, access and legal-hold database controls", () => {
  const owner = "71111111-1111-4111-8111-111111111111", reviewer = "72222222-2222-4222-8222-222222222222", outsider = "73333333-3333-4333-8333-333333333333";
  let h: Awaited<ReturnType<typeof createDb>>, ws: string, ws2: string, report: string, internal: string;
  const rpc = async (actor: string, name: string, args: unknown[]) => (await h.as(actor, () => h.one(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;
  beforeAll(async () => {
    h = await createDb();
    await h.db.exec(`insert into auth.users(id) values('${owner}'),('${reviewer}'),('${outsider}')`);
    ws = await rpc(owner, "create_workspace", ["audit-control", "Audit control"]);
    ws2 = await rpc(outsider, "create_workspace", ["audit-outside", "Outside"]);
    await h.db.exec(`insert into memberships(workspace_id,user_id,role) values('${ws}','${reviewer}','auditor')`);
    report = crypto.randomUUID(); internal = crypto.randomUUID();
    // SQL access-control fixtures use an explicit non-cryptographic signature; signing is covered above.
    for (const [id, redacted] of [[report, true], [internal, false]]) await h.service(() => h.one("select public.store_generated_audit_report($1,$2,$3,$4,$5,$6,'controlled-signature-fixture','fixture-key',now()+interval '1 hour')", [ws, owner, id, redacted, JSON.stringify(redacted ? redactAudit(audit) : audit), "a".repeat(64)]));
  }, 60_000);
  it("permits only owner-created redacted shares; rejects cross-tenant reports and expiry escalation", async () => {
    const expiry = new Date(Date.now() + 300_000).toISOString();
    await expect(rpc(reviewer, "create_audit_share", [ws, report, "b".repeat(64), expiry])).rejects.toThrow(/owner required/);
    await expect(rpc(owner, "create_audit_share", [ws, internal, "b".repeat(64), expiry])).rejects.toThrow(/redacted report/);
    await expect(rpc(outsider, "create_audit_share", [ws2, report, "b".repeat(64), expiry])).rejects.toThrow(/redacted report/);
    await expect(rpc(owner, "create_audit_share", [ws, report, "b".repeat(64), new Date(Date.now() + 8 * 86_400_000).toISOString()])).rejects.toThrow(/7 days/);
  });
  it("audits access and rejects expired and revoked bearer shares", async () => {
    const expiry = new Date(Date.now() + 300_000).toISOString();
    const share = await rpc(owner, "create_audit_share", [ws, report, "c".repeat(64), expiry]);
    await expect(rpc(owner, "read_audit_share", ["c".repeat(64)])).rejects.toThrow(/permission denied/);
    const read = await h.service(async () => (await h.one("select public.read_audit_share($1) r", ["c".repeat(64)])).r);
    expect(read.redacted).toBe(true); expect(JSON.stringify(read.payload)).not.toContain("Private customer");
    expect((await h.one("select count(*)::int n from evidence_access_log where share_id=$1 and action='share.read'", [share.id])).n).toBe(1);
    await rpc(owner, "revoke_audit_share", [ws, share.id]);
    await expect(h.service(() => h.one("select public.read_audit_share($1)", ["c".repeat(64)]))).rejects.toThrow(/unavailable/);
    const expired = await rpc(owner, "create_audit_share", [ws, report, "d".repeat(64), expiry]);
    await h.db.query("update public.audit_shares set expires_at=now()-interval '1 second' where id=$1", [expired.id]);
    await expect(h.service(() => h.one("select public.read_audit_share($1)", ["d".repeat(64)]))).rejects.toThrow(/unavailable/);
  });
  it("preserves immutable evidence and confines legal holds to the tenant owner", async () => {
    await expect(h.as(reviewer, () => h.db.query("select id from audit_reports where workspace_id=$1", [ws2]))).resolves.toMatchObject({ rows: [] });
    await expect(h.db.query("update audit_reports set payload='{}' where id=$1", [report])).rejects.toThrow(/append.only|immutable/);
    await expect(rpc(reviewer, "set_evidence_retention", [ws, 365, true, "Synthetic legal hold"])).rejects.toThrow(/owner required/);
    await expect(rpc(owner, "set_evidence_retention", [ws, 365, true, ""])).rejects.toThrow(/reason required/);
    expect(await rpc(owner, "set_evidence_retention", [ws, 365, true, "Synthetic legal hold"])).toEqual({ retentionDays: 365, legalHold: true, purgingEnabled: false });
  });
  it("collects every declared source from actual migrated SQL tables and exposes missing-source errors", async () => {
    // SQL-backed contract adapter: real migrated records, no PostgREST transport or mocked identity claims.
    const client = (missing = "") => ({ from: (table: string) => ({ select: (columns: string) => ({
      eq: (_column: string, workspace: string) => ({ limit: async (limit: number) => {
        if (table === missing) return { error: { message: "controlled outage" } };
        const data = await h.db.query(`select ${columns} from public.${table} where workspace_id=$1 limit $2`, [workspace, limit]);
        const count = await h.one(`select count(*)::int n from public.${table} where workspace_id=$1`, [workspace]);
        return { data: data.rows, count: count.n, error: null };
      } }),
      order: async () => ({ data: (await h.db.query(`select ${columns} from public.${table}`)).rows, error: null }),
    }) }) }) as unknown as SupabaseClient;
    const collected = await collectAudit(client(), { id: ws, name: "Synthetic SQL audit" });
    expect(Object.keys(collected.records)).toEqual(expect.arrayContaining(["agents", "organizations", "organizationalEvidence", "credentials", "delegations", "handshakes", "assessments", "decisions", "approvals", "findings", "incidents", "workflows", "coverage", "evidence"]));
    expect(Object.keys(collected.records)).toEqual(expect.arrayContaining(["deployments", "assignments", "assignmentRevisions", "assignmentAuthorizations", "assignmentRuns", "assignmentBudgets", "consentPolicies", "consentSubjects", "consentRecords", "approvalDelegations", "approvalWithdrawals", "emergencyAuthorizations", "specialists", "specialistAnalyses"]));
    expect(Object.keys(collected.records)).toEqual(expect.arrayContaining(["outcomeVerifiers", "noEffectAttestations"]));
    expect(collected.controls).toEqual(expect.arrayContaining([expect.objectContaining({ key: "identity", version: 1 }), expect.objectContaining({ key: "accountability", version: 1 })]));
    expect(collected.coverage.credentials?.truncated).toBe(false);
    await expect(collectAudit(client("security_assessments"), { id: ws, name: "Synthetic SQL audit" })).rejects.toThrow(/Audit source unavailable: assessments/);
  });
});
