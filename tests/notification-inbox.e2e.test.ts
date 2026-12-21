import { randomUUID } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";
import { InboxState } from "@/lib/data/notification-inbox";

const session = vi.hoisted(() => ({ client: null as unknown, workspace: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => session.client }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: async () => null }));
vi.mock("@/lib/data", () => ({ getRepo: async () => ({ workspace: { id: session.workspace, slug: "inbox", mode: "live" } }) }));
vi.mock("next/navigation", async (load) => ({ ...await load<object>(), useRouter: () => ({ refresh: () => undefined }) }));
import { POST } from "@/app/api/v1/workspaces/[slug]/notifications/route";
import Notifications from "@/app/w/[workspace]/notifications/page";

let h: Awaited<ReturnType<typeof createDb>>, ws: string, foreign: string;
const owner = randomUUID(), first = randomUUID(), second = randomUUID(), contact = randomUUID(), otherContact = randomUUID(), foreignOwner = randomUUID();
const direct = randomUUID(), broadcast = randomUUID(), contactBroadcast = randomUUID(), contactDirect = randomUUID();
const inbox = async (actor: string) => InboxState.parse((await h.as(actor, () => h.one("select public.notification_inbox($1) state", [ws]))).state);
async function post(actor: string, body: unknown, slug = "inbox") {
  session.client = createScopedSupabaseFixture(h, actor);
  return POST(new Request(`https://synthetic.example.test/api/v1/workspaces/${slug}/notifications`, {
    method: "POST", headers: { "content-type": "application/json", origin: "https://synthetic.example.test", host: "synthetic.example.test" },
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ slug }) });
}

beforeAll(async () => {
  h = await createDb();
  for (const id of [owner, first, second, contact, otherContact, foreignOwner]) await h.db.query("insert into auth.users(id) values($1)", [id]);
  ws = (await h.as(owner, () => h.one("select public.create_workspace('inbox','Synthetic inbox') id"))).id;
  foreign = (await h.as(foreignOwner, () => h.one("select public.create_workspace('other-inbox','Foreign inbox') id"))).id;
  session.workspace = ws;
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'approver'),($1,$4,'external_contact'),($1,$5,'external_contact')", [ws,first,second,contact,otherContact]);
  await h.db.query(`insert into public.notifications(id,workspace_id,title,recipient_role,recipient_user) values
    ($2,$1,'Direct approval notice','approver',$6),($3,$1,'Role approval notice','approver',null),
    ($4,$1,'Contact broadcast','external_contact',null),($5,$1,'Direct contact notice','external_contact',$7)`,
    [ws,direct,broadcast,contactBroadcast,contactDirect,first,contact]);
},60_000);
afterAll(async () => { await h?.db.close(); });

