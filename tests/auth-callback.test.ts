import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ configured: true, exchange: vi.fn(async () => ({ error: null })) }));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => state.configured ? { auth: { exchangeCodeForSession: state.exchange } } : null }));
import { GET } from "@/app/auth/callback/route";

const origin = "https://local.cybergents.invalid";
async function redirect(next?: string, code?: string) {
  const url = new URL("/auth/callback", origin);
  if (next !== undefined) url.searchParams.set("next", next);
  if (code !== undefined) url.searchParams.set("code", code);
  return GET(new Request(url));
}

describe("authentication callback destination boundary", () => {
  beforeEach(() => { state.configured = true; state.exchange.mockClear(); });

  it.each(["/\\outside.invalid/landing", "/\t/outside.invalid/landing", "//outside.invalid/landing", "https://outside.invalid/landing", "//", "/\\["])("refuses an unsafe or invalid destination: %s", async (next) => {
    const response = await redirect(next, "synthetic-auth-code");
    expect(response.headers.get("location")).toBe(`${origin}/w`);
    expect(state.exchange).toHaveBeenCalledExactlyOnceWith("synthetic-auth-code");
  });

  it.each(["/w/synthetic/agents?view=active#passport", "/w/synthetic", "/"])("preserves a local destination: %s", async (next) => {
    const response = await redirect(next);
    expect(response.headers.get("location")).toBe(new URL(next, origin).href);
    expect(state.exchange).not.toHaveBeenCalled();
  });

  it("uses the local default when the destination or auth configuration is absent", async () => {
    state.configured = false;
    expect((await redirect(undefined, "synthetic-auth-code")).headers.get("location")).toBe(`${origin}/w`);
    expect(state.exchange).not.toHaveBeenCalled();
  });
});
