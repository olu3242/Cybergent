import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";
import { renderActualPage } from "./rc1-browser";
import { WorkspaceSettingsReport } from "@/lib/admin/schemas";

const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => state.client }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: async () => null }));
import { POST } from "@/app/api/v1/workspaces/[slug]/admin/[op]/route";
import SettingsPage from "@/app/w/[workspace]/settings/page";

let h: Awaited<ReturnType<typeof createDb>>;
const owner = randomUUID(), reviewer = randomUUID(), auditor = randomUUID(), analyst = randomUUID(), outsider = randomUUID();
const legacy = randomUUID(), legacyWithheld = randomUUID();
const controls = { workspace: "", otherWorkspace: "" };

async function workspace(slug: string, actor = owner) {
  return (await h.as(actor, () => h.one("select public.create_workspace($1,'Synthetic settings') id", [slug]))).id as string;
}

async function history(actor: string, ws: string, before: number | null = null) {
  const row = await h.as(actor, () => h.one("select public.workspace_settings_history($1,$2) report", [ws, before]));
  return WorkspaceSettingsReport.parse(row.report);
}

async function change(actor: string, ws: string, revision: number, displayName: string | null, restore: number | null = null, age = 30) {
  return h.as(actor, () => h.one("select public.admin_change_workspace_settings($1,$2,$3,$4) settings", [
    ws, revision, displayName, restore,
  ]), { aal2: true, mfaAgeSeconds: age });
}

