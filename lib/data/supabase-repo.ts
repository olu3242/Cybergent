import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentCredentialDeadline, deriveIdentity } from "@/lib/engine/identity";
import { recordedOutcomeLabel as labelize } from "./status-label";
import type { Check, WorkspaceRole } from "@/lib/engine/types";
import type { WorkspaceRepo } from "./repo";
import {readTemporalActivity,type OperationalState} from "./operational";
import { readAutomationRuntime } from "./automation-state";
import type {
  AgentDetail, AgentRow, AutomationsView, ConnectionRow, WorkflowRunView, IncidentView, PolicyFull, RequestDetail, RequestRow, SetupItem, WorkspaceSummary,
} from "./types";

// Row shapes as returned by PostgREST (snake_case). Kept local: the DB is the contract, these are its projection.
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

const isActive = (x: Row, now = Date.now()) => !x.revoked_at && (!x.expires_at || new Date(x.expires_at).getTime() > now);

// Internal agents: the identity label reflects credential evidence on file (same rule the gateway applies per request).
const agentRow = (a: Row): AgentRow => ({
  id: a.id, stableId: a.stable_id, name: a.name, origin: a.origin, posture: a.posture,
  identity: a.origin === "internal" ? deriveIdentity({ credentialActive: currentCredentialDeadline(a.agent_credentials ?? [], Date.now()) !== null, runtimeBinding: a.runtime_binding }) : a.identity,
  operator: a.operator, operatorVerified: a.operator_verified, lastObservedAt: a.last_observed_at, connection: a.connections?.name ?? null,
  status: a.status ?? "active", owner: a.owner ?? null,
});

const policyFull = (p: Row): PolicyFull => ({
  id: p.id, version: p.version, status: p.status, name: p.name, revision: p.revision ?? 0, publishedAt: p.published_at ?? null,
  rules: ((p.policy_rules ?? []) as Row[]).sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name)).map((r) => ({
    id: r.id, name: r.name, condition: r.condition, priority: r.priority, response: r.response, match: r.match ?? {}, required_approvals: r.required_approvals, approver_roles: r.approver_roles ?? [], escalation: r.escalation ?? null,
  })),
});

const requestRow = (r: Row): RequestRow => ({
  id: r.id, ref: r.ref, decidedAt: r.decided_at, agentName: r.agent_label, action: r.action, resource: r.resource,
  outcome: r.outcome, enforcement: r.enforcement, status: r.status, requiredApprovals: r.required_approvals,
  approverRoles: r.approver_roles ?? [], approvals: (r.approval_votes ?? []).filter((v: Row) => v.decision === "approve").length,
  expiresAt: r.expires_at, policyVersion: r.policy_version,
});

const byDue = (a: Row, b: Row) => a.due_at.localeCompare(b.due_at);
const runView = (r: Row): WorkflowRunView => ({
  id: r.id, definition: r.definition_key, version: r.definition_version, subjectRef: r.subject_ref, status: r.status, outcome: r.outcome,
  startedAt: r.started_at, finishedAt: r.finished_at,
  subjectType: r.subject_type ?? null, subjectId: r.subject_id ?? null,
  parentRunId: r.parent_run_id ?? null, dependsOnRunId: r.depends_on_run_id ?? null, correlationId: r.correlation_id ?? null,
  causeKind: r.cause_kind ?? null, causeId: r.cause_id ?? null,
  steps: ((r.workflow_steps ?? []) as Row[]).sort(byDue).map((s) => ({ key: s.step_key, status: s.status, dueAt: s.due_at, attempts: s.attempts, output: s.output ?? {}, leaseUntil: s.lease_until ?? null, finishedAt: s.finished_at ?? null, hasError: Boolean(s.last_error) })),
});
const RUN_SELECT = "*, workflow_steps(step_key, status, due_at, attempts, output, lease_until, finished_at, last_error)";

const connRow = (c: Row): ConnectionRow => ({
  id: c.id, name: c.name, kind: c.kind, capability: c.primary_capability ?? c.kind, primaryCapability: c.primary_capability ?? null,
  discover: c.can_discover, verify: c.can_verify, enforce: c.can_enforce, confirm: c.can_confirm, coverage: c.coverage,
  status: c.status ?? "active", lastSeenAt: c.last_seen_at, verifiedAt: c.verified_at ?? null,
});

