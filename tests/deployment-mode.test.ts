import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { deploymentMode } from "@/lib/hosting/deployment-mode";

const calls = vi.hoisted(() => ({
  session: vi.fn(async () => ({ data: { user: null } })),
  server: vi.fn(), browser: vi.fn(), admin: vi.fn(), cookies: vi.fn(),
  worker: vi.fn(), workerDb: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: calls.server, createBrowserClient: calls.browser }));
vi.mock("@supabase/supabase-js", () => ({ createClient: calls.admin }));
vi.mock("next/headers", () => ({ cookies: calls.cookies }));
vi.mock("@/lib/workflows", () => ({ WORKFLOWS: {}, runWorkflowSteps: calls.worker }));

beforeEach(() => {
  vi.resetModules();
  Object.values(calls).forEach(call => call.mockClear());
  calls.server.mockImplementation(() => ({ auth: { getUser: calls.session } }));
  calls.cookies.mockImplementation(async () => ({ getAll: () => [], set: vi.fn() }));
  vi.stubEnv("CG_DEPLOYMENT_MODE", undefined);
  vi.stubEnv("NEXT_PUBLIC_CG_DEPLOYMENT_MODE", undefined);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://synthetic-project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "synthetic-public-fixture-key");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "synthetic-service-fixture-key");
  vi.stubEnv("CG_HASH_PEPPER", "synthetic-preview-fixture-pepper");
});
afterEach(() => vi.unstubAllEnvs());

describe("B57/B74 protected preview deployment boundary", () => {
  it("retains normal mode unless a deployment flag requires restriction", () => {
    expect(deploymentMode({})).toEqual({ mode: "normal", restricted: false });
    expect(deploymentMode({ CG_DEPLOYMENT_MODE: " normal " })).toEqual({ mode: "normal", restricted: false });
    expect(deploymentMode({ CG_DEPLOYMENT_MODE: "protected_preview" })).toEqual({ mode: "protected_preview", restricted: true });
    expect(deploymentMode({ NEXT_PUBLIC_CG_DEPLOYMENT_MODE: "protected_preview", CG_DEPLOYMENT_MODE: "normal" }).restricted).toBe(true);
  });
  it.each(["true", "production", "protected_preview_typo"])("fails closed for malformed deployment configuration: %s", value => {
    expect(deploymentMode({ CG_DEPLOYMENT_MODE: value })).toEqual({ mode: "configuration_error", restricted: true });
  });
  it.each(["/api/v1/decisions", "/api/v1/discovery/events", "/api/internal/reliability", "/api/early-access", "/api/v1/workspaces/synthetic/admin/keys"])("blocks protected API routing before any backend access: %s", async path => {
    vi.stubEnv("CG_DEPLOYMENT_MODE", "protected_preview");
    const { middleware } = await import("@/middleware");
    const response = await middleware(new NextRequest("https://preview.example.test" + path, { method: "POST", headers: { "x-cg-deployment-mode": "normal", authorization: "Bearer synthetic" } }));
    expect(response.status).toBe(503);expect(await response.json()).toMatchObject({ code: "PREVIEW_BACKEND_DISABLED" });
    expect(calls.server).not.toHaveBeenCalled();expect(calls.admin).not.toHaveBeenCalled();
  });
  it.each(["/api/health", "/w/demo/overview", "/onboarding"])("keeps liveness or explicit sample/unavailable pages local: %s", async path => {
    vi.stubEnv("CG_DEPLOYMENT_MODE", "protected_preview");
    const { middleware } = await import("@/middleware");
    expect((await middleware(new NextRequest("https://preview.example.test" + path))).status).toBe(200);
    expect(calls.server).not.toHaveBeenCalled();
  });
  it.each(["/auth/callback?code=synthetic", "/w", "/w/customer/overview"])("redirects authentication and non-demo workspace entry without contacting a provider: %s", async path => {
    vi.stubEnv("CG_DEPLOYMENT_MODE", "protected_preview");
    const { middleware } = await import("@/middleware");
    const response = await middleware(new NextRequest("https://preview.example.test" + path));
    expect(response.status).toBe(307);expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
    expect(calls.server).not.toHaveBeenCalled();
  });
  it("does not add normal-mode session-provider calls to the agent API", async () => {
    const { middleware } = await import("@/middleware");
    expect((await middleware(new NextRequest("https://preview.example.test/api/v1/decisions"))).status).toBe(200);
    expect(calls.server).not.toHaveBeenCalled();
    await middleware(new NextRequest("https://preview.example.test/w/synthetic/overview"));
    expect(calls.session).toHaveBeenCalledOnce();
  });
  it.each([
    {server:"protected_preview",browser:"protected_preview"},
    {server:undefined,browser:"protected_preview"},
    {server:undefined,browser:"protected_preview_typo"},
  ])("disables all clients with inherited keys for public protected/malformed mode: $browser ($server)", async flags => {
    vi.stubEnv("CG_DEPLOYMENT_MODE", flags.server);
    vi.stubEnv("NEXT_PUBLIC_CG_DEPLOYMENT_MODE", flags.browser);
    const [{ supabaseAdmin }, { supabaseServer }, { supabaseBrowser }, configuration] = await Promise.all([
      import("@/lib/supabase/admin"), import("@/lib/supabase/server"), import("@/lib/supabase/client"), import("@/lib/env"),
    ]);
    expect(supabaseAdmin()).toBeNull();expect(await supabaseServer()).toBeNull();expect(supabaseBrowser()).toBeNull();
    expect(configuration.serviceConfigured).toBe(false);expect(configuration.supabaseConfigured).toBe(false);
    expect(configuration.env.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
    for (const call of [calls.server, calls.browser, calls.admin, calls.cookies]) expect(call).not.toHaveBeenCalled();
  });
  it("reports application liveness separately from backend availability and certification", async () => {
    vi.stubEnv("CG_DEPLOYMENT_MODE", "protected_preview");vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "a".repeat(40));
    const { GET } = await import("@/app/api/health/route");const response = GET();const body = await response.json();
    expect(response.status).toBe(200);expect(body).toMatchObject({ application: "available", mode: "protected_preview", gatewayApi: false, backend: { status: "disabled", verified: false }, hostedCertification: "UNVERIFIED", releaseDecision: "NO-GO", sourceRevision: "a".repeat(40) });
    expect(JSON.stringify(body)).not.toContain("synthetic-public-fixture-key");expect(JSON.stringify(body)).not.toContain("synthetic-service-fixture-key");
  });
  it("blocks a direct scheduler invocation before service-client construction", async () => {
    vi.stubEnv("CG_DEPLOYMENT_MODE", "protected_preview");vi.stubEnv("CG_RELIABILITY_SECRET", "synthetic-secret");
    const { POST } = await import("@/app/api/internal/reliability/route");
    const response = await POST(new Request("https://preview.example.test/api/internal/reliability", { method: "POST", headers: { authorization: "Bearer synthetic-secret" } }));
    expect(response.status).toBe(503);expect(calls.admin).not.toHaveBeenCalled();expect(calls.worker).not.toHaveBeenCalled();
  });
});
