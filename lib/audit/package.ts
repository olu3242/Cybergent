import type { SupabaseClient } from "@supabase/supabase-js";
import { passportDigest, signPassport, verifyPassport, type PassportKeys } from "@/lib/identity/passport";
import type { JWK } from "jose";

export const AUDIT_LIMIT = 1000;
const sources = {
  agents: ["agents", "id,stable_id,name,origin,owner,operator,operator_verified,represented_principal,identity,posture,status,evidence_confidence,last_observed_at,observed_owner,observed_permissions,observed_tools,discovery_confidence"],
  organizations: ["organizations", "id,name,domain,assurance,status,expires_at,revoked_at"],
  organizationalEvidence: ["organization_evidence", "id,organization_id,kind,source,reference,assurance,reviewed_at,reviewed_by,expires_at,revoked_at"],
  credentials: ["agent_credentials", "id,agent_id,kind,scope,expires_at,revoked_at"],
  delegations: ["delegations", "id,agent_id,principal,actions,resources,financial_limit,destination_restrictions,sensitivity_restrictions,parent_delegation_id,chain_verified_at,expires_at,revoked_at"],
  handshakes: ["external_handshakes", "id,agent_id,issuer_id,subject,identity_assurance,delegation_recorded,verified_at,expires_at"],
  assessments: ["security_assessments", "*"],
  decisions: ["action_requests", "id,ref,agent_id,agent_label,action,resource,sensitivity,destination,record_count,amount,params,binding_hash,authorization_snapshot,assignment_id,assignment_revision,assignment_run_id,governed_deployment_id,consent_policy_versions,consent_receipt_ids,outcome,enforcement,status,policy_version,required_approvals,approver_roles,decided_at,expires_at,executed_at,outcome_assurance"],
  approvals: ["approval_votes", "request_id,approver_id,slot_role,decision,binding_hash,mfa_verified_at,decided_at"],
  approvalDelegations: ["approval_authority_delegations", "*"],
  approvalWithdrawals: ["approval_withdrawals", "*"],
  emergencyAuthorizations: ["emergency_authorizations", "*"],
  deployments: ["governed_deployments", "*"],
  assignments: ["governance_assignments", "*"],
  assignmentRevisions: ["assignment_revisions", "*"],
  assignmentAuthorizations: ["assignment_authorizations", "*"],
  assignmentRuns: ["assignment_runs", "*"],
  assignmentBudgets: ["assignment_budget_ledger", "*"],
  outcomeVerifiers: ["independent_outcome_verifiers", "*"],
  noEffectAttestations: ["independent_no_effect_attestations", "*"],
  consentPolicies: ["consent_applicability_policies", "*"],
  consentSubjects: ["consent_subjects", "*"],
  consentRecords: ["scoped_consent_records", "*"],
  specialists: ["security_specialists", "*"],
  specialistAnalyses: ["specialist_analyses", "*"],
  findings: ["security_findings", "*"],
  incidents: ["incidents", "*"],
  workflows: ["workflow_runs", "*"],
  onboarding: ["tenant_onboarding", "*"],
  activationProposals: ["onboarding_activation_proposals", "*"],
  activationReviews: ["onboarding_activation_votes", "*"],
  activations: ["onboarding_activations", "*"],
  initialAudits: ["onboarding_initial_audits", "*"],
  connectorInstallations: ["connector_installations", "connection_id,manifest_id,manifest_version,manifest_digest,routes_digest,revision,approved_scopes,enabled,enabled_until,authorized_by,authorized_at,last_status,last_success_at,last_attempt_at,next_poll_at,permission_inventory,permission_authorized_by,permission_authorized_at"],
  connectorObservations: ["connector_sync_receipts", "*"],
  connectorCandidates: ["connector_candidates", "*"],
  connectorConformance: ["connector_conformance_receipts", "*"],
  providerActions: ["connector_provider_actions", "*"],
  providerActionReviews: ["connector_provider_action_votes", "*"],
  providerActionReceipts: ["connector_provider_action_receipts", "*"],
  workforceResponsibilities: ["workforce_responsibilities", "*"],
  workforceTasks: ["workforce_tasks", "*"],
  workforceControls: ["workforce_controls", "*"],
  workforceHealth: ["workforce_health", "*"],
  workforceFeedback: ["workforce_feedback", "*"],
  workforceProposals: ["workforce_policy_proposals", "*"],
  recoveryProposals: ["agent_recovery_proposals", "*"],
  recoveryReviews: ["agent_recovery_votes", "*"],
  serviceSubscription: ["tenant_subscriptions", "*"],
  serviceUsage: ["service_usage", "*"],
  billingReceipts: ["commercial_billing_receipts", "*"],
  invoices: ["customer_invoice_history", "*"],
  supportCases: ["customer_support_cases", "*"],
  supportHistory: ["customer_support_history", "*"],
  customerMessages: ["customer_service_messages", "*"],
  customerSuccessControls: ["customer_success_controls", "*"],
  coverage: ["connections", "id,name,kind,can_discover,can_verify,can_enforce,can_confirm,status,last_seen_at,verified_at"],
  evidence: ["evidence", "id,subject,source,assurance,request_id,incident_id,payload,prev_hash,content_hash,recorded_at"],
} as const;
/** Independent SQL redacted collector must cover this same tenant-source catalogue. */
export const AUDIT_SOURCE_KEYS=Object.freeze(Object.keys(sources));

