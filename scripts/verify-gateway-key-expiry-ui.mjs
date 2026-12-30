// Mount the production key list in an isolated browser. Playwright advances the
// clock on the open page so the test can exercise short and month-long deadlines.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { build } from "vite";

const entry = resolve(".verification/gateway-expiry-fixture.mjs");
const bundle = await build({
  configFile: false, logLevel: "error", resolve: { alias: { "@": resolve(".") } },
  oxc: { jsx: { runtime: "automatic", development: false } },
  define: { "process.env.NODE_ENV": JSON.stringify("production"), "process.env": "{}" },
  plugins: [{
    name: "gateway-key-expiry-fixture",
    resolveId: id => id === entry ? entry : null,
    load: id => id === entry ? `
      import { createElement } from "react";
      import { createRoot } from "react-dom/client";
      import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
      import { KeysAdmin } from "@/components/admin/keys-admin";
      const base = { name: "fixture", scopes: ["decisions:write"], createdAt: new Date().toISOString(),
        revokedAt: null, rotatedFrom: null, lastUsedAt: null };
      const keys = window.keyDeadlines.map(([name, deadline], i) => ({
        ...base, id: String(i), name, prefix: "fixture" + i, expiresAt: deadline
      }));
      createRoot(document.getElementById("keys")).render(createElement(AppRouterContext.Provider,
        { value: { refresh() { throw Error("Unexpected route refresh"); } } },
        createElement(KeysAdmin, { slug: "fixture", keys, canEdit: true, issuable: true })));
    ` : null,
  }],
  build: { write: false, lib: { entry, formats: ["iife"], name: "KeyExpiryFixture" } },
});
const output = Array.isArray(bundle) ? bundle[0].output : bundle.output;
const script = output.find(asset => asset.type === "chunk");
assert.ok(script);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const start = new Date("2030-01-15T12:00:00Z").getTime();
  const days = n => n * 86_400_000;
  await page.clock.install({ time: new Date(start) });
  await page.clock.pauseAt(new Date(start + 1_000));
  await page.setContent('<main id="keys"></main>');
  await page.evaluate(data => { window.keyDeadlines = data; }, [
    ["Short-lived key", new Date(start + 5_000).toISOString()],
    ["Long-lived key", new Date(start + days(35)).toISOString()],
    ["Undated key", null],
  ]);
  await page.addScriptTag({ content: script.code });
  const row = name => page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
  const short = row("Short-lived key"), long = row("Long-lived key"), undated = row("Undated key");
  await expect(short).toContainText("Active");
  await expect(short.getByRole("button", { name: "Rotate" })).toBeEnabled();
  await page.clock.runFor(4_001);
  await expect(short).toContainText("Expired");
  await expect(short.getByRole("button", { name: "Rotate" })).toBeDisabled();
  await expect(long).toContainText("Active");
  await page.clock.fastForward(days(20));
  await page.clock.fastForward(days(5));
  await expect(long.getByRole("button", { name: "Rotate" })).toBeEnabled();
  await page.clock.fastForward(days(10));
  await expect(long).toContainText("Expired");
  await expect(long.getByRole("button", { name: "Rotate" })).toBeDisabled();
  await expect(undated).toContainText("Active");
  await expect(undated.getByRole("button", { name: "Rotate" })).toBeEnabled();
  assert.deepEqual(errors, []);
  await mkdir(".verification", { recursive: true });
  const receipt = { observedAt: new Date().toISOString(), browser: browser.version(),
    status: "passed", cases: ["open-page expiry", "bounded timer past 24.8 days", "undated key remains active"],
    clock: "Playwright-controlled time", component: "KeysAdmin", scope: "local component" };
  await writeFile(".verification/b38-gateway-expiry-browser.json", JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify(receipt));
} finally {
  await browser.close();
}
