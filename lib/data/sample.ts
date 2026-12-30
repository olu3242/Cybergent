// Sample world for demo mode and the landing page. Every record here is illustrative.
// Decisions are not hard-coded: they are computed by the real engine from these agents, delegations and rules.
import { bindingHash, decide, type ActionProposal, type AgentContext, type Delegation, type PolicyRule } from "@/lib/engine";
import type { WorkspaceRepo } from "./repo";
import type {
  ActivityRow, AgentDetail, ConnectionRow, EvidenceRow, IncidentView, KeyRow, MemberRow, NotificationRow, PolicyFull, RequestDetail, RequestRow, SetupItem, AutomationsView, WorkflowDefinitionView, WorkflowRunView,
} from "./types";

const MIN = 60_000;
const at = (now: Date, minutesAgo: number) => new Date(now.getTime() - minutesAgo * MIN).toISOString();
const inMin = (now: Date, minutes: number) => new Date(now.getTime() + minutes * MIN).toISOString();

export const SAMPLE_POLICY_VERSION = 3;

export const SAMPLE_RULES: (PolicyRule & { condition: string })[] = [
  { id: "r-unknown", name: "Unknown requester", condition: "Protected customer records, unverified identity", priority: 5, match: { resources: ["customers"], unverifiedIdentity: true }, response: "block" },
  { id: "r-export", name: "Sensitive export", condition: "Approved destination and sensitive data", priority: 10, match: { actions: ["*.export"], sensitivity: ["sensitive", "protected"] }, response: "review", requiredApprovals: 2, approverRoles: ["approver", "security_admin"] },
  { id: "r-transfer", name: "Higher-value transfer", condition: "Business threshold crossed (≥ 5,000)", priority: 10, match: { actions: ["payment.*"], minAmount: 5000 }, response: "review", requiredApprovals: 2, approverRoles: ["approver", "owner"] },
  { id: "r-connector", name: "Connector scope change", condition: "Any increase to a connection's scope", priority: 20, match: { actions: ["connector.*"] }, response: "review", requiredApprovals: 1, approverRoles: ["owner"] },
  { id: "r-crm", name: "New connector", condition: "Telemetry available without enforcement", priority: 50, match: { resources: ["crm"] }, response: "monitor" },
  { id: "r-emergency", name: "Emergency exception", condition: "Validated urgency; restrictions still apply", priority: 60, match: { actions: ["emergency.*"] }, response: "restricted" },
];

/** Escalation settings on sample review rules (Workflow OS). Same shape the policy editor saves. */
export const SAMPLE_ESCALATION: Record<string, NonNullable<PolicyFull["rules"][number]["escalation"]>> = {
  "r-export": { remindBeforeMinutes: 15, backupRole: "owner", escalateBeforeMinutes: 5 },
};
export const WORKFLOW_DEFINITIONS: WorkflowDefinitionView[] = [
  { key: "approval_escalation", version: 1, name: "Approval escalation", status: "active", trigger: "A request is put on hold by a review rule with escalation settings", steps: ["remind", "escalate", "settle"],
    description: "Reminds assigned reviewers before a hold expires, notifies an eligible backup reviewer when the policy allows it, and expires the hold at its original deadline. Never changes who may vote." },
  { key: "credential_hygiene", version: 1, name: "Credential and key hygiene", status: "planned", trigger: "Scheduled sweep", steps: ["scan", "notify", "revoke"],
    description: "Finds expiring or unused agent credentials and gateway keys, asks their owners to rotate, and revokes on schedule." },
  { key: "incident_containment", version: 1, name: "Incident containment", status: "active", trigger: "An incident is opened under an explicitly authorized response policy", steps: ["contain"],
    description: "Coordinates authorized local quarantine with downstream fencing. A local stop does not establish acknowledged containment or provider revocation." },
  { key: "security_assessment", version: 1, name: "Continuous security assessment", status: "active", trigger: "Material evidence changes or scheduled expiry", steps: ["assess"],
    description: "Assess current evidence; record separate identity, authority, posture and confidence." },
  { key: "specialist_analysis", version: 1, name: "Governed security specialist analysis", status: "active", trigger: "An authorized evidence review or configured advisory event", steps: ["analyze"],
    description: "Bounded evidence-attributed advisory analysis. A specialist cannot approve or execute a protected operation." },
  { key: "emergency_review", version: 1, name: "Emergency authorization review", status: "active", trigger: "A scoped emergency review is requested", steps: ["postreview"],
    description: "Require independent evidence-backed review of necessity, normal procedure exhaustion, execution outcome and recovery." },
  { key: "external_lifecycle_projection", version: 1, name: "External lifecycle projection", status: "active", trigger: "An authenticated external lifecycle event is accepted", steps: ["project"],
    description: "Preserve source-reported external run observations without authorizing governed actions." },
  { key: "observation_freshness", version: 1, name: "Authenticated observation freshness", status: "active", trigger: "Source observation or connector freshness configuration", steps: ["evaluate"],
    description: "Record independent telemetry expiry without changing business or review state." },
];