export const AUDIT_LIMITATIONS = [
  "A signed snapshot authenticates this exported package. It does not prove unsupported source assertions, legal compliance, negligence or liability.",
  "The application signing key is outside the database. An already exported signature detects package modification without that key. A privileged database operator can rewrite pre-export history; independent historical anchoring is not configured.",
  "Reported outcomes remain source assertions unless independently reconciled to the business system of record. Missing evidence and unknown outcomes are visibility limitations.",
  "Retention and legal holds are recorded. Automatic deletion of append-only forensic source records is disabled pending an approved archive and purge process.",
  "Collection uses separate authorized source reads over the stated collection window, not a transactionally consistent database snapshot. Concurrent changes can require a later reconstruction.",
];

/** Defense in depth for packages. Collectors already omit private keys, credential fingerprints and raw tokens. */
export function scrubAudit(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrubAudit);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, v]) =>
    [key, /secret|password|private.?key|key_hash|fingerprint|token$|^authorization$|^api[_-]?key$/i.test(key) ? "[redacted]" : scrubAudit(v)]));
  if (typeof value === "string") return value.replace(/(?:Bearer\s+\S+|cg_live_[A-Za-z0-9_.-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/g, "[redacted credential]");
  return value;
}

export type AuditData = { type: string; version: number; generatedAt: string; workspace: { id: string; name: string };
  collectionWindow?: {startedAt:string;completedAt:string;transactionallyConsistent:false};
  records: Record<string, unknown[]>; coverage: Record<string, { exported: number; total: number; truncated: boolean }>;
  controls: unknown[]; limitations: string[] };

export async function collectAudit(db: SupabaseClient, workspace: { id: string; name: string }): Promise<AuditData> {
  const startedAt=new Date().toISOString();
  const records: Record<string, unknown[]> = {}, coverage: AuditData["coverage"] = {};
  const collected = await Promise.all(Object.entries(sources).map(async ([name, [table, columns]]) => {
    const response = await db.from(table).select(columns, { count: "exact" }).eq("workspace_id", workspace.id).limit(AUDIT_LIMIT);
    if (response.error) throw new Error(`Audit source unavailable: ${name}`);
    return { name, data: response.data ?? [], count: response.count ?? 0 };
  }));
  for (const row of collected) {
    records[row.name] = scrubAudit(row.data) as unknown[];
    coverage[row.name] = { exported: row.data.length, total: row.count, truncated: row.count > row.data.length };
  }
  const { data: controls, error } = await db.from("audit_control_catalogue").select("*").order("key");
  if (error) throw new Error("Control catalogue unavailable");
  return { type: "cybergents.accountability-audit", version: 1, generatedAt: new Date().toISOString(), workspace,
    collectionWindow:{startedAt,completedAt:new Date().toISOString(),transactionallyConsistent:false},
    records, coverage, controls: controls ?? [], limitations: [...AUDIT_LIMITATIONS] };
}

/** External packages use an allowlist, never a configurable list of fields to remove. */
export function redactAudit(data: AuditData) {
  const distributions: Record<string, Record<string, number>> = {};
  for (const name of ["decisions", "findings", "incidents", "agents"]) {
    const counts: Record<string, number> = {};
    for (const record of data.records[name] ?? []) {
      const row = record as Record<string, unknown>;
      const value = String(name === "decisions" ? row.outcome : name === "agents" ? row.posture : row.severity);
      // Prevent attacker-controlled labels being exported as free text.
      const label = ["allowed", "blocked", "review_required", "normal", "elevated", "dormant", "insufficient_evidence", "low", "medium", "high", "critical"].includes(value) ? value : "unclassified";
      counts[label] = (counts[label] ?? 0) + 1;
    }
    distributions[name] = counts;
  }
  return { type: data.type, version: data.version, generatedAt: data.generatedAt, redacted: true,
    collectionWindow:data.collectionWindow,
    coverage: data.coverage, distributions, controls: data.controls,
    limitations: [...data.limitations, "External report excludes private identifiers, principals, destinations, approval identities, payloads and free-text evidence. It cannot reconstruct private events."] };
}

export async function signAudit(payload: Record<string, unknown>, options: { config: PassportKeys; issuer: string; id: string; signedBy: string; now?: Date }) {
  const signed = await signPassport(payload, { ...options, exportId: options.id, documentType: "cg-audit+jwt",
    expiresAt: new Date((options.now ?? new Date()).getTime() + 86_400_000) });
  return { id: options.id, version: 1, payload, payloadHash: signed.payloadHash, signature: signed.token,
    signatureAlgorithm: "ES256", kid: signed.kid, expiresAt: signed.expiresAt,
    verification: { issuer: options.issuer, audience: "cybergents-audit", typ: "cg-audit+jwt",
      jwksUri: new URL("/.well-known/cybergents-passport-jwks.json", options.issuer).href } };
}

export async function verifyAudit(report: { payload: unknown; payloadHash: string; signature: string }, trusted: { issuer: string; keys: JWK[]; now?: Date }) {
  const verified = await verifyPassport(report.signature, { ...trusted, documentType: "cg-audit+jwt" });
  const hash = await passportDigest(report.payload);
  if (report.payloadHash !== hash || verified.payload.payloadHash !== hash) throw new Error("Audit package contents were modified");
  return verified;
}
