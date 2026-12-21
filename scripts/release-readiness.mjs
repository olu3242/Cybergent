// Offline comparison only. A consistent evidence bundle is never a release approval.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseCsv } from "./assurance-csv.mjs";
import { migrationFiles } from "./db-harness.mjs";
import { previewReadiness } from "./verify-protected-preview.mjs";

const root = resolve(import.meta.dirname, "..");
const read = path => readFileSync(resolve(root, path));
const table = path => parseCsv(read(path).toString()).rows;
const identifiers = (prefix, n) => Array.from({length:n}, (_, i) => prefix + String(i+1).padStart(2, "0"));
const digest = bytes => createHash("sha256").update(bytes).digest("hex");

export function reconcileKit(requirements, cases, log, receipt = read) {
  const active = identifiers("R",25).filter(id => id !== "R22");
  assert.deepEqual(requirements.map(row => row.Requirement).sort(),active,"Active requirement IDs changed");
  assert.deepEqual(cases.map(row => row["Test ID"]).sort(),identifiers("T",37),"Original scenario IDs changed");
  for (const row of requirements) {
    assert(row["Tests/evidence"]?.trim() && row["Implementation/verification limit"]?.trim(), row.Requirement + " lacks traceability");
  }
  const evidence = new Map(log.map(row => [row["Evidence ID"], row]));
  assert.equal(evidence.size,log.length,"Duplicate evidence ID");
  const covered = new Set(), used = new Set(), statuses = {};
  for (const row of cases) {
    const id = row["Test ID"], status = row.Status;
    for (const key of row["Requirement IDs"].split(";").map(key => key.trim())) {
      assert(active.includes(key),id + " cites unknown requirement " + key);
      covered.add(key);
    }
    const refs = row["Evidence IDs"] ? row["Evidence IDs"].split(";") : [];
    assert(["NOT RUN","LOCAL_PASS","PARTIAL","UNMET"].includes(status),id + " has an unsupported local disposition");
    assert.equal(refs.length === 0, status === "NOT RUN", id + " evidence and disposition conflict");
    for (const ref of refs) {
      const entry = evidence.get(ref);
      assert(entry && entry["Test ID"] === id && !used.has(ref), id + " has missing, duplicate or unrelated evidence");
      assert(/^docs\/rc1\/(?:gap-closure\/)?evidence\/[A-Za-z0-9_/-]+\.json$/.test(entry.Reference), id + " has an invalid receipt path");
      const hash = digest(receipt(entry.Reference));
      assert(ref === "RC1-" + id + "-" + hash.slice(0,16) && entry.Notes.includes(hash),id + " evidence digest does not match");
      used.add(ref);
    }
    if (refs.length) assert.equal(evidence.get(refs.at(-1)).Classification, "CONTROLLED_LOCAL_" + status, id + " disposition differs from latest evidence");
    (statuses[status] ??= []).push(id);
  }
  assert.equal(used.size,log.length,"Unlinked evidence log rows");
  for (const id of identifiers("R",18)) assert(covered.has(id), "No original case for " + id);
  return {activeRequirements:active, originalCases:cases.length, historicalReceiptReferences:used.size, statuses};
}

export function comparePreview(preview, prior, candidate, localVersions) {
  const { deployment, source, health, pages } = preview;
  assert.match(candidate,/^[0-9a-f]{40}$/);
  assert.equal(source,prior.source,"Different baseline sources");
  assert.equal(deployment.id,prior.deployment.id);
  assert.equal(deployment.origin,"https://" + prior.deployment.url);
  assert.equal(deployment.projectId,prior.deployment.project);
  assert.equal(deployment.name,"cybergents-staging");
  assert.equal(deployment.teamId,"team_zNHlJbJHa4YZFwN4p9lcHzEH");
  assert.equal(preview.branch,"b01-consolidated");
  assert.equal(deployment.target,null);
  assert.equal(deployment.state,"READY");
  assert.equal(deployment.ssoProtection?.enabled,true);
  const readiness = previewReadiness(health,source,"configured_unverified");
  const checks = [["/","cybergents"],["/login","signIn"],["/onboarding","signIn"],["/w/demo/overview","sample"]];
  for (const [path,marker] of checks) {
    const rows = pages.filter(page => page.path === path);
    assert(rows.length === 1 && rows[0].status === 200 && rows[0].type === "text/html" && rows[0][marker] === true, "Missing Preview page observation " + path);
  }
  const db = prior.post_release_database;
  return {
    source, candidateMatchesObservedPreview:source === candidate, observedAt:health.body.time,
    application:readiness.application, backend:readiness.backend, previewPages:checks.length,
    historicalDatabase:{observedAt:db.observed_utc, versions:prior.migration.new_total,
      sameCountAndLastVersion:prior.migration.new_total === localVersions.length && prior.migration.version === localVersions.at(-1),
      workerTicks:db.worker_tick_records, dueSteps:db.due_steps, claimRecords:db.claim_records},
    hostedCertification:readiness.hostedCertification, releaseDecision:readiness.releaseDecision,
  };
}

export function currentKit() {
  return reconcileKit(table("docs/REQUIREMENTS_TRACEABILITY.csv"),table("kit/Test_Matrix.csv"),table("kit/Evidence_Log.csv"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const base = "docs/rc1/b51-b75/evidence/2254da5afb23963766fa0d0cf52857a335abb77c/staging/";
  const previous = JSON.parse(read(base+"b70-release-and-qualification.json"));
  const preview = JSON.parse(read(base+"b76-protected-reads.json"));
  const git = (...args) => execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
  const candidate = git("rev-parse","HEAD");
  const versions = migrationFiles().map(name => name.slice(0,14));
  const comparison = comparePreview(preview,previous,candidate,versions);
  const migrationDelta = git("diff","--name-only",previous.source,"--","supabase/migrations");
  const newMigrations = git("ls-files","--others","--exclude-standard","--","supabase/migrations");
  const migrationTreeUnchanged = !migrationDelta && !newMigrations && comparison.historicalDatabase.sameCountAndLastVersion;
  const kit = currentKit();
  const pending = [
    ...(!comparison.candidateMatchesObservedPreview ? ["Candidate Preview deployment and matching health receipt"] : []),
    ...(!migrationTreeUnchanged ? ["Candidate migration rehearsal and readback"] : []),
    "Current staging ledger, backup recovery and rollback rehearsal",
    "Authenticated workspace, recurring application ticks and downstream readback",
    "Provider configuration, notification delivery and metered commercial operation",
    "Manual accessibility checks, response and support sign-off",
    "Human Auth/MFA acceptance, independent security review and release decision",
  ];
  console.log(JSON.stringify({candidate, baseline:comparison, localMigrations:versions.length, migrationTreeUnchanged, kit, pending,
    scope:"Offline historical comparison only. SQL cron runs do not count as application ticks. No acceptance or activation is granted."},null,2));
}
