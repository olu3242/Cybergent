// Read-only Cybergents sample UI plus actual synthetic I-WAY SQLite browser workflow.
// Positive governed Cybergents->I-WAY mutation evidence remains in the independent integration suite.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture, password } from "../../iway-integration/tests/helpers/operations-fixture.mjs";
import { makeOperationsApp } from "../../iway-integration/server/operations-app.mjs";
import { installCybergents } from "../../iway-integration/server/operations-cybergents.mjs";

await mkdir(".verification", { recursive: true });
const report = { measuredAt: new Date().toISOString(), browser: "headless installed Chrome through Playwright", checks: [], accessibility: [],
  limitations: ["Cybergents Next pages use explicitly labeled sample data; latest live UI and hosted authentication are not verified.","I-WAY screenshot uses actual local SQLite synthetic business rows. Initial assignment is seeded before installing the mandatory Cybergents boundary; it is not positive governed-enforcement evidence.","The browser mutation attempt is made after boundary installation with no Cybergents service, proving fail-closed behavior and an unchanged actual record.","Native CUA browser host was unavailable; a subsequent native app call stalled then failed with unknown/expired continuation. No native UI action succeeded."] };
const cleanup = []; let browser, server, f;
async function accessibility(page, scope) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  report.accessibility.push({ scope, violations: result.violations.map((v) => ({ id: v.id, impact: v.impact, description: v.description, helpUrl: v.helpUrl, nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })) })), passedRules: result.passes.length, incompleteRules: result.incomplete.length });
}
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3100/w/demo/agents", { waitUntil: "networkidle", timeout: 20_000 });
  await page.getByRole("heading", { name: "Agent registry", exact: true }).waitFor();
  assert.match(await page.locator("body").innerText(), /sample|demonstration|demo/i);
  report.checks.push({ name: "Cybergents sample agent registry navigation and honest sample label", result: "passed", dataMode: "sample" });
  await page.screenshot({ path: ".verification/cybergents-sample-agents.png", fullPage: true });
  await accessibility(page, "Cybergents sample agent registry desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:3100/w/demo/evidence", { waitUntil: "networkidle", timeout: 20_000 });
  await page.getByRole("heading", { name: "Audit and evidence", exact: true }).waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  report.checks.push({ name: "Cybergents sample evidence mobile navigation and horizontal viewport", result: overflow ? "failed" : "passed", dataMode: "sample", horizontalOverflow: overflow });
  await page.screenshot({ path: ".verification/cybergents-sample-evidence-mobile.png", fullPage: true });
  await accessibility(page, "Cybergents sample evidence mobile");
  await page.goto("http://127.0.0.1:3100/w/demo/approvals/REQ-103", { waitUntil: "networkidle", timeout: 20_000 });
  await page.getByText("Reported execution", { exact: true }).first().waitFor();
  report.checks.push({ name: "Cybergents rendered request status distinguishes runtime reporting from independent assurance", result: "passed", dataMode: "sample", request: "REQ-103", statusLabel: "Reported execution" });
  await page.screenshot({ path: ".verification/cybergents-sample-reported-outcome-mobile.png", fullPage: true });
  await page.goto("http://127.0.0.1:3100/w/demo/incidents", { waitUntil: "networkidle", timeout: 20_000 });
  await page.getByText("Downstream containment acknowledged. Previously committed operations still require reconciliation.",{exact:true}).first().waitFor();
  await page.getByText("Provider revocation",{exact:true}).first().waitFor();
  report.checks.push({name:"Cybergents sample incident distinguishes downstream acknowledgment, provider revocation and unresolved committed operations",result:"passed",dataMode:"sample"});
  await page.screenshot({path:".verification/cybergents-sample-containment-mobile.png",fullPage:true});
  await accessibility(page,"Cybergents sample incident containment facts mobile");
  f = await fixture({ after: (fn) => cleanup.push(fn) });
  const assigned = f.assign();
  installCybergents(f.store, { tenantId: f.manager.tenantId, actorId: f.dispatcher.id, connectionId: crypto.randomUUID(), agentId: "BROWSER-SYNTHETIC", fingerprint: "synthetic-browser-fingerprint" });
  server = makeOperationsApp({ store: f.store, operations: f.ops });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${server.address().port}`;
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(url + "/login", { waitUntil: "networkidle" });
  await page.getByLabel("Username", { exact: true }).fill(f.dispatcher.username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/app");
  await page.getByText(assigned.reference, { exact: true }).waitFor();
  report.checks.push({ name: "I-WAY real local session login and SQLite synthetic assigned load row", result: "passed", dataMode: "local synthetic persistence", loadId: assigned.id });
  await page.screenshot({ path: ".verification/iway-synthetic-actual-load.png", fullPage: true });
  await accessibility(page, "I-WAY actual local synthetic operations overview");
  await page.getByRole("button", { name: "Open", exact: true }).first().click();
  await page.getByLabel("Driver", { exact: true }).selectOption(f.driver.id);
  await page.getByLabel("Vehicle", { exact: true }).selectOption(f.vehicle.id);
  await page.getByLabel("Assignment reason", { exact: true }).fill("Synthetic denied browser reassignment probe");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/ops/commands") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Save assignment", exact: true }).click();
  const denied = await response;
  assert.equal(denied.status(), 503);
  await page.getByRole("alert").waitFor();
  assert.equal(f.store.get("load", assigned.id, f.manager.tenantId).version, assigned.version);
  report.checks.push({ name: "I-WAY installed boundary refuses unavailable mandatory fencing in actual browser and leaves protected SQLite record unchanged", result: "passed", httpStatus: denied.status(), versionBefore: assigned.version, versionAfter: assigned.version });
  await page.screenshot({ path: ".verification/iway-synthetic-fail-closed.png", fullPage: true });
  await accessibility(page, "I-WAY actual denied protected assignment");
  report.pageErrors = errors;
} catch (e) { report.failure = e.message; process.exitCode = 1; }
finally {
  await browser?.close(); if (server) await new Promise((done) => server.close(done));
  for (const close of cleanup) await close();
  await writeFile(".verification/browser-accessibility-report.json", JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ ...report, accessibility: report.accessibility.map((a) => ({ scope: a.scope, violations: a.violations.map((v) => ({ id: v.id, impact: v.impact, affectedNodes: v.nodes.length })), passedRules: a.passedRules, incompleteRules: a.incompleteRules })) }, null, 2));
}
