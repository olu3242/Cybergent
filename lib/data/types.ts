import type { AgentOrigin, Assurance, Check, Decision, IdentityStatus, Outcome, Posture, Sensitivity, WorkspaceRole } from "@/lib/engine/types";

export type DataMode = "sample" | "live";

export interface WorkspaceSummary { id: string; slug: string; name: string; mode: DataMode; }

export interface AgentRow {
  id: string; stableId: string; name: string; origin: AgentOrigin; identity: IdentityStatus; posture: Posture;
  operator: string | null; operatorVerified: boolean | null; lastObservedAt: string | null; connection: string | null;
}
export interface AgentDetail extends AgentRow {
  runtimeBinding: string | null;
  delegations: { principal: string; actions: string[]; resources: string[]; expiresAt: string | null; active: boolean }[];
  credentials: { kind: string; scope: string[]; expiresAt: string; active: boolean }[];
}

export type RequestStatus = "decided" | "on_hold" | "approved" | "rejected" | "expired" | "voided" | "executed" | "outcome_unknown";

export interface RequestRow {
  id: string; ref: string; decidedAt: string; agentName: string; action: string; resource: string;
  outcome: Outcome; enforcement: Decision["enforcement"]; status: RequestStatus;
  requiredApprovals: number; approverRoles: WorkspaceRole[]; approvals: number; expiresAt: string | null;
}
export interface Vote { approver: string; slotRole: WorkspaceRole; decision: "approve" | "reject"; decidedAt: string; }
export interface RequestDetail extends RequestRow {
  sensitivity: Sensitivity; destination: string | null; recordCount: number | null; amount: number | null;
  bindingHash: string; checks: Check[]; reasons: string[]; policyVersion: number; votes: Vote[];
  outcomeAssurance: Assurance | null;
}

export interface PolicyRuleRow { id: string; name: string; condition: string; response: "allow" | "review" | "block" | "monitor" | "restricted"; requiredApprovals: number; approverRoles: WorkspaceRole[]; }
export interface PolicyView { version: number; status: "draft" | "active" | "retired"; name: string; rules: PolicyRuleRow[]; }

export interface ActivityRow { id: string; at: string; summary: string; outcome: string | null; type: string; }

export interface IncidentStep { step: "intake" | "containment" | "partner_coordination" | "recovery"; evidence: string; status: "pending" | "complete" | "blocked" | "on_hold" | "review_required"; }
export interface IncidentView {
  id: string; ref: string; title: string; severity: string; status: string; openedAt: string;
  facts: { localBlockAt: string | null; connectorAckAt: string | null; providerRevokedAt: string | null; outcomeReconciledAt: string | null };
  steps: IncidentStep[];
}

export interface NotificationRow { id: string; title: string; recipientRole: WorkspaceRole; channel: string; status: "queued" | "scheduled" | "delivered" | "failed"; createdAt: string; }
export interface EvidenceRow { id: string; subject: string; source: string; assurance: Assurance; recordedAt: string; contentHash: string; }
export interface ConnectionRow { id: string; name: string; kind: string; capability: string; discover: boolean; verify: boolean; enforce: boolean; confirm: boolean; coverage: "enforced" | "verified" | "monitor_only" | "none"; lastSeenAt: string | null; }
export interface MemberRow { id: string; name: string; roles: WorkspaceRole[]; mfaEnrolled: boolean; }
export interface SetupItem { key: string; requirement: string; evidence: string; status: "Complete" | "Required" | "Pending"; }

export interface OverviewView {
  agents: { total: number; internal: number; external: number; unknown: number };
  awaitingReview: number; awaitingTwo: number;
  protectedSystems: { enforced: number; total: number; monitorOnly: number };
  recent: RequestRow[]; openIncidents: number;
}
