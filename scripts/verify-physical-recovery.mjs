// Boot a verified physical backup of a new, synthetic, loopback-only cluster.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Client } from "pg";
import { createDb } from "./db-harness.mjs";
import { createOwnedPostgresWorkspace } from "./owned-postgres-cluster.mjs";

const output = resolve(".verification");
await mkdir(output,{recursive:true});
const bin = process.env.CG_PG_BIN ?? (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
const workspace = await createOwnedPostgresWorkspace({outputDirectory:output,prefix:"physical-",pgBin:bin});
const scratch = workspace.scratch;
const source = workspace.registerCluster("source");
const archive = join(scratch,"archive");
const restored = workspace.registerCluster("restored");
const run = promisify(execFile);
const user = "cybergents_test";
const password = randomBytes(32).toString("hex");
const passwordFile = join(scratch,"initial-password");
const cmd = (name,args,options={}) => run(join(bin,name),args,{windowsHide:true,timeout:120000,...options});
async function start(name) {
  const reservation = createServer();
  await new Promise((ok,fail) => reservation.once("error",fail).listen(0,"127.0.0.1",ok));
  const port = reservation.address().port;
  await new Promise(ok => reservation.close(ok));
  await workspace.start(name,{port});
  return port;
}
const elapsed = since => Math.round(performance.now()-since);
const startedAt = new Date().toISOString();
let db, client, report, cleanup;
const failures = [];
const applied = [];
try {
  await writeFile(passwordFile,password+"\n",{flag:"wx",mode:0o600});
  await cmd("initdb",["-D",source,"-U",user,"-A","scram-sha-256","--pwfile="+passwordFile,"--encoding=UTF8","--locale=C"]);
  await rm(passwordFile);
  const port = await start("source");
  process.env.CG_TEST_DATABASE_URL = `postgresql://${user}:${password}@127.0.0.1:${port}/postgres`;
  db = await createDb({beforeMigration:({file})=>{applied.push(file);}});
  const owner = randomUUID(), outsider = randomUUID();
  await db.db.query("insert into auth.users(id) values ($1),($2)",[owner,outsider]);
  const { name, system_id } = await db.one("select current_database() name, system_identifier::text system_id from pg_control_system()");
  const { id } = await db.as(owner,()=>db.one("select public.create_workspace('physical-rehearsal','Physical recovery rehearsal') id"));
  const ticket = await db.as(owner,()=>db.one("select public.request_customer_support($1,'installation','Synthetic physical recovery rehearsal','physical-restore-01') v",[id]));
  const { run_id, step_id } = await db.one("select s.run_id,s.id step_id from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id where r.workspace_id=$1 order by s.id limit 1",[id]);
  const backupStart = performance.now();
  await cmd("pg_basebackup",["-h","127.0.0.1","-p",String(port),"-U",user,"-w","-D",archive,"--checkpoint=fast","--wal-method=stream","--manifest-checksums=SHA256"],{env:{...process.env,PGPASSWORD:password}});
  const backupMs = elapsed(backupStart);
  const restoreStart = performance.now();
  await cmd("pg_verifybackup",[archive]);
  const manifest = await readFile(join(archive,"backup_manifest"));
  const digest = createHash("sha256").update(manifest).digest("hex");
  await db.as(owner,()=>db.one("select public.request_customer_support($1,'installation','Synthetic post-backup marker','physical-post-backup')",[id]));
  await cp(archive,restored,{recursive:true,errorOnExist:true,force:false});
  await cmd("pg_verifybackup",[restored]);
  const restoredPort = await start("restored");
  client = new Client({host:"127.0.0.1",port:restoredPort,user,password,database:name});
  await client.connect();
  const one = async (sql,args) => (await client.query(sql,args)).rows[0];
  assert.equal((await one("select system_identifier::text id from pg_control_system()")).id, system_id);
  assert.equal(await realpath((await one("show data_directory")).data_directory), await realpath(restored));
  await one("select app.quarantine_restored_database($1,$2,$3)",[name,digest,"Isolated physical cluster restoration for synthetic review"]);
  assert.equal((await one("select count(*)::int n from public.customer_support_cases where workspace_id=$1",[id])).n,1);
  assert.equal((await one("select id from public.customer_support_cases where workspace_id=$1",[id])).id,ticket.v.id);
  const job = await one("select s.id,s.status,r.status run_status from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id where s.id=$1 and r.id=$2",[step_id,run_id]);
  assert.equal(job.id,step_id);
  assert.equal(job.status,"cancelled");
  assert.equal(job.run_status,"cancelled");
  await client.query("set role authenticated");
  for (const [actor,expected] of [[owner,1],[outsider,0]]) {
    await one("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:actor,role:"authenticated"})]);
    assert.equal((await one("select count(*)::int n from public.customer_support_cases where workspace_id=$1",[id])).n,expected);
  }
  report = {startedAt,completedAt:new Date().toISOString(),environment:"two isolated synthetic loopback PostgreSQL clusters",
    postgres:(await cmd("pg_basebackup",["--version"])).stdout.trim(),migrations:applied.length,applied,
    manifestSha256:digest,files:JSON.parse(manifest).Files.length,backupMs,verifiedRestoreToReviewMs:elapsed(restoreStart),
    archiveVerified:true,restoredCopyVerified:true,sameSystemIdentifier:true,distinctDataDirectory:true,quarantined:true,
    ticketId:ticket.v.id,workspaceId:id,preBackupCaseRecovered:true,postBackupCaseAbsent:true,ownerRead:true,outsiderRead:false,
    workflow:{runId:run_id,stepId:step_id,stepStatus:job.status,runStatus:job.run_status},workerStarted:false};
} catch(error) {
  failures.push(error);
} finally {
  for (const close of [()=>client?.end(),()=>db?.db.close()]) {
    try { await close(); } catch(error) { failures.push(error); }
  }
  try { cleanup = await workspace.cleanup(); } catch(error) { cleanup = error.receipt; failures.push(error); }
  await writeFile(join(output,"physical-recovery-cleanup.json"),JSON.stringify(cleanup??{verified:false},null,2)+"\n");
}
if (failures.length) throw new AggregateError(failures,"Physical recovery or disposable cluster cleanup failed");
report.cleanup = cleanup;
report.disposableClustersRemoved = cleanup.removed;
await writeFile(join(output,"physical-recovery.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));