/** The run the database would start for a held request (same schedule as app.start_approval_escalation). */
function sampleEscalationRun(ref: string, decidedAt: string, expiresAt: string, e: NonNullable<PolicyFull["rules"][number]["escalation"]>, now: Date): WorkflowRunView {
  const exp = new Date(expiresAt).getTime(), floor = new Date(decidedAt).getTime() + MIN;
  const step = (key: string, before: number) => {
    const due = exp - before * MIN;
    return { key, dueAt: new Date(due).toISOString(), attempts: due <= floor ? 0 : due <= now.getTime() ? 1 : 0, output: {},
      status: (due <= floor ? "skipped" : due <= now.getTime() ? "done" : "scheduled") as WorkflowRunView["steps"][number]["status"] };
  };
  return { id: "run-" + ref, definition: "approval_escalation", version: 1, subjectType: "request", subjectRef: ref, status: "running", outcome: null, startedAt: decidedAt, finishedAt: null,
    steps: [step("remind", e.remindBeforeMinutes), ...(e.backupRole ? [step("escalate", e.escalateBeforeMinutes!)] : []), step("settle", 0)] };
}

interface SampleAgent extends AgentContext { stableId: string; connection: string | null; runtimeBinding: string | null; lastObservedMin: number; }

function sampleAgents(now: Date): SampleAgent[] {
  const fresh = { expiresAt: inMin(now, 45), revokedAt: null };
  return [
    { id: "a-guardian", stableId: "AGT-104", name: "GUARDIAN", origin: "internal", identity: "verified", operatorVerified: true, operator: "I-WAY Ops", posture: "normal", credential: { scope: ["inventory.read"], ...fresh }, connection: "Inventory API", runtimeBinding: "Staging deployment · version 2", lastObservedMin: 3 },
    { id: "a-invoice", stableId: "AGT-211", name: "Invoice intake assistant", origin: "external", identity: "verified", operatorVerified: true, operator: "Northwind Partner Co.", posture: "elevated", credential: { scope: ["invoice.read", "invoice.export"], ...fresh }, connection: "Partner identity issuer", runtimeBinding: "Partner-hosted · signed workload", lastObservedMin: 8 },
    { id: "a-unknown", stableId: "AGT-???", name: "Unattributed caller", origin: "unknown", identity: "unverified", operatorVerified: null, operator: null, posture: "insufficient_evidence", credential: null, connection: "Customer records API", runtimeBinding: null, lastObservedMin: 27 },
    { id: "a-legacy", stableId: "AGT-087", name: "Legacy reporting worker", origin: "internal", identity: "verified", operatorVerified: true, operator: "Finance Ops", posture: "dormant", credential: { scope: ["report.read"], expiresAt: at(now, 60 * 24 * 40), revokedAt: null }, connection: "Inventory API", runtimeBinding: "Cron host · version 1", lastObservedMin: 60 * 24 * 41 },
    { id: "a-support", stableId: "AGT-132", name: "Support triage bot", origin: "internal", identity: "verified", operatorVerified: true, operator: "Customer Care", posture: "normal", credential: { scope: ["ticket.*"], ...fresh }, connection: "Customer records API", runtimeBinding: "Production · version 7", lastObservedMin: 14 },
    { id: "a-marketing", stableId: "AGT-145", name: "Campaign copy agent", origin: "internal", identity: "partial", operatorVerified: true, operator: "Growth", posture: "normal", credential: { scope: ["crm.*"], ...fresh }, connection: "CRM activity feed", runtimeBinding: null, lastObservedMin: 51 },
    { id: "a-shipping", stableId: "AGT-240", name: "Freight quote agent", origin: "external", identity: "verified", operatorVerified: true, operator: "Carrier Link", posture: "normal", credential: { scope: ["shipment.quote"], ...fresh }, connection: "Partner identity issuer", runtimeBinding: "Partner-hosted · signed workload", lastObservedMin: 96 },
    { id: "a-payroll", stableId: "AGT-118", name: "Payroll reconciler", origin: "internal", identity: "verified", operatorVerified: true, operator: "Finance Ops", posture: "normal", credential: { scope: ["payroll.read"], ...fresh }, connection: "Inventory API", runtimeBinding: "Production · version 3", lastObservedMin: 180 },
  ];
}

