import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createDb } from "../scripts/db-harness.mjs";
import { PERSONAS } from "@/lib/personas";

let h: Awaited<ReturnType<typeof createDb>>;
const identities = new Map(PERSONAS.map(persona => [persona.key, randomUUID()]));
const user = (key: string) => identities.get(key)!;
const otherOwner = randomUUID(), digest = "83".repeat(32);
type Fixture = { workspace: string; connection: string; agent: string; credential: string; delegation: string; key: string; draft: string; specialist: string; evidence: number; request: string };
let own: Fixture, other: Fixture;
const sql = async (query: string, args: unknown[] = []) => (await h.one(query, args)).result;

async function fixture(owner: string, slug: string): Promise<Fixture> {
  const workspace = (await h.as(owner, () => h.one("select public.create_workspace($1,'Synthetic persona permissions') id", [slug]))).id;
  const connection = (await h.one("insert into public.connections(workspace_id,name,kind) values($1,'Synthetic gateway','api_gateway') returning id", [workspace])).id;
  const agent = (await h.one("insert into public.agents(workspace_id,stable_id,name,origin,connection_id) values($1,'PERSONA-FIXTURE','Synthetic persona agent','internal',$2) returning id", [workspace, connection])).id;
  const credential = (await h.one("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,expires_at) values($1,$2,'synthetic',$3,clock_timestamp()+interval '1 day') returning id", [workspace, agent, `sha256:${slug}`])).id;
  const delegation = (await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic principal',array['invoice.export'],array['invoices'],clock_timestamp()+interval '1 day') returning id", [workspace, agent])).id;
  const key = (await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,connection_id) values($1,'Synthetic key',$2,'fixture-only',$3) returning id", [workspace, slug === "persona-rpc" ? "persrpc1" : "persrpc2", connection])).id;
  const draft = (await h.as(owner, () => h.one("select public.admin_create_policy_draft($1) result", [workspace]))).result.id;
  const specialist = (await h.one("select id from public.security_specialists where workspace_id=$1 and code='TRACE'", [workspace])).id;
  const evidence = (await h.one("insert into public.evidence(workspace_id,subject,source,assurance) values($1,'Synthetic role evidence','Controlled fixture','reported') returning id", [workspace])).id;
  const request = (await h.service(() => h.one("select public.record_decision($1,$2::jsonb) result", [workspace, JSON.stringify({
    agent_label: "Synthetic persona request", action: "invoice.export", resource: "invoices", sensitivity: "sensitive", binding_hash: digest,
    idempotency_key: "persona-approval", outcome: "review_required", enforcement: "enforced", checks: [], reasons: [],
    required_approvals: 1, approver_roles: ["approver"], policy_version: 1,
  })]))).result.request.id;
  return { workspace, connection, agent, credential, delegation, key, draft, specialist, evidence, request };
}

// Successful operations demonstrate an effect before rollback keeps cases independent.
async function isolated(key: string, run: () => Promise<void>, aal2 = true) {
  return h.as(user(key), async () => {
    await h.db.exec("begin");
    try { await run(); } finally { await h.db.exec("rollback"); }
  }, { aal2 });
}

beforeAll(async () => {
  h = await createDb();
  for (const id of [...identities.values(), otherOwner]) await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,clock_timestamp())", [id, `${id}@example.test`]);
  own = await fixture(user("owner"), "persona-rpc");
  other = await fixture(otherOwner, "persona-rpc-other");
  for (const persona of PERSONAS) if (persona.role && persona.role !== "owner") await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,$3)", [own.workspace, user(persona.key), persona.role]);
  await h.db.query("insert into public.platform_admins(user_id) values($1)", [user("platform-admin")]);
}, 60_000);

afterAll(async () => { await h?.db.close(); });

