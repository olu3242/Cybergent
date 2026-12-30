// Actual migrated SQL grants/RLS with synthetic Auth claims. These are local
// authorization checks, not hosted login, human MFA or all-permission acceptance.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createDb } from "../scripts/db-harness.mjs";
import { PERSONAS } from "@/lib/personas";

let h: Awaited<ReturnType<typeof createDb>>;
const identities = new Map(PERSONAS.map(persona => [persona.key, randomUUID()]));
const otherOwner = randomUUID();
const user = (key: string) => identities.get(key)!;
// Keep the expected contract independent of the production is_staff helper.
const staff = new Set(["owner", "security-admin", "analyst", "approver", "integration-admin", "auditor"]);
type Tenant = {
  workspace: string; connection: string; agent: string; request: string;
  evidence: string; key: string; sharedIncident: string; privateIncident: string;
  sharedStep: string; privateStep: string;
};
let own: Tenant, other: Tenant;

async function seed(owner: string, slug: string): Promise<Tenant> {
  const workspace = (await h.as(owner, () => h.one("select public.create_workspace($1,$2) id", [slug, "Synthetic persona read boundary"]))).id;
  const connection = (await h.one("insert into public.connections(workspace_id,name,kind) values($1,'Synthetic health metadata','api_gateway') returning id", [workspace])).id;
  const agent = (await h.one("insert into public.agents(workspace_id,stable_id,name,origin,connection_id) values($1,'RLS-SYNTHETIC','Synthetic protected agent','internal',$2) returning id", [workspace, connection])).id;
  const request = (await h.one(`insert into public.action_requests
    (workspace_id,agent_id,agent_label,connection_id,action,resource,sensitivity,binding_hash,idempotency_key,outcome,enforcement,status,checks,policy_version)
    values($1,$2,'Synthetic denied caller',$3,'invoice.export','invoices','protected',$4,'persona-read-fixture','blocked','monitor_only','decided','[]',1) returning id`,
  [workspace, agent, connection, "aa".repeat(32)])).id;
  const evidence = (await h.one("insert into public.evidence(workspace_id,subject,source,assurance,request_id,payload) values($1,'Synthetic private evidence','Local RLS fixture','reported',$2,'{\"synthetic\":true}') returning id::text id", [workspace, request])).id;
  const key = (await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Synthetic key metadata',$2,'synthetic-not-a-secret',array['discovery:write']) returning id", [workspace, randomUUID()])).id;
  const sharedIncident = (await h.one("insert into public.incidents(workspace_id,title,shared_with_external) values($1,'Synthetic explicitly shared case',true) returning id", [workspace])).id;
  const privateIncident = (await h.one("insert into public.incidents(workspace_id,title,shared_with_external) values($1,'Synthetic private case',false) returning id", [workspace])).id;
  const sharedStep = (await h.one("insert into public.incident_steps(workspace_id,incident_id,step,evidence) values($1,$2,'partner_coordination','Synthetic shared update') returning id", [workspace, sharedIncident])).id;
  const privateStep = (await h.one("insert into public.incident_steps(workspace_id,incident_id,step,evidence) values($1,$2,'intake','Synthetic private update') returning id", [workspace, privateIncident])).id;
  return { workspace, connection, agent, request, evidence, key, sharedIncident, privateIncident, sharedStep, privateStep };
}

const read = (actor: string | null, table: string, ids: string[]) => h.as(actor, () =>
  h.db.query(`select id::text id from public.${table} where id::text=any($1::text[]) order by id::text`, [ids]));
const visibleIds = async (actor: string, table: string, ids: string[]) => (await read(actor, table, ids)).rows.map(row => row.id);

beforeAll(async () => {
  h = await createDb();
  for (const actor of [...identities.values(), otherOwner]) await h.db.query("insert into auth.users(id) values($1)", [actor]);
  own = await seed(user("owner"), "persona-read-own");
  other = await seed(otherOwner, "persona-read-other");
  for (const persona of PERSONAS) if (persona.role && persona.role !== "owner") {
    await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,$3)", [own.workspace, user(persona.key), persona.role]);
  }
  await h.db.query("insert into public.platform_admins(user_id) values($1)", [user("platform-admin")]);
  // A refusal must not pass merely because a protected fixture was absent.
  for (const table of ["agents", "action_requests", "evidence", "api_keys", "incidents", "incident_steps"]) {
    expect((await h.one(`select count(*)::int n from public.${table} where workspace_id=any($1::uuid[])`, [[own.workspace, other.workspace]])).n).toBeGreaterThanOrEqual(2);
  }
}, 60_000);