const DELEGATIONS: Record<string, (Delegation & { principal: string })[]> = {
  "a-guardian": [{ id: "d1", principal: "Operations lead", actions: ["inventory.read"], resources: ["inventory"] }],
  "a-invoice": [{ id: "d2", principal: "Finance manager", actions: ["invoice.read", "invoice.export"], resources: ["invoices"] }],
  "a-legacy": [{ id: "d3", principal: "Former finance lead", actions: ["report.read"], resources: ["reports"], expiresAt: "2026-01-31T00:00:00Z" }],
  "a-support": [{ id: "d4", principal: "Support manager", actions: ["ticket.*", "customer.read"], resources: ["tickets", "customers"] }],
  "a-marketing": [{ id: "d5", principal: "Growth lead", actions: ["crm.*"], resources: ["crm"] }],
  "a-shipping": [{ id: "d6", principal: "Logistics lead", actions: ["shipment.quote"], resources: ["shipments"] }],
  "a-payroll": [{ id: "d7", principal: "Finance manager", actions: ["payroll.read"], resources: ["payroll"] }],
};

interface SampleRequest { ref: string; agentId: string; minutesAgo: number; proposal: ActionProposal; enforceable: boolean; status?: RequestRow["status"]; }

const REQUESTS: SampleRequest[] = [
  { ref: "REQ-103", agentId: "a-guardian", minutesAgo: 3, proposal: { action: "inventory.read", resource: "inventory", sensitivity: "internal" }, enforceable: true, status: "executed" },
  { ref: "REQ-104", agentId: "a-invoice", minutesAgo: 8, proposal: { action: "invoice.export", resource: "invoices", sensitivity: "sensitive", destination: "Approved partner storage", recordCount: 37 }, enforceable: true },
  { ref: "REQ-105", agentId: "a-support", minutesAgo: 19, proposal: { action: "connector.scope_increase", resource: "connections", sensitivity: "protected", params: { add: ["customer.write"] } }, enforceable: true },
  { ref: "REQ-102", agentId: "a-unknown", minutesAgo: 27, proposal: { action: "customer.read", resource: "customers", sensitivity: "protected" }, enforceable: true },
  { ref: "REQ-101", agentId: "a-marketing", minutesAgo: 51, proposal: { action: "crm.update", resource: "crm", sensitivity: "internal" }, enforceable: false, status: "outcome_unknown" },
];

/** Handshake scenarios shown on the landing page, decided live by the engine. */
export function handshakeScenarios(now = new Date()) {
  const agents = sampleAgents(now);
  const pick = (id: string, proposal: ActionProposal, title: string, subtitle: string) => {
    const agent = agents.find((a) => a.id === id)!;
    return { title, subtitle, agent: agent.name, decision: decide({ agent, delegations: DELEGATIONS[id] ?? [], proposal, rules: SAMPLE_RULES, enforceable: true, policyVersion: SAMPLE_POLICY_VERSION, now }) };
  };
  return [
    pick("a-guardian", REQUESTS[0]!.proposal, "Known internal agent", "GUARDIAN reads inventory"),
    pick("a-invoice", REQUESTS[1]!.proposal, "Delegated partner, review required", "Assistant proposes exporting 37 invoices"),
    pick("a-unknown", REQUESTS[3]!.proposal, "Unattributed caller", "Asks for customer records"),
  ];
}

const sha = async (s: string) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
};

