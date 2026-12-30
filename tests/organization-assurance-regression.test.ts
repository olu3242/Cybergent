// Synthetic migrated SQL plus the actual signed Passport export route. No hosted
// Supabase, DNS provider, external issuer or real organization is contacted.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import { exportJWK, generateKeyPair } from "jose";
import { createDb } from "../scripts/db-harness.mjs";
import { agentProjectionSql } from "./agent-projection-fixture";
import { createSupabaseRepo } from "@/lib/data/supabase-repo";
import { passportKeys, passportPublicKeys, verifyPassport } from "@/lib/identity/passport";
const state = vi.hoisted(() => ({ client: null as unknown, signingKeys: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => state.client }));
vi.mock("@/lib/env", () => ({ env: { get CG_PASSPORT_SIGNING_KEYS() { return state.signingKeys; }, NEXT_PUBLIC_SITE_URL: "https://local.cybergents.invalid" } }));
import { POST as exportPassport } from "@/app/api/v1/workspaces/[slug]/passports/[stableId]/export/route";

const owner = "79000000-0000-4000-8000-000000000001", reviewer = "79000000-0000-4000-8000-000000000002", outsider = "79000000-0000-4000-8000-000000000003";
let h: Awaited<ReturnType<typeof createDb>>, ws: string;
const expires = () => new Date(Date.now() + 86_400_000).toISOString();
const rpc = async (actor: string | null, name: string, args: unknown[]) => (await h.as(actor, () => h.one(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;

async function assuredOrganization(name: string) {
  const expiry = expires();
  const org = await rpc(owner, "save_organization", [ws, null, name, "synthetic.example", "OV-0", "under_review", null]);
  const challenge = await rpc(owner, "begin_organization_domain_challenge", [ws, org.id]);
  await h.service(() => h.one("select public.complete_organization_domain_challenge($1,$2,$3,$4)", [ws, challenge.id, owner, challenge.value]));
  const evidence: Record<string, string> = {};
  for (const kind of ["business_registration", "representative_authority"]) {
    evidence[kind] = (await rpc(owner, "add_organization_evidence", [ws, org.id, kind, "Controlled fixture", `SYNTHETIC-${kind}`, "reported", expiry, "{}"])).id;
    await rpc(reviewer, "review_organization_evidence", [ws, evidence[kind], true]);
  }
  await rpc(owner, "save_organization", [ws, org.id, name, "synthetic.example", "OV-2", "verified", expiry]);
  return { id: org.id, evidence, expiry, name };
}

beforeAll(async () => {
  h = await createDb();
  await h.db.query("insert into auth.users(id) values($1),($2),($3)", [owner, reviewer, outsider]);
  ws = await rpc(owner, "create_workspace", ["rc1-assurance", "Synthetic RC1 assurance"]);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')", [ws, reviewer]);
  const pair = await generateKeyPair("ES256", { extractable: true });
  state.signingKeys = JSON.stringify({ activeKid: "rc1-synthetic", keys: [{ ...await exportJWK(pair.privateKey), kid: "rc1-synthetic" }] });
  // SQL-backed Supabase contract adapter: all authenticated reads and writes use
  // real RLS; only PostgREST network transport is replaced.
  state.client = { auth: { getUser: async () => ({ data: { user: { id: owner } } }) }, from: (table: string) => {
    if (!["workspaces", "memberships", "agents", "passport_exports"].includes(table)) throw new Error("Unexpected Passport table");
    const filters: [string, unknown][] = [];
    let projection = "*", ordered = false;
    const read = async () => h.as(owner, async () => {
      const response = await h.db.query(`select ${projection} from public.${table} b where ${filters.map(([key], i) => `b.${key}=$${i + 1}`).join(" and ")}${ordered ? " order by b.stable_id" : ""}`, filters.map(([, value]) => value));
      return { data: JSON.parse(JSON.stringify(response.rows)), error: null };
    });
    const query = { select: (selected: string) => {
      if (table === "agents") {
        const sql = agentProjectionSql(selected, "b");
        if (!sql) throw new Error("Unexpected agent projection");
        projection = sql;
      }
      return query;
    }, eq: (key: string, value: unknown) => { if (!["slug", "id", "workspace_id", "user_id", "stable_id"].includes(key)) throw new Error("Unexpected Passport filter"); filters.push([key, value]); return query; },
      order: (key: string) => { if (table !== "agents" || key !== "stable_id") throw new Error("Unexpected sort"); ordered = true; return query; },
      maybeSingle: async () => { const response = await read(); return { ...response, data: response.data[0] ?? null }; },
      then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) => read().then(resolve, reject),
      insert: async (record: Record<string, unknown>) => {
        if (table !== "passport_exports") throw new Error("Unexpected Passport mutation");
        const columns = Object.keys(record);
        await h.as(owner, () => h.db.query(`insert into public.passport_exports(${columns.join(",")}) values(${columns.map((_, i) => `$${i + 1}`).join(",")})`, Object.values(record).map(value => value && typeof value === "object" ? JSON.stringify(value) : value)));
        return { error: null };
      } };
    return query;
  } };
}, 60_000);
afterAll(async () => { await h?.db.close(); });

async function signedClaims(stableId: string) {
    const response = await exportPassport(new Request("https://local.cybergents.invalid/api", {
      method: "POST", headers: { host: "local.cybergents.invalid", "content-type": "application/json" }, body: "{}",
    }), { params: Promise.resolve({ slug: "rc1-assurance", stableId }) });
    expect(response.status, await response.clone().text()).toBe(201);
    const manifest = await response.json();
    const verified = await verifyPassport(manifest.signature, {
      issuer: "https://local.cybergents.invalid", keys: passportPublicKeys(passportKeys(state.signingKeys)).keys,
    });
    const stored = await h.one("select expires_at from public.passport_exports where id=$1 and workspace_id=$2", [manifest.id, ws]);
    expect(new Date(stored.expires_at).toISOString()).toBe(manifest.expiresAt);
    expect(verified.payload.exp).toBe(Math.floor(Date.parse(manifest.expiresAt) / 1000));
    const { agent } = verified.payload.passport as { agent: { identity: string; organization: { effectiveAssurance: string; effectiveStatus: string } | null } };
    return { agent, expiresAt: manifest.expiresAt, exportId: manifest.id };
}

describe("internal passport credential lifecycle", () => {
  async function issuedIdentity(stableId: string) {
    const { agent, expiresAt } = await signedClaims(stableId);
    return { identity: agent.identity, expiresAt };
  }

  it("uses the last current credential for bound issuance and recomputes after each authorized revocation", async () => {
    const stableId = "B62-BOUND";
    const agent = await h.one("insert into public.agents(workspace_id,stable_id,name,origin,runtime_binding) values($1,$2,'Synthetic bound workload','internal','fixture-runtime') returning id", [ws, stableId]);
    async function registerCredential(minutes: number) {
      const expiry = new Date(Date.now() + minutes * 60_000).toISOString();
      const credential = await rpc(owner, "admin_add_credential", [ws, agent.id, {
        kind: "workload_jwt", fingerprint: `B62-SYNTHETIC-${minutes}`, scope: ["fixture.read"], expires_at: expiry,
      }]);
      return { id: credential.id, expiry };
    }
    const earlier = await registerCredential(4);
    const later = await registerCredential(8);
    expect(await issuedIdentity(stableId)).toEqual({ identity: "verified", expiresAt: later.expiry });
    await rpc(owner, "admin_revoke_credential", [ws, later.id]);
    expect(await issuedIdentity(stableId)).toEqual({ identity: "verified", expiresAt: earlier.expiry });
    await rpc(owner, "admin_revoke_credential", [ws, earlier.id]);
    expect((await issuedIdentity(stableId)).identity).toBe("unverified");
  });

  it("retains the assessment deadline for partial identity and disregards an expired credential and stored identity label", async () => {
    const stableId = "B62-UNBOUND";
    const assessmentExpiry = new Date(Date.now() + 120_000).toISOString();
    const agent = await h.one("insert into public.agents(workspace_id,stable_id,name,origin,identity,passport_expires_at) values($1,$2,'Synthetic unbound workload','internal','verified',$3) returning id", [ws, stableId, assessmentExpiry]);
    await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,expires_at) values($1,$2,'workload_jwt','B62-SYNTHETIC-EXPIRED',now() - interval '1 minute')", [ws, agent.id]);
    expect(await issuedIdentity(stableId)).toEqual({ identity: "unverified", expiresAt: assessmentExpiry });
    await rpc(owner, "admin_add_credential", [ws, agent.id, {
      kind: "workload_jwt", fingerprint: "B62-SYNTHETIC-PARTIAL", scope: ["fixture.read"], expires_at: expires(),
    }]);
    expect(await issuedIdentity(stableId)).toEqual({ identity: "partial", expiresAt: assessmentExpiry });
  });
});

describe("current evidence for signed external and organizational claims", () => {
  it("returns an empty agent lookup and surfaces a failed detail read", async () => {
    const workspace = { id: ws, slug: "rc1-assurance", name: "Synthetic", mode: "live" } as const;
    const repo = createSupabaseRepo(state.client as SupabaseClient, workspace);
    expect(await repo.agent("B62-ABSENT")).toBeNull();
    const failing = { select: () => failing, eq: () => failing,
      maybeSingle: async () => ({ data: null, error: { message: "Synthetic relation error" } }) };
    const unavailable = createSupabaseRepo({ from: () => failing } as unknown as SupabaseClient, workspace);
    await expect(unavailable.agent("B62-ABSENT")).rejects.toThrow("Synthetic relation error");
  });

  it("uses only the bound verifier receipt and matching credential on the registry, detail and export paths", async () => {
    const stableId = "B62-EXTERNAL";
    const config = { name: "Synthetic current issuer", issuer: "https://b62.invalid", audience: "cybergents",
      jwks_uri: "https://b62.invalid/keys", require_dpop: true };
    const issuer = await rpc(owner, "admin_save_trusted_issuer", [ws, null, config]);
    const repo = createSupabaseRepo(state.client as SupabaseClient, { id: ws, slug: "rc1-assurance", name: "Synthetic", mode: "live" });
    const expiry = new Date(Date.now() + 600_000).toISOString();
    async function recordVerifiedHandshake(sequence: number, target = stableId) {
      const verification = { issuer_revision: issuer.revision, proof_jkt: "synthetic-bound-key", proof_jti: `proof-${sequence}` };
      const fingerprint = sequence.toString(16).padStart(64, "0");
      const result = await h.service(() => h.one("select public.record_external_handshake($1,$2,$6,'cybergents',$3,$4,$5,$6,'Synthetic external agent',null,$7::jsonb) r",
        [ws, issuer.id, `jti-${sequence}`, fingerprint, expiry, target, JSON.stringify(verification)]));
      return { agentId: result.r.agent_id, fingerprint };
    }
    async function readClaims(expected: string, target = stableId) {
      expect((await repo.agents()).find(a => a.stableId === target)?.identity).toBe(expected);
      expect((await repo.agent(target))?.identity).toBe(expected);
      const signed = await signedClaims(target);
      expect(signed.agent.identity).toBe(expected);
      return signed;
    }
    const first = await recordVerifiedHandshake(1);
    const earlier = new Date(Date.now() + 120_000).toISOString();
    // Simulate an independently shortened credential lifetime while its verifier receipt remains valid.
    await h.db.query("update public.agent_credentials set expires_at=$1 where workspace_id=$2 and agent_id=$3 and fingerprint=$4", [earlier, ws, first.agentId, first.fingerprint]);
    const historical = await readClaims("verified");
    expect(historical.expiresAt).toBe(earlier);
    await rpc(owner, "admin_add_credential", [ws, first.agentId,
      { kind: "signed_request", fingerprint: "B62-UNRELATED-CREDENTIAL", scope: [], expires_at: expires() }]);
    const matching = await h.one("select id from public.agent_credentials where workspace_id=$1 and fingerprint=$2", [ws, first.fingerprint]);
    await rpc(owner, "admin_revoke_credential", [ws, matching.id]);
    await readClaims("unverified");
    await recordVerifiedHandshake(2);
    expect((await readClaims("verified")).expiresAt).toBe(expiry);
    const suspended = await recordVerifiedHandshake(3, "B62-SUSPENSION");
    await readClaims("verified", "B62-SUSPENSION");
    await rpc(owner, "admin_save_agent", [ws, suspended.agentId, { name: "Synthetic suspended agent", status: "suspended" }]);
    await readClaims("unverified", "B62-SUSPENSION");
    await rpc(owner, "admin_save_trusted_issuer", [ws, issuer.id, { ...config, status: "revoked" }]);
    await readClaims("unverified");
    expect((await h.one("select identity from public.agents where id=$1", [first.agentId])).identity).toBe("verified");
    expect((await h.one("select payload->'agent'->>'identity' identity from public.passport_exports where id=$1", [historical.exportId])).identity).toBe("verified");
  });

  it("caps signed organizational assurance at its own independently reviewed deadline", async () => {
    const org = await assuredOrganization("Synthetic shorter organization validity");
    const expiresAt = new Date(Date.now() + 120_000).toISOString();
    await rpc(owner, "save_organization", [ws, org.id, org.name, "synthetic.example", "OV-2", "verified", expiresAt]);
    const stableId = "B62-ORGANIZATION";
    const agent = await h.one("insert into public.agents(workspace_id,stable_id,name,origin,runtime_binding,organization_id) values($1,$2,'Synthetic organization agent','internal','fixture-runtime',$3) returning id", [ws, stableId, org.id]);
    await rpc(owner, "admin_add_credential", [ws, agent.id, { kind: "workload_jwt", fingerprint: "B62-ORG-CREDENTIAL", scope: [], expires_at: expires() }]);
    const signed = await signedClaims(stableId);
    expect(signed.agent.identity).toBe("verified");
    expect(signed.agent.organization).toMatchObject({ effectiveStatus: "verified", effectiveAssurance: "OV-2" });
    expect(signed.expiresAt).toBe(expiresAt);
    await rpc(owner, "save_organization", [ws, org.id, org.name, "synthetic.example", "OV-0", "verified", null]);
    expect((await signedClaims(stableId)).agent.organization).toMatchObject({ effectiveStatus: "unverified", effectiveAssurance: "OV-0" });
  });
});

describe("RC01-ID-002 organization evidence review reversal", () => {
  it("exports a signed OV-0 Passport after supporting proof is rejected and fences posture", async () => {
    const org = await assuredOrganization("Synthetic rejected evidence");
    const agent = await h.one("insert into public.agents(workspace_id,stable_id,name,origin,organization_id) values($1,'RC1-REASSESS','Synthetic passport','internal',$2) returning id,security_revision", [ws, org.id]);
    await rpc(reviewer, "review_organization_evidence", [ws, org.evidence.business_registration, false]);
    expect(BigInt((await h.one("select security_revision from public.agents where id=$1", [agent.id])).security_revision)).toBeGreaterThan(BigInt(agent.security_revision));
    const response = await exportPassport(new Request("https://local.cybergents.invalid/api", { method: "POST", headers: { host: "local.cybergents.invalid", "content-type": "application/json" }, body: "{}" }), { params: Promise.resolve({ slug: "rc1-assurance", stableId: "RC1-REASSESS" }) });
    expect(response.status, await response.clone().text()).toBe(201);
    const manifest = await response.json();
    const verified = await verifyPassport(manifest.signature, { issuer: "https://local.cybergents.invalid", keys: passportPublicKeys(passportKeys(state.signingKeys)).keys });
    expect((verified.payload.passport as { agent: { organization: unknown } }).agent.organization).toMatchObject({ assurance: "OV-0", status: "under_review", effectiveAssurance: "OV-0" });
  });

  it("requires an explicit reassessment despite alternative valid evidence and preserves reviewer boundaries", async () => {
    const org = await assuredOrganization("Synthetic alternatives");
    const alternative = (await rpc(owner, "add_organization_evidence", [ws, org.id, "business_registration", "Controlled alternative", "SYNTHETIC-ALTERNATIVE", "reported", org.expiry, "{}"])).id;
    await expect(rpc(owner, "review_organization_evidence", [ws, alternative, true])).rejects.toThrow(/independent reviewer/);
    await expect(rpc(outsider, "review_organization_evidence", [ws, alternative, true])).rejects.toThrow(/permission denied/);
    await expect(rpc(null, "review_organization_evidence", [ws, alternative, true])).rejects.toThrow(/permission denied/);
    await expect(h.service(() => h.one("select public.review_organization_evidence($1,$2,true)", [ws, alternative]))).rejects.toThrow(/permission denied/);
    await expect(rpc(reviewer, "review_organization_evidence", [ws, alternative, null])).rejects.toThrow(/decision required/);
    await rpc(reviewer, "review_organization_evidence", [ws, alternative, true]);
    await rpc(reviewer, "review_organization_evidence", [ws, org.evidence.business_registration, false]);
    expect(await h.one("select assurance,status from public.organizations where id=$1", [org.id])).toEqual({ assurance: "OV-0", status: "under_review" });
    await rpc(owner, "save_organization", [ws, org.id, org.name, "synthetic.example", "OV-2", "verified", org.expiry]);
    const unverified = (await rpc(owner, "add_organization_evidence", [ws, org.id, "other", "Controlled unrelated", "SYNTHETIC-UNVERIFIED", "reported", org.expiry, "{}"])).id;
    await rpc(reviewer, "review_organization_evidence", [ws, unverified, false]);
    expect(await h.one("select assurance,status from public.organizations where id=$1", [org.id])).toEqual({ assurance: "OV-2", status: "verified" });
  });

  it("keeps organization revocation when a previously verified proof is rejected", async () => {
    const org = await assuredOrganization("Synthetic revoked organization");
    await rpc(owner, "save_organization", [ws, org.id, org.name, "synthetic.example", "OV-2", "revoked", org.expiry]);
    const revoked = await h.one("select revoked_at from public.organizations where id=$1", [org.id]);
    await rpc(reviewer, "review_organization_evidence", [ws, org.evidence.business_registration, false]);
    expect(await h.one("select assurance,status,revoked_at from public.organizations where id=$1", [org.id])).toEqual({ assurance: "OV-0", status: "revoked", revoked_at: revoked.revoked_at });
  });

  it("repairs existing stale current assurance without changing valid or revoked organizations", async () => {
    const org = await assuredOrganization("Synthetic historical repair");
    // Simulate the already persisted baseline defect without invoking the fixed RPC.
    await h.db.query("update public.organization_evidence set assurance='unknown' where id=$1", [org.evidence.business_registration]);
    const valid = await assuredOrganization("Synthetic valid retained");
    const migration = await readFile(new URL("../supabase/migrations/20261215002332_rc1_organization_review_invalidation.sql", import.meta.url), "utf8");
    await h.db.exec(migration);
    expect(await h.one("select assurance,status from public.organizations where id=$1", [org.id])).toEqual({ assurance: "OV-0", status: "under_review" });
    expect(await h.one("select assurance,status from public.organizations where id=$1", [valid.id])).toEqual({ assurance: "OV-2", status: "verified" });
  });
});