describe("personal notification inbox", () => {
  it("persists one acknowledgment per actual recipient and leaves the notification, delivery and approval ledgers unchanged", async () => {
    const snapshot = () => h.one(`select to_jsonb(n) notice,
      (select count(*)::int from app.notification_deliveries d where d.notification_id=n.id) deliveries,
      (select count(*)::int from public.approval_votes) votes from public.notifications n where n.id=$1`, [direct]);
    const before = await snapshot(), change = { operation: "acknowledge", notificationId: direct };
    const saved = await post(first,change);
    expect(saved.status).toBe(200);
    const receipt = await saved.json();
    expect(receipt).toMatchObject({ notificationId: direct, acknowledgedAt: expect.any(String) });
    expect(await (await post(first,{ ...change, notificationId: direct.toUpperCase() })).json()).toEqual(receipt);
    expect((await post(second,change)).status).toBe(404);
    expect((await post(owner,change)).status).toBe(404);
    expect((await post(foreignOwner,change,"other-inbox")).status).toBe(404);
    expect((await inbox(first)).rows.find(row => row.id === direct)?.acknowledgedAt).toBe(receipt.acknowledgedAt);
    expect(await snapshot()).toEqual(before);
    expect((await h.as(second, () => h.db.query("select * from public.notification_acknowledgments"))).rows).toEqual([]);
    await expect(h.as(second, () => h.db.query("insert into public.notification_acknowledgments(notification_id,user_id) values($1,$2)", [direct,second]))).rejects.toMatchObject({code:"42501"});
  });

  it("applies the per-member filter before the page limit and still permits another recipient to acknowledge the same broadcast", async () => {
    await h.db.query("insert into public.notifications(workspace_id,title,recipient_role) select $1,'Other role '||i,'owner' from generate_series(1,101) i", [ws]);
    expect((await post(first,{operation:"set_view",view:"awaiting"})).status).toBe(200);
    expect((await inbox(first)).rows.map(row => row.id)).toContain(broadcast);
    expect((await inbox(first)).rows.some(row => row.id === direct || row.recipientRole !== "approver")).toBe(false);
    expect((await inbox(second)).view).toBe("all");
    expect((await post(first,{operation:"acknowledge",notificationId:broadcast})).status).toBe(200);
    expect((await inbox(first)).rows.some(row => row.id === broadcast)).toBe(false);
    expect((await post(second,{operation:"acknowledge",notificationId:broadcast})).status).toBe(200);
    expect((await h.one("select count(*)::int n from public.notification_acknowledgments where notification_id=$1", [broadcast])).n).toBe(2);
    expect((await post(first,{operation:"set_view",view:"off"})).status).toBe(422);
    await expect(h.as(first, () => h.one("select public.update_notification_inbox($1,null,'awaiting')", [foreign]))).rejects.toMatchObject({code:"42501"});
  });

  it("scopes external notices at the table, inbox, rendered page and acknowledgment boundaries", async () => {
    const otherDirect = randomUUID(), unbound = randomUUID();
    await h.db.query(`insert into public.notifications(id,workspace_id,title,recipient_role,recipient_user,recipient_contact) values
      ($1,$3,'Second contact private notice','external_contact',$4,null),
      ($2,$3,'Unbound contact routing','external_contact',null,'synthetic-contact-reference')`, [otherDirect,unbound,ws,otherContact]);
    const ids: string[] = [contactDirect,otherDirect,contactBroadcast,unbound];
    const visible = async (actor: string) => (await h.as(actor, () => h.db.query<{id:string}>(
      "select id from public.notifications where workspace_id=$1 and id=any($2::uuid[])", [ws,ids],
    ))).rows.map(row => row.id).sort();
    expect(await visible(owner)).toEqual([...ids].sort());
    for (const [actor,own,other,hiddenTitle] of [
      [contact,contactDirect,otherDirect,"Second contact private notice"],
      [otherContact,otherDirect,contactDirect,"Direct contact notice"],
    ] as const) {
      const expected = [own,contactBroadcast].sort();
      expect(await visible(actor)).toEqual(expected);
      expect((await inbox(actor)).rows.map(row => row.id).filter(id => ids.includes(id)).sort()).toEqual(expected);
      session.client = createScopedSupabaseFixture(h,actor);
      const html = renderToStaticMarkup(await Notifications({params:Promise.resolve({workspace:"inbox"})}));
      expect(html).toContain("Contact broadcast");
      expect(html).not.toContain(hiddenTitle);
      expect(html).not.toContain("Unbound contact routing");
      expect((await post(actor,{operation:"acknowledge",notificationId:other})).status).toBe(404);
      expect((await post(actor,{operation:"acknowledge",notificationId:unbound})).status).toBe(404);
    }
  });

  it("keeps contact broadcasts read-only and renders the actual direct-recipient action with its saved state", async () => {
    session.client = createScopedSupabaseFixture(h, contact);
    const markup = async () => renderToStaticMarkup(await Notifications({ params: Promise.resolve({workspace:"inbox"}) }));
    expect(await markup()).toContain("Acknowledge Direct contact notice");
    expect(await markup()).not.toContain("Acknowledge Contact broadcast");
    expect((await post(contact,{operation:"acknowledge",notificationId:contactBroadcast})).status).toBe(404);
    expect((await post(contact,{operation:"acknowledge",notificationId:contactDirect})).status).toBe(200);
    expect(await markup()).toContain("Acknowledged");
    expect(await markup()).not.toContain("Acknowledge Direct contact notice");
    await h.db.query("delete from public.memberships where workspace_id=$1 and user_id=$2", [ws,contact]);
    expect((await post(contact,{operation:"acknowledge",notificationId:contactDirect})).status).toBe(404);
    expect((await h.as(contact, () => h.db.query("select * from public.notification_acknowledgments"))).rows).toEqual([]);
  });
});
