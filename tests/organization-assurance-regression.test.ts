// Synthetic migrated SQL plus the actual signed Passport export route. No hosted
// Supabase, DNS provider, external issuer or real organization is contacted.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { exportJWK, generateKeyPair } from "jose";
import { createDb } from "../scripts/db-harness.mjs";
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
    const read = async () => h.as(owner, async () => {
      const response = await h.db.query(`select * from public.${table} where ${filters.map(([key], i) => `${key}=$${i + 1}`).join(" and ")}`, filters.map(([, value]) => value));
      if (table === "agents") for (const row of response.rows) Object.assign(row, {
        organizations: await h.one("select * from public.organizations where workspace_id=$1 and id=$2", [ws, row.organization_id]),
        delegations: [], agent_credentials: [],
      });
      return { data: JSON.parse(JSON.stringify(response.rows)), error: null };
    });
    const query = { select: () => query, eq: (key: string, value: unknown) => { if (!["slug", "id", "workspace_id", "user_id", "stable_id"].includes(key)) throw new Error("Unexpected Passport filter"); filters.push([key, value]); return query; },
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
