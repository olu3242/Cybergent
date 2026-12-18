// Measure the current SQL claim/completion path on one generated loopback database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { Client } from "pg";
import { createDb } from "./db-harness.mjs";

const adminUrl = new URL(process.env.CG_TEST_DATABASE_URL);
assert.ok(["127.0.0.1","localhost","[::1]"].includes(adminUrl.hostname));
assert.ok(["/postgres","/template1"].includes(adminUrl.pathname));
const h = await createDb();
const {name} = await h.one("select current_database() name");
assert.match(name,/^cg_test_[0-9a-f]{32}$/);
const workers = [];
const counts = [96,24,8], owner = randomUUID(), tenants = [];
const batchSize = 4, workerCount = 3;
const durationArg = process.argv[2] ?? "--seconds=0";
assert.match(durationArg,/^--seconds=\d+$/);
const requestedSeconds = Number(durationArg.slice("--seconds=".length));
assert.ok(requestedSeconds<=300);
try {
  await h.db.query("insert into auth.users(id) values($1)",[owner]);
  for (let i=0;i<counts.length;i++) {
    const workspace = await h.as(owner,()=>h.one("select public.create_workspace($1,'Synthetic queue measurement') id",["bench-queue-"+i]));
    tenants.push(workspace.id);
  }
  // Exclude onboarding jobs from this finite probe.
  await h.db.exec("update public.workflow_steps set due_at=clock_timestamp()+interval '1 day'");
  await h.db.exec("insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values('queue_measure',1,'Queue measurement','Synthetic only','Synthetic fixture','{task}','active')");
  const target = new URL(adminUrl); target.pathname = "/"+name;
  for (let i=0;i<workerCount;i++) {
    const worker = new Client({connectionString:target.href});
    await worker.connect(); workers.push(worker); await worker.query("set role service_role");
  }
  async function seedRound() {
   for (const [i,tenant] of tenants.entries()) {
    await h.db.query(`with runs as (
      insert into public.workflow_runs(workspace_id,definition_key,definition_version,subject_type,subject_id)
      select $1,'queue_measure',1,'probe',gen_random_uuid() from generate_series(1,$2) returning id
    ) insert into public.workflow_steps(workspace_id,run_id,step_key,due_at)
      select $1,id,'task',clock_timestamp() from runs`,[tenant,counts[i]]);
   }
  }
  const seen = new Set(), timings = [], serviced = tenants.map(()=>0), firstBatch = [];
  const start = performance.now(), startedAt = new Date().toISOString();
  let rounds = 0;
  do {
   await seedRound();
   rounds++;
   await Promise.all(workers.map(async worker => {
    let first = true;
    while (true) {
      const at = performance.now();
      const {rows} = await worker.query("select * from public.claim_workflow_steps($1)",[batchSize]);
      timings.push(performance.now()-at);
      if (!rows.length) break;
      if (rounds===1 && first) firstBatch.push(rows.map(row=>tenants.indexOf(row.workspace_id)));
      first = false;
      for (const row of rows) {
        assert.equal(row.definition_key,"queue_measure"); assert.equal(seen.has(row.step_id),false);
        seen.add(row.step_id);
        const result = await worker.query("select public.complete_workflow_step($1,$2,'done','{}',null) ok",[row.step_id,row.lease_token]);
        assert.equal(result.rows[0].ok,true);
        serviced[tenants.indexOf(row.workspace_id)]++;
      }
    }
   }));
  } while (performance.now()-start<requestedSeconds*1000);
  const durationMs = performance.now()-start;
  assert.deepEqual(serviced,counts.map(n=>n*rounds));
  const lag = await h.one(`select percentile_cont(0.5) within group(order by extract(epoch from last_claimed_at-due_at)*1000) p50,
    percentile_cont(0.95) within group(order by extract(epoch from last_claimed_at-due_at)*1000) p95
    from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id where r.definition_key='queue_measure' and s.status='done'`);
  timings.sort((a,b)=>a-b);
  const percentile = p => timings[Math.ceil(timings.length*p)-1];
  const report = {startedAt,completedAt:new Date().toISOString(),environment:"synthetic loopback PostgreSQL",postgres:(await h.one("show server_version")).server_version,
    requestedSeconds,rounds,workerCount,batchSize,arrivalsPerRound:counts,serviced,firstBatchTenantIndices:firstBatch,uniqueCompletions:seen.size,durationMs,
    completionsPerSecond:seen.size*1000/durationMs,claimCalls:timings.length,claimLatencyMs:{p50:percentile(.5),p95:percentile(.95)},
    dueToClaimMs:lag,scope:"SQL leasing and completion of inert fixture steps. Excludes scheduler interval, HTTP, providers and production effects."};
  await mkdir(".verification",{recursive:true});
  await writeFile(".verification/queue-benchmark.json",JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(report));
} finally {
  await Promise.all(workers.map(worker=>worker.end()));
  await h.db.close();
  const admin = new Client({connectionString:adminUrl.href});
  await admin.connect();
  try { await admin.query('drop database "'+name+'"'); } finally { await admin.end(); }
}
