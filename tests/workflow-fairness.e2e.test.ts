// Existing Workflow OS claimant, real database leases and synthetic multi-tenant
// workloads. The queue_probe definition exists only in this isolated test DB.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Client } from "pg";
import { createDb } from "../scripts/db-harness.mjs";

const OWNER = "79000000-0000-4000-8000-000000000001";
let h: Awaited<ReturnType<typeof createDb>>, a: string, b: string, c: string;
type Claim = { step_id: string; lease_token: string; workspace_id: string; definition_key: string; attempt: number };
async function seed(workspace: string, count: number, options: { dueSeconds?: number; definition?: string; subject?: string; subjectType?: string; step?: string } = {}) {
  return (await h.db.query<{ id: string; run_id: string }>(`with inserted as (
    insert into public.workflow_runs(workspace_id,definition_key,definition_version,subject_type,subject_id)
    select $1,$2,1,$3,coalesce($4::uuid,gen_random_uuid()) from generate_series(1,$5) returning id
  ) insert into public.workflow_steps(workspace_id,run_id,step_key,due_at)
    select $1,id,$6,clock_timestamp()-make_interval(secs=>$7) from inserted returning id,run_id`,
  [workspace, options.definition ?? "queue_probe", options.subjectType ?? "queue", options.subject ?? null, count, options.step ?? "task", options.dueSeconds ?? 1])).rows;
}
const claim = (limit: number) => h.service(() => h.db.query<Claim>("select * from public.claim_workflow_steps($1)", [limit]));
async function critical(workspace: string) {
  const incident = (await h.one("insert into public.incidents(workspace_id,title,severity) values($1,'Synthetic critical queue event','critical') returning id", [workspace])).id;
  return seed(workspace, 1, { definition: "incident_containment", subjectType: "incident", subject: incident, step: "contain" });
}
beforeAll(async () => {
  h = await createDb(); await h.db.query("insert into auth.users(id) values($1)", [OWNER]);
  const ws = async (slug: string) => (await h.as(OWNER, () => h.one("select public.create_workspace($1,$2) id", [slug, "Synthetic queue tenant"]))).id;
  a = await ws("queue-flood"); b = await ws("queue-independent"); c = await ws("queue-third");
  await h.db.query("insert into public.workflow_definitions(key,version,name,description,trigger,steps,status) values('queue_probe',1,'Synthetic test probe','Isolated queue test only','Synthetic fixture','{task}','active')");
}, 60000);
beforeEach(async () => {
  // Settle prior synthetic operational work without deleting forensic events.
  await h.db.exec("update public.workflow_steps set status='done',lease=null,lease_until=null,last_claimed_at=null; update public.workflow_runs set status='completed' where status='running'");
});
afterAll(async () => { await h?.db.close(); });

