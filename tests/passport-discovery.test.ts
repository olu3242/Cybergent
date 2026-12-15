import { beforeAll, describe, expect, it } from "vitest";
import { exportJWK, generateKeyPair, type JWK } from "jose";
import { passportKeys, passportPublicKeys, signPassport, verifyPassport } from "@/lib/identity/passport";
import { createDb } from "../scripts/db-harness.mjs";

describe("independently verifiable Security Passport", () => {
  let config: ReturnType<typeof passportKeys>;
  let publicKeys: JWK[];
  const now = new Date("2026-12-14T12:00:00Z");
  beforeAll(async () => {
    const pair = await generateKeyPair("ES256", { extractable: true });
    const key = { ...await exportJWK(pair.privateKey), kid: "passport-2026" };
    config = passportKeys(JSON.stringify({ activeKid: key.kid, keys: [key] }));
    publicKeys = passportPublicKeys(config).keys;
  });
  it("verifies with public keys without disclosing signing material", async () => {
    const signed = await signPassport({ agent: "SYNTHETIC-1", identity: "unverified" }, { config, issuer: "https://cybergents.example", exportId: "export-1", signedBy: "reviewer-1", now });
    const verified = await verifyPassport(signed.token, { issuer: "https://cybergents.example", keys: publicKeys, now });
    expect(verified.payload.passport).toEqual({ agent: "SYNTHETIC-1", identity: "unverified" });
    expect(publicKeys[0]).not.toHaveProperty("d");
  });
  it("rejects tampering, wrong issuer, expiry and known export revocation", async () => {
    const signed = await signPassport({ agent: "SYNTHETIC-2" }, { config, issuer: "https://cybergents.example", exportId: "export-2", signedBy: "reviewer-1", now });
    const parts = signed.token.split(".");
    parts[1] = Buffer.from(JSON.stringify({ passport: { agent: "attacker" } })).toString("base64url");
    await expect(verifyPassport(parts.join("."), { issuer: "https://cybergents.example", keys: publicKeys, now })).rejects.toThrow();
    await expect(verifyPassport(signed.token, { issuer: "https://other.example", keys: publicKeys, now })).rejects.toThrow();
    await expect(verifyPassport(signed.token, { issuer: "https://cybergents.example", keys: publicKeys, now: new Date(now.getTime() + 3_600_001) })).rejects.toThrow();
    await expect(verifyPassport(signed.token, { issuer: "https://cybergents.example", keys: publicKeys, now, revokedExportIds: new Set(["export-2"]) })).rejects.toThrow(/revoked/);
  });
  it("supports rotation while retaining old verification keys", async () => {
    const signed = await signPassport({ agent: "SYNTHETIC-3" }, { config, issuer: "https://cybergents.example", exportId: "export-3", signedBy: "reviewer-1", now });
    const nextPair = await generateKeyPair("ES256", { extractable: true });
    const next = { ...await exportJWK(nextPair.privateKey), kid: "passport-next" };
    const rotated = passportKeys(JSON.stringify({ activeKid: next.kid, keys: [...publicKeys, next] }));
    await expect(verifyPassport(signed.token, { issuer: "https://cybergents.example", keys: passportPublicKeys(rotated).keys, now })).resolves.toBeDefined();
    await expect(verifyPassport(signed.token, { issuer: "https://cybergents.example", keys: [{ ...await exportJWK(nextPair.publicKey), kid: next.kid }], now })).rejects.toThrow(/unavailable/);
    expect(() => passportKeys(JSON.stringify({ activeKid: "missing", keys: publicKeys }))).toThrow(/unavailable/);
  });
});

