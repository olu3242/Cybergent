import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createDb } from "../scripts/db-harness.mjs";
import { PERSONAS } from "@/lib/personas";

let h: Awaited<ReturnType<typeof createDb>>, workspace: string, otherWorkspace: string;
let priorWrites: { insert: boolean; update: boolean; delete: boolean };
const identities = new Map(PERSONAS.map(persona => [persona.key, randomUUID()]));
const user = (key: string) => identities.get(key)!;
const otherOwner = randomUUID(), recipient = randomUUID(), managed = randomUUID();
const recipientEmail = "membership-recipient@example.test";

async function rpc(actor: string, fn: string, args: unknown[], aal2 = true) {
  return (await h.as(actor, () => h.one(
    `select public.${fn}(${args.map((_, index) => `$${index + 1}`).join(",")}) result`, args,
  ), { aal2 })).result;
}

beforeAll(async () => {
  h = await createDb({ beforeMigration: async ({ db, file }) => {
    if (file === "20261218222118_b30_governed_membership_writes.sql") {
      const prior = (await db.query(`select has_table_privilege('authenticated','public.memberships','INSERT') as insert,
        has_table_privilege('authenticated','public.memberships','UPDATE') as update,
        has_table_privilege('authenticated','public.memberships','DELETE') as delete`)).rows[0];
      if (!prior) throw new Error("prior membership grants unavailable");
      priorWrites = { insert: prior.insert, update: prior.update, delete: prior.delete };
    }
  } });
  for (const id of [...identities.values(), otherOwner, recipient, managed]) {
    await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,clock_timestamp())", [id, `${id}@example.test`]);
  }
  await h.db.query("update auth.users set email=$2,email_confirmed_at=null where id=$1", [recipient, recipientEmail]);
  workspace = await rpc(user("owner"), "create_workspace", ["membership-authority", "Synthetic membership authority"]);
  otherWorkspace = await rpc(otherOwner, "create_workspace", ["membership-other", "Other synthetic tenant"]);
  for (const persona of PERSONAS) if (persona.role && persona.role !== "owner") {
    await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,$3)", [workspace, user(persona.key), persona.role]);
  }
  await h.db.query("insert into public.platform_admins(user_id) values($1)", [user("platform-admin")]);
}, 60_000);

afterAll(async () => { await h?.db.close(); });

describe("membership changes use governed server functions", () => {
  it("upgrades existing membership grants without changing reads or service access", async () => {
    expect(priorWrites).toEqual({ insert: true, update: true, delete: true });
    const current = await h.one(`select has_table_privilege('authenticated','public.memberships','INSERT') as insert,
      has_table_privilege('authenticated','public.memberships','UPDATE') as update,
      has_table_privilege('authenticated','public.memberships','DELETE') as delete,
      has_table_privilege('authenticated','public.memberships','SELECT') as read,
      (select bool_and(has_table_privilege('service_role','public.memberships',privilege))
        from unnest(array['INSERT','UPDATE','DELETE','SELECT']) privilege) as service`);
    expect(current).toEqual({ insert: false, update: false, delete: false, read: true, service: true });
    expect((await h.db.query("select policyname from pg_policies where schemaname='public' and tablename='memberships' and cmd <> 'SELECT'")).rows).toEqual([]);
  });
  for (const persona of PERSONAS) for (const aal2 of [false, true]) {
    it(`${persona.key} at ${aal2 ? "aal2" : "aal1"}: direct membership writes are refused`, async () => {
      const before = (await h.db.query("select * from public.memberships order by workspace_id,user_id,role")).rows;
      for (const sql of [
        "insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",
        "update public.memberships set role='security_admin' where workspace_id=$1 and user_id=$2 and role='auditor'",
        "delete from public.memberships where workspace_id=$1 and user_id=$2 and role='auditor'",
      ]) {
        const target = sql.startsWith("insert") ? recipient : user("auditor");
        await expect(h.as(user(persona.key), () => h.db.query(sql, [workspace, target]), { aal2 })).rejects.toMatchObject({ code: "42501" });
      }
      expect((await h.db.query("select * from public.memberships order by workspace_id,user_id,role")).rows).toEqual(before);
    });
  }
  it("retains owner provisioning, MFA invitations and confirmed recipient acceptance", async () => {
    expect(await h.as(user("owner"), () => h.one("select role from public.memberships where workspace_id=$1 and user_id=$2", [workspace, user("owner")]))).toEqual({ role: "owner" });
    await expect(rpc(user("owner"), "invite_onboarding_administrator", [workspace, recipientEmail, "security_admin"], false)).rejects.toThrow(/multifactor/);
    await expect(rpc(user("owner"), "invite_onboarding_administrator", [workspace, recipientEmail, "owner"])).rejects.toThrow(/bounded/);
    const invitation = await rpc(user("owner"), "invite_onboarding_administrator", [workspace, recipientEmail, "security_admin"]);
    await expect(rpc(recipient, "accept_onboarding_invitation", [invitation.invitation_token])).rejects.toThrow(/confirmed/);
    await expect(rpc(user("analyst"), "accept_onboarding_invitation", [invitation.invitation_token])).rejects.toThrow(/unavailable/);
    await h.db.query("update auth.users set email_confirmed_at=clock_timestamp() where id=$1", [recipient]);
    expect(await rpc(recipient, "accept_onboarding_invitation", [invitation.invitation_token])).toMatchObject({ workspace_id: workspace, role: "security_admin", replay: false });
    expect(await rpc(recipient, "accept_onboarding_invitation", [invitation.invitation_token])).toMatchObject({ replay: true });
    expect((await h.db.query("select role from public.memberships where workspace_id=$1 and user_id=$2", [workspace, recipient])).rows).toEqual([{ role: "security_admin" }]);
    expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='onboarding.administrator_joined'", [workspace])).n).toBe(1);
  });

  it("retains bounded managed access, audit and removal", async () => {
    // Synthetic entitlement fixture; no billing provider or charge is invoked.
    await h.db.query("update public.tenant_subscriptions set status='active',plan_id='managed',plan_version=1,current_period_end=clock_timestamp()+interval '1 day' where workspace_id=$1", [workspace]);
    await expect(rpc(user("owner"), "admin_managed_access", [workspace, managed, "{analyst,auditor}", false], false)).rejects.toThrow(/multifactor/);
    await expect(rpc(user("owner"), "admin_managed_access", [workspace, managed, "{approver}", false])).rejects.toThrow(/limited/);
    await expect(rpc(user("owner"), "admin_managed_access", [otherWorkspace, managed, "{analyst}", false])).rejects.toMatchObject({ code: "42501" });
    await expect(rpc(user("security-admin"), "admin_managed_access", [workspace, managed, "{analyst}", false])).rejects.toMatchObject({ code: "42501" });
    await rpc(user("owner"), "admin_managed_access", [workspace, managed, "{analyst,auditor}", false]);
    expect((await h.db.query("select role from public.memberships where workspace_id=$1 and user_id=$2 order by role", [workspace, managed])).rows).toEqual([{ role: "analyst" }, { role: "auditor" }]);
    await rpc(user("owner"), "admin_managed_access", [workspace, managed, "{analyst,auditor}", true]);
    expect((await h.one("select count(*)::int n from public.memberships where workspace_id=$1 and user_id=$2", [workspace, managed])).n).toBe(0);
    expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='managed_access.updated'", [workspace])).n).toBe(2);
  });
});
