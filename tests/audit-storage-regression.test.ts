// Synthetic SQL fixtures, with legacy records seeded under the original access policy.
// Every harness owns a fresh isolated PGlite or loopback PostgreSQL database.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exportJWK, generateKeyPair } from "jose";
import { createDb, type HarnessDatabase } from "../scripts/db-harness.mjs";
import { redactAudit, signAudit, verifyAudit, type AuditData } from "@/lib/audit/package";
import { passportKeys, passportPublicKeys } from "@/lib/identity/passport";

const migration = "20261215004015_rc1_audit_report_provenance.sql";
const owner = "78000000-0000-4000-8000-000000000001", admin = "78000000-0000-4000-8000-000000000002";
const auditor = "78000000-0000-4000-8000-000000000003", outsider = "78000000-0000-4000-8000-000000000004";
const analyst = "78000000-0000-4000-8000-000000000005";
const ws = "78000000-0000-4000-8000-000000000010", ws2 = "78000000-0000-4000-8000-000000000011";
const legacyId = "78000000-0000-4000-8000-000000000020", legacyTokenHash = "e".repeat(64);
let h: Awaited<ReturnType<typeof createDb>>, config: ReturnType<typeof passportKeys>;
let legacy: Awaited<ReturnType<typeof signAudit>>, beforeLegacy: Record<string, unknown>, beforeShare: Record<string, unknown>;
const payload: AuditData = { type: "cybergents.accountability-audit", version: 1, generatedAt: new Date().toISOString(),
  workspace: { id: ws, name: "Synthetic audit storage" }, records: { decisions: [], agents: [], findings: [], incidents: [] },
  coverage: {}, controls: [], limitations: ["Synthetic local fixture"] };