export function createSampleRepo(now = new Date()): WorkspaceRepo {
  const agents = sampleAgents(now);
  const agentById = (id: string) => agents.find((a) => a.id === id)!;

  const details = (async (): Promise<RequestDetail[]> =>
    Promise.all(REQUESTS.map(async (r) => {
      const agent = agentById(r.agentId);
      const d = decide({ agent, delegations: DELEGATIONS[r.agentId] ?? [], proposal: r.proposal, rules: SAMPLE_RULES, enforceable: r.enforceable, policyVersion: SAMPLE_POLICY_VERSION, now: new Date(now.getTime() - r.minutesAgo * MIN) });
      const status = r.status ?? (d.outcome === "review_required" ? "on_hold" : "decided");
      const reviewRule = d.matchedRuleIds.find((id) => SAMPLE_RULES.find((x) => x.id === id)?.response === "review");
      const esc = status === "on_hold" && reviewRule ? SAMPLE_ESCALATION[reviewRule] : undefined;
      const expiresAt = d.outcome === "review_required" ? inMin(now, 30 - r.minutesAgo) : null;
      return {
        id: r.ref, ref: r.ref, decidedAt: at(now, r.minutesAgo), agentName: agent.name, action: r.proposal.action, resource: r.proposal.resource,
        outcome: d.outcome, enforcement: d.enforcement, status, requiredApprovals: d.requiredApprovals, approverRoles: d.approverRoles, approvals: 0,
        expiresAt, policyVersion: d.policyVersion,
        sensitivity: r.proposal.sensitivity, destination: r.proposal.destination ?? null, recordCount: r.proposal.recordCount ?? null, amount: r.proposal.amount ?? null,
        bindingHash: await bindingHash(agent.id, r.proposal), checks: d.checks, reasons: d.reasons, votes: [],
        outcomeAssurance: status === "executed" ? "verified" : status === "outcome_unknown" ? "unknown" : null,
        escalation: esc && expiresAt ? sampleEscalationRun(r.ref, at(now, r.minutesAgo), expiresAt, esc, now) : null,
      } satisfies RequestDetail;
    })))();

  const connections: ConnectionRow[] = ([
    { id: "c1", name: "Inventory API", kind: "api_gateway", capability: "Identity and tool policy", discover: true, verify: true, enforce: true, confirm: false, coverage: "enforced", lastSeenAt: at(now, 1), verifiedAt: at(now, 60 * 20) },
    { id: "c2", name: "Customer records API", kind: "api_gateway", capability: "Authorize and confirm outcome", discover: true, verify: true, enforce: true, confirm: true, coverage: "enforced", lastSeenAt: at(now, 2), verifiedAt: null },
    { id: "c3", name: "CRM activity feed", kind: "activity_feed", capability: "Observe activity", discover: true, verify: false, enforce: false, confirm: false, coverage: "monitor_only", lastSeenAt: at(now, 6), verifiedAt: null },
    { id: "c4", name: "Partner identity issuer", kind: "identity_issuer", capability: "External identity verification", discover: false, verify: true, enforce: false, confirm: false, coverage: "verified", lastSeenAt: at(now, 4), verifiedAt: null },
  ] as Omit<ConnectionRow, "status" | "primaryCapability">[]).map((c) => ({ ...c, status: "active", primaryCapability: c.capability }));

  const toRow = (a: SampleAgent) => ({
    id: a.id, stableId: a.stableId, name: a.name, origin: a.origin, identity: a.identity, posture: a.posture,
    operator: a.operator ?? null, operatorVerified: a.operatorVerified, lastObservedAt: at(now, a.lastObservedMin), connection: a.connection,
    status: (a.posture === "dormant" ? "suspended" : "active") as AgentDetail["status"], owner: a.operator ?? null,
  });

  return {
    workspace: { id: "demo", slug: "demo", name: "Harbor & Pine Supply (sample)", mode: "sample" },

    async overview() {
      const reqs = await details;
      const enforced = connections.filter((c) => c.enforce).length;
      return {
        agents: { total: agents.length, internal: agents.filter((a) => a.origin === "internal").length, external: agents.filter((a) => a.origin === "external").length, unknown: agents.filter((a) => a.origin === "unknown").length },
        awaitingReview: reqs.filter((r) => r.status === "on_hold").length,
        awaitingTwo: reqs.filter((r) => r.status === "on_hold" && r.requiredApprovals >= 2).length,
        protectedSystems: { enforced, total: connections.filter((c) => c.kind !== "identity_issuer").length, monitorOnly: connections.filter((c) => c.coverage === "monitor_only").length },
        recent: reqs, openIncidents: 1,
      };
    },

    async setup(): Promise<SetupItem[]> {
      return [
        { key: "policy", requirement: "Select starter policy", evidence: "Small business baseline · v" + SAMPLE_POLICY_VERSION, status: "Complete" },
        { key: "mfa", requirement: "Enroll administrator MFA", evidence: "Workspace owner enrolled; external contact pending", status: "Required" },
        { key: "telemetry", requirement: "Connect a telemetry source", evidence: "Inventory API, CRM activity feed", status: "Complete" },
        { key: "enforce", requirement: "Validate the enforcement route", evidence: "Protected API checks: 2 of 3 routes", status: "Pending" },
        { key: "gateway", requirement: "Issue a gateway API key", evidence: "Create a key for your API gateway or agent runtime", status: "Pending" },
      ];
    },

    async agents() { return agents.map(toRow); },

    async agent(stableId) {
      const a = agents.find((x) => x.stableId === stableId);
      if (!a) return null;
      const d: AgentDetail = {
        ...toRow(a), runtimeBinding: a.runtimeBinding, connectionId: connections.find((c) => c.name === a.connection)?.id ?? null,
        delegations: (DELEGATIONS[a.id] ?? []).map((x) => ({ id: x.id, principal: x.principal, actions: x.actions, resources: x.resources, expiresAt: x.expiresAt ?? null, revokedAt: null, active: !x.expiresAt || new Date(x.expiresAt) > now })),
        credentials: a.credential ? [{ id: "cred-" + a.id, kind: a.origin === "external" ? "Partner-issued token" : "workload_jwt", scope: a.credential.scope, expiresAt: a.credential.expiresAt, fingerprintTail: null, revokedAt: null, active: new Date(a.credential.expiresAt) > now }] : [],
      };
      return d;
    },

    async verification() { return (await details).find((r) => r.ref === "REQ-104") ?? null; },

    async policy() {
      return { version: SAMPLE_POLICY_VERSION, status: "active", name: "Small business baseline", rules: SAMPLE_RULES.map((r) => ({ id: r.id, name: r.name, condition: r.condition, response: r.response, requiredApprovals: r.requiredApprovals ?? 0, approverRoles: r.approverRoles ?? [] })) };
    },

    async requests() { return details; },
    async request(ref) { return (await details).find((r) => r.ref === ref) ?? null; },

    async temporalActivity() { return null; },
    async operationalState() { return null; },
    async activity(): Promise<ActivityRow[]> {
      const reqs = await details;
      const fromReqs = reqs.map((r) => ({ id: "e-" + r.ref, at: r.decidedAt, type: "decision.made", summary: `${r.agentName} requested ${r.action}`, outcome: r.status === "on_hold" ? "On hold" : r.enforcement === "monitor_only" ? "Monitor only" : { allowed: "Allowed", blocked: "Blocked", review_required: "Review required" }[r.outcome] }));
      return [...fromReqs,
        { id: "e-iss", at: at(now, 64), type: "issuer.refreshed", summary: "Partner issuer verification refreshed", outcome: "Verified" },
        { id: "e-inc", at: at(now, 26), type: "incident.opened", summary: "INC-018 opened for unattributed caller", outcome: "Pending" },
        { id: "e-out", at: at(now, 2), type: "outcome.reported", summary: "REQ-103 outcome confirmed by system of record", outcome: "Verified" },
      ].sort((a, b) => b.at.localeCompare(a.at));
    },

    async incidents(): Promise<IncidentView[]> {
      return [{
        id: "inc-018", ref: "INC-018", title: "Unknown caller requested protected customer records", severity: "medium", status: "contained", openedAt: at(now, 26),
        facts: { localBlockAt: at(now, 27), connectorAckAt: at(now, 25), providerRevokedAt: null, outcomeReconciledAt: null },
        steps: [
          { step: "intake", evidence: "Protected customer API refused request REQ-102", status: "blocked" },
          { step: "containment", evidence: "Local enforcement scope suspended", status: "complete" },
          { step: "partner_coordination", evidence: "Provider acknowledgment outstanding", status: "pending" },
          { step: "recovery", evidence: "Verify access and review before resuming", status: "on_hold" },
        ],
      }];
    },

    async notifications(): Promise<NotificationRow[]> {
      return [
        { id: "n1", title: "REQ-104 · invoice export awaiting review", recipientRole: "approver", channel: "email", status: "delivered", createdAt: at(now, 8) },
        { id: "n2", title: "New unattributed request · REQ-102", recipientRole: "security_admin", channel: "email", status: "delivered", createdAt: at(now, 27) },
        { id: "n3", title: "INC-018 provider case update", recipientRole: "external_contact", channel: "email", status: "queued", createdAt: at(now, 20) },
        { id: "n4", title: "AGT-211 credential expires soon", recipientRole: "security_admin", channel: "email", status: "scheduled", createdAt: at(now, 5) },
      ];
    },

    async evidence(): Promise<EvidenceRow[]> {
      const rows: Omit<EvidenceRow, "contentHash">[] = [
        { id: "ev-4", subject: "CRM downstream action · REQ-101", source: "No authoritative receipt", assurance: "unknown", recordedAt: at(now, 50) },
        { id: "ev-3", subject: "Export request approval state · REQ-104", source: "Approval record", assurance: "verified", recordedAt: at(now, 8) },
        { id: "ev-2", subject: "Partner operator assertion · AGT-211", source: "Provider attestation", assurance: "reported", recordedAt: at(now, 64) },
        { id: "ev-1", subject: "Denied customer record request · REQ-102", source: "Protected API receipt", assurance: "verified", recordedAt: at(now, 27) },
      ];
      return Promise.all(rows.map(async (r) => ({ ...r, contentHash: await sha(r.id + r.subject) })));
    },

    async connections() { return connections; },

    async apiKeys(): Promise<KeyRow[]> {
      return [
        { id: "k2", name: "Edge gateway", prefix: "h7p2mq4x", scopes: ["decisions:write", "outcomes:write"], createdAt: at(now, 60 * 24 * 3), lastUsedAt: at(now, 1), revokedAt: null, rotatedFrom: "k1" },
        { id: "k1", name: "Edge gateway", prefix: "a91kd03z", scopes: ["decisions:write", "outcomes:write"], createdAt: at(now, 60 * 24 * 40), lastUsedAt: at(now, 60 * 24 * 3), revokedAt: at(now, 60 * 24 * 3), rotatedFrom: null },
      ];
    },

    async policyAdmin() {
      const active: PolicyFull = {
        id: "pol-3", version: SAMPLE_POLICY_VERSION, status: "active", name: "Small business baseline", revision: 0, publishedAt: at(now, 60 * 24 * 6),
        rules: SAMPLE_RULES.map((r) => ({ id: r.id, name: r.name, condition: r.condition, priority: r.priority, response: r.response, match: r.match, required_approvals: r.requiredApprovals ?? 0, approver_roles: (r.approverRoles ?? []) as PolicyFull["rules"][number]["approver_roles"], escalation: SAMPLE_ESCALATION[r.id] ?? null })),
      };
      return { active, draft: null, versions: [
        { version: 3, status: "active", name: active.name, publishedAt: active.publishedAt, retiredAt: null },
        { version: 2, status: "retired", name: active.name, publishedAt: at(now, 60 * 24 * 30), retiredAt: active.publishedAt },
        { version: 1, status: "retired", name: active.name, publishedAt: at(now, 60 * 24 * 60), retiredAt: at(now, 60 * 24 * 30) },
      ] };
    },

    async automations(): Promise<AutomationsView> {
      const live = (await details).flatMap((r) => (r.escalation ? [{ ...r.escalation, waitingApproval: r.status === "on_hold" ? { requiredApprovals: r.requiredApprovals, expiresAt: r.expiresAt } : null }] : []));
      const past: WorkflowRunView = { id: "run-REQ-099", definition: "approval_escalation", version: 1, subjectType: "request", subjectRef: "REQ-099", status: "completed", outcome: "approved",
        startedAt: at(now, 60 * 5), finishedAt: at(now, 60 * 5 - 12), steps: [
          { key: "remind", status: "done", dueAt: at(now, 60 * 5 - 15), attempts: 1, output: { reminded: 2 } },
          { key: "escalate", status: "cancelled", dueAt: at(now, 60 * 5 - 25), attempts: 0, output: { reason: "request approved" } },
          { key: "settle", status: "cancelled", dueAt: at(now, 60 * 5 - 30), attempts: 0, output: { reason: "request approved" } },
        ] };
      return { definitions: WORKFLOW_DEFINITIONS, runs: [...live, past], runtime: null, runtimeUnavailable: "Sample mode has no connected scheduler or live configuration observations. Runs below are illustrative.", approvalObservationAvailable: true, advisoryPolicyState: "unavailable" };
    },

    async people(): Promise<MemberRow[]> {
      return [
        { id: "u1", name: "Dana Okafor", roles: ["owner"], mfaEnrolled: true },
        { id: "u2", name: "Sam Ruiz", roles: ["security_admin", "analyst"], mfaEnrolled: true },
        { id: "u3", name: "Priya Natarajan", roles: ["approver"], mfaEnrolled: true },
        { id: "u4", name: "Lee Moreau", roles: ["auditor"], mfaEnrolled: true },
        { id: "u5", name: "Partner case contact", roles: ["external_contact"], mfaEnrolled: false },
      ];
    },
  };
}
