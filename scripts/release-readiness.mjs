// Offline comparison only. A consistent evidence bundle is never a release approval.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseCsv } from "./assurance-csv.mjs";
import { migrationFiles } from "./db-harness.mjs";
import { previewReadiness } from "./verify-protected-preview.mjs";
import { readRepositoryFile, snapshotSource, verifySource } from "./candidate-source.mjs";

const root = resolve(import.meta.dirname, "..");
const read = path => readFileSync(resolve(root, path));
const table = path => parseCsv(read(path).toString()).rows;
const identifiers = (prefix, n) => Array.from({length:n}, (_, i) => prefix + String(i+1).padStart(2, "0"));
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const day = 86400000;
const maximumReceiptBytes = 4 * 1024 * 1024;
const project = { id:"prj_wtRlB7v3EWRLMU8cOazlZuaaBh1X", team:"team_zNHlJbJHa4YZFwN4p9lcHzEH", name:"cybergents-staging" };
const usage = `Usage: node scripts/release-readiness.mjs [--deployment-receipt=<repository-relative.json>] [--candidate=<40-character commit>] [--max-receipt-age-ms=<1..2592000000>]
No arguments: historical B70 comparison only. An explicit receipt selects a named application observation, never hosted workflow or human acceptance.
Read-only: no network, environment-file reads, service startup, infrastructure or database changes. Output never grants release or activation authority.
`;

function receiptPath(file) {
  assert(typeof file === "string" && file.length > 0 && file.length <= 2048 && !isAbsolute(file)
    && /^[A-Za-z0-9._/-]+\.json$/.test(file) && !file.includes("//")
    && !file.split("/").some(part => part === "." || part === ".." || /^\.env/i.test(part)), "Invalid receipt path");
  return file;
}

/** Bounded regular-file IO only. Receipt errors never print file contents. */
export function readDeploymentReceipt(file) {
  const bytes = readRepositoryFile(root,receiptPath(file),{maxBytes:maximumReceiptBytes});
  assert(bytes.length > 0,"Empty receipt file");
  return {file,bytes:bytes.length,sha256:digest(bytes),value:JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/,""))};
}

export function parseReadinessArgs(args) {
  assert(Array.isArray(args) && args.every(arg => typeof arg === "string"),"Invalid arguments");
  if (args.length === 1 && args[0] === "--help") return {help:true};
  const options = {help:false, deploymentReceipt:null, candidate:null, maxReceiptAgeMs:day}, seen = new Set();
  for (const arg of args) {
    const match = /^--(deployment-receipt|candidate|max-receipt-age-ms)=(.+)$/.exec(arg);
    assert(match && !seen.has(match[1]),"Unknown or duplicate argument");
    seen.add(match[1]);
    if (match[1] === "deployment-receipt") options.deploymentReceipt = receiptPath(match[2]);
    else if (match[1] === "candidate") {
      assert(/^[a-f0-9]{40}$/.test(match[2]),"Invalid candidate source"); options.candidate = match[2];
    } else {
      assert(/^[0-9]{1,10}$/.test(match[2]),"Invalid receipt age policy");
      options.maxReceiptAgeMs = Number(match[2]);
      assert(options.maxReceiptAgeMs >= 1 && options.maxReceiptAgeMs <= 30 * day,"Invalid receipt age policy");
    }
  }
  assert(options.deploymentReceipt || !seen.size,"Explicit comparison options require a deployment receipt");
  return options;
}

function timestamp(value) {
  assert(typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value),"Invalid observation timestamp");
  const milliseconds = Date.parse(value);
  assert(Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value,"Invalid observation timestamp");
  return milliseconds;
}

