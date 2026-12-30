import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";

let h: Awaited<ReturnType<typeof createDb>>;
const workspace = "5d4c0000-0000-4000-8000-000000000000";
const legacy = "5d4c0000-0000-4000-8000-000000000001";
const migration = "20261218230002_posture_credential_expiry.sql";

beforeAll(async () => {
  h = await createDb({ beforeMigration: async ({ db, file }) => {
    if (file !== migration) return;
    // A previously current immutable assessment still has its original 15 minute TTL.
    await db.query("insert into public.workspaces(id,slug,name) values($1,'credential-window','Synthetic credential window')", [workspace]);
    await db.query("insert into public.agents(id,workspace_id,stable_id,name,origin) values($1,$2,'legacy','Legacy agent','internal')", [legacy,workspace]);
    await db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,expires_at) values($1,$2,'synthetic','legacy-expired',clock_timestamp()-interval '1 minute')", [workspace,legacy]);
    await db.query(`insert into public.security_assessments(workspace_id,agent_id,security_revision,identity_assurance,authorization_status,
      classification,confidence,findings,evidence,expires_at)
      select workspace_id,id,security_revision,identity,'not_delegated','insufficient_evidence','reported','[]','{"credential_current":true}',
        clock_timestamp()+interval '14 minutes' from public.agents where id=$1`, [legacy]);
    await db.query(`update public.agents set posture_assessed_revision=security_revision,posture_assessed_at=clock_timestamp()-interval '1 minute',
      posture_valid_until=(select expires_at from public.security_assessments where agent_id=$1) where id=$1`, [legacy]);
    await db.query("update public.workflow_runs set status='completed' where definition_key='security_assessment' and context->>'agent_id'=$1", [legacy]);
  } });
}, 60_000);
afterAll(async () => { await h?.db.close(); });

async function newAgent(name: string) {
  return (await h.one("insert into public.agents(workspace_id,stable_id,name,origin) values($1,$2,$2,'internal') returning id", [workspace,name])).id;
}
async function credential(agent: string, name: string, interval: string, revoked = false) {
  await h.db.query(`insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,expires_at,revoked_at)
    values($1,$2,'synthetic',$3,clock_timestamp()+$4::interval,case when $5::boolean then clock_timestamp() end)`,
    [workspace,agent,name,interval,revoked]);
}
async function assess(agent: string) {
  const claims = await h.service(() => h.db.query("select * from public.claim_workflow_steps(50)"));
  for (const row of claims.rows) {
    if (row.definition_key === "security_assessment") {
      await h.service(() => h.one("select public.wf_security_assess($1,$2)", [row.step_id,row.lease_token]));
    }
  }
  return h.one(`select a.posture_valid_until=s.expires_at as same_deadline,
      s.evidence->'credential_current' as current_credential,
      s.expires_at=(select expires_at from public.agent_credentials where agent_id=a.id and fingerprint='last-current') as ends_with_last_credential,
      abs(extract(epoch from s.expires_at-a.posture_assessed_at)-900)<1 as normal_window
    from public.agents a join public.security_assessments s on s.workspace_id=a.workspace_id and s.agent_id=a.id
      and s.security_revision=a.security_revision where a.id=$1`, [agent]);
}

describe("credential-backed posture validity", () => {
  it("expires both posture records with the last current credential and ignores revoked or other agents' credentials", async () => {
    const agent = await newAgent("synthetic-multiple");
    await credential(agent, "earlier", "1 minute");
    await credential(agent, "last-current", "3 minutes");
    await credential(agent, "revoked", "10 minutes", true);
    const other = await newAgent("synthetic-other");
    await credential(other, "different-agent", "12 minutes");
    expect(await assess(agent)).toMatchObject({ current_credential: true, same_deadline: true, ends_with_last_credential: true, normal_window: false });
  });

  it("preserves the normal assessment deadline with long-lived current credentials", async () => {
    const agent = await newAgent("synthetic-long");
    await credential(agent, "long", "8 hours");
    expect(await assess(agent)).toMatchObject({ current_credential: true, same_deadline: true, normal_window: true });
  });

  it("makes previously issued current posture due and reassesses expired credentials once without altering the original receipt", async () => {
    const before = await h.one(`select a.security_revision,a.posture_valid_until<=clock_timestamp() as due,s.expires_at>clock_timestamp() as preserved
      from public.agents a join public.security_assessments s on s.agent_id=a.id and s.security_revision=a.security_revision where a.id=$1`, [legacy]);
    expect(before).toMatchObject({ due: true, preserved: true });
    const schedule = () => h.service(() => h.one("select public.schedule_security_assessments(50)"));
    await schedule();
    await schedule();
    const nextRevision = Number(before.security_revision) + 1;
    expect(Number((await h.one("select security_revision from public.agents where id=$1", [legacy])).security_revision)).toBe(nextRevision);
    expect(await assess(legacy)).toMatchObject({ current_credential: false, same_deadline: true, normal_window: true });
    await schedule();
    expect(Number((await h.one("select security_revision from public.agents where id=$1", [legacy])).security_revision)).toBe(nextRevision);
  });
});
