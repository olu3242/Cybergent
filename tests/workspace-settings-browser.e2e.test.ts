// Opt-in, hydrated Chromium journeys. Settings use a migrated database and
// fixture sessions. Scheduler freshness uses a fixed snapshot and browser clock.
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { chromium, expect as browserExpect, type Browser, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { build } from "vite";
import { createDb } from "../scripts/db-harness.mjs";
import { WorkspaceSettingsPanel } from "@/components/admin/workspace-settings";
import { SchedulerObservation } from "@/components/workspace/scheduler-observation";
import type { AutomationRuntimeState } from "@/lib/data/types";
import { WorkspaceSettingsReport } from "@/lib/admin/schemas";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";

const active = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => active.client }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: async () => null }));
import { POST } from "@/app/api/v1/workspaces/[slug]/admin/[op]/route";

const viewports = [{ view: "desktop", width: 1440, height: 1000 }, { view: "mobile", width: 390, height: 844 }];
const snapshot: AutomationRuntimeState = {
  observed_at: "2026-12-15T12:00:00Z",
  scheduler: {
    status: "healthy", stale_after_seconds: 180, last_started_at: "2026-12-15T11:59:00Z",
    last_finished_at: "2026-12-15T11:59:01Z", last_success_at: "2026-12-15T11:59:01Z",
    last_tick_status: "succeeded", notification_mode: "configured", limitations: [],
  },
  runtime: {
    queue_depth: 2, scheduled: 2, due: 2, leased: 0, expired_leases: 0, retries: 0, dead_letters: 0,
    oldest_due_at: "2026-12-15T11:59:55Z", oldest_lag_ms: 5000, approval_waiting: 0,
    oldest_waiting_at: null, last_run_duration_ms: 1000,
  },
  definitions: [],
};