/** A source-bound app receipt never establishes database, worker, browser or acceptance results. */
export function compareDeployment(receipt,candidate,{now = Date.now(),maxReceiptAgeMs = day} = {}) {
  assert(receipt && typeof receipt === "object" && !Array.isArray(receipt),"Invalid deployment receipt");
  assert(typeof candidate === "string" && typeof receipt.source === "string"
    && /^[a-f0-9]{40}$/.test(candidate) && /^[a-f0-9]{40}$/.test(receipt.source),"Invalid candidate or receipt source");
  assert(Number.isSafeInteger(now) && Number.isSafeInteger(maxReceiptAgeMs) && maxReceiptAgeMs >= 1 && maxReceiptAgeMs <= 30 * day,"Invalid freshness policy");
  const {source,deployment,health} = receipt;
  assert.equal(receipt.repository,"olu3242/Cybergent","Different repository");
  assert.equal(receipt.branch,"b01-consolidated","Different branch");
  assert(deployment && typeof deployment === "object","Missing deployment");
  assert.match(deployment.id,/^dpl_[A-Za-z0-9]{8,80}$/,"Invalid deployment ID");
  assert.equal(deployment.projectId,project.id,"Different project");
  assert.equal(deployment.teamId,project.team,"Different team");
  assert.equal(deployment.name,project.name,"Different application");
  assert.equal(deployment.target,null,"Production target is not allowed");
  assert.equal(deployment.environment,"Preview","Different environment");
  assert.equal(deployment.state,"READY","Deployment is not ready");
  assert.equal(deployment.protection?.enabled,true,"Deployment protection is required");
  assert.equal(deployment.protection?.deploymentType,"all_except_custom_domains","Different protection contract");
  const address = new URL(deployment.origin);
  assert(address.protocol === "https:" && address.origin === deployment.origin && !address.username && !address.password
    && !address.port && !address.search && !address.hash && /^cybergents-staging-[a-z0-9-]+-eduradiusllc\.vercel\.app$/.test(address.hostname),"Invalid deployment origin");
  assert.equal(deployment.buildErrors,0,"Build errors are present or unrecorded");
  const readyAt = timestamp(deployment.ready), observedAt = timestamp(health?.body?.time);
  assert(readyAt <= observedAt,"Health observation predates deployment readiness");
  const readiness = previewReadiness(health,source,health?.body?.backend?.status);
  const ageMs = now - observedAt, freshness = ageMs < 0 ? "FUTURE" : ageMs > maxReceiptAgeMs ? "STALE" : "RECENT";
  const candidateMatchesObservedPreview = source === candidate;
  return {source,candidateMatchesObservedPreview,observedAt:health.body.time,
    currentEvidence:candidateMatchesObservedPreview && freshness === "RECENT",
    freshness:{state:freshness,ageMs,maxReceiptAgeMs,evaluatedAt:new Date(now).toISOString()},
    deployment:{id:deployment.id,origin:deployment.origin,projectId:project.id,teamId:project.team,target:null,protectionEnabled:true},
    application:readiness.application,backend:readiness.backend,gatewayApi:readiness.gatewayApi,
    browser:{verified:false,status:"NOT VERIFIED BY THIS RECEIPT"},
    database:{verified:false,status:"NOT VERIFIED BY THIS RECEIPT"},
    worker:{verified:false,status:"NOT VERIFIED BY THIS RECEIPT"},
    hostedCertification:readiness.hostedCertification,releaseDecision:readiness.releaseDecision};
}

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

function git(...args) {
  return execFileSync("git",args,{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:15000,maxBuffer:4*1024*1024}).trim();
}

/** Compare actual checkout paths; a metadata descendant is never called an exact-source execution. */
function checkoutComparison(candidate,head) {
  try {
    const inventory = snapshotSource(root,candidate,{kind:"cybergents"}), verified = verifySource(root,inventory);
    return {...verified,checkedOutHead:head,candidateIsHead:head === candidate,candidateIsAncestor:true,
      enumeratedSourceMatchesCandidate:true,sourceCheck:{status:"SOURCE_MATCH",code:null},
      limitation:"Complete shared candidate-source verification; source identity is not an execution or acceptance receipt."};
  } catch (error) {
    const code = /^[A-Z_]{1,64}$/.test(error?.code ?? "") ? error.code : "SOURCE_VERIFICATION_FAILED";
    return {checkedOutHead:head,candidateIsHead:head === candidate,candidateIsAncestor:null,
      enumeratedSourceMatchesCandidate:false,sourceCheck:{status:"BLOCKED",code},
      limitation:"The shared source verifier refused this checkout. No equivalence or execution is inferred."};
  }
}

