// Domain vocabulary shared by the engine, the API, the database and the UI.
// Four judgments are kept separate and never collapsed into one score:
// identity assurance, authorization, security posture, evidence confidence.

export type Tone = "ok" | "bad" | "warn" | "unk" | "mute";

export type AgentOrigin = "internal" | "external" | "unknown";
export type IdentityStatus = "verified" | "partial" | "unverified";
export type Posture = "normal" | "elevated" | "dormant" | "insufficient_evidence";
export type Sensitivity = "public" | "internal" | "protected" | "sensitive";
export type Outcome = "allowed" | "review_required" | "blocked";
export type RuleResponse = "allow" | "review" | "block" | "monitor" | "restricted";
export type Assurance = "verified" | "reported" | "unknown";
export type AgentLifecycle = "active" | "suspended" | "retired";

export type WorkspaceRole =
  | "owner"
  | "security_admin"
  | "analyst"
  | "approver"
  | "integration_admin"
  | "auditor"
  | "external_contact";

export interface Credential {
  scope: string[];
  expiresAt: string; // ISO
  revokedAt?: string | null;
}

export interface AgentContext {
  id: string;
  name: string;
  origin: AgentOrigin;
  identity: IdentityStatus;
  /** true = operator relationship verified, false = refuted, null = no evidence */
  operatorVerified: boolean | null;
  operator?: string | null;
  posture: Posture;
  credential: Credential | null;
  /** Registry lifecycle. Anything but active is denied before policy is consulted. Undefined = active. */
  lifecycle?: AgentLifecycle;
  /** A versioned assessment supplied by the authoritative registry, separate from identity and authority. */
  assessment?: {
    classification: "low_observed_risk" | "moderate_risk" | "high_risk" | "critical_risk" | "insufficient_evidence";
    confidence: "verified" | "reported" | "inferred" | "insufficient";
    assessedAt: string | null;
    expiresAt: string | null;
    revision: number;
    assessedRevision: number | null;
    policyVersion: number | null;
  };
}

export interface Delegation {
  id: string;
  actions: string[]; // e.g. ["invoice.read"], supports "invoice.*"
  resources: string[]; // e.g. ["invoices"], supports "*"
  expiresAt?: string | null;
  revokedAt?: string | null;
  financialLimit?: number | null;
  destinationRestrictions?: string[];
  sensitivityRestrictions?: Sensitivity[];
  parentDelegationId?: string | null;
  chainVerifiedAt?: string | null;
}

export interface ActionProposal {
  action: string; // "invoice.export"
  resource: string; // "invoices"
  sensitivity: Sensitivity;
  destination?: string | null;
  amount?: number | null;
  recordCount?: number | null;
  params?: Record<string, unknown>;
}

export interface RuleMatch {
  actions?: string[];
  resources?: string[];
  sensitivity?: Sensitivity[];
  origins?: AgentOrigin[];
  minAmount?: number;
  minRecords?: number;
  /** match only when the action is outside every active delegation */
  outsideDelegation?: boolean;
  unverifiedIdentity?: boolean;
}

export interface PolicyRule {
  id: string;
  name: string;
  priority: number; // lower runs first; ties broken by severity
  match: RuleMatch;
  response: RuleResponse;
  requiredApprovals?: number;
  approverRoles?: WorkspaceRole[];
}

export interface Check {
  key: "identity" | "organization" | "credential" | "delegation" | "posture" | "policy" | "aggregation" | "consent" | "assignment";
  label: string;
  detail: string;
  tone: Tone;
  result: string;
}

export interface DecisionInput {
  agent: AgentContext;
  delegations: Delegation[];
  proposal: ActionProposal;
  rules: PolicyRule[];
  /** whether the connection carrying this request can enforce (vs only observe) */
  enforceable: boolean;
  policyVersion: number;
  now: Date;
}

export interface Decision {
  outcome: Outcome;
  /** monitor_only means the outcome is advisory: nothing was actually stopped */
  enforcement: "enforced" | "monitor_only";
  checks: Check[];
  matchedRuleIds: string[];
  requiredApprovals: number;
  approverRoles: WorkspaceRole[];
  restricted: boolean;
  reasons: string[];
  policyVersion: number;
  decidedAt: string;
}
