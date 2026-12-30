import type { RuleInput } from "@/lib/admin/schemas";
import type { AgentLifecycle, AgentOrigin, Assurance, Check, Decision, IdentityStatus, Outcome, Posture, Sensitivity, WorkspaceRole } from "@/lib/engine/types";

export type DataMode = "sample" | "live";

export interface WorkspaceSummary { id: string; slug: string; name: string; mode: DataMode; }

export interface AgentRow {
  id: string; stableId: string; name: string; origin: AgentOrigin; identity: IdentityStatus; posture: Posture;
  operator: string | null; operatorVerified: boolean | null; lastObservedAt: string | null; connection: string | null;
  status: AgentLifecycle; owner: string | null;
}
export interface AgentDetail extends AgentRow {
  runtimeBinding: string | null; connectionId: string | null;
  delegations: { id: string; principal: string; actions: string[]; resources: string[]; expiresAt: string | null; revokedAt: string | null; active: boolean }[];
  credentials: { id: string; kind: string; scope: string[]; expiresAt: string; fingerprintTail: string | null; revokedAt: string | null; active: boolean }[];
}

export type RequestStatus = "decided" | "on_hold" | "approved" | "rejected" | "expired" | "voided" | "executed" | "outcome_unknown";

export interface RequestRow {
  id: string; ref: string; decidedAt: string; agentName: string; action: string; resource: string;
  outcome: Outcome; enforcement: Decision["enforcement"]; status: RequestStatus;
  requiredApprovals: number; approverRoles: WorkspaceRole[]; approvals: number; expiresAt: string | null; policyVersion: number;
}
export interface Vote { approver: string; slotRole: WorkspaceRole; decision: "approve" | "reject"; decidedAt: string; }
export interface RequestDetail extends RequestRow {
  sensitivity: Sensitivity; destination: string | null; recordCount: number | null; amount: number | null;
  bindingHash: string; checks: Check[]; reasons: string[]; votes: Vote[];
  outcomeAssurance: Assurance | null;
  escalation: WorkflowRunView | null;
}

export type WorkflowStepStatus = "scheduled" | "leased" | "done" | "skipped" | "cancelled" | "failed";
export interface WorkflowStepView { key: string; status: WorkflowStepStatus; dueAt: string; attempts: number; output: Record<string, unknown>; leaseUntil?: string | null; finishedAt?: string | null; hasError?: boolean; }
export interface WorkflowRunView {
  id: string; definition: string; version: number; subjectRef: string | null; status: "running" | "completed" | "failed" | "cancelled";
  outcome: string | null; startedAt: string; finishedAt: string | null; steps: WorkflowStepView[];
  subjectType?: string | null; subjectId?: string | null; parentRunId?: string | null; dependsOnRunId?: string | null;
  correlationId?: string | null; causeKind?: string | null; causeId?: string | null;
  waitingApproval?: { requiredApprovals: number; expiresAt: string | null } | null;
}
export interface WorkflowDefinitionView { key: string; version: number; name: string; description: string; trigger: string; steps: string[]; status: "active" | "planned" | "retired"; }
export type AutomationHealth = "healthy" | "degraded" | "blocked" | "unavailable" | "unobserved";
export interface AutomationDefinitionState {
  key: string; version: number; registered_handler: boolean; definition_state: string;
  configuration_state: "configured" | "blocked" | "planned" | "unobserved"; blockers: string[];
  queued: number; due: number; leased: number; retries: number; dead_letters: number;
  last_started_at: string | null; last_finished_at: string | null; next_due_at: string | null; trigger_verified: boolean;
}
/** Staff-only operational observations. They never confer execution authority or independent outcome assurance. */
export interface AutomationRuntimeState {
  observed_at: string;
  scheduler: { status: AutomationHealth; last_started_at: string | null; last_finished_at: string | null; last_success_at: string | null; last_tick_status: string | null; notification_mode: "disabled" | "configured" | "unavailable" | "unobserved"; stale_after_seconds: number; limitations: string[] };
  runtime: { queue_depth: number; due: number; scheduled: number; leased: number; expired_leases: number; retries: number; dead_letters: number; oldest_due_at: string | null; oldest_lag_ms: number | null; approval_waiting: number; oldest_waiting_at: string | null; last_run_duration_ms: number | null };
  definitions: AutomationDefinitionState[];
  notifications?: { queued: number; failed: number; oldest_due_at: string | null };
  limitations?: string[];
}
export interface AutomationsView {
  definitions: WorkflowDefinitionView[]; runs: WorkflowRunView[]; runtime: AutomationRuntimeState | null; runtimeUnavailable: string | null;
  approvalObservationAvailable: boolean;
  advisoryPolicyState: "configured" | "unconfigured" | "unavailable";
  advisoryPolicy?: { enabled: boolean; enabledUntil: string } | null;
}

export interface PolicyRuleRow { id: string; name: string; condition: string; response: "allow" | "review" | "block" | "monitor" | "restricted"; requiredApprovals: number; approverRoles: WorkspaceRole[]; }
export interface PolicyView { version: number; status: "draft" | "active" | "retired"; name: string; rules: PolicyRuleRow[]; }

export interface ActivityRow { id: string; at: string; summary: string; outcome: string | null; type: string; }

export interface IncidentStep { step: "intake" | "containment" | "partner_coordination" | "recovery"; evidence: string; status: "pending" | "complete" | "blocked" | "on_hold" | "review_required"; }
export interface IncidentView {
  recoveryState?: "none" | "review" | "pending_ack" | "reinstated";
  id: string; ref: string; title: string; severity: string; status: string; openedAt: string;
  facts: { localBlockAt: string | null; connectorAckAt: string | null; providerRevokedAt: string | null; outcomeReconciledAt: string | null };
  steps: IncidentStep[];
}

export interface NotificationRow { id: string; title: string; recipientRole: WorkspaceRole; channel: string; status: "queued" | "scheduled" | "delivered" | "failed"; createdAt: string; }
export interface EvidenceRow { id: string; subject: string; source: string; assurance: Assurance; recordedAt: string; contentHash: string; }
export interface ConnectionRow {
  id: string; name: string; kind: string; capability: string; primaryCapability: string | null;
  discover: boolean; verify: boolean; enforce: boolean; confirm: boolean; coverage: "enforced" | "verified" | "monitor_only" | "none";
  status: "active" | "disabled"; lastSeenAt: string | null; /** last passing scoped gateway check (readiness, not capability) */ verifiedAt: string | null;
}
export interface KeyRow { id: string; name: string; prefix: string; scopes: string[]; connectionId?: string | null; createdAt: string; expiresAt?: string | null; lastUsedAt: string | null; revokedAt: string | null; rotatedFrom: string | null; }
export interface PolicyFull { id: string; version: number; status: "draft" | "active" | "retired"; name: string; revision: number; publishedAt: string | null; rules: (RuleInput & { id: string })[]; }
export interface PolicyAdminView {
  active: PolicyFull | null; draft: PolicyFull | null;
  versions: { version: number; status: "draft" | "active" | "retired"; name: string; publishedAt: string | null; retiredAt: string | null }[];
}
export interface MemberRow { id: string; name: string; roles: WorkspaceRole[]; mfaEnrolled: boolean; }
export interface SetupItem { key: string; requirement: string; evidence: string; status: "Complete" | "Required" | "Pending"; }

export interface OverviewView {
  agents: { total: number; internal: number; external: number; unknown: number };
  awaitingReview: number; awaitingTwo: number;
  protectedSystems: { enforced: number; total: number; monitorOnly: number };
  recent: RequestRow[]; openIncidents: number;
}
