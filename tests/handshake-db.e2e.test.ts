// PostgreSQL-compatible PGlite integration; synthetic data, not hosted issuer validation.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";

const OWNER = "74000000-0000-4000-8000-000000000001", MEMBER = "74000000-0000-4000-8000-000000000002", OTHER = "74000000-0000-4000-8000-000000000003";
const EXPIRES = new Date(Date.now() + 600000).toISOString();
let h: Awaited<ReturnType<typeof createDb>>, ws: string, otherWs: string, sequence = 0;
const issuerBody = (label: string) => ({ name: label, issuer: `https://${label}.invalid`, audience: "cybergents", jwks_uri: `https://${label}.invalid/keys`, allowed_actions: ["load.assign"], allowed_resources: ["loads"], require_dpop: true });
async function issuer(label: string) { return (await h.as(OWNER, () => h.one("select public.admin_save_trusted_issuer($1,null,$2::jsonb) r", [ws, JSON.stringify(issuerBody(label))]))).r; }
function handshake(issuerId: string, extra: { workspace?: string; subject?: string; jti?: string; fingerprint?: string; stableId?: string; delegation?: object | null; revision?: number; proofJti?: string | null } = {}) {
  const n = ++sequence;
  return h.one("select public.record_external_handshake($1,$2,$3,'cybergents',$4,$5,$9::timestamptz,$6,'Synthetic external agent',$7::jsonb,$8::jsonb) r", [
    extra.workspace ?? ws, issuerId, extra.subject ?? `subject-${n}`, extra.jti ?? `credential-${n}`, extra.fingerprint ?? n.toString(16).padStart(64, "0"), extra.stableId ?? `EXT-SYNTHETIC-${n}`,
    extra.delegation ? JSON.stringify(extra.delegation) : null, JSON.stringify({ issuer_revision: extra.revision ?? 1, proof_jti: extra.proofJti === undefined ? `proof-${n}` : extra.proofJti, proof_jkt: "synthetic-proof-key" }), EXPIRES,
  ]);
}
beforeAll(async () => {
  h = await createDb();
  await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${MEMBER}'),('${OTHER}')`);
  ws = (await h.as(OWNER, () => h.one("select public.create_workspace('handshake-db','Synthetic handshake') id"))).id;
  otherWs = (await h.as(OTHER, () => h.one("select public.create_workspace('handshake-other','Other synthetic tenant') id"))).id;
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')", [ws, MEMBER]);
}, 60000);
afterAll(async () => { await h?.db.close(); });

