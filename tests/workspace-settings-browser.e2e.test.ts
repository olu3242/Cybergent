// Opt-in Chromium component journey. Uses the real control, route and migrated
// database with fixture sessions and an HTTP document reload for Next's refresh.
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { chromium, expect as browserExpect, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { build } from "vite";
import { createDb } from "../scripts/db-harness.mjs";
import { WorkspaceSettingsPanel } from "@/components/admin/workspace-settings";
import { WorkspaceSettingsReport } from "@/lib/admin/schemas";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";

const active = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => active.client }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: async () => null }));
import { POST } from "@/app/api/v1/workspaces/[slug]/admin/[op]/route";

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
        const match = /^\/w\/(settings-(?:desktop|mobile))\/settings$/.exec(path);
        if (req.method === "GET" && match) {
          const slug = match[1]!, ws = workspaces.get(slug)!;
          const scoped = createScopedSupabaseFixture(h, actor);
          const report = await scoped.rpc("workspace_settings_history", { p_workspace: ws });
          const roles = await h.as(actor, () => h.db.query("select role from public.memberships where workspace_id=$1 and user_id=$2", [ws, actor]));
          const props = { slug, settings: WorkspaceSettingsReport.parse(report.data), canEdit: roles.rows.some(r => r.role === "owner"), browsingHistory: false };
          const panel = renderToString(createElement(AppRouterContext.Provider, { value: serverRouter }, createElement(WorkspaceSettingsPanel, props)));
          const data = JSON.stringify(props).replaceAll("<", "\\u003c");
          res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" }).end(
            `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Workspace settings</title><link rel="stylesheet" href="/settings.css"></head><body><main class="mx-auto max-w-4xl p-4"><h1>Workspace settings</h1><div id="settings-panel">${panel}</div></main><script id="settings-data" type="application/json">${data}</script><script src="/settings.js"></script></body></html>`);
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

  it.each([{ view: "desktop", width: 1440, height: 1000 }, { view: "mobile", width: 390, height: 844 }])(
    "saves, restores and checks reviewer access on $view", async ({ view, width, height }) => {
      const slug = `settings-${view}`, ws = workspaces.get(slug)!, url = `${origin}/w/${slug}/settings`;
      const scans: { state: string; violations: string[] }[] = [];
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
          const scan = async (state: string) => {
            const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] })
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
            scans.push({ state, violations: results.violations.map(v => v.id) });
            expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            await page.screenshot({ path: resolve(output, `${view}-${state}.png`), fullPage: true });
          };
          if (role === "owner") {
            const name = page.getByRole("textbox", { name: "Display name" });
            await name.fill("Synthetic operator rename");
            const [saved] = await Promise.all([page.waitForResponse(res => res.url().endsWith("/admin/workspace.settings.save")),
              page.getByRole("button", { name: "Save display name" }).click()]);
            expect(saved.status()).toBe(200);
            await browserExpect(page.getByText("Current revision 2")).toBeVisible();
            await scan("saved");
            await page.getByRole("button", { name: "Restore revision 1" }).click();
            await browserExpect(page.getByRole("dialog")).toBeVisible();
            await scan("confirmation");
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
            await scan("reviewer");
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
});
