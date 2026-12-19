// Actual handshake route, API-key hashing/authentication, JOSE/DPoP, database rate
// limiter and recording RPC. Supabase network transport and JWKS download only
// are controlled fixtures. This is not commercial-provider or hosted verification.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { calculateJwkThumbprint, createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { createDb } from "../scripts/db-harness.mjs";
import { generateApiKey, hmacHex } from "@/lib/keys";
const state = vi.hoisted(() => { process.env.CG_HASH_PEPPER = "handshake-route-synthetic-pepper"; return { client: null as any, resolver: null as any, unavailable: false }; }); // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => state.client }));
vi.mock("@/lib/identity/handshake", async (original) => ({ ...await original<typeof import("@/lib/identity/handshake")>(), fetchTrustedJwks: async () => { if (state.unavailable) throw new Error("Controlled issuer outage"); return state.resolver; } }));
import { POST } from "@/app/api/v1/handshake/route";

const OWNER = "76000000-0000-4000-8000-000000000001";
let h: Awaited<ReturnType<typeof createDb>>, ws: string, issuerId: string, key: string, wrongScope: string;
let issuerKeys: Awaited<ReturnType<typeof generateKeyPair>>, proofKeys: Awaited<ReturnType<typeof generateKeyPair>>, proofJwk: Awaited<ReturnType<typeof exportJWK>>, jkt: string;
let counter = 0;
const url = "https://local.cybergents.invalid/api/v1/handshake";
async function credential(delegation?: object, options: { expired?: boolean; proofId?: string; subject?: string } = {}) {
  const n = ++counter;
  const jwt = await new SignJWT({ cnf: { jkt }, ...(delegation ? { cybergents_delegation: delegation } : {}) }).setProtectedHeader({ alg: "ES256", kid: "controlled-issuer-key" }).setSubject(options.subject ?? `synthetic-agent-${n}`).setJti(`credential-${n}`).setIssuedAt().setIssuer("https://controlled-issuer.invalid").setAudience("cybergents").setExpirationTime(Math.floor(Date.now() / 1000) + (options.expired ? -1 : 300)).sign(issuerKeys.privateKey);
  const ath = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jwt))).toString("base64url");
  const proof = await new SignJWT({ htm: "POST", htu: url, ath }).setProtectedHeader({ alg: "ES256", typ: "dpop+jwt", jwk: proofJwk }).setJti(options.proofId ?? `proof-${n}`).setIssuedAt().sign(proofKeys.privateKey);
  return { jwt, proof };
}
const send = (c: { jwt: string; proof: string }, body: object = {}, apiKey = key) => POST(new Request(url, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", DPoP: c.proof }, body: JSON.stringify({ issuerId, jwt: c.jwt, ...body }) }));

beforeAll(async () => {
  h = await createDb(); await h.db.query("insert into auth.users(id) values($1)", [OWNER]);
  ws = (await h.as(OWNER, () => h.one("select public.create_workspace('handshake-route','Synthetic route verification') id"))).id;
  issuerId = (await h.as(OWNER, () => h.one("select public.admin_save_trusted_issuer($1,null,$2::jsonb) r", [ws, JSON.stringify({ name: "Controlled issuer", issuer: "https://controlled-issuer.invalid", audience: "cybergents", jwks_uri: "https://controlled-issuer.invalid/keys", allowed_actions: ["load.assign"], allowed_resources: ["loads"] })]))).r.id;
  for (const [scopes, name] of [[["handshake:write"], "handshake"], [["discovery:write"], "wrong-scope"]] as const) {
    const generated = generateApiKey();
    const hash = await hmacHex("handshake-route-synthetic-pepper", generated.key);
    await h.as(OWNER, () => h.one("select public.admin_issue_api_key($1,$2,$3,$4,$5,null)", [ws, name, generated.prefix, hash, scopes]));
    if (name === "handshake") key = generated.key; else wrongScope = generated.key;
  }
  issuerKeys = await generateKeyPair("ES256"); proofKeys = await generateKeyPair("ES256"); proofJwk = await exportJWK(proofKeys.publicKey); jkt = await calculateJwkThumbprint(proofJwk);
  state.resolver = createLocalJWKSet({ keys: [{ ...await exportJWK(issuerKeys.publicKey), kid: "controlled-issuer-key", alg: "ES256" }] });
  state.client = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      const names = Object.keys(args); if (!/^[a-z_]+$/.test(fn) || names.some((n) => !/^p_[a-z_]+$/.test(n))) throw new Error("Invalid controlled SQL identifier");
      try { return { data: await h.service(async () => (await h.one(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(",")}) r`, Object.values(args).map((v) => v && typeof v === "object" ? JSON.stringify(v) : v))).r), error: null }; }
      catch (error) { return { data: null, error: { code: (error as { code: string }).code, message: (error as Error).message } }; }
    },
    from: (table: string) => {
      if (table !== "trusted_identity_issuers") throw new Error("Unexpected controlled table");
      const filters: [string, unknown][] = [];
      const query = { select: () => query, eq: (name: string, value: unknown) => { if (!["id", "workspace_id"].includes(name)) throw new Error("Invalid filter"); filters.push([name, value]); return query; }, maybeSingle: async () => ({ data: await h.service(() => h.one(`select * from public.trusted_identity_issuers where ${filters.map(([name], i) => `${name}=$${i + 1}`).join(" and ")}`, filters.map(([, v]) => v))), error: null }) };
      return query;
    },
  };
}, 60000);
afterAll(async () => { await h?.db.close(); });

describe("W02 handshake route with actual API-key auth and database rate limiter", () => {
  it("rejects missing authentication and a key without handshake scope", async () => {
    const c = await credential();
    expect((await send(c, {}, "invalid-key")).status).toBe(401);
    expect((await send(c, {}, wrongScope)).status).toBe(403);
  });
  it("establishes cryptographic identity without inventing delegated authority and rejects unsigned delegation", async () => {
    const c = await credential(), response = await send(c); expect(response.status, await response.clone().text()).toBe(201);
    const result = await response.json(); expect(result.identity).toBe("verified"); expect(result.delegation_recorded).toBe(false);
    expect((await h.one("select count(*)::int n from public.delegations where agent_id=$1", [result.agent_id])).n).toBe(0);
    expect((await send(await credential(), { delegation: { principal: "Attacker", representedPrincipal: "Business", actions: ["load.assign"], resources: ["loads"] } })).status).toBe(401);
  });
  it("accepts signed narrow authority, rejects replay and prevents signed privilege expansion", async () => {
    const delegation = { principal: "Synthetic operator", representedPrincipal: "Synthetic business", actions: ["load.assign"], resources: ["loads"] };
    const c = await credential(delegation), response = await send(c); expect(response.status, await response.clone().text()).toBe(201);
    expect((await response.json()).delegation_recorded).toBe(true);
    const replay = await send(c); expect(replay.status).toBe(401); expect((await replay.json()).code).toBe("CREDENTIAL_REPLAY");
    expect((await send(await credential({ ...delegation, actions: ["load.delete"] }))).status).toBe(401);
  });
  it("fails closed on expiry, missing proof and unavailable issuer keys", async () => {
    expect((await send(await credential(undefined, { expired: true }))).status).toBe(401);
    const c = await credential(); expect((await send({ ...c, proof: "" })).status).toBe(401);
    state.unavailable = true; expect((await send(await credential())).status).toBe(503); state.unavailable = false;
  });
});