describe("W09 fair, prioritized durable workflow admission", () => {
  it("prevents a tenant flood from monopolizing a batch while retaining full capacity", async () => {
    await seed(a, 200, { dueSeconds: 60 }); await seed(b, 20, { dueSeconds: 1 }); await seed(c, 20, { dueSeconds: 1 });
    const result = (await claim(12)).rows; expect(result).toHaveLength(12);
    const counts = [a, b, c].map((workspace) => result.filter((row) => row.workspace_id === workspace).length);
    expect(counts).toEqual([4, 4, 4]);
    expect((await claim(50)).rows).toHaveLength(50);
    await expect(h.as(OWNER, () => h.db.query("select * from public.claim_workflow_steps(1)"))).rejects.toThrow(/permission denied/);
  });
  it("rotates equal-priority tenants across one-item batches", async () => {
    await seed(a, 20, { dueSeconds: 60 }); await seed(b, 20, { dueSeconds: 1 });
    const first = (await claim(1)).rows[0]!, second = (await claim(1)).rows[0]!;
    expect(first.workspace_id).toBe(a); expect(second.workspace_id).toBe(b);
  });
  it("prioritizes an actual critical incident and an expiring review before routine work", async () => {
    await seed(a, 20, { dueSeconds: 30 }); await critical(a); await seed(c, 1);
    const request = (await h.service(() => h.one("select public.record_decision($1,$2::jsonb) r", [b, JSON.stringify({ agent_label: "Synthetic review", action: "invoice.export", resource: "invoices", sensitivity: "sensitive", binding_hash: "a".repeat(64), idempotency_key: "queue-expiring-review", outcome: "review_required", enforcement: "enforced", required_approvals: 1, approver_roles: ["owner"], checks: [], policy_version: 1 })]))).r.request;
    await h.db.query("update public.action_requests set expires_at=clock_timestamp()+interval '1 minute' where id=$1", [request.id]);
    await seed(b, 1, { definition: "approval_escalation", subjectType: "request", subject: request.id, step: "remind" });
    const rows = (await claim(3)).rows;
    expect(rows.map((row) => row.definition_key)).toEqual(["incident_containment", "approval_escalation", "queue_probe"]);
    expect(rows.map((row) => row.workspace_id)).toEqual([a, b, c]);
  });
  it("gives aged work a turn without letting an old background backlog starve fresh containment", async () => {
    await seed(b, 20, { dueSeconds: 360 }); await critical(a);
    expect((await claim(1)).rows[0]?.workspace_id).toBe(b);
    expect((await claim(1)).rows[0]?.definition_key).toBe("incident_containment");
  });
  it("recovers expired leases fairly, fences stale completions and respects bounded attempts", async () => {
    const rows = await seed(a, 8), other = (await seed(b, 1))[0]!;
    await h.db.exec("update public.workflow_steps set status='leased',attempts=1,lease=gen_random_uuid(),lease_until=clock_timestamp()-interval '1 second' where status='scheduled'");
    const old = await h.one("select lease from public.workflow_steps where id=$1", [other.id]);
    const exhausted = rows[0]!; await h.db.query("update public.workflow_steps set attempts=max_attempts where id=$1", [exhausted.id]);
    const leased = (await claim(4)).rows; expect(leased).toHaveLength(4); expect(leased.some((row) => row.workspace_id === b)).toBe(true);
    const recovered = leased.find((row) => row.step_id === other.id)!; expect(recovered.attempt).toBe(2); expect(recovered.lease_token).not.toBe(old.lease);
    expect((await h.service(() => h.one("select public.complete_workflow_step($1,$2,'done','{}',null) ok", [other.id, old.lease]))).ok).toBe(false);
    expect((await h.one("select status from public.workflow_steps where id=$1", [exhausted.id])).status).toBe("failed");
    expect((await h.service(() => h.one("select public.complete_workflow_step($1,$2,'done','{}',null) ok", [other.id, recovered.lease_token]))).ok).toBe(true);
  });
  it.skipIf(!process.env.CG_TEST_DATABASE_URL)("preserves SKIP LOCKED fencing across independent concurrent PostgreSQL workers", async () => {
    await seed(a, 100); await seed(b, 20); const clients: Client[] = [];
    try {
      const target = new URL(process.env.CG_TEST_DATABASE_URL!); target.pathname = "/" + (await h.one("select current_database() name")).name;
      for (let n = 0; n < 2; n++) { const client = new Client({ connectionString: target.href }); await client.connect(); await client.query("set role service_role"); clients.push(client); }
      const results = await Promise.all(clients.map((client) => client.query<Claim>("select * from public.claim_workflow_steps(10)")));
      expect(results.every((result) => result.rows.length === 10)).toBe(true);
      expect(new Set(results.flatMap((result) => result.rows.map((row) => row.step_id))).size).toBe(20);
      expect(results.every((result) => result.rows.some((row) => row.workspace_id === b))).toBe(true);
      expect((await h.one("select count(*)::int n from public.workflow_steps where status='leased'")).n).toBe(20);
    } finally { await Promise.all(clients.map((client) => client.end())); }
  });
});