type Operation = { name: string; roles: string[]; run: (f: Fixture) => Promise<void> };
const security = ["owner", "security_admin"], integration = ["owner", "integration_admin"], reviewers = ["owner", "security_admin", "auditor"];
const operations: Operation[] = [
  { name: "agent administration", roles: security, run: async f => {
    expect(await sql("select public.admin_save_agent($1,$2,$3::jsonb) result", [f.workspace, f.agent, JSON.stringify({ name: "Reviewed persona agent", connection_id: f.connection, status: "active" })])).toMatchObject({ id: f.agent, name: "Reviewed persona agent" });
  } },
  { name: "credential revocation", roles: security, run: async f => {
    expect((await sql("select public.admin_revoke_credential($1,$2) result", [f.workspace, f.credential])).revoked_at).toBeTruthy();
  } },
  { name: "delegation revocation", roles: security, run: async f => {
    expect((await sql("select public.admin_revoke_delegation($1,$2) result", [f.workspace, f.delegation])).revoked_at).toBeTruthy();
  } },
  { name: "gateway key administration", roles: integration, run: async f => {
    expect((await sql("select public.admin_revoke_api_key($1,$2) result", [f.workspace, f.key])).revoked_at).toBeTruthy();
  } },
  { name: "policy publication", roles: security, run: async f => {
    expect(await sql("select public.admin_publish_policy($1,$2,1) result", [f.workspace, f.draft])).toMatchObject({ version: 2, previous_version: 1 });
  } },
  { name: "specialist lifecycle", roles: security, run: async f => {
    expect(await sql("select public.manage_security_specialist($1,$2,'paused') result", [f.workspace, f.specialist])).toMatchObject({ id: f.specialist, status: "paused" });
  } },
  { name: "advisory analysis request", roles: [...reviewers, "analyst"], run: async f => {
    expect(await sql("select public.request_specialist_analysis($1,'TRACE',$2::bigint[]) result", [f.workspace, `{${f.evidence}}`])).toMatchObject({ status: "queued", mode: "deterministic_fallback" });
  } },
  { name: "support case creation", roles: [...reviewers, "analyst", "integration_admin"], run: async f => {
    expect(await sql("select public.admin_support_case($1,'installation','Synthetic role verification') result", [f.workspace])).toMatchObject({ workspace_id: f.workspace, summary: "Synthetic role verification" });
  } },
  { name: "service report", roles: [...reviewers, "analyst", "integration_admin"], run: async f => {
    expect(await sql("select public.customer_service_report($1) result", [f.workspace])).toHaveProperty("mandatory_protection", true);
  } },
  { name: "governed offboarding", roles: ["owner"], run: async f => {
    expect(await sql("select public.admin_service_transition($1,'offboard',null) result", [f.workspace])).toMatchObject({ status: "cancelled" });
  } },
  { name: "audit access recording", roles: reviewers, run: async f => {
    await sql("select public.record_evidence_access($1,null,'read') result", [f.workspace]);
    // Security administrators can record access, while only owners/auditors
    // read this log. Observe the effect through the independent fixture owner.
    await h.db.exec("reset role");
    try {
      expect((await h.one("select count(*)::int n from public.evidence_access_log where workspace_id=$1 and actor_id=auth.uid()", [f.workspace])).n).toBe(1);
    } finally { await h.db.exec("set role authenticated"); }
  } },
  { name: "retention configuration", roles: ["owner"], run: async f => {
    expect(await sql("select public.set_evidence_retention($1,365,true,'Synthetic role review') result", [f.workspace])).toMatchObject({ retentionDays: 365, legalHold: true, purgingEnabled: false });
  } },
  { name: "role invitation", roles: ["owner"], run: async f => {
    expect(await sql("select public.invite_onboarding_administrator($1,'new-persona@example.test','auditor') result", [f.workspace])).toMatchObject({ email: "new-persona@example.test", role: "auditor" });
  } },
  { name: "designated business approval slot", roles: ["approver"], run: async f => {
    expect(await sql("select public.cast_vote($1,'approve',$2,'approver') result", [f.request, digest])).toMatchObject({ status: "approved", approvals: 1, required: 1 });
  } },
];

describe("eight personas exercise governed RPC permissions", () => {
  for (const persona of PERSONAS) for (const operation of operations) {
    it(`${persona.key}: ${operation.name} enforces its role and tenant`, async () => {
      if (persona.role && operation.roles.includes(persona.role)) await isolated(persona.key, () => operation.run(own));
      else await expect(isolated(persona.key, () => operation.run(own))).rejects.toMatchObject({ code: "42501" });
      await expect(isolated(persona.key, () => operation.run(other))).rejects.toMatchObject({ code: "42501" });
    });
  }
});
