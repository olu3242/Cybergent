// Synthetic, loopback-only pg_dump/pg_restore rehearsal. Never restores over an existing database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { Client } from "pg";
import { createDb } from "./db-harness.mjs";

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
  await snapshot.query("begin isolation level repeatable read read only");
  const snap = (await snapshot.query("select pg_export_snapshot() snapshot,clock_timestamp() observed_at")).rows[0];
  const original = (await snapshot.query(chainSql, [ws])).rows;
  assert.equal(original.length, 50);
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
  await restored.query("set role authenticated");
  await restored.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: outsider, role: "authenticated", aal: "aal1" })]);
  assert.equal((await restored.query("select count(*)::int n from public.evidence where workspace_id=$1", [ws])).rows[0].n, 0);
  assert.equal((await restored.query("select count(*)::int n from public.evidence_access_log where workspace_id=$1", [ws])).rows[0].n, 0);
  await restored.query("reset role;select set_config('request.jwt.claims','',false)");
  // Recovery is a quarantined copy. Fence restored authority before declaring it ready for review.
  await restored.query("begin");
  await restored.query("update public.api_keys set revoked_at=clock_timestamp() where revoked_at is null");
  await restored.query("update public.agent_credentials set revoked_at=clock_timestamp() where revoked_at is null");
  await restored.query("update public.delegations set revoked_at=clock_timestamp() where revoked_at is null");
  await restored.query("update public.governance_assignments set status='suspended',authorization_generation=authorization_generation+1 where status in ('draft','under_review','authorized','suspended')");
  await restored.query("update public.assignment_runs set status='reconciling' where status in ('queued','running','waiting')");
  await restored.query("update public.governed_deployments set status='revoked' where status='active'");
  await restored.query("update public.action_requests set status='voided' where status in ('decided','on_hold','approved')");
  await restored.query("update public.agents set status='suspended',enforcement_hold=true,enforcement_epoch=enforcement_epoch+1");
  await restored.query("update public.connections set status='disabled',verified_at=null");
  await restored.query("insert into public.events(workspace_id,type,actor_type,summary,outcome) values($1,'recovery.fenced','system','Restored authority fenced pending independent recovery review','blocked')", [ws]);
  await restored.query("commit");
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
  await restored.query("rollback");
  const recoveryMs = performance.now() - recoveryStart;
  const report = { measuredAt: new Date().toISOString(), environment: "isolated loopback PostgreSQL 18; synthetic data only", sourceDatabase: sourceName, restoredDatabase: restoredName,
    backup: { format: "pg_dump custom, exported repeatable-read snapshot", bytes: (await stat(dumpPath)).size, durationMs: dumpMs, snapshotObservedAt: snap.observed_at.toISOString(), archiveSha256: createHash("sha256").update(await readFile(dumpPath)).digest("hex") },
    recovery: { measuredRecoveryToFencedReviewMs: recoveryMs, evidenceRowsRecovered: recovered.length, hashChainAndRecomputedHashes: "passed", crossTenantRead: "denied", crossTenantEvidenceAccessLog: "denied", immutableEvidence: "passed", restoredAuthority: "fenced", assignmentStatus: "suspended", assignmentRunStatus: "reconciling", deploymentStatus: "revoked", assignmentAuthorizationGeneration: restoredAssignment.authorization_generation, oldCanonicalAssignmentIntentDeniedIndependentlyOfAgentHold: true, oldGatewayKeyDenied: true, originalArchivePreserved: true },
    recoveryPoint: { probeCommitObservedAt: postSnapshot.recorded_at.toISOString(), probeAbsentAfterRestore: true, observedSnapshotToProbeGapMs: postSnapshot.recorded_at.getTime() - snap.observed_at.getTime(), explanation: "Measured loss window for one deliberately post-snapshot commit. This is not a production RPO objective or a maximum loss guarantee." },
    restoredFencing:{hold:restoredFence.enforcement_hold,archivedEpochAdvancedTo:restoredFence.epoch,currentExternalEpoch:"not inferred from archive",automaticUnhold:false},
    limitations: ["Single local run and tiny synthetic database; network, geographic failover and hosted key restoration not exercised.","External business systems and in-flight mutations require independent reconciliation and current authenticated downstream hold readback before activation.","Restoration stays fenced; owner review and fresh identities, credentials, delegation, posture and connector verification are required.","No production service objectives are established by this rehearsal."] };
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