async function post(slug: string, operation: "save" | "restore", payload: unknown, actor = owner, aal2 = true) {
  state.client = createScopedSupabaseFixture(h, actor, { aal2 });
  const op = `workspace.settings.${operation}`;
  const req = new Request(`https://settings.example.test/api/v1/workspaces/${slug}/admin/${op}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
  });
  return POST(req, { params: Promise.resolve({ slug, op }) });
}

beforeAll(async () => {
  h = await createDb({ beforeMigration: async ({ db, file }) => {
    if (file.endsWith("_b32_workspace_settings.sql")) {
      for (const id of [owner, reviewer, auditor, analyst, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
      await db.query("insert into public.workspaces(id,slug,name) values($1,'legacy-settings','Legacy name'),($2,'withheld-settings',$3)",
        [legacy, legacyWithheld, "Bearer synthetic-fixture-only"]);
      await db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$3,'owner'),($2,$3,'owner')", [legacy, legacyWithheld, owner]);
    }
  } });
  controls.workspace = await workspace("settings-access");
  controls.otherWorkspace = await workspace("settings-other", outsider);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin'),($1,$3,'auditor'),($1,$4,'analyst')",
    [controls.workspace, reviewer, auditor, analyst]);
}, 60_000);
afterAll(async () => { await h?.db.close(); });

describe("workspace display-name configuration", () => {
  it("backfills pre-migration rows, withholding unsafe names from history and rollback", async () => {
    expect((await history(owner, legacy)).history).toMatchObject([{ revision: 1, display_name: "Legacy name", recorded_by: null }]);
    const first = await history(owner, legacyWithheld);
    expect(first.display_name).toBeNull();
    expect(first.history[0]?.display_name).toBeNull();
    await change(owner, legacyWithheld, 1, "Safe synthetic replacement");
    await expect(change(owner, legacyWithheld, 2, null, 1)).rejects.toMatchObject({ code: "22023" });
    expect((await history(owner, legacyWithheld)).revision).toBe(2);
  });

  it("saves and restores through the admin HTTP handler with a persisted canonical name and tenant audit", async () => {
    const slug = "settings-roundtrip", id = await workspace(slug);
    const first = await history(owner, id);
    expect(first.history).toMatchObject([{ revision: 1, display_name: "Synthetic settings", recorded_by: owner }]);
    const saved = await post(slug, "save", { displayName: "  Synthetic new name  ", expectedRevision: 1 });
    expect(saved.status, await saved.clone().text()).toBe(200);
    expect(await saved.json()).toEqual({ revision: 2, changed: true });
    const replayedSave = await post(slug, "save", { displayName: "Synthetic new name", expectedRevision: 1 });
    expect(await replayedSave.json()).toEqual({ revision: 2, changed: false, replayed: true });
    expect((await post(slug, "save", { displayName: "Different stale name", expectedRevision: 1 })).status).toBe(409);
    expect(await h.one("select name,slug from public.workspaces where id=$1", [id])).toEqual({ name: "Synthetic new name", slug });
    expect((await post(slug, "restore", { restoreRevision: 1, expectedRevision: 1 })).status).toBe(409);
    const restored = await post(slug, "restore", { restoreRevision: 1, expectedRevision: 2 });
    expect(restored.status, await restored.clone().text()).toBe(200);
    expect(await restored.json()).toEqual({ revision: 3, changed: true });
    const replayedRestore = await post(slug, "restore", { restoreRevision: 1, expectedRevision: 2 });
    expect(await replayedRestore.json()).toEqual({ revision: 3, changed: false, replayed: true });
    const noop = await post(slug, "save", { displayName: "Synthetic settings", expectedRevision: 3 });
    expect(await noop.json()).toEqual({ revision: 3, changed: false });
    expect((await history(owner, id)).history.map(x => x.display_name)).toEqual(["Synthetic settings", "Synthetic new name", "Synthetic settings"]);
    expect(await h.one("select name,slug from public.workspaces where id=$1", [id])).toEqual({ name: "Synthetic settings", slug });
    const events = await h.db.query("select type, actor_id, payload from public.events where workspace_id=$1 and type like 'workspace.settings.%' order by id", [id]);
    expect(events.rows).toEqual([
      { type: "workspace.settings.saved", actor_id: owner, payload: { revision: 2 } },
      { type: "workspace.settings.restored", actor_id: owner, payload: { revision: 3, restored_from: 1 } },
    ]);
    expect((await h.one("select count(*)::int n from public.evidence where workspace_id=$1 and payload->>'type' like 'workspace.settings.%'", [id])).n).toBe(2);
  });

  it("limits reviewer history, owner mutations and raw writes across tenants and MFA states", async () => {
    for (const actor of [owner, reviewer, auditor]) expect((await history(actor, controls.workspace)).revision).toBe(1);
    for (const actor of [analyst, outsider]) await expect(history(actor, controls.workspace)).rejects.toMatchObject({ code: "42501" });
    for (const actor of [reviewer, auditor, analyst, outsider]) {
      await expect(change(actor, controls.workspace, 1, "Synthetic outsider name")).rejects.toMatchObject({ code: "42501" });
    }
    await expect(change(owner, controls.otherWorkspace, 1, "Synthetic outsider name")).rejects.toMatchObject({ code: "42501" });
    await expect(change(owner, controls.workspace, 1, "Stale verification", null, 650)).rejects.toThrow(/multifactor/);
    await expect(h.as(owner, () => h.db.query("update public.workspaces set name='Unversioned' where id=$1", [controls.workspace]))).rejects.toMatchObject({ code: "42501" });
    await expect(h.as(owner, () => h.db.query("select * from app.workspace_settings_revisions"))).rejects.toMatchObject({ code: "42501" });
    await expect(h.as(null, () => h.db.query("select public.workspace_settings_history($1)", [controls.workspace]))).rejects.toMatchObject({ code: "42501" });
    expect((await post("settings-access", "save", { displayName: "Fixture", expectedRevision: 1 }, owner, false)).status).toBe(403);
    expect((await post("settings-access", "save", { displayName: "Fixture", expectedRevision: 1 }, reviewer)).status).toBe(403);
    expect((await post("settings-other", "save", { displayName: "Fixture", expectedRevision: 1 })).status).toBe(404);
    expect((await history(owner, controls.workspace)).revision).toBe(1);
  });

  it("renders the actual settings page from stored revisions with role-appropriate controls", async () => {
    const slug = "settings-page", id = await workspace(slug);
    await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'auditor'),($1,$3,'analyst')", [id, auditor, analyst]);
    await change(owner, id, 1, "Synthetic revised display");
    async function page(actor: string) {
      state.client = createScopedSupabaseFixture(h, actor);
      return renderActualPage(await SettingsPage({ params: Promise.resolve({ workspace: slug }) }), `/w/${slug}/settings`);
    }
    const editable = await page(owner);
    expect(editable).toContain("Synthetic revised display");
    expect(editable).toContain("Restore revision 1");
    expect(editable).toContain("Save display name");
    const readOnly = await page(auditor);
    expect(readOnly).toContain("Revision history");
    expect(readOnly).not.toContain("Restore revision 1");
    expect(readOnly).not.toContain("Save display name");
    const limited = await page(analyst);
    expect(limited).toContain("Synthetic revised display");
    expect(limited).not.toContain("Revision history</h3>");
  });

  it("validates lengths, metadata and operation shape at the relevant boundaries", async () => {
    const id = controls.workspace;
    for (const name of [" ", "x".repeat(121), "Synthetic\ncontrol", "Bearer synthetic-test-input"]) {
      await expect(change(owner, id, 1, name)).rejects.toMatchObject({ code: "22023" });
    }
    await expect(change(owner, id, 1, null)).rejects.toMatchObject({ code: "22023" });
    await expect(change(owner, id, 1, "Fixture", 1)).rejects.toMatchObject({ code: "22023" });
    await expect(change(owner, id, 1, null, 2)).rejects.toMatchObject({ code: "22023" });
    expect((await post("settings-access", "save", { expectedRevision: 1, displayName: "Fixture", slug: "changed" })).status).toBe(422);
    expect((await history(owner, id)).revision).toBe(1);
  });

  it("records service-side drift, bounds reads and allows restoring from older pages", async () => {
    const id = await workspace("settings-pagination");
    for (let index = 1; index <= 22; index++) await h.service(() =>
      h.db.query("update public.workspaces set name=$2 where id=$1", [id, `Synthetic external update ${index}`]));
    await expect(change(owner, id, 1, "Stale name")).rejects.toMatchObject({ code: "P0001" });
    const first = await history(owner, id), next = await history(owner, id, first.history.at(-1)!.revision);
    expect(first.revision).toBe(23);
    expect(first.history).toHaveLength(20);
    expect(first.history[0]?.recorded_by).toBeNull();
    expect(next.history.map(x => x.revision)).toEqual([3, 2, 1]);
    expect((await change(owner, id, 23, null, 1)).settings).toEqual({ revision: 24, changed: true });
  });
});
