// Admin console contract shared by the client forms and the server dispatcher. The database functions re-check
// every rule here; these schemas exist for fast feedback and a typed API, not as the authority.
import { z } from "zod";
import type { WorkspaceRole } from "@/lib/engine/types";

export type AdminArea = "connections" | "agents" | "keys" | "policies" | "settings";
export const ADMIN_ROLES: Record<AdminArea, WorkspaceRole[]> = {
  connections: ["owner", "integration_admin"],
  agents: ["owner", "security_admin"],
  keys: ["owner", "integration_admin"],
  policies: ["owner", "security_admin"],
  settings: ["owner"],
};
export const canManage = (roles: readonly string[], area: AdminArea) => ADMIN_ROLES[area].some((r) => roles.includes(r));

const uuid = z.string().uuid();
const name = (max: number) => z.string().trim().min(1, "Required").max(max);
const revision = z.number().int().min(1).max(2147483647);
export const WorkspaceSettingsSave = z.object({ expectedRevision: revision, displayName: name(120) }).strict();
export const WorkspaceSettingsRestore = z.object({ expectedRevision: revision, restoreRevision: revision }).strict();
export const WorkspaceSettingsReport = z.object({
  revision, display_name: z.string().nullable(),
  history: z.array(z.object({
    revision, display_name: z.string().nullable(), recorded_at: z.string().datetime({ offset: true }), recorded_by: uuid.nullable(),
  })),
});
export type WorkspaceSettings = z.infer<typeof WorkspaceSettingsReport>;
const future = z.string().datetime({ offset: true }).refine((s) => new Date(s).getTime() > Date.now() + 60_000, "Must be in the future");
const ACTION = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/, RESOURCE = /^[a-z0-9_-]+$/;
export const explicitActions = z.array(z.string().regex(ACTION, "Use explicit names like invoice.export (no wildcards)")).min(1).max(20);
export const explicitResources = z.array(z.string().regex(RESOURCE, "Use explicit names like invoices (no wildcards)")).min(1).max(20);

export const CONNECTION_KINDS = ["api_gateway", "activity_feed", "identity_issuer", "inventory"] as const;
export const ConnectionSave = z.object({
  id: uuid.optional(), name: name(120), kind: z.enum(CONNECTION_KINDS), primaryCapability: z.string().trim().max(120).optional(),
  canDiscover: z.boolean(), canVerify: z.boolean(), canEnforce: z.boolean(), canConfirm: z.boolean(),
});
export const ConnectionStatus = z.object({ id: uuid, status: z.enum(["active", "disabled"]) });

export const AgentSave = z.object({
  id: uuid.optional(), stableId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/, "2-64 letters, numbers, dots, dashes or underscores").optional(),
  name: name(120), owner: z.string().trim().max(120).optional(), operator: z.string().trim().max(120).optional(),
  runtimeBinding: z.string().trim().max(200).optional(), connectionId: uuid.nullable().optional(),
  status: z.enum(["active", "suspended", "retired"]).default("active"),
}).refine((a) => a.id || a.stableId, { message: "Stable ID is required", path: ["stableId"] });

export const CREDENTIAL_KINDS = ["workload_jwt", "mtls_certificate", "spiffe_svid", "signed_request"] as const;
export const CredentialAdd = z.object({
  agentId: uuid, kind: z.enum(CREDENTIAL_KINDS), fingerprint: z.string().regex(/^[A-Za-z0-9:_./+=-]{8,200}$/, "8-200 characters, e.g. sha256:…"),
  scope: z.array(z.string().regex(ACTION)).max(20).default([]), expiresAt: future,
});
export const DelegationCreate = z.object({ agentId: uuid, principal: name(120), actions: explicitActions, resources: explicitResources, expiresAt: future });
export const OrganizationSave = z.object({
  id: uuid.optional(),
  name: name(200),
  domain: z.string().trim().max(253).optional(),
  assurance: z.enum(["OV-0", "OV-1", "OV-2", "OV-3"]),
  status: z.enum(["unverified", "verified", "expired", "revoked", "under_review"]),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
}).superRefine((o, ctx) => {
  if (o.assurance === "OV-3") ctx.addIssue({ code: "custom", path: ["assurance"], message: "OV-3 is unavailable until an approved independent assurance process exists" });
  if (o.assurance !== "OV-0" && !["verified", "expired", "revoked"].includes(o.status)) {
    ctx.addIssue({ code: "custom", path: ["status"], message: "Organizational assurance requires verified, expired or revoked status" });
  }
});
export const OrganizationEvidence = z.object({
  organizationId: uuid,
  kind: z.enum(["domain_control", "business_registration", "representative_authority", "independent_review", "conflicting_evidence", "signature", "other"]),
  source: name(200),
  reference: name(200),
  assurance: z.enum(["verified", "reported", "unknown"]),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});
