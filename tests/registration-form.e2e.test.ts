import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";

const session = vi.hoisted(() => ({ client: null as unknown, limit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => session.client }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: session.limit }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(decodeURIComponent(path)); } }));
import { createWorkspace } from "@/app/onboarding/actions";

function form(slug: string, name = "Synthetic registration") {
  const body = new FormData();
  body.set("name", name);
  body.set("slug", slug);
  return body;
}

describe("workspace registration form", () => {
  let h: Awaited<ReturnType<typeof createDb>>;
  const owner = randomUUID(), other = randomUUID();
  beforeAll(async () => {
    h = await createDb();
    await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'form-owner@example.test',now()),($2,'form-other@example.test',now())", [owner, other]);
  });
  beforeEach(() => {
    session.client = createScopedSupabaseFixture(h, owner);
    session.limit.mockReset().mockResolvedValue(null);
  });
  afterAll(async () => { await h?.db.close(); });

  it("resumes a committed registration from a fresh form after an interrupted response", async () => {
    const client = createScopedSupabaseFixture(h, owner);
    session.client = { ...client, rpc: async (name: string, args: Record<string, unknown>) => {
      await client.rpc(name, args);
      throw new Error("Synthetic lost response after commit");
    } };
    await expect(createWorkspace(form("RETRY-WORKSPACE"))).rejects.toThrow(/could not be confirmed/);
    const first = await h.one("select workspace_id from app.organization_registrations where user_id=$1 and slug='retry-workspace'", [owner]);
    expect(first?.workspace_id).toMatch(/^[0-9a-f-]{36}$/);
    session.client = client;
    await expect(createWorkspace(form("retry-workspace"))).rejects.toThrow("/w/retry-workspace/setup");
    await expect(createWorkspace(form("retry-workspace", "Changed details"))).rejects.toThrow(/original business name/);

    session.client = createScopedSupabaseFixture(h, other);
    await expect(createWorkspace(form("retry-workspace"))).rejects.toThrow(/address is taken/);
    const ws = await h.one("select id from public.workspaces where slug='retry-workspace'");
    expect(ws.id).toBe(first.workspace_id);
    const state = await h.one(`select
      (select count(*)::int from app.organization_registrations where workspace_id=$1) as registrations,
      (select count(*)::int from public.memberships where workspace_id=$1) as members,
      (select user_id from public.memberships where workspace_id=$1 and role='owner') as owner,
      (select count(*)::int from public.workflow_runs where workspace_id=$1 and definition_key='organization_onboarding') as setup_runs,
      (select status from public.tenant_subscriptions where workspace_id=$1) as subscription,
      (select enabled from public.tenant_onboarding where workspace_id=$1) as onboarding`, [ws.id]);
    expect(state).toEqual({ registrations: 1, members: 1, owner, setup_runs: 1, subscription: "trial", onboarding: true });
  });

  it("requires a confirmed receipt before navigating and checks rate and metadata before the write", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { workspace_id: randomUUID(), slug: "unexpected", replay: false }, error: null });
    session.client = { ...createScopedSupabaseFixture(h, owner), rpc };
    await expect(createWorkspace(form("bad-receipt"))).rejects.toThrow(/could not be confirmed/);
    expect(rpc).toHaveBeenCalledTimes(1);
    rpc.mockClear();
    await expect(createWorkspace(form("bounded-fields", "x".repeat(121)))).rejects.toThrow(/valid business name/);
    await expect(createWorkspace(form("bounded-fields", "Bearer synthetic-marker"))).rejects.toThrow(/valid business name/);
    session.limit.mockResolvedValue(new Response(null, { status: 429 }));
    await expect(createWorkspace(form("limited"))).rejects.toThrow(/temporarily unavailable/);
    expect(session.limit).toHaveBeenCalledWith("admin", owner);
    expect(rpc).not.toHaveBeenCalled();
  });
});