function runReadiness(options) {
  const checkedOutHead = git("rev-parse","HEAD"), candidate = options.candidate ?? checkedOutHead;
  const versions = migrationFiles().map(name => name.slice(0,14)), kit = currentKit();
  const sharedPending = [
    "Current staging ledger, backup recovery and rollback rehearsal",
    "Authenticated workspace, recurring application ticks and downstream readback",
    "Provider configuration, notification delivery and metered commercial operation",
    "Manual accessibility checks, response and support sign-off",
    "Human Auth/MFA acceptance, independent security review and release decision",
  ];
  if (options.deploymentReceipt) {
    const receipt = readDeploymentReceipt(options.deploymentReceipt);
    const observation = compareDeployment(receipt.value,candidate,{maxReceiptAgeMs:options.maxReceiptAgeMs});
    const checkout = checkoutComparison(candidate,checkedOutHead);
    const currentEvidence = observation.currentEvidence && checkout.enumeratedSourceMatchesCandidate;
    const pending = [
      ...(!observation.candidateMatchesObservedPreview ? ["Matching candidate Preview deployment and health receipt"] : []),
      ...(observation.freshness.state !== "RECENT" ? ["Fresh non-future candidate application observation"] : []),
      ...(!checkout.enumeratedSourceMatchesCandidate ? ["Candidate source comparison with the checked-out implementation"] : []),
      "Current protected browser journey; this receipt supplies no browser proof",
      ...sharedPending,
    ];
    console.log(JSON.stringify({mode:"EXPLICIT_APPLICATION_OBSERVATION",status:"BLOCKED",candidate,checkedOutHead,
      receipt:{file:receipt.file,bytes:receipt.bytes,sha256:receipt.sha256},
      observation:{...observation,namedCandidateReceiptCurrent:observation.currentEvidence,currentEvidence},checkout,
      currentEvidence,currentApplicationEvidence:currentEvidence,
      localMigrations:versions.length,migrationTreeUnchanged:null,kit,pending,
      scope:"Offline consistency and age check of a supplied receipt; no live freshness or authenticity check. Migration count does not prove hosted state. No database, worker, browser, human acceptance, activation or release approval is granted."},null,2));
    return;
  }
  const base = "docs/rc1/b51-b75/evidence/2254da5afb23963766fa0d0cf52857a335abb77c/staging/";
  const previous = JSON.parse(read(base+"b70-release-and-qualification.json"));
  const preview = JSON.parse(read(base+"b76-protected-reads.json"));
  const comparison = comparePreview(preview,previous,candidate,versions);
  const migrationDelta = git("diff","--name-only",previous.source,"--","supabase/migrations");
  const newMigrations = git("ls-files","--others","--exclude-standard","--","supabase/migrations");
  const migrationTreeUnchanged = !migrationDelta && !newMigrations && comparison.historicalDatabase.sameCountAndLastVersion;
  const pending = [
    ...(!comparison.candidateMatchesObservedPreview ? ["Candidate Preview deployment and matching health receipt"] : []),
    ...(!migrationTreeUnchanged ? ["Candidate migration rehearsal and readback"] : []),
    ...sharedPending,
  ];
  console.log(JSON.stringify({mode:"HISTORICAL_COMPARISON",status:"HISTORICAL",currentEvidence:false,currentApplicationEvidence:false,candidate,checkedOutHead, baseline:comparison, localMigrations:versions.length, migrationTreeUnchanged, kit, pending,
    scope:"Offline historical comparison only. SQL cron runs do not count as application ticks. No acceptance or activation is granted."},null,2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const options = parseReadinessArgs(process.argv.slice(2));
    if (options.help) console.log(usage); else runReadiness(options);
  } catch {
    console.error(JSON.stringify({status:"BLOCKED",currentEvidence:false,code:"RELEASE_READINESS_INPUT_OR_EVIDENCE_INVALID",releaseDecision:"NO-GO",contentsPrinted:false}));
    process.exitCode = 1;
  }
}