describe.skipIf(process.env.CG_SETTINGS_BROWSER !== "1")("hydrated local workspace settings", () => {
  const owner = randomUUID(), auditor = randomUUID();
  const sessions = new Map<string, string>([[randomUUID(), owner], [randomUUID(), auditor]]);
  const workspaces = new Map<string, string>();
  const output = resolve(".verification/settings-browser", randomUUID());
  let h: Awaited<ReturnType<typeof createDb>>, browser: Browser, server: Server, origin: string;
  const serverRouter: AppRouterInstance = {
    refresh: () => undefined, push: () => undefined, replace: () => undefined, prefetch: () => undefined,
    back: () => undefined, forward: () => undefined,
  };

  async function scanPanel(page: Page, view: string, state: string) {
    const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await page.screenshot({ path: resolve(output, `${view}-${state}.png`), fullPage: true });
    expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
    expect(overflow).toBe(false);
    return { state, overflow, violations: results.violations.map(v => v.id), incomplete: results.incomplete.map(v => v.id) };
  }

  beforeAll(async () => {
    h = await createDb();
    await h.db.query("insert into auth.users(id) values($1),($2)", [owner, auditor]);
    for (const slug of ["settings-desktop", "settings-mobile"]) {
      const ws = (await h.as(owner, () => h.one("select public.create_workspace($1,'Synthetic browser workspace') id", [slug]))).id;
      await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'auditor')", [ws, auditor]);
      workspaces.set(slug, ws);
    }
    const bundle = await build({
      configFile: false, logLevel: "error", resolve: { alias: { "@": resolve(".") } },
      oxc: { jsx: { runtime: "automatic", development: false } },
      define: { "process.env.NODE_ENV": JSON.stringify("production"), "process.env": "{}" },
      build: { write: false, minify: false, lib: {
        entry: resolve("tests/helpers/settings-browser-client.ts"), formats: ["iife"], name: "SettingsOperator",
      } },
    });
    const assets = (Array.isArray(bundle) ? bundle[0] : bundle);
    if (!assets || !("output" in assets)) throw new Error("Settings browser bundle unavailable");
    const script = assets.output.find(entry => entry.type === "chunk");
    const css = assets.output.find(entry => entry.type === "asset" && entry.fileName.endsWith(".css"));
    if (script?.type !== "chunk" || css?.type !== "asset") throw new Error("Settings browser JS/CSS unavailable");
    server = createServer(async (req, res) => {
      try {
        const actor = sessions.get((req.headers.cookie ?? "").replace(/^settings_fixture=/, ""));
        if (!actor) { res.writeHead(401).end(); return; }
        const path = new URL(req.url!, "http://127.0.0.1").pathname;
        if (path === "/settings.js") { res.writeHead(200, { "content-type": "text/javascript" }).end(script.code); return; }
        if (path === "/settings.css") { res.writeHead(200, { "content-type": "text/css" }).end(css.source); return; }
        const servePanel = (title: string, panel: string, props: object) => {
          const data = JSON.stringify(props).replaceAll("<", "\\u003c");
          res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" }).end(
            `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/settings.css"></head><body><main class="mx-auto max-w-4xl p-4"><h1>${title}</h1><div id="workspace-panel">${panel}</div></main><script id="workspace-data" type="application/json">${data}</script><script src="/settings.js"></script></body></html>`);
        };
        if (req.method === "GET" && path === "/scheduler") {
          servePanel("Scheduler observation", renderToString(createElement(SchedulerObservation, { snapshot })), { snapshot });
          return;
        }
        const match = /^\/w\/(settings-(?:desktop|mobile))\/settings$/.exec(path);
        if (req.method === "GET" && match) {
          const slug = match[1]!, ws = workspaces.get(slug)!;
          const scoped = createScopedSupabaseFixture(h, actor);
          const report = await scoped.rpc("workspace_settings_history", { p_workspace: ws });
          const roles = await h.as(actor, () => h.db.query("select role from public.memberships where workspace_id=$1 and user_id=$2", [ws, actor]));
          const props = { slug, settings: WorkspaceSettingsReport.parse(report.data), canEdit: roles.rows.some(r => r.role === "owner"), browsingHistory: false };
          const panel = renderToString(createElement(AppRouterContext.Provider, { value: serverRouter }, createElement(WorkspaceSettingsPanel, props)));
          servePanel("Workspace settings", panel, props);
          return;
        }
        const action = /^\/api\/v1\/workspaces\/(settings-(?:desktop|mobile))\/admin\/(workspace\.settings\.(?:save|restore))$/.exec(path);
        if (req.method === "POST" && action) {
          let body = ""; for await (const chunk of req) body += chunk;
          active.client = createScopedSupabaseFixture(h, actor, { aal2: true });
          const request = new Request(origin + path, { method: "POST", body, headers: {
            "content-type": req.headers["content-type"] ?? "", origin: req.headers.origin ?? origin, host: req.headers.host!,
          } });
          const response = await POST(request, { params: Promise.resolve({ slug: action[1]!, op: action[2]! }) });
          res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
          return;
        }
        res.writeHead(404).end();
      } catch { res.writeHead(500).end("Fixture dispatch failed"); }
    });
    await new Promise<void>((ready, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", ready); });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Loopback address unavailable");
    origin = `http://127.0.0.1:${address.port}`;
    browser = await chromium.launch({ headless: true });
    await mkdir(output, { recursive: true });
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    if (server?.listening) await new Promise<void>(done => server.close(() => done()));
    await h?.db.close();
  });

  it.each(viewports)(
    "saves, restores and checks reviewer access on $view", async ({ view, width, height }) => {
      const slug = `settings-${view}`, ws = workspaces.get(slug)!, url = `${origin}/w/${slug}/settings`;
      const scans: Awaited<ReturnType<typeof scanPanel>>[] = [];
      for (const role of ["owner", "auditor"] as const) {
        const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
        try {
          const token = [...sessions].find(([, id]) => id === (role === "owner" ? owner : auditor))![0];
          await context.addCookies([{ name: "settings_fixture", value: token, url: origin, httpOnly: true }]);
          const page = await context.newPage(), errors: string[] = [];
          page.on("pageerror", error => errors.push(error.message));
          await page.goto(url);
          await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true", undefined, { timeout: 15000 })
            .catch(() => { throw new Error("Hydration failed: " + errors.join(", ")); });
          if (role === "owner") {
            const name = page.getByRole("textbox", { name: "Display name" });
            await name.fill("Synthetic operator rename");
            const [saved] = await Promise.all([page.waitForResponse(res => res.url().endsWith("/admin/workspace.settings.save")),
              page.getByRole("button", { name: "Save display name" }).click()]);
            expect(saved.status()).toBe(200);
            await browserExpect(page.getByText("Current revision 2")).toBeVisible();
            scans.push(await scanPanel(page, view, "saved"));
            await page.getByRole("button", { name: "Restore revision 1" }).click();
            await browserExpect(page.getByRole("dialog")).toBeVisible();
            scans.push(await scanPanel(page, view, "confirmation"));
            await page.getByRole("button", { name: "Restore display name" }).click();
            await browserExpect(page.getByText("Current revision 3")).toBeVisible();
            await page.reload();
            await browserExpect(name).toHaveValue("Synthetic browser workspace");
          } else {
            await browserExpect(page.getByText("Current revision 3")).toBeVisible();
            await browserExpect(page.getByRole("button", { name: /save|restore/i })).toHaveCount(0);
            const rejected = await context.request.post(`${origin}/api/v1/workspaces/${slug}/admin/workspace.settings.save`, {
              data: { expectedRevision: 3, displayName: "Synthetic reviewer edit" },
            });
            expect(rejected.status()).toBe(403);
            scans.push(await scanPanel(page, view, "reviewer"));
          }
          expect(errors).toEqual([]);
        } finally { await context.close(); }
      }
      const persisted = await h.one("select name from public.workspaces where id=$1", [ws]);
      const events = (await h.db.query("select type,payload from public.events where workspace_id=$1 and type like 'workspace.settings.%' order by id", [ws])).rows;
      expect(persisted.name).toBe("Synthetic browser workspace");
      expect(events).toMatchObject([{ type: "workspace.settings.saved", payload: { revision: 2 } }, { type: "workspace.settings.restored", payload: { revision: 3, restored_from: 1 } }]);
      await writeFile(resolve(output, `${view}.json`), JSON.stringify({ scope: "Local hydrated settings component, loopback HTTP, synthetic authenticated roles and MFA, migrated database. Fixture rate limit and Next refresh transport.", view, width, height, scans, persisted, events }, null, 2));
    }, 90_000);

  it.each(viewports)("ages scheduler evidence without reloading on $view", async ({ view, width, height }) => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    try {
      const token = [...sessions].find(([, id]) => id === auditor)![0];
      await context.addCookies([{ name: "settings_fixture", value: token, url: origin, httpOnly: true }]);
      const page = await context.newPage(), errors: string[] = [];
      const scans: (Awaited<ReturnType<typeof scanPanel>> & { text: string })[] = [];
      page.on("pageerror", error => errors.push(error.message));
      const start = Date.parse(snapshot.observed_at);
      await page.clock.install({ time: new Date(start) });
      await page.goto(origin + "/scheduler");
      await browserExpect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
      const status = page.getByRole("status");
      const title = status.locator("p");
      const scan = async (state: string) => {
        const text = await status.innerText();
        scans.push({ ...await scanPanel(page, view, "scheduler-" + state), text });
      };
      await browserExpect(status).toHaveText("Recent successful worker invocation");
      await scan("recent");

      // The tick started one minute before the snapshot. Check both sides of each deadline.
      await page.clock.pauseAt(new Date(start + 119_999));
      await browserExpect(title).toHaveText("Recent successful worker invocation");

      // A hydrated page must disclose a clock behind the snapshot. Keep timers paused
      // while collecting the negative-state scan, then restore the exact pre-deadline time.
      await page.clock.setSystemTime(new Date(start - 1000));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await browserExpect(title).toHaveText("Observation time is unverified");
      await browserExpect(status).toContainText("times disagree");
      await browserExpect(status).not.toContainText("Recent successful worker invocation");
      await scan("clock-unverified");
      await page.clock.setSystemTime(new Date(start + 119_999));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await browserExpect(title).toHaveText("Recent successful worker invocation");

      await page.clock.runFor(1);
      await browserExpect(title).toHaveText("Worker evidence is stale");
      await browserExpect(status).toContainText("2 due steps need review in this workspace.");
      await page.clock.resume();
      await scan("stale");

      await page.clock.pauseAt(new Date(start + 179_999));
      await browserExpect(title).toHaveText("Worker evidence is stale");
      await page.clock.runFor(1);
      await browserExpect(title).toHaveText("Snapshot expired");
      await browserExpect(status).toContainText("Refresh this page");
      await browserExpect(status).not.toContainText("due steps");
      await page.clock.resume();
      await scan("expired");

      // A clock rollback cannot turn already expired evidence into a recent invocation.
      await page.clock.setSystemTime(new Date(start + 60_000));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await browserExpect(title).toHaveText("Observation time is unverified");
      await browserExpect(status).not.toContainText("Recent successful worker invocation");
      await page.clock.setSystemTime(new Date(start + 180_000));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await browserExpect(title).toHaveText("Snapshot expired");
      await browserExpect(status).not.toContainText("due steps");

      expect(errors).toEqual([]);
      await writeFile(resolve(output, `scheduler-${view}.json`), JSON.stringify({
        scope: "Hydrated scheduler observation on loopback with a synthetic snapshot and Playwright clock.",
        view, width, height, snapshot, scans,
      }, null, 2));
    } finally { await context.close(); }
  }, 90_000);
});
