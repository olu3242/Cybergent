import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";

const sequences = [
  "public.request_ref_seq", "public.incident_ref_seq", "public.events_id_seq",
  "public.evidence_id_seq", "public.evidence_access_log_id_seq",
];
const callbacks = [
  "app.guard_connector_installation()", "app.guard_delegation_chain()", "app.invalidate_delegation_children()",
  "app.meter_security_service()", "app.record_passport_history_event()", "app.start_service_trial()",
];
let h: Awaited<ReturnType<typeof createDb>>;

beforeAll(async () => {
  h = await createDb({ beforeMigration: async ({ db, file }) => {
    if (file === "20261219014001_sequence_and_trigger_privileges.sql") {
      // Reproduce the prior managed grants through PostgreSQL's grant system.
      await db.exec(`
        grant all privileges on sequence ${sequences.join(", ")} to public, anon, authenticated;
        grant execute on function ${callbacks.join(", ")} to public, anon, authenticated;
        alter default privileges in schema app, public grant all privileges on sequences to anon, authenticated;
      `);
    }
  } });
});
afterAll(async () => { await h?.db.close(); });

describe("application counter and trigger privileges", () => {
  it("removes effective end-user counter access and keeps trusted writers", async () => {
    const result = await h.one(`
      select bool_and(not has_sequence_privilege('anon', seq, 'SELECT, USAGE, UPDATE')
                  and not has_sequence_privilege('authenticated', seq, 'SELECT, USAGE, UPDATE')) as end_users_denied,
             bool_and(has_sequence_privilege('service_role', seq, 'USAGE')) as service_usage
      from unnest($1::text[]) seq
    `, [sequences]);
    expect(result).toEqual({ end_users_denied: true, service_usage: true });
  });

  it("keeps future counters private in both application schemas", async () => {
    await h.db.exec("create sequence public.future_private_counter; create sequence app.future_private_counter");
    const result = await h.one(`
      select bool_and(not has_sequence_privilege(role_name, seq, 'SELECT, USAGE, UPDATE')) as denied
      from unnest(array['anon', 'authenticated']) role_name
      cross join unnest(array['public.future_private_counter', 'app.future_private_counter']) seq
    `);
    expect(result.denied).toBe(true);
  });

  it("restricts trigger installation while normal workspace provisioning still creates a trial and audit event", async () => {
    const result = await h.one(`
      select bool_and(not has_function_privilege('anon', callback, 'EXECUTE')
                  and not has_function_privilege('authenticated', callback, 'EXECUTE')
                  and exists (select from pg_trigger where tgfoid = callback::regprocedure and not tgisinternal)) as guarded
      from unnest($1::text[]) callback
    `, [callbacks]);
    expect(result.guarded).toBe(true);
    const owner = randomUUID();
    await h.db.query("insert into auth.users (id) values ($1)", [owner]);
    const { id } = await h.as(owner, () => h.one(
      "select public.create_workspace('private-counters', 'Private counters') as id",
    ));
    const effects = await h.one(`
      select exists (select from public.tenant_subscriptions where workspace_id = $1) as trial,
             exists (select from public.events where workspace_id = $1 and type = 'workspace.created') as event
    `, [id]);
    expect(effects).toEqual({ trial: true, event: true });
  });
});
