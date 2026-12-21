// Workflow OS + approval escalation on real migrations in PGlite, driven by the TypeScript runtime.
// Synthetic users and requests only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../scripts/db-harness.mjs";
import { runWorkflowSteps, WORKFLOWS, type RpcClient } from "@/lib/workflows";

const OWNER = "51000000-0000-4000-8000-000000000001";   // owner only: the backup role, never a slot role
const APPR = "51000000-0000-4000-8000-000000000002";    // approver
const APPR2 = "51000000-0000-4000-8000-000000000003";   // approver
const SEC = "51000000-0000-4000-8000-000000000004";     // security_admin
const OTHER = "51000000-0000-4000-8000-000000000005";   // owner of another workspace

let h: Awaited<ReturnType<typeof createDb>>;
let ws: string, ruleId: string, plainRuleId: string;
let seq = 0;

// Serialize like a single PostgREST connection would; PGlite shares one session for role switching.
let chain: Promise<unknown> = Promise.resolve();
const db: RpcClient = {
  rpc(fn, args = {}) {
    const run = async () => {
      const keys = Object.keys(args);
      const sql = `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
      const values = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
      try {
        const res = await h.service(() => h.db.query<Record<string, unknown>>(sql, values));
        const data = res.fields.length === 1 && res.fields[0]!.name === fn ? res.rows[0]?.[fn] : res.rows;
        return { data, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    };
    const p = chain.then(run, run);
    chain = p;
    return p;
  },
};

const rpcAs = async (user: string, fn: string, args: unknown[], aal2 = false) => {
  const ph = args.map((_, i) => `$${i + 1}`).join(", ");
  return (await h.as(user, () => h.one(`select public.${fn}(${ph}) as r`, args), { aal2 })).r;
};

async function hold(ruleIds: string[], version = 2, ttl = 30, roles = ["approver", "security_admin"]) {
  const key = `escalation-${++seq}-synthetic`;
  const r = await h.service(() => h.one("select public.record_decision($1,$2::jsonb) as r", [ws, JSON.stringify({
    agent_label: "Synthetic export assistant", action: "invoice.export", resource: "invoices", sensitivity: "sensitive",
    binding_hash: seq.toString(16).padStart(64, "0"), idempotency_key: key, outcome: "review_required", enforcement: "enforced",
    checks: [], reasons: [], matched_rule_ids: ruleIds, required_approvals: roles.length, approver_roles: roles,
    policy_version: version, approval_ttl_minutes: ttl,
  })]));
  return { ...r.r.request, key } as { id: string; ref: string; binding_hash: string; escalation: Record<string, unknown> | null; key: string };
}
const steps = async (requestId: string) => (await h.db.query<{ step_key: string; status: string; due_at: string; attempts: number; output: Record<string, unknown>; last_error: string | null }>(
  `select s.* from public.workflow_steps s join public.workflow_runs r on r.id = s.run_id where r.subject_id = $1 order by s.due_at`, [requestId])).rows;
const run = async (requestId: string) => h.one<{ id: string; status: string; outcome: string | null }>("select * from public.workflow_runs where subject_id = $1", [requestId]);
const makeDue = (requestId: string, step: string) => h.db.query(
  `update public.workflow_steps s set due_at = now() - interval '1 second' from public.workflow_runs r where r.id = s.run_id and r.subject_id = $1 and s.step_key = $2`, [requestId, step]);
const notices = async (requestId: string, type: string) => (await h.db.query<{ recipient_user: string; recipient_role: string; title: string; id: string }>(
  `select n.* from public.notifications n join public.events e on e.id = n.event_id where e.subject_id = $1 and e.type = $2 order by n.recipient_user`, [requestId, type])).rows;

beforeAll(async () => {
  h = await createDb();
  for (const [id, email] of [[OWNER, "owner"], [APPR, "appr"], [APPR2, "appr2"], [SEC, "sec"], [OTHER, "other"]] as const) {
    await h.db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [id, `${email}@example.test`]);
  }
  ws = await rpcAs(OWNER, "create_workspace", ["escalate", "Escalation Co"]);
  await rpcAs(OTHER, "create_workspace", ["elsewhere", "Elsewhere"]);
  await h.db.query(`insert into public.memberships (workspace_id, user_id, role) values ($1, $2, 'approver'), ($1, $3, 'approver'), ($1, $4, 'security_admin')`, [ws, APPR, APPR2, SEC]);
}, 60_000);
afterAll(async () => { await h?.db.close(); });

describe("policy escalation settings", () => {
  const base = async () => {
    const draft = await rpcAs(OWNER, "admin_create_policy_draft", [ws]);
    const rules = (draft.rules as Record<string, unknown>[]).map((r) => ({ name: r.name, condition: r.condition, priority: r.priority, match: r.match,
      response: r.response, required_approvals: r.required_approvals, approver_roles: r.approver_roles, escalation: r.escalation ?? null }));
    return { draft, rules };
  };
  const save = (draft: { id: string; revision: number }, rules: unknown) => rpcAs(OWNER, "admin_save_policy_draft", [ws, draft.id, draft.revision, "Escalating policy", JSON.stringify(rules)]);

  it("rejects escalation on non-review rules and inconsistent timings", async () => {
    const { draft, rules } = await base();
    const at = (name: string, escalation: unknown) => rules.map((r) => (r.name === name ? { ...r, escalation } : r));
    await expect(save(draft, at("Unknown requester", { remindBeforeMinutes: 10 }))).rejects.toThrow(/only review rules can escalate/);
    await expect(save(draft, at("Sensitive export", { remindBeforeMinutes: 10, backupRole: "owner", escalateBeforeMinutes: 10 }))).rejects.toThrow(/after the reminder/);
    await expect(save(draft, at("Sensitive export", { remindBeforeMinutes: 10, backupRole: "owner" }))).rejects.toThrow(/needs an escalation time/);
    await expect(save(draft, at("Sensitive export", { remindBeforeMinutes: 10, backupRole: "auditor", escalateBeforeMinutes: 5 }))).rejects.toThrow(/approving role/);
    await expect(save(draft, at("Sensitive export", { remindBeforeMinutes: 0 }))).rejects.toThrow(/1-1440/);
    await expect(save(draft, at("Sensitive export", { remindBeforeMinutes: 10, notify: "x" }))).rejects.toThrow(/unsupported escalation/);
  });

  it("publishes escalation as part of the versioned, digested policy", async () => {
    const { draft, rules } = await base();
    const saved = await save(draft, rules.map((r) => (r.name === "Sensitive export"
      ? { ...r, escalation: { remindBeforeMinutes: 15, backupRole: "owner", escalateBeforeMinutes: 5 } } : r)));
    const pub = await rpcAs(OWNER, "admin_publish_policy", [ws, saved.id, 1]);
    expect(pub.version).toBe(2);
    const rows = (await h.db.query<{ id: string; name: string; escalation: unknown }>("select r.id, r.name, r.escalation from public.policy_rules r join public.policies p on p.id = r.policy_id where p.workspace_id = $1 and p.version = 2", [ws])).rows;
    ruleId = rows.find((r) => r.name === "Sensitive export")!.id;
    plainRuleId = rows.find((r) => r.name === "Higher-value transfer")!.id;
    expect(rows.find((r) => r.name === "Sensitive export")!.escalation).toEqual({ remindBeforeMinutes: 15, backupRole: "owner", escalateBeforeMinutes: 5 });
    // A new draft carries escalation forward.
    const next = await rpcAs(OWNER, "admin_create_policy_draft", [ws]);
    expect((next.rules as { name: string; escalation: unknown }[]).find((r) => r.name === "Sensitive export")!.escalation).not.toBeNull();
    await rpcAs(OWNER, "admin_discard_policy_draft", [ws, next.id]);
    // Workspace provisioning and policy changes also start security assessment jobs.
    // Drain those actual jobs before measuring only approval reminder scheduling.
    for (let tick=0;tick<6;tick++) {
      const summary=await runWorkflowSteps(db,WORKFLOWS,{limit:50});
      expect(summary.retried).toBe(0);
      if (!summary.claimed) break;
    }
  });
});

describe("approval escalation run", () => {
  let req: Awaited<ReturnType<typeof hold>>;

  it("starts one run per held request with remind, escalate and settle scheduled from the original deadline", async () => {
    req = await hold([ruleId]);
    expect(req.escalation).toEqual({ remindBeforeMinutes: 15, backupRole: "owner", escalateBeforeMinutes: 5 });
    const s = await steps(req.id);
    expect(s.map((x) => [x.step_key, x.status])).toEqual([["remind", "scheduled"], ["escalate", "scheduled"], ["settle", "scheduled"]]);
    const expires = new Date((await h.one("select expires_at from public.action_requests where id = $1", [req.id])).expires_at).getTime();
    expect(s.map((x) => (expires - new Date(x.due_at).getTime()) / 60_000)).toEqual([15, 5, 0]);
    // A gateway replay of the same request starts nothing new.
    await h.service(() => h.one("select public.record_decision($1,$2::jsonb) as r", [ws, JSON.stringify({
      agent_label: "Synthetic export assistant", action: "invoice.export", resource: "invoices", sensitivity: "sensitive",
      binding_hash: req.binding_hash, idempotency_key: req.key, outcome: "review_required", enforcement: "enforced",
      checks: [], matched_rule_ids: [ruleId], required_approvals: 2, approver_roles: ["approver", "security_admin"], policy_version: 2,
    })]));
    expect((await h.one("select count(*)::int n from public.workflow_runs where subject_id = $1", [req.id])).n).toBe(1);
    expect((await h.one("select count(*)::int n from public.events where subject_id = $1 and type = 'workflow.started'", [req.id])).n).toBe(1);
  });

  it("does nothing before a step is due", async () => {
    expect((await runWorkflowSteps(db, WORKFLOWS)).claimed).toBe(0);
  });

  it("reminds each pending reviewer once, per user, even if the step runs again", async () => {
    await makeDue(req.id, "remind");
    const r = await runWorkflowSteps(db, WORKFLOWS);
    expect(r).toMatchObject({ claimed: 1, completed: 1 });
    const n = await notices(req.id, "approval.reminder");
    expect(n.map((x) => [x.recipient_user, x.recipient_role])).toEqual([[APPR, "approver"], [APPR2, "approver"], [SEC, "security_admin"]]);
    expect((await steps(req.id))[0]).toMatchObject({ status: "done", output: { reminded: 3 } });
    // Rerunning the action on a fresh lease adds nothing and records no second event.
    await h.db.query(`update public.workflow_steps set status = 'scheduled', due_at = now() - interval '1 second' where id = (select s.id from public.workflow_steps s join public.workflow_runs r on r.id = s.run_id where r.subject_id = $1 and s.step_key = 'remind')`, [req.id]);
    await runWorkflowSteps(db, WORKFLOWS);
    expect(await notices(req.id, "approval.reminder")).toHaveLength(3);
    expect((await h.one("select count(*)::int n from public.events where subject_id = $1 and type = 'approval.reminder'", [req.id])).n).toBe(1);
  });

  it("escalates to backup holders who have not voted, without granting a vote", async () => {
    await rpcAs(APPR, "cast_vote", [req.id, "approve", req.binding_hash, "approver", null], true);
    await makeDue(req.id, "escalate");
    expect(await runWorkflowSteps(db, WORKFLOWS)).toMatchObject({ claimed: 1, completed: 1 });
    const n = await notices(req.id, "approval.escalated");
    expect(n.map((x) => x.recipient_user)).toEqual([OWNER]);
    expect(n[0]!.title).toMatch(/follow up with the assigned reviewers/);
    const ev = await h.one("select payload from public.evidence where request_id = $1 and source = 'Workflow: approval escalation'", [req.id]);
    expect(ev.payload.vote_authority).toMatch(/^unchanged/);
    // The backup owner is still not authorized to vote: escalation changed who was told, not who may decide.
    await expect(rpcAs(OWNER, "cast_vote", [req.id, "approve", req.binding_hash, "approver", null], true)).rejects.toThrow(/do not hold the approver role/);
    await expect(rpcAs(OWNER, "cast_vote", [req.id, "approve", req.binding_hash, "owner", null], true)).rejects.toThrow(/do not hold the owner role|not an approver role/);
  });

  it("delivers reminders only to their named user and skips anyone who has since voted", async () => {
    await h.service(() => h.db.query("select * from public.claim_notifications(20)"));
    const delivered = (await h.db.query<{ user_id: string; title: string }>(
      `select d.user_id, n.title from app.notification_deliveries d join public.notifications n on n.id = d.notification_id
       join public.events e on e.id = n.event_id where e.subject_id = $1 and e.type in ('approval.reminder','approval.escalated') order by n.title, d.user_id`, [req.id])).rows;
    // APPR voted after the reminder was queued, so it is not sent; nobody receives someone else's reminder.
    expect(delivered.map((d) => d.user_id).sort()).toEqual([OWNER, APPR2, SEC].sort());
  });

  it("records an early settlement check as rescheduled while the approval remains on hold", async () => {
    const originalDeadline = (await steps(req.id)).find(step => step.step_key === "settle")!.due_at;
    await makeDue(req.id, "settle");
    expect(await runWorkflowSteps(db, WORKFLOWS)).toMatchObject({ claimed: 1, rescheduled: 1, completed: 0, retried: 0 });
    expect((await steps(req.id)).find(step => step.step_key === "settle")).toMatchObject({ status: "scheduled", due_at: originalDeadline });
    expect(await run(req.id)).toMatchObject({ status: "running" });
    expect((await h.one("select status from public.action_requests where id = $1", [req.id])).status).toBe("on_hold");
  });

  it("expires the hold at its original deadline and records the expiry once", async () => {
    await h.db.query("update public.action_requests set expires_at = now() - interval '1 second' where id = $1", [req.id]);
    await makeDue(req.id, "settle");
    expect(await runWorkflowSteps(db, WORKFLOWS)).toMatchObject({ claimed: 1, completed: 1 });
    expect((await h.one("select status from public.action_requests where id = $1", [req.id])).status).toBe("expired");
    expect(await h.service(() => h.one("select public.expire_requests() n"))).toEqual({ n: 0 });
    expect((await h.one("select count(*)::int n from public.events where subject_id = $1 and type = 'request.expired'", [req.id])).n).toBe(1);
    expect(await run(req.id)).toMatchObject({ status: "completed", outcome: "expired" });
    expect((await h.one("select count(*)::int n from public.events where subject_id = $1 and type = 'workflow.completed'", [req.id])).n).toBe(1);
  });

  it("stops early when the hold resolves: no reminders after two approvals", async () => {
    const r = await hold([ruleId]);
    await rpcAs(APPR, "cast_vote", [r.id, "approve", r.binding_hash, "approver", null], true);
    await rpcAs(SEC, "cast_vote", [r.id, "approve", r.binding_hash, "security_admin", null], true);
    expect((await steps(r.id)).map((x) => x.status)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect(await run(r.id)).toMatchObject({ status: "completed", outcome: "approved" });
    await makeDue(r.id, "remind");
    expect((await runWorkflowSteps(db, WORKFLOWS)).claimed).toBe(0);
  });

  it("skips steps that would fall before the hold starts, and starts nothing for rules without escalation", async () => {
    const short = await hold([ruleId], 2, 10);  // 10-minute hold: a 15-minute reminder is impossible
    expect((await steps(short.id)).map((x) => [x.step_key, x.status])).toEqual([["remind", "skipped"], ["escalate", "scheduled"], ["settle", "scheduled"]]);
    const plain = await hold([plainRuleId], 2, 30, ["approver", "owner"]);
    expect(plain.escalation).toBeNull();
    expect(await steps(plain.id)).toHaveLength(0);
    const v1 = await hold([], 1);  // default review (no rule) never escalates
    expect(await steps(v1.id)).toHaveLength(0);
  });
});

describe("engine guarantees", () => {
  it("fences a stale lease and retries with backoff until the step fails, while the run keeps its deadline", async () => {
    const r = await hold([ruleId]);
    await makeDue(r.id, "remind");
    const [claim] = (await h.service(() => h.db.query<{ step_id: string; lease_token: string; attempt: number }>("select * from public.claim_workflow_steps(10)"))).rows;
    expect(claim!.attempt).toBe(1);
    expect((await db.rpc("wf_approval_remind", { p_step: claim!.step_id, p_lease: "00000000-0000-4000-8000-000000000000" })).data).toEqual({ fenced: true });
    expect((await db.rpc("complete_workflow_step", { p_step: claim!.step_id, p_lease: "00000000-0000-4000-8000-000000000000", p_result: "done" })).data).toBe(false);
    expect((await db.rpc("complete_workflow_step", { p_step: claim!.step_id, p_lease: claim!.lease_token, p_result: "retry", p_error: "synthetic" })).data).toBe(true);
    const after = (await steps(r.id))[0]!;
    expect(after.status).toBe("scheduled");
    expect(new Date(after.due_at).getTime()).toBeGreaterThan(Date.now() + 20_000);

    const failing = { "approval_escalation.remind": async () => { throw new Error("synthetic outage"); } };
    for (let i = 0; i < 4; i++) { await makeDue(r.id, "remind"); await runWorkflowSteps(db, failing); }
    expect((await steps(r.id))[0]).toMatchObject({ status: "failed", attempts: 5, last_error: "handler_failed" });
    expect((await run(r.id)).status).toBe("running");  // escalate and settle are still scheduled
  });

  it("recovers an expired lease and fails an unknown handler", async () => {
    const r = await hold([ruleId]);
    await makeDue(r.id, "remind");
    await h.service(() => h.db.query("select * from public.claim_workflow_steps(10)"));
    await h.db.query(`update public.workflow_steps s set lease_until = now() - interval '1 second' from public.workflow_runs w where w.id = s.run_id and w.subject_id = $1 and s.step_key = 'remind'`, [r.id]);
    expect(await runWorkflowSteps(db, {})).toMatchObject({ claimed: 1, failed: 1 });
    expect((await steps(r.id))[0]).toMatchObject({ status: "failed", attempts: 2, last_error: "no_handler" });
  });

  it("keeps runs inside the workspace and the runtime functions away from users", async () => {
    expect((await h.as(OWNER, () => h.db.query("select * from public.workflow_runs"))).rows.length).toBeGreaterThan(0);
    expect((await h.as(OTHER, () => h.db.query("select * from public.workflow_runs where workspace_id=$1",[ws]))).rows).toHaveLength(0);
    expect((await h.as(OTHER, () => h.db.query("select * from public.workflow_steps where workspace_id=$1",[ws]))).rows).toHaveLength(0);
    const catalogue = (await h.as(OTHER, () => h.db.query<{key:string;status:string;steps:string[]}>("select key,status,steps from public.workflow_definitions order by key"))).rows;
    const bindings = catalogue.filter(row => row.status === "active").flatMap(row => row.steps.map(step => row.key + "." + step));
    expect(bindings).toHaveLength(19);
    expect(bindings.sort()).toEqual(Object.keys(WORKFLOWS).sort());
    expect(catalogue.map(row => row.key)).toEqual([
      "agent_recovery", "agent_remediation_validation", "approval_escalation", "connector_conformance", "connector_sync", "credential_hygiene",
      "customer_success", "domain_control_check", "emergency_review", "external_lifecycle_projection", "incident_containment", "observation_freshness",
      "onboarding_audit", "organization_onboarding", "provider_revocation", "security_assessment", "specialist_analysis",
    ]);
    expect(catalogue.filter(row => row.status === "planned").map(row => row.key)).toEqual(["credential_hygiene"]);
    // Knowing a definition or observing tenant queue state never permits direct
    // worker execution, fabricated proof/export, or provider-budget receipts.
    const serviceOnly: {name:string;types:string;tail:string}[] = [
      ...["wf_sync_onboarding_sources","wf_evaluate_onboarding","onboarding_domain_execution_context","onboarding_audit_context","collect_onboarding_audit",
        "connector_sync_context","connector_conformance_context","wf_customer_success_check","agent_recovery_context","agent_remediation_validation_context","provider_revocation_context"]
        .map(name => ({name,types:"uuid,uuid",tail:""})),
      ...["complete_connector_sync","complete_connector_conformance","prepare_agent_recovery_release","complete_agent_recovery","complete_agent_remediation_validation","complete_provider_revocation"]
        .map(name => ({name,types:"uuid,uuid,jsonb",tail:",'{}'::jsonb"})),
      {name:"complete_onboarding_domain_check",types:"uuid,uuid,text",tail:",repeat('a',64)"},
      {name:"begin_provider_revocation_dispatch",types:"uuid,uuid,text",tail:",repeat('a',64)"},
      {name:"complete_onboarding_audit",types:"uuid,uuid,uuid",tail:",gen_random_uuid()"},
      {name:"store_onboarding_audit_report",types:"uuid,uuid,jsonb,text,text,text,timestamptz",tail:",'{}'::jsonb,repeat('a',64),'controlled-signature','controlled-kid',clock_timestamp()+interval '1 hour'"},
      {name:"reserve_workforce_provider_call",types:"uuid,uuid,text,text,text,text",tail:",'fixture-provider','fixture-model','fixture-v1','controlled_fixture'"},
      {name:"record_workforce_provider_result",types:"uuid,uuid,uuid,text,jsonb",tail:",gen_random_uuid(),'uncertain',null::jsonb"},
      {name:"record_connector_conformance",types:"uuid,uuid,text,text,text,text,text,text,timestamptz,timestamptz,text,jsonb",tail:",repeat('a',64),repeat('b',64),repeat('c',64),'controlled_local','fixture-verifier','fixture-event',clock_timestamp(),clock_timestamp()+interval '1 hour',repeat('d',64),'{}'::jsonb"},
    ];
    for (const operation of serviceOnly) {
      const signature = `public.${operation.name}(${operation.types})`;
      expect(await h.as(OWNER, () => h.one("select has_function_privilege('authenticated',$1,'EXECUTE') authenticated,has_function_privilege('anon',$1,'EXECUTE') anonymous,has_function_privilege('service_role',$1,'EXECUTE') worker",[signature])),signature)
        .toEqual({authenticated:false,anonymous:false,worker:true});
      const call = `select public.${operation.name}(gen_random_uuid(),gen_random_uuid()${operation.tail})`;
      await expect(h.as(OWNER, () => h.db.query(call), {aal2:true}),signature).rejects.toThrow(/permission denied/);
      await expect(h.as(null, () => h.db.query(call)),signature).rejects.toThrow(/permission denied/);
    }
    await expect(h.as(OWNER, () => h.db.query("select * from public.claim_workflow_steps(1)"))).rejects.toThrow(/permission denied/);
    await expect(h.as(OWNER, () => h.db.query("select public.wf_approval_settle(gen_random_uuid(), gen_random_uuid())"))).rejects.toThrow(/permission denied/);
    await expect(h.as(OWNER, () => h.db.query(`insert into public.workflow_runs (workspace_id, definition_key, definition_version, subject_type, subject_id) values ('${ws}', 'approval_escalation', 1, 'request', gen_random_uuid())`))).rejects.toThrow(/permission denied/);
    await expect(h.as(OWNER, () => h.db.query("update public.workflow_steps set status = 'done'"))).rejects.toThrow(/permission denied/);
  });
});