export const ById = z.object({ id: uuid });

export const KeyIssue = z.object({
  name: name(80),
  scopes: z.array(z.enum(["decisions:write", "outcomes:write", "discovery:write", "handshake:write"])).min(1).default(["decisions:write", "outcomes:write"]),
  connectionId: uuid.nullable().optional(), broadCompatibility: z.boolean().default(false),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
}).superRefine((key, ctx) => {
  if (!key.connectionId && !key.broadCompatibility) ctx.addIssue({ code: "custom", path: ["connectionId"], message: "Select an active connection or explicitly request a broad compatibility key" });
});

export const APPROVING_ROLES = ["owner", "security_admin", "approver", "analyst", "integration_admin"] as const;
/** Approval escalation (Workflow OS): who is reminded or told, never who may vote. Minutes before the hold's original deadline. */
const minutes = z.number().int().min(1).max(1440);
export const Escalation = z.object({
  remindBeforeMinutes: minutes,
  backupRole: z.enum(APPROVING_ROLES).optional(),
  escalateBeforeMinutes: minutes.optional(),
}).strict().superRefine((e, ctx) => {
  if ((e.backupRole === undefined) !== (e.escalateBeforeMinutes === undefined)) {
    ctx.addIssue({ code: "custom", path: ["escalateBeforeMinutes"], message: "A backup reviewer needs an escalation time, and the reverse" });
  }
  if (e.escalateBeforeMinutes !== undefined && e.escalateBeforeMinutes >= e.remindBeforeMinutes) {
    ctx.addIssue({ code: "custom", path: ["escalateBeforeMinutes"], message: "Escalate after the reminder: fewer minutes before the deadline" });
  }
});
export type Escalation = z.infer<typeof Escalation>;
export const RuleInput = z.object({
  name: name(80), condition: name(200), priority: z.number().int().min(0).max(1000),
  response: z.enum(["allow", "review", "block", "monitor", "restricted"]),
  match: z.object({
    actions: z.array(z.string().regex(/^[a-z0-9_*]+(\.[a-z0-9_*]+)*$/, "Names or patterns such as *.export")).optional(),
    resources: z.array(z.string().regex(/^[a-z0-9_*-]+$/)).optional(),
    sensitivity: z.array(z.enum(["public", "internal", "protected", "sensitive"])).optional(),
    origins: z.array(z.enum(["internal", "external", "unknown"])).optional(),
    minAmount: z.number().nonnegative().optional(), minRecords: z.number().int().nonnegative().optional(),
    outsideDelegation: z.boolean().optional(), unverifiedIdentity: z.boolean().optional(),
  }).strict(),
  required_approvals: z.number().int().min(0).max(8),
  approver_roles: z.array(z.enum(APPROVING_ROLES)),
  escalation: Escalation.nullable().optional(),
}).superRefine((r, ctx) => {
  if (r.response === "review" && (r.required_approvals < 1 || r.approver_roles.length !== r.required_approvals)) {
    ctx.addIssue({ code: "custom", path: ["approver_roles"], message: "Review needs one to eight reviewer slots, one role per slot" });
  }
  if (r.response !== "review" && (r.required_approvals !== 0 || r.approver_roles.length)) {
    ctx.addIssue({ code: "custom", path: ["approver_roles"], message: "Only review rules take reviewers" });
  }
  if (r.response !== "review" && r.escalation) {
    ctx.addIssue({ code: "custom", path: ["escalation"], message: "Only review rules can escalate" });
  }
});
export type RuleInput = z.infer<typeof RuleInput>;
export const Rules = z.array(RuleInput).min(1).max(50);

export const PolicySave = z.object({ policyId: uuid, revision: z.number().int().min(0), name: name(120), rules: Rules });
export const PolicyDiscard = z.object({ policyId: uuid });
export const PolicyPublish = z.object({ policyId: uuid, expectedActive: z.number().int().nullable() });
export const PolicyPreview = z.object({
  rules: Rules,
  scenario: z.object({
    agentStableId: z.string().max(64).optional(), credentialPresented: z.boolean().default(true),
    action: z.string().regex(ACTION), resource: z.string().regex(RESOURCE), sensitivity: z.enum(["public", "internal", "protected", "sensitive"]),
    destination: z.string().max(300).optional(), amount: z.number().nonnegative().optional(), recordCount: z.number().int().nonnegative().optional(),
  }),
});

/** Representative scenario used across the console: a synthetic invoice export (matches *.export). */
export const INVOICE_EXPORT_SCENARIO = { action: "invoice.export", resource: "invoices", sensitivity: "sensitive" as const, destination: "Approved partner storage", recordCount: 37 };