describe("W01 real migration controls in PGlite (synthetic records)", () => {
  const owner = "61111111-1111-4111-8111-111111111111", reviewer = "62222222-2222-4222-8222-222222222222", other = "63333333-3333-4333-8333-333333333333";
  let h: Awaited<ReturnType<typeof createDb>>, ws: string, ws2: string, connection: string, connection2: string, key: string;
  const rpc = async (actor: string, name: string, args: unknown[]) => (await h.as(actor, () => h.one(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) r`, args))).r;
  beforeAll(async () => {
    h = await createDb();
    await h.db.exec(`insert into auth.users(id) values('${owner}'),('${reviewer}'),('${other}')`);
    ws = await rpc(owner, "create_workspace", ["w01-control", "W01 control"]);
    ws2 = await rpc(other, "create_workspace", ["w01-other", "Other"]);
    await h.db.exec(`insert into memberships(workspace_id,user_id,role) values('${ws}','${reviewer}','security_admin')`);
    connection = (await h.one("insert into public.connections(workspace_id,name,kind,can_discover) values($1,'Telemetry','activity_feed',true) returning id", [ws])).id;
    connection2 = (await h.one("insert into public.connections(workspace_id,name,kind,can_discover) values($1,'Second source','activity_feed',true) returning id", [ws])).id;
    key = (await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Discovery','w01disco','test-hash',array['discovery:write']) returning id", [ws])).id;
  }, 60_000);
  const event = (overrides: Record<string, unknown> = {}) => ({ stable_id: "W01-AGENT", name: "Synthetic telemetry agent", origin: "internal", owner: "Claimed owner", permissions: ["admin"], tools: ["load.assign"], confidence: "high", observed_at: new Date(Date.now() - 60_000).toISOString(), idempotency_key: "w01-event-1", ...overrides });
  const ingest = (data: unknown, source?: string) => h.service(async () => (await h.one("select public.ingest_discovery_event($1,$2,$3,$4) r", [ws, source ?? connection, key, JSON.stringify(data)])).r);
  it("source reporting never verifies ownership or identity and stale records cannot overwrite inventory", async () => {
    const current = event();
    await ingest(current);
    const agent = await h.one("select * from public.agents where workspace_id=$1 and stable_id='W01-AGENT'", [ws]);
    expect(agent).toMatchObject({ identity: "unverified", operator_verified: false, owner: null, observed_owner: "Claimed owner", observed_permissions: ["admin"] });
    const stale = await ingest(event({ idempotency_key: "w01-old-event", observed_at: new Date(Date.now() - 600_000).toISOString(), permissions: [], owner: "Stale owner" }));
    expect(stale.stale).toBe(true);
    expect((await h.one("select observed_owner from public.agents where id=$1", [agent.id])).observed_owner).toBe("Claimed owner");
    expect((await h.one("select count(*)::int n from public.delegations where agent_id=$1", [agent.id])).n).toBe(0);
  });
  it("deduplicates matching source events and rejects changed payload under the same source key", async () => {
    const e = event({ stable_id: "W01-REPLAY", idempotency_key: "w01-replay-event" });
    await ingest(e);
    expect((await ingest(e)).replay).toBe(true);
    await expect(ingest({ ...e, owner: "Conflicting owner" })).rejects.toThrow(/different content/);
    expect((await ingest(e, connection2)).replay).toBe(false);
  });
  it("rejects cross-tenant source selection and finding changes without remediation evidence", async () => {
    await expect(h.service(() => h.one("select public.ingest_discovery_event($1,$2,$3,$4)", [ws2, connection, key, JSON.stringify(event())]))).rejects.toThrow(/unavailable or revoked|not authorized/);
    const finding = await h.one("select id from public.security_findings where workspace_id=$1 limit 1", [ws]);
    await expect(rpc(other, "review_security_finding", [ws, finding.id, "resolved", "SYNTHETIC-REMEDIATION"])).rejects.toThrow(/permission denied/);
    await expect(rpc(owner, "review_security_finding", [ws, finding.id, "resolved", ""])).rejects.toThrow(/evidence reference/);
    expect((await rpc(owner, "review_security_finding", [ws, finding.id, "reviewing", "SYNTHETIC-REMEDIATION"])).status).toBe("reviewing");
  });
  it("requires DNS control and independent organizational evidence; OV-3 remains unavailable", async () => {
    const org = await rpc(owner, "save_organization", [ws, null, "Synthetic business", "synthetic.example", "OV-0", "under_review", null]);
    await expect(rpc(owner, "save_organization", [ws, org.id, "Synthetic business", "synthetic.example", "OV-3", "verified", new Date(Date.now() + 60_000).toISOString()])).rejects.toThrow(/OV-3/);
    const expires = new Date(Date.now() + 86_400_000).toISOString();
    await expect(rpc(owner, "save_organization", [ws, org.id, "Synthetic business", "synthetic.example", "OV-1", "verified", expires])).rejects.toThrow(/domain-control/);
    const challenge = await rpc(owner, "begin_organization_domain_challenge", [ws, org.id]);
    await expect(rpc(owner, "complete_organization_domain_challenge", [ws, challenge.id, owner, challenge.value])).rejects.toThrow(/permission denied/);
    // A controlled service-side DNS observation fixture; no real domain control is claimed.
    await h.service(() => h.one("select public.complete_organization_domain_challenge($1,$2,$3,$4)", [ws, challenge.id, owner, challenge.value]));
    for (const kind of ["business_registration", "representative_authority"]) {
      const evidence = await rpc(owner, "add_organization_evidence", [ws, org.id, kind, "Controlled fixture", `SYNTHETIC-${kind}`, "reported", expires, "{}"]);
      await expect(rpc(owner, "review_organization_evidence", [ws, evidence.id, true])).rejects.toThrow(/independent reviewer/);
      await rpc(reviewer, "review_organization_evidence", [ws, evidence.id, true]);
    }
    expect((await rpc(owner, "save_organization", [ws, org.id, "Synthetic business", "synthetic.example", "OV-2", "verified", expires])).assurance).toBe("OV-2");
    const evidence = await h.one("select id from organization_evidence where organization_id=$1 and kind='business_registration'", [org.id]);
    await rpc(reviewer, "revoke_organization_evidence", [ws, evidence.id]);
    expect(await h.one("select assurance,status from organizations where id=$1", [org.id])).toEqual({ assurance: "OV-0", status: "under_review" });
  });

  it("invalidates organizational assurance when a reviewer rejects previously verified supporting evidence", async () => {
    const org = await rpc(owner, "save_organization", [ws, null, "Synthetic reassessment", "reassessment.example", "OV-0", "under_review", null]);
    const expires = new Date(Date.now() + 86_400_000).toISOString();
    const challenge = await rpc(owner, "begin_organization_domain_challenge", [ws, org.id]);
    await h.service(() => h.one("select public.complete_organization_domain_challenge($1,$2,$3,$4)", [ws, challenge.id, owner, challenge.value]));
    let businessEvidence: string | undefined;
    for (const kind of ["business_registration", "representative_authority"]) {
      const evidence = await rpc(owner, "add_organization_evidence", [ws, org.id, kind, "Controlled fixture", `SYNTHETIC-REASSESS-${kind}`, "reported", expires, "{}"]);
      await rpc(reviewer, "review_organization_evidence", [ws, evidence.id, true]);
      if (kind === "business_registration") businessEvidence = evidence.id;
    }
    await rpc(owner, "save_organization", [ws, org.id, "Synthetic reassessment", "reassessment.example", "OV-2", "verified", expires]);
    await rpc(reviewer, "review_organization_evidence", [ws, businessEvidence, false]);
    expect(await h.one("select assurance,status from organizations where id=$1", [org.id])).toEqual({ assurance: "OV-0", status: "under_review" });
    await expect(rpc(owner, "save_organization", [ws, org.id, "Synthetic reassessment", "reassessment.example", "OV-2", "verified", expires])).rejects.toThrow(/independently reviewed/);
  });
});