afterAll(async () => { await h?.db.close(); });

describe("eight persona identities: actual SQL read permissions and tenant isolation", () => {
  for (const persona of PERSONAS) {
    it(`${persona.key}: sensitive records and membership roster require the tenant role`, async () => {
      const actor = user(persona.key), mayRead = staff.has(persona.key);
      for (const [table, field] of [["agents", "agent"], ["action_requests", "request"], ["evidence", "evidence"]] as const) {
        expect(await visibleIds(actor, table, [own[field], other[field]]), table).toEqual(mayRead ? [own[field]] : []);
      }
      const roster = await h.as(actor, () => h.db.query("select user_id,workspace_id from public.memberships order by user_id", []));
      const expected = persona.key === "platform-admin" ? [] : PERSONAS.filter(p => p.role).map(p => user(p.key)).sort();
      expect(roster.rows.map(row => row.user_id)).toEqual(expected);
      expect(roster.rows.every(row => row.workspace_id === own.workspace)).toBe(true);
      expect((await h.as(actor, () => h.db.query("select user_id from public.memberships where workspace_id=$1", [other.workspace]))).rows).toEqual([]);
    });

    it(`${persona.key}: only connection administrators read safe key metadata; nobody reads hashes`, async () => {
      const actor = user(persona.key), mayRead = ["owner", "integration-admin"].includes(persona.key);
      expect(await visibleIds(actor, "api_keys", [own.key, other.key])).toEqual(mayRead ? [own.key] : []);
      await expect(h.as(actor, () => h.db.query("select key_hash from public.api_keys where id=$1", [own.key]))).rejects.toThrow(/permission denied/);
      await expect(h.as(actor, () => h.db.query("select * from public.api_keys where id=$1", [own.key]))).rejects.toThrow(/permission denied/);
    });

    it(`${persona.key}: platform health metadata does not confer evidence or membership access`, async () => {
      const actor = user(persona.key), platform = persona.key === "platform-admin";
      const expectedWorkspaces = platform ? [own.workspace, other.workspace].sort() : [own.workspace];
      const expectedConnections = platform ? [own.connection, other.connection].sort() : staff.has(persona.key) ? [own.connection] : [];
      expect(await visibleIds(actor, "workspaces", [own.workspace, other.workspace])).toEqual(expectedWorkspaces);
      expect(await visibleIds(actor, "connections", [own.connection, other.connection])).toEqual(expectedConnections);
    });

    it(`${persona.key}: explicitly shared cases and their steps retain the same tenant visibility`, async () => {
      const actor = user(persona.key), mayRead = staff.has(persona.key), external = persona.key === "external-owner";
      const expectedIncidents = mayRead ? [own.privateIncident, own.sharedIncident].sort() : external ? [own.sharedIncident] : [];
      const expectedSteps = mayRead ? [own.privateStep, own.sharedStep].sort() : external ? [own.sharedStep] : [];
      expect(await visibleIds(actor, "incidents", [own.privateIncident, own.sharedIncident, other.privateIncident, other.sharedIncident])).toEqual(expectedIncidents);
      expect(await visibleIds(actor, "incident_steps", [own.privateStep, own.sharedStep, other.privateStep, other.sharedStep])).toEqual(expectedSteps);
      // Direct reads by a known private/cross-tenant step ID cannot bypass the
      // incident's RLS through the child table.
      expect(await visibleIds(actor, "incident_steps", [other.sharedStep])).toEqual([]);
      if (external) expect(await visibleIds(actor, "incident_steps", [own.privateStep])).toEqual([]);
    });
  }

  it("anonymous callers cannot read tenant, platform-health or shared-case tables", async () => {
    for (const table of ["workspaces", "connections", "agents", "action_requests", "evidence", "memberships", "api_keys", "incidents", "incident_steps"]) {
      await expect(h.as(null, () => h.db.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/);
    }
  });
});