export function createSupabaseRepo(db: SupabaseClient, ws: WorkspaceSummary): WorkspaceRepo {
  const W = ws.id;
  const REQ_SELECT = "*, approval_votes(decision, slot_role, decided_at, approver_id)";

  const detail = (r: Row): RequestDetail => ({
    ...requestRow(r), sensitivity: r.sensitivity, destination: r.destination, recordCount: r.record_count, amount: r.amount,
    bindingHash: r.binding_hash, checks: (r.checks ?? []) as Check[], reasons: r.reasons ?? [],
    votes: (r.approval_votes ?? []).map((v: Row) => ({ approver: String(v.approver_id).slice(0, 8), slotRole: v.slot_role, decision: v.decision, decidedAt: v.decided_at })),
    outcomeAssurance: r.outcome_assurance, escalation: null,
  });

  const repo: WorkspaceRepo = {
    workspace: ws,
    async temporalActivity(occurred=null,known=null) { return readTemporalActivity(db,W,occurred,known); },
    async operationalState() { return must(await db.rpc("agent_operational_state",{p_workspace:W})) as OperationalState; },

    async overview() {
      const [agents, holds, conns, recent, incidents] = await Promise.all([
        db.from("agents").select("origin").eq("workspace_id", W),
        db.from("action_requests").select("required_approvals").eq("workspace_id", W).eq("status", "on_hold"),
        db.from("connections").select("kind, coverage, can_enforce").eq("workspace_id", W),
        db.from("action_requests").select(REQ_SELECT).eq("workspace_id", W).order("decided_at", { ascending: false }).limit(8),
        db.from("incidents").select("id", { count: "exact", head: true }).eq("workspace_id", W).neq("status", "closed"),
      ]);
      const a = must(agents) as Row[], h = must(holds) as Row[], c = must(conns) as Row[];
      return {
        agents: { total: a.length, internal: a.filter((x) => x.origin === "internal").length, external: a.filter((x) => x.origin === "external").length, unknown: a.filter((x) => x.origin === "unknown").length },
        awaitingReview: h.length, awaitingTwo: h.filter((x) => x.required_approvals >= 2).length,
        protectedSystems: { enforced: c.filter((x) => x.can_enforce).length, total: c.filter((x) => x.kind !== "identity_issuer").length, monitorOnly: c.filter((x) => x.coverage === "monitor_only").length },
        recent: (must(recent) as Row[]).map(requestRow), openIncidents: incidents.count ?? 0,
      };
    },

    async setup() {
      const [pol, conns, people, keys, onboarding] = await Promise.all([
        db.from("policies").select("version, name").eq("workspace_id", W).eq("status", "active").maybeSingle(),
        db.from("connections").select("name, can_discover, can_enforce").eq("workspace_id", W),
        repo.people(),
        db.from("api_keys").select("id", { count: "exact", head: true }).eq("workspace_id", W).is("revoked_at", null).or("expires_at.is.null,expires_at.gt.now"),
        db.rpc("onboarding_state", { p_workspace: W }),
      ]);
      const p = pol.data as Row | null, c = (conns.data ?? []) as Row[];
      const admins = people.filter((m) => m.roles.some((r) => r === "owner" || r === "security_admin"));
      const routes = c.filter((x) => x.can_enforce);
      const current = !onboarding.error && onboarding.data && typeof onboarding.data === "object" ? onboarding.data.current : null;
      const locallyVerified = current?.state === "protection_verified_locally" && current?.protection_ready === true;
      const enforcementEvidence = locallyVerified ? "Current scoped local conformance and independent setup reviews recorded; hosted validation remains blocked"
        : current ? `${routes.length} enforcement-capable route(s); current independent protection verification is pending`
          : "Current enforcement evidence unavailable; reachability does not establish protection";
      const items: SetupItem[] = [
        { key: "policy", requirement: "Select starter policy", evidence: p ? `${p.name} · v${p.version}` : "No active policy", status: p ? "Complete" : "Required" },
        { key: "mfa", requirement: "Enroll administrator MFA", evidence: `${admins.filter((m) => m.mfaEnrolled).length} of ${admins.length} administrators enrolled`, status: admins.length && admins.every((m) => m.mfaEnrolled) ? "Complete" : "Required" },
        { key: "telemetry", requirement: "Connect a telemetry source", evidence: c.filter((x) => x.can_discover).map((x) => x.name).join(", ") || "None connected", status: c.some((x) => x.can_discover) ? "Complete" : "Pending" },
        { key: "enforce", requirement: "Verify local enforcement conformance", evidence: enforcementEvidence, status: locallyVerified ? "Complete" : "Pending" },
        { key: "gateway", requirement: "Issue a gateway API key", evidence: keys.count ? `${keys.count} active key(s)` : "Create a key for your API gateway or agent runtime", status: keys.count ? "Complete" : "Pending" },
      ];
      return items;
    },

    async agents() {
      return (must(await db.from("agents").select("*, connections(name), agent_credentials(expires_at, revoked_at)").eq("workspace_id", W).order("stable_id")) as Row[]).map(agentRow);
    },

    async agent(stableId) {
      const a = (await db.from("agents").select("*, connections(name), delegations(*), agent_credentials(id, kind, scope, fingerprint, expires_at, revoked_at)").eq("workspace_id", W).eq("stable_id", stableId).maybeSingle()).data as Row | null;
      if (!a) return null;
      const byNewest = (x: Row, y: Row) => String(y.created_at ?? y.expires_at).localeCompare(String(x.created_at ?? x.expires_at));
      const d: AgentDetail = {
        ...agentRow(a), runtimeBinding: a.runtime_binding, connectionId: a.connection_id ?? null,
        delegations: ((a.delegations ?? []) as Row[]).sort(byNewest).map((x) => ({ id: x.id, principal: x.principal, actions: x.actions, resources: x.resources, expiresAt: x.expires_at, revokedAt: x.revoked_at, active: isActive(x) })),
        credentials: ((a.agent_credentials ?? []) as Row[]).sort(byNewest).map((x) => ({ id: x.id, kind: x.kind, scope: x.scope, expiresAt: x.expires_at, fingerprintTail: String(x.fingerprint).slice(-8), revokedAt: x.revoked_at, active: isActive(x) })),
      };
      return d;
    },

    async verification() {
      const r = (await db.from("action_requests").select(REQ_SELECT + ", agents!inner(origin)").eq("workspace_id", W).eq("agents.origin", "external").order("decided_at", { ascending: false }).limit(1).maybeSingle()).data as Row | null;
      if (!r) return null;
      const run = (await db.from("workflow_runs").select(RUN_SELECT).eq("workspace_id", W).eq("definition_key", "approval_escalation").eq("subject_id", r.id).maybeSingle()).data as Row | null;
      return { ...detail(r), escalation: run ? runView(run) : null };
    },

    async automations(): Promise<AutomationsView> {
      const [defs, runs, observed, advisory] = await Promise.all([
        db.from("workflow_definitions").select("*").order("status").order("key"),
        db.from("workflow_runs").select(RUN_SELECT).eq("workspace_id", W).order("started_at", { ascending: false }).limit(50),
        db.rpc("automation_runtime_state", { p_workspace: W }),
        db.from("security_advisory_policies").select("enabled, enabled_until").eq("workspace_id", W).maybeSingle(),
      ]);
      const runRows = must(runs) as Row[];
      const requestIds = [...new Set(runRows.filter((run) => run.subject_type === "request" && typeof run.subject_id === "string").map((run) => run.subject_id as string))];
      const readHolds = async () => {
        if (!requestIds.length) return { data: [], error: null };
        try { return await db.from("action_requests").select("id, required_approvals, expires_at").eq("workspace_id", W).eq("status", "on_hold").in("id", requestIds); }
        catch { return { data: null, error: { message: "Approval observations unavailable" } }; }
      };
      const holds = await readHolds();
      const runtime = observed.error ? null : readAutomationRuntime(observed.data);
      const waiting = new Map(((holds.data ?? []) as Row[]).map((r) => [r.id, { requiredApprovals: r.required_approvals, expiresAt: r.expires_at }]));
      return {
        definitions: (must(defs) as Row[]).map((d) => ({ key: d.key, version: d.version, name: d.name, description: d.description, trigger: d.trigger, steps: d.steps, status: d.status })),
        runs: runRows.map((r) => ({ ...runView(r), waitingApproval: r.subject_type === "request" && r.status === "running" ? waiting.get(r.subject_id) ?? null : null })),
        runtime, runtimeUnavailable: runtime ? null : "Operational observations are unavailable for this session. Staff access and the runtime observation migration are required. Unavailable data does not establish a healthy scheduler or an empty queue.",
        approvalObservationAvailable: !holds.error,
        advisoryPolicyState: advisory.error ? "unavailable" : advisory.data ? "configured" : "unconfigured",
        advisoryPolicy: advisory.error || !advisory.data ? null : { enabled: advisory.data.enabled === true, enabledUntil: advisory.data.enabled_until },
      };
    },

    async policy() {
      const p = (await db.from("policies").select("version, status, name, policy_rules(*)").eq("workspace_id", W).eq("status", "active").maybeSingle()).data as Row | null;
      if (!p) return null;
      return {
        version: p.version, status: p.status, name: p.name,
        rules: (p.policy_rules as Row[]).sort((a, b) => a.priority - b.priority).map((r) => ({ id: r.id, name: r.name, condition: r.condition, response: r.response, requiredApprovals: r.required_approvals, approverRoles: r.approver_roles as WorkspaceRole[] })),
      };
    },

    async requests() {
      return (must(await db.from("action_requests").select(REQ_SELECT).eq("workspace_id", W).order("decided_at", { ascending: false }).limit(100)) as Row[]).map(requestRow);
    },

    async request(ref) {
      const r = (await db.from("action_requests").select(REQ_SELECT).eq("workspace_id", W).eq("ref", ref).maybeSingle()).data as Row | null;
      return r ? detail(r) : null;
    },

    async activity() {
      return (must(await db.from("events").select("id, occurred_at, type, summary, outcome").eq("workspace_id", W).order("occurred_at", { ascending: false }).limit(100)) as Row[])
        .map((e) => ({ id: String(e.id), at: e.occurred_at, type: e.type, summary: e.summary, outcome: e.outcome ? labelize(e.outcome) : null }));
    },

    async incidents() {
      return (must(await db.from("incidents").select("*, incident_steps(step, evidence, status)").eq("workspace_id", W).order("opened_at", { ascending: false }).limit(20)) as Row[]).map((i): IncidentView => ({
        id: i.id, ref: i.ref, title: i.title, severity: i.severity, status: i.status, openedAt: i.opened_at, recoveryState: i.recovery_state ?? "none",
        facts: { localBlockAt: i.local_block_at, connectorAckAt: i.connector_ack_at, providerRevokedAt: i.provider_revoked_at, outcomeReconciledAt: i.outcome_reconciled_at },
        steps: ORDER.map((s) => (i.incident_steps as Row[]).find((x) => x.step === s) ?? { step: s, evidence: "", status: "pending" }) as IncidentView["steps"],
      }));
    },

    async notifications() {
      return (must(await db.from("notifications").select("*").eq("workspace_id", W).order("created_at", { ascending: false }).limit(100)) as Row[])
        .map((n) => ({ id: n.id, title: n.title, recipientRole: n.recipient_role, channel: n.channel, status: n.status, createdAt: n.created_at }));
    },

    async evidence() {
      return (must(await db.from("evidence").select("id, subject, source, assurance, recorded_at, content_hash").eq("workspace_id", W).order("id", { ascending: false }).limit(200)) as Row[])
        .map((e) => ({ id: String(e.id), subject: e.subject, source: e.source, assurance: e.assurance, recordedAt: e.recorded_at, contentHash: e.content_hash }));
    },

    async connections() {
      return (must(await db.from("connections").select("*").eq("workspace_id", W).order("name")) as Row[]).map(connRow);
    },

    async apiKeys() {
      // Explicit columns: key_hash is not readable by any signed-in user (column privilege), so never select *.
      const r = await db.from("api_keys").select("id, name, prefix, scopes, connection_id, created_at, expires_at, last_used_at, revoked_at, rotated_from").eq("workspace_id", W).order("created_at", { ascending: false });
      return (must(r) as Row[]).map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, scopes: k.scopes, connectionId: k.connection_id, createdAt: k.created_at, expiresAt: k.expires_at, lastUsedAt: k.last_used_at, revokedAt: k.revoked_at, rotatedFrom: k.rotated_from }));
    },

    async policyAdmin() {
      const r = must(await db.from("policies").select("id, version, status, name, revision, published_at, retired_at, policy_rules(*)").eq("workspace_id", W).order("version", { ascending: false })) as Row[];
      const full = (st: string) => { const p = r.find((x) => x.status === st); return p ? policyFull(p) : null; };
      return { active: full("active"), draft: full("draft"), versions: r.map((p) => ({ version: p.version, status: p.status, name: p.name, publishedAt: p.published_at, retiredAt: p.retired_at })) };
    },

    async people() {
      return (must(await db.rpc("member_security", { p_workspace: W })) as Row[]).map((m) => ({ id: m.user_id, name: m.display_name ?? `Member ${String(m.user_id).slice(0, 6)}`, roles: m.roles, mfaEnrolled: m.mfa_enrolled }));
    },
  };
  return repo;
}

const ORDER = ["intake", "containment", "partner_coordination", "recovery"] as const;
