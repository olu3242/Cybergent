// Synthetic, loopback-only pg_dump/pg_restore rehearsal. Never restores over an existing database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { Client } from "pg";
import { createDb } from "./db-harness.mjs";
import { seedRestoreScopedAuthority, assertRestoredScopedQuarantine } from "./restore-scoped-authority-fixture.mjs";

if (!process.env.CG_TEST_DATABASE_URL) throw new Error("CG_TEST_DATABASE_URL is required; this script never guesses a database target");
const adminUrl = new URL(process.env.CG_TEST_DATABASE_URL);
if (!["127.0.0.1", "localhost", "[::1]"].includes(adminUrl.hostname) || !["/postgres", "/template1"].includes(adminUrl.pathname)) throw new Error("Only an explicit loopback PostgreSQL admin database is allowed");
const binaryDir = process.env.CG_PG_BIN ?? (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
const binary = (name) => binaryDir ? join(binaryDir, name + (process.platform === "win32" ? ".exe" : "")) : name;
const output = resolve(".verification");
await mkdir(output, { recursive: true });
const source = await createDb();
const sourceName = (await source.one("select current_database() name")).name;
assert.match(sourceName, /^cg_test_[0-9a-f]{32}$/);
const restoredName = "cg_restore_" + randomUUID().replaceAll("-", "");
assert.match(restoredName, /^cg_restore_[0-9a-f]{32}$/);
const created = new Set([sourceName]);
const admin = new Client({ connectionString: adminUrl.toString() });
await admin.connect();
const sourceUrl = new URL(adminUrl); sourceUrl.pathname = "/" + sourceName;
const snapshot = new Client({ connectionString: sourceUrl.toString() });
await snapshot.connect();
const args = ["--host", adminUrl.hostname.replace(/^\[|\]$/g, ""), "--port", adminUrl.port || "5432", "--username", decodeURIComponent(adminUrl.username)];
const childEnv = { ...process.env, ...(adminUrl.password ? { PGPASSWORD: decodeURIComponent(adminUrl.password) } : {}) };
function run(name, commandArgs) {
  return new Promise((done, fail) => {
    const child = spawn(binary(name), commandArgs, { env: childEnv, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let errorText = "";
    child.stderr.on("data", (chunk) => { errorText += chunk.toString(); });
    child.on("error", fail);
    child.on("close", (code) => code === 0 ? done() : fail(new Error(`${name} failed (${code}): ${errorText.slice(0, 1000)}`)));
  });
}
const chainSql = `select id::text,prev_hash,content_hash,
 encode(sha256(convert_to(coalesce(prev_hash,'genesis')||'|'||subject||'|'||source||'|'||assurance::text||'|'||coalesce(request_id::text,'')||'|'||payload::text||'|'||recorded_at::text,'UTF8')),'hex') recomputed
 from public.evidence e where workspace_id=$1 order by e.id`;
const tickSql = "select id,worker_id,started_at,finished_at,status,registered_handlers,notifications_configured,summary from app.reliability_ticks where id=$1";
const claimReceiptSql = "select tick_id,worker_id,workspace_id,run_id,step_id,lease_hash,observed_at from app.reliability_tick_steps where tick_id=$1 order by step_id,lease_hash";
const canonical = (value) => value instanceof Date ? value.toISOString() : Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
const receiptDigest = (value) => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
const owner = "81111111-1111-4111-8111-111111111111", outsider = "82222222-2222-4222-8222-222222222222";
let restored;
try {
  await source.db.query("insert into auth.users(id) values($1),($2)", [owner, outsider]);
  const ws = (await source.as(owner, () => source.one("select public.create_workspace('recovery-synthetic','Synthetic recovery rehearsal') id"))).id;
  await source.as(outsider, () => source.one("select public.create_workspace('recovery-outsider','Synthetic outsider')"));
  const conn = (await source.one("insert into public.connections(workspace_id,name,kind,can_enforce) values($1,'Synthetic recovery boundary','api_gateway',true) returning id", [ws])).id;
  const agent = (await source.one("insert into public.agents(workspace_id,stable_id,name,origin,identity,posture,runtime_binding,connection_id) values($1,'RECOVERY-SYNTHETIC','Synthetic recovery agent','internal','verified','normal','synthetic-worker',$2) returning id", [ws, conn])).id;
  await source.db.query("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Recovery synthetic key','recov001','controlled-key-hash',array['decisions:write'])", [ws]);
  await source.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','synthetic-recovery-credential',array['load.assign'],now()+interval '1 day')", [ws, agent]);
  const ownerRpc = async (name, values, mfa = false) => (await source.as(owner, () => source.one(`select public.${name}(${values.map((_, i) => `$${i + 1}`).join(',')}) r`, values), { aal2: mfa })).r;
  const deployment = await ownerRpc("register_governed_deployment", [ws, agent, "recovery-synthetic/v1", "test", "synthetic-worker"], true);
  const assignment = await ownerRpc("create_governance_assignment", [ws, agent, deployment.id, JSON.stringify({
    objective: "Rehearse safe isolated restoration", purpose: "Synthetic recovery validation", accountable_owner: owner,
    actions: ["load.assign"], resources: ["loads"], destinations: [], allow_local: true,
    data_purposes: [], data_scope: [], data_subjects: [], required_actions: ["load.assign"],
    allow_delegation: false, max_depth: 1, amount_limit: 10000, record_limit: 100, action_limit: 10,
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
  })]);
  await ownerRpc("authorize_governance_assignment", [ws, assignment.id, 1], true);
  const assignmentRun = await ownerRpc("start_assignment_run", [ws, assignment.id, 1, "recovery-synthetic-run"]);
  const oldCanonicalIntent = JSON.stringify({ agent_id: agent, action: "load.assign", resource: "loads", sensitivity: "protected", amount: 100, record_count: 1,
    params: { assignmentId: assignment.id, assignmentRevision: 1, assignmentRunId: assignmentRun.id, deploymentId: deployment.id } });
  assert.equal((await source.one("select app.evaluate_assignment_request($1,$2::jsonb) r", [ws, oldCanonicalIntent])).r.allowed, true);
  await ownerRpc("record_evidence_access", [ws, null, "export"]);
  for (let i = 0; i < 50; i++) await source.db.query("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,$2,'Synthetic restoration rehearsal','reported',$3)", [ws, `Synthetic event ${i}`, JSON.stringify({ sequence: i, synthetic: true })]);
  // Exercise real service RPCs and one real existing assessment lease before
  // backing up their private operational receipts. No direct ledger rows or
  // fabricated completion/provider results are inserted by this tick phase.
  // The later execution diagnostic uses real claim/admit/report RPCs; its
  // reported fixture receipt expressly makes no external business-effect claim.
  const workerId = randomUUID();
  const tick = (await source.service(() => source.one("select public.begin_reliability_tick($1,array['security_assessment.assess'],false) r", [workerId]))).r;
  const expired = (await source.service(() => source.one("select public.expire_requests() n"))).n;
  const pruned = (await source.service(() => source.one("select public.prune_rate_buckets() n"))).n;
  const assessmentsScheduled = (await source.service(() => source.one("select public.schedule_security_assessments(1) n"))).n;
  const workflowClaim = (await source.service(() => source.db.query("select * from public.claim_workflow_steps(1)"))).rows[0];
  assert.ok(workflowClaim); assert.equal(workflowClaim.definition_key, "security_assessment"); assert.equal(workflowClaim.step_key, "assess");
  const attribution = (await source.service(() => source.one("select public.record_workflow_claims($1,$2::jsonb) r", [tick.tick_id, JSON.stringify([{ step_id: workflowClaim.step_id, lease_token: workflowClaim.lease_token }])]))).r;
  assert.equal(attribution.recorded, true); assert.equal(attribution.claims, 1); assert.equal(attribution.worker_id, workerId);
  const assessed = (await source.service(() => source.one("select public.wf_security_assess($1,$2) r", [workflowClaim.step_id, workflowClaim.lease_token]))).r;
  assert.equal(assessed.completed, true); assert.notEqual(assessed.fenced, true);
  const tickSummary = { status: "succeeded", stages: { expiry: "ok", pruning: "ok", assessments: "ok", workflows: "ok", notifications: "disabled" },
    expired, pruned, assessmentsScheduled, workflows: { claimed: 1, completed: 1, retried: 0, failed: 0, fenced: 0, unrecorded: 0 },
    notifications: { mode: "disabled", claimed: 0, accepted: 0, rejected: 0, retryRequested: 0, unsaved: 0 } };
  const finishedTick = (await source.service(() => source.one("select public.finish_reliability_tick($1,$2::jsonb) r", [tick.tick_id, JSON.stringify(tickSummary)]))).r;
  assert.equal(finishedTick.recorded, true); assert.equal(finishedTick.status, "succeeded");
  const scopedAuthority=await seedRestoreScopedAuthority(source,{workspaceId:ws,ownerId:owner,recipientId:outsider,connectionId:conn,agentId:agent});
  await snapshot.query("begin isolation level repeatable read read only");
  const snap = (await snapshot.query("select pg_export_snapshot() snapshot,clock_timestamp() observed_at")).rows[0];
  assert.equal((await snapshot.query("select count(*)::int n from public.workflow_steps where id=any($1::uuid[]) and status='leased' and lease_until>$2",[scopedAuthority.liveClaims.map(claim=>claim.step_id),snap.observed_at])).rows[0].n,scopedAuthority.liveClaims.length,'old scoped claims must still be live in the archived snapshot');
  const original = (await snapshot.query(chainSql, [ws])).rows;
  assert.equal((await snapshot.query("select count(*)::int n from public.evidence where workspace_id=$1 and source='Synthetic restoration rehearsal'", [ws])).rows[0].n, 50);
  assert.ok(original.length >= 50);
  const originalTick = (await snapshot.query(tickSql, [tick.tick_id])).rows;
  const originalClaimReceipts = (await snapshot.query(claimReceiptSql, [tick.tick_id])).rows;
  assert.equal(originalTick.length, 1); assert.equal(originalClaimReceipts.length, 1);
  assert.equal(originalClaimReceipts[0].lease_hash, createHash("sha256").update(workflowClaim.lease_token).digest("hex"));
  assert.ok(!JSON.stringify(originalClaimReceipts).includes(workflowClaim.lease_token));
  assert.ok(original.every((row) => row.recomputed===row.content_hash), `source evidence hash mismatch: ${JSON.stringify(original.find((row)=>row.recomputed!==row.content_hash))}; writer timezone ${(await source.one('show timezone')).TimeZone}; verifier timezone ${(await snapshot.query('show timezone')).rows[0].TimeZone}`);
  const dumpPath = join(output, "synthetic-recovery.dump");
  const dumpStart = performance.now();
  await run("pg_dump", [...args, "--dbname", sourceName, "--format=custom", "--snapshot", snap.snapshot, "--file", dumpPath]);
  const dumpMs = performance.now() - dumpStart;
  const postSnapshot = await source.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Committed after backup snapshot','Synthetic recovery-point probe','reported','{\"synthetic\":true}') returning id::text,recorded_at", [ws]);
  await snapshot.query("commit");
  await admin.query(`create database "${restoredName}"`); created.add(restoredName);
  const restoreUrl = new URL(adminUrl); restoreUrl.pathname = "/" + restoredName;
  const recoveryStart = performance.now();
  await run("pg_restore", [...args, "--dbname", restoredName, "--exit-on-error", "--single-transaction", "--no-owner", dumpPath]);
  restored = new Client({ connectionString: restoreUrl.toString() }); await restored.connect();
  const recovered = (await restored.query(chainSql, [ws])).rows;
  assert.deepEqual(recovered, original);
  assert.ok(recovered.every((row, i) => row.recomputed === row.content_hash && (i === 0 ? row.prev_hash === null : row.prev_hash === recovered[i - 1].content_hash)));
  assert.equal((await restored.query("select count(*)::int n from evidence where id=$1", [postSnapshot.id])).rows[0].n, 0);
  await assert.rejects(restored.query("update public.evidence set subject='tampered' where workspace_id=$1", [ws]), /append-only/);
  const restoredTick = (await restored.query(tickSql, [tick.tick_id])).rows;
  const restoredClaimReceipts = (await restored.query(claimReceiptSql, [tick.tick_id])).rows;
  assert.deepEqual(restoredTick, originalTick); assert.deepEqual(restoredClaimReceipts, originalClaimReceipts);
  assert.equal(receiptDigest(restoredTick), receiptDigest(originalTick)); assert.equal(receiptDigest(restoredClaimReceipts), receiptDigest(originalClaimReceipts));
  await assert.rejects(restored.query("update app.reliability_ticks set summary='{}' where id=$1", [tick.tick_id]), /append-only/);
  await assert.rejects(restored.query("update app.reliability_tick_steps set worker_id=$1 where tick_id=$2", [randomUUID(), tick.tick_id]), /append-only/);
  await restored.query("set role authenticated");
  await restored.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: outsider, role: "authenticated", aal: "aal1" })]);
  assert.equal((await restored.query("select count(*)::int n from public.evidence where workspace_id=$1", [ws])).rows[0].n, 0);
  assert.equal((await restored.query("select count(*)::int n from public.evidence_access_log where workspace_id=$1", [ws])).rows[0].n, 0);
  await assert.rejects(restored.query("select * from app.reliability_ticks"), /permission denied/);
  await assert.rejects(restored.query("select * from app.reliability_tick_steps"), /permission denied/);
  assert.equal((await restored.query("select has_function_privilege(current_user,'public.record_workflow_claims(uuid,jsonb)','execute') allowed")).rows[0].allowed, false);
  await restored.query("reset role;select set_config('request.jwt.claims','',false)");
  await restored.query("set role service_role");
  await assert.rejects(restored.query("select * from app.reliability_ticks"), /permission denied/);
  await assert.rejects(restored.query("select * from app.reliability_tick_steps"), /permission denied/);
  const oldWorkflowLease = (await restored.query("select public.wf_security_assess($1,$2) r", [workflowClaim.step_id, workflowClaim.lease_token])).rows[0].r;
  assert.equal(oldWorkflowLease.fenced, true);
  await assert.rejects(restored.query("select public.record_workflow_claims($1,$2::jsonb)", [tick.tick_id, JSON.stringify([{ step_id: workflowClaim.step_id, lease_token: workflowClaim.lease_token }])]), /invocation is no longer current/);
  await restored.query("reset role");
  // Keep ingress/workers/transports offline. Owner-only atomic quarantine binds
  // this exact restored database and archive without rewriting historical proof.
  const archiveSha256=createHash("sha256").update(await readFile(dumpPath)).digest("hex");
  const quarantine=(await restored.query('select app.quarantine_restored_database($1,$2,$3) receipt',[restoredName,archiveSha256,'Controlled isolated backup restoration; retain all holds pending fresh review'])).rows[0].receipt;
  const scopedQuarantine=await assertRestoredScopedQuarantine(restored,scopedAuthority);
  const key = (await restored.query("select public.gateway_key('recov001') k")).rows[0].k;
  assert.equal(key, null);
  const ctx = (await restored.query("select public.gateway_context($1,$2,'RECOVERY-SYNTHETIC','synthetic-recovery-credential') c", [ws, conn])).rows[0].c;
  assert.equal(ctx.connection.status, "disabled"); assert.equal(ctx.agent.status, "suspended"); assert.ok(ctx.credential.revoked_at);
  const restoredFence=(await restored.query("select enforcement_hold,enforcement_epoch::text epoch from public.agents where id=$1",[agent])).rows[0];
  assert.equal(restoredFence.enforcement_hold,true);assert.ok(BigInt(restoredFence.epoch)>1n);
  const restoredAssignment = (await restored.query("select status,authorization_generation from governance_assignments where id=$1", [assignment.id])).rows[0];
  assert.equal(restoredAssignment.status, "suspended");
  assert.equal((await restored.query("select status from assignment_runs where id=$1", [assignmentRun.id])).rows[0].status, "reconciling");
  assert.equal((await restored.query("select status from governed_deployments where id=$1", [deployment.id])).rows[0].status, "revoked");
  // Prove the old scoped request remains denied by assignment/deployment fences,
  // independently of the general agent/connector hold. This probe is rolled back.
  await restored.query("begin");
  await restored.query("update public.agents set status='active' where id=$1", [agent]);
  await restored.query("update public.connections set status='active' where id=$1", [conn]);
  const oldIntentResult = (await restored.query("select app.evaluate_assignment_request($1,$2::jsonb) r", [ws, oldCanonicalIntent])).rows[0].r;
  assert.equal(oldIntentResult.allowed, false);
  const receiptDecoratedIntent = JSON.parse(oldCanonicalIntent);
  receiptDecoratedIntent.params = { ...receiptDecoratedIntent.params, runtimeTickId: tick.tick_id, runtimeWorkerId: workerId, workflowLeaseReceiptHash: originalClaimReceipts[0].lease_hash };
  assert.equal((await restored.query("select app.evaluate_assignment_request($1,$2::jsonb) r", [ws, JSON.stringify(receiptDecoratedIntent)])).rows[0].r.allowed, false);
  await restored.query("rollback");
  assert.deepEqual((await restored.query(tickSql, [tick.tick_id])).rows, originalTick);
  assert.deepEqual((await restored.query(claimReceiptSql, [tick.tick_id])).rows, originalClaimReceipts);
  const recoveryMs = performance.now() - recoveryStart;
  const report = { measuredAt: new Date().toISOString(), environment: "isolated loopback PostgreSQL 18; synthetic data only", sourceDatabase: sourceName, restoredDatabase: restoredName,
    backup: { format: "pg_dump custom, exported repeatable-read snapshot", bytes: (await stat(dumpPath)).size, durationMs: dumpMs, snapshotObservedAt: snap.observed_at.toISOString(), archiveSha256: createHash("sha256").update(await readFile(dumpPath)).digest("hex") },
    recovery: { measuredRecoveryToFencedReviewMs: recoveryMs, evidenceRowsRecovered: recovered.length, hashChainAndRecomputedHashes: "passed", crossTenantRead: "denied", crossTenantEvidenceAccessLog: "denied", immutableEvidence: "passed", restoredAuthority: "fenced", assignmentStatus: "suspended", assignmentRunStatus: "reconciling", deploymentStatus: "revoked", assignmentAuthorizationGeneration: restoredAssignment.authorization_generation, oldCanonicalAssignmentIntentDeniedIndependentlyOfAgentHold: true, oldGatewayKeyDenied: true, originalArchivePreserved: true },
    recoveryPoint: { probeCommitObservedAt: postSnapshot.recorded_at.toISOString(), probeAbsentAfterRestore: true, observedSnapshotToProbeGapMs: postSnapshot.recorded_at.getTime() - snap.observed_at.getTime(), explanation: "Measured loss window for one deliberately post-snapshot commit. This is not a production RPO objective or a maximum loss guarantee." },
    restoredFencing:{hold:restoredFence.enforcement_hold,archivedEpochAdvancedTo:restoredFence.epoch,currentExternalEpoch:"not inferred from archive",automaticUnhold:false,quarantine,scopedQuarantine},
    operationalReceipts: { scope: "Actual service RPC tick, current lease attribution and SQL assessment before backup; synthetic Auth schema, no HTTP scheduler/provider/human acceptance claim",
      tickId: tick.tick_id, workerId, tickStatus: originalTick[0].status, tickRowsRecovered: restoredTick.length, claimRowsRecovered: restoredClaimReceipts.length,
      tickSha256Before: receiptDigest(originalTick), tickSha256After: receiptDigest(restoredTick), claimsSha256Before: receiptDigest(originalClaimReceipts), claimsSha256After: receiptDigest(restoredClaimReceipts),
      storedLeaseSha256: originalClaimReceipts[0].lease_hash, rawLeaseExcludedFromReceipt: true, privateAuthenticatedReads: "denied", privateServiceRoleDirectReads: "denied",
      immutableTickAndClaimReceipts: "passed", archivedWorkflowLeaseReplay: "fenced", archivedTickCannotAttributeNewClaims: true, receiptIdentifiersDoNotRestoreScopedAuthority: true,
      originalSyntheticEvidenceRowsPreserved: 50, additionalEngineEvidenceRows: original.length - 50 },
    limitations: ["Single local run and tiny synthetic database; network, geographic failover and hosted key restoration not exercised.","External business systems and in-flight mutations require independent reconciliation and current authenticated downstream hold readback before activation.","Restoration stays fenced; owner review and fresh identities, credentials, delegation, posture and connector verification are required.","Restored operational receipts are immutable history, not current scheduler readiness, a worker credential or protected execution authority.","One already-consumed and all deliberately archived unconsumed fixture leases were denied after quarantine. This is not an external anti-rollback guarantee.","Scoped proposal/validation records are incomplete diagnostic fixtures, not actual human acceptance, provider billing or independent conformance.","No production service objectives are established by this rehearsal."] };
  await writeFile(join(output, "backup-recovery-report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
} finally {
  await snapshot.query("rollback").catch(() => {}); await snapshot.end();
  await restored?.end(); await source.db.close();
  for (const name of created) {
    assert.ok(/^cg_(?:test|restore)_[0-9a-f]{32}$/.test(name));
    await admin.query(`drop database "${name}" with (force)`);
  }
  await admin.end();
}