describe("W02 tenant, replay and delegated-authority database boundaries", () => {
  it("limits issuer administration to a tenant owner or security administrator", async () => {
    const body = JSON.stringify(issuerBody("unauthorized"));
    await expect(h.as(MEMBER, () => h.one("select public.admin_save_trusted_issuer($1,null,$2::jsonb)", [ws, body]))).rejects.toThrow(/requires one/);
    await expect(h.as(OTHER, () => h.one("select public.admin_save_trusted_issuer($1,null,$2::jsonb)", [ws, body]))).rejects.toThrow(/requires one/);
    await expect(h.as(OWNER, () => h.one("insert into public.trusted_identity_issuers(workspace_id,name,issuer,audience,jwks_uri) values($1,'x','https://x.invalid','x','https://x.invalid/keys')", [ws]))).rejects.toThrow(/permission denied/);
    await h.service(async () => {
      expect((await h.db.query("select * from public.trusted_identity_issuers where workspace_id=$1", [ws])).rows).toEqual([]);
      await expect(h.one("insert into public.trusted_identity_issuers(workspace_id,name,issuer,audience,jwks_uri) values($1,'x','https://x.invalid','x','https://x.invalid/keys')", [ws])).rejects.toThrow(/permission denied/);
    });
    const i = await issuer("authorized");
    expect(i.revision).toBe(1);
    expect((await h.as(OTHER, () => h.db.query("select * from public.trusted_identity_issuers where id=$1", [i.id]))).rows).toHaveLength(0);
  });

  it("keeps identity separate from delegated authority and requires proof of possession", async () => {
    const i = await issuer("identity-only");
    await expect(h.as(OWNER, () => handshake(i.id))).rejects.toThrow(/permission denied/);
    await h.service(async () => {
      await expect(handshake(i.id, { proofJti: null })).rejects.toThrow(/proof of possession/);
      const result = (await handshake(i.id)).r;
      expect(result.identity).toBe("verified"); expect(result.delegation_recorded).toBe(false);
      expect((await h.one("select count(*)::int n from public.delegations where agent_id=$1", [result.agent_id])).n).toBe(0);
      await expect(handshake(i.id, { workspace: otherWs })).rejects.toThrow(/issuer unavailable/);
    });
  });

  it("reserves replay identifiers atomically without duplicate credentials or identities", async () => {
    const i = await issuer("concurrent-replay");
    await h.service(async () => {
      const attempts = await Promise.allSettled([handshake(i.id, { jti: "same-jti", subject: "same-subject" }), handshake(i.id, { jti: "same-jti", subject: "same-subject" })]);
      expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(attempts.filter((r) => r.status === "rejected")).toHaveLength(1);
      expect((await h.one("select count(*)::int n from public.external_handshakes where issuer_id=$1", [i.id])).n).toBe(1);
      expect((await h.one("select count(*)::int n from public.external_identity_bindings where issuer_id=$1", [i.id])).n).toBe(1);
      await expect(handshake(i.id, { jti: "fresh-credential", proofJti: "same-proof" })).resolves.toBeDefined();
      await expect(handshake(i.id, { proofJti: "same-proof" })).rejects.toThrow(/duplicate key/);
    });
  });

  it("scopes subjects and replay identifiers to an issuer and never overwrites internal agents", async () => {
    const a = await issuer("issuer-scope-a"), b = await issuer("issuer-scope-b");
    const internal = (await h.as(OWNER, () => h.one("select public.admin_save_agent($1,null,$2::jsonb) r", [ws, JSON.stringify({ stable_id: "INTERNAL-COLLISION", name: "Synthetic internal agent", origin: "internal" })]))).r;
    await h.service(async () => {
      const first = (await handshake(a.id, { subject: "same-subject", jti: "same-jti" })).r;
      const second = (await handshake(b.id, { subject: "same-subject", jti: "same-jti" })).r;
      expect(first.agent_id).not.toBe(second.agent_id);
      await expect(handshake(a.id, { stableId: "INTERNAL-COLLISION" })).rejects.toThrow(/collision/);
      expect((await h.one("select origin,identity from public.agents where id=$1", [internal.id])).origin).toBe("internal");
    });
  });

  it("does not revive revoked credentials and invalidates in-flight issuer verification after edits", async () => {
    const i = await issuer("rotation"), fp = "e".repeat(64);
    const result = await h.service(() => handshake(i.id, { fingerprint: fp, subject: "rotate-subject" }));
    await h.as(OWNER, () => h.one("select public.admin_save_trusted_issuer($1,$2,$3::jsonb)", [ws, i.id, JSON.stringify({ ...issuerBody("rotation"), jwks_uri: "https://rotation.invalid/new-keys" })]));
    await h.service(async () => {
      expect((await h.one("select revoked_at from public.agent_credentials where fingerprint=$1", [fp])).revoked_at).not.toBeNull();
      await expect(handshake(i.id, { revision: 1 })).rejects.toThrow(/issuer unavailable/);
      await expect(handshake(i.id, { revision: 2, fingerprint: fp, subject: "rotate-subject" })).rejects.toThrow(/revoked/);
      expect((await h.one("select revoked_at from public.external_handshakes where id=$1", [result.r.handshake_id])).revoked_at).not.toBeNull();
    });
  });

  it("rejects issuer scope expansion and recursively revokes child authority", async () => {
    const i = await issuer("delegated-chain");
    const authority = { principal: "Synthetic operator", represented_principal: "Synthetic principal", actions: ["load.assign"], resources: ["loads"] };
    await h.service(async () => {
      await expect(handshake(i.id, { delegation: { ...authority, actions: ["load.delete"] } })).rejects.toThrow(/exceeds issuer authority/);
      const parent = (await handshake(i.id, { delegation: authority })).r;
      const delegation = await h.one("select id from public.delegations where agent_id=$1", [parent.agent_id]);
      const child = (await handshake(i.id, { delegation: { ...authority, parent_delegation_id: delegation.id } })).r;
      await h.db.query("update public.delegations set revoked_at=clock_timestamp() where id=$1", [delegation.id]);
      expect((await h.one("select revoked_at from public.delegations where agent_id=$1", [child.agent_id])).revoked_at).not.toBeNull();
      await expect(handshake(i.id, { delegation: { ...authority, parent_delegation_id: delegation.id } })).rejects.toThrow(/originating authority/);
    });
  });
});