const rpc = async (actor: string | null, name: string, args: unknown[]) => (await h.as(actor, () => h.one(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;
const storeArgs = (actor: string, report: Awaited<ReturnType<typeof signAudit>>, workspace = ws) =>
  [workspace, actor, report.id, true, JSON.stringify(report.payload), report.payloadHash, report.signature, report.kid, report.expiresAt];
const storeSql = "select public.store_generated_audit_report($1,$2,$3,$4,$5,$6,$7,$8,$9) id";
async function signed() { return signAudit(redactAudit(payload), { config, issuer: "https://audit-storage.invalid", id: crypto.randomUUID(), signedBy: auditor }); }
async function seedLegacy(db: HarnessDatabase) {
  await db.query("insert into auth.users(id) values($1),($2),($3),($4),($5)", [owner, admin, auditor, outsider, analyst]);
  await db.query("insert into public.workspaces(id,slug,name) values($1,'rc1-audit-storage','Synthetic audit storage'),($2,'rc1-audit-other','Synthetic other tenant')", [ws, ws2]);
  await db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'owner'),($1,$3,'security_admin'),($1,$4,'auditor'),($1,$5,'analyst'),($6,$7,'owner')", [ws, owner, admin, auditor, analyst, ws2, outsider]);
  // Exercise the formerly allowed direct reviewer insert before applying the fix.
  await db.exec(`set role authenticated; select set_config('request.jwt.claims','${JSON.stringify({ sub: auditor, role: "authenticated" })}',false)`);
  try {
    await db.query("insert into public.audit_reports(id,workspace_id,redacted,payload,payload_hash,signature,kid,created_by,expires_at) values($1,$2,true,$3,$4,$5,$6,$7,$8)", [legacy.id, ws, JSON.stringify(legacy.payload), legacy.payloadHash, legacy.signature, legacy.kid, auditor, legacy.expiresAt]);
    await db.exec(`select set_config('request.jwt.claims','${JSON.stringify({ sub: owner, role: "authenticated" })}',false)`);
    await db.query("select public.create_audit_share($1,$2,$3,now()+interval '5 minutes')", [ws, legacy.id, legacyTokenHash]);
  } finally { await db.exec("reset role; select set_config('request.jwt.claims','',false)"); }
  beforeLegacy = (await db.query("select to_jsonb(r) snapshot from public.audit_reports r where id=$1", [legacy.id])).rows[0]!.snapshot;
  beforeShare = (await db.query("select to_jsonb(s) snapshot from public.audit_shares s where report_id=$1", [legacy.id])).rows[0]!.snapshot;
}

beforeAll(async () => {
  const pair = await generateKeyPair("ES256", { extractable: true });
  config = passportKeys(JSON.stringify({ activeKid: "storage-fixture", keys: [{ ...await exportJWK(pair.privateKey), kid: "storage-fixture" }] }));
  legacy = await signAudit(redactAudit(payload), { config, issuer: "https://audit-storage.invalid", id: legacyId, signedBy: auditor });
  h = await createDb({ beforeMigration: async ({ db, file }) => { if (file === migration) await seedLegacy(db); } });
}, 60_000);
afterAll(async () => { await h?.db.close(); });

describe("RC01-ID-003 trusted audit storage", () => {
  it("denies direct inserts and storage RPC execution to every user role and anonymous callers", async () => {
    const report = await signed();
    const insert = () => h.one("insert into public.audit_reports(id,workspace_id,redacted,payload,payload_hash,signature,kid,created_by,expires_at,provenance) values($1,$2,true,$3,$4,$5,$6,$7,$8,'server_generated_v1')", [report.id, ws, JSON.stringify(report.payload), report.payloadHash, report.signature, report.kid, auditor, report.expiresAt]);
    for (const actor of [owner, admin, auditor, analyst, outsider, null]) {
      await expect(h.as(actor, insert)).rejects.toThrow(/permission denied/);
      await expect(h.as(actor, () => h.one(storeSql, storeArgs(auditor, report)))).rejects.toThrow(/permission denied/);
    }
    await expect(h.service(insert)).rejects.toThrow(/permission denied/);
    expect((await h.one("select count(*)::int n from public.audit_reports where id=$1", [report.id])).n).toBe(0);
  });

  it("stores signed server exports for each current reviewer, logs atomically and retains user-scoped reads", async () => {
    for (const actor of [owner, admin, auditor]) {
      const report = await signed();
      expect((await h.service(() => h.one(storeSql, storeArgs(actor, report)))).id).toBe(report.id);
      const row = await h.one("select * from public.audit_reports where id=$1", [report.id]);
      expect(row).toMatchObject({ created_by: actor, provenance: "server_generated_v1", redacted: true, payload_hash: report.payloadHash, signature: report.signature });
      await expect(verifyAudit({ payload: row.payload, payloadHash: row.payload_hash, signature: row.signature }, { issuer: "https://audit-storage.invalid", keys: passportPublicKeys(config).keys })).resolves.toBeDefined();
      expect((await h.one("select count(*)::int n from public.evidence_access_log where report_id=$1 and actor_id=$2 and action='export'", [report.id, actor])).n).toBe(1);
      for (const reader of [owner, admin, auditor]) expect((await h.as(reader, () => h.db.query("select id from public.audit_reports where id=$1", [report.id]))).rows).toEqual([{ id: report.id }]);
      for (const reader of [outsider, analyst]) expect((await h.as(reader, () => h.db.query("select id from public.audit_reports where id=$1", [report.id]))).rows).toEqual([]);
      await expect(h.as(null, () => h.db.query("select id from public.audit_reports where id=$1", [report.id]))).rejects.toThrow(/permission denied/);
      await expect(h.service(() => h.one(storeSql, storeArgs(actor, report)))).rejects.toThrow(/duplicate key/);
      expect((await h.one("select count(*)::int n from public.evidence_access_log where report_id=$1 and action='export'", [report.id])).n).toBe(1);
    }
  });

  it("rejects actors without a current reviewer membership in the requested tenant", async () => {
    const report = await signed();
    for (const actor of [outsider, analyst]) await expect(h.service(() => h.one(storeSql, storeArgs(actor, report)))).rejects.toThrow(/current evidence reviewer/);
    await expect(h.service(() => h.one(storeSql, storeArgs(auditor, report, ws2)))).rejects.toThrow(/current evidence reviewer/);
    await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2 and role='auditor'", [ws, auditor]);
    try { await expect(h.service(() => h.one(storeSql, storeArgs(auditor, report)))).rejects.toThrow(/current evidence reviewer/); }
    finally { await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'auditor')", [ws, auditor]); }
    expect((await h.one("select count(*)::int n from public.evidence_access_log where report_id=$1", [report.id])).n).toBe(0);
    expect((await h.one("select count(*)::int n from public.audit_reports where id=$1", [report.id])).n).toBe(0);
  });

  it("preserves immutable legacy rows and offline verification while refusing old and new shares", async () => {
    const stored = await h.one("select to_jsonb(r) snapshot from public.audit_reports r where id=$1", [legacy.id]);
    expect(stored.snapshot).toEqual({ ...beforeLegacy, provenance: null });
    expect((await h.one("select to_jsonb(s) snapshot from public.audit_shares s where report_id=$1", [legacy.id])).snapshot).toEqual(beforeShare);
    await expect(verifyAudit(legacy, { issuer: "https://audit-storage.invalid", keys: passportPublicKeys(config).keys })).resolves.toBeDefined();
    await expect(rpc(owner, "create_audit_share", [ws, legacy.id, "f".repeat(64), new Date(Date.now() + 60_000).toISOString()])).rejects.toThrow(/regenerate legacy reports/);
    await expect(h.service(() => h.one("select public.read_audit_share($1)", [legacyTokenHash]))).rejects.toThrow(/regenerate legacy reports/);
    await expect(h.db.query("update public.audit_reports set provenance='server_generated_v1' where id=$1", [legacy.id])).rejects.toThrow(/append.only|immutable/);
    await expect(h.db.query("delete from public.audit_reports where id=$1", [legacy.id])).rejects.toThrow(/append.only|immutable/);
    expect((await h.one("select count(*)::int n from public.evidence_access_log where report_id=$1 and action='share.read'", [legacy.id])).n).toBe(0);
    expect((await h.one("select to_jsonb(r) snapshot from public.audit_reports r where id=$1", [legacy.id])).snapshot).toEqual({ ...beforeLegacy, provenance: null });
  });

  it("rolls the report insert back if the export access log cannot be appended", async () => {
    const report = await signed();
    await h.db.exec("create function app.test_export_log_failure() returns trigger language plpgsql as $$ begin if new.action='export' then raise exception 'controlled export log failure'; end if; return new; end $$; create trigger test_export_log_failure before insert on public.evidence_access_log for each row execute function app.test_export_log_failure()");
    try { await expect(h.service(() => h.one(storeSql, storeArgs(auditor, report)))).rejects.toThrow(/controlled export log failure/); }
    finally { await h.db.exec("drop trigger test_export_log_failure on public.evidence_access_log; drop function app.test_export_log_failure()"); }
    expect((await h.one("select count(*)::int n from public.audit_reports where id=$1", [report.id])).n).toBe(0);
  });
});
