import { anyMatch, matches } from "./match";
import type { ActionProposal, Check, Decision, DecisionInput, Delegation, PolicyRule, RuleResponse, WorkspaceRole } from "./types";

const SEVERITY: Record<RuleResponse, number> = { block: 4, review: 3, restricted: 2, monitor: 1, allow: 0 };
const DEFAULT_REVIEW_APPROVALS = 2;
const DEFAULT_REVIEW_ROLES: WorkspaceRole[] = ["approver", "security_admin"];

const isActive = (x: { expiresAt?: string | null; revokedAt?: string | null }, now: Date) =>
  !x.revokedAt && (!x.expiresAt || new Date(x.expiresAt).getTime() > now.getTime());

export function coveringDelegation(delegations: Delegation[], action: string, resource: string, now: Date) {
  return delegations.find(
    (d) => isActive(d, now) && d.actions.some((a) => matches(a, action)) && d.resources.some((r) => matches(r, resource)),
  );
}

export function delegationRestrictionsSatisfied(delegation: Delegation, proposal: ActionProposal, now: Date) {
  if (!isActive(delegation, now)) return false;
  if (delegation.financialLimit != null && (proposal.amount ?? 0) > delegation.financialLimit) return false;
  if (delegation.destinationRestrictions?.length) {
    if (!proposal.destination || !delegation.destinationRestrictions.some((pattern) => matches(pattern, proposal.destination ?? ""))) return false;
  }
  if (delegation.sensitivityRestrictions?.length && !delegation.sensitivityRestrictions.includes(proposal.sensitivity)) return false;
  return true;
}

/**
 * Deterministic authorization decision. Pure: same input, same output. No AI, no I/O.
 * Fail-closed: anything unknown on a protected resource blocks; anything outside delegation needs people.
 */
export function decide(input: DecisionInput): Decision {
  const { agent, delegations, proposal, rules, now } = input;
  const protectedTarget = proposal.sensitivity === "protected" || proposal.sensitivity === "sensitive";
  const checks: Check[] = [];
  const reasons: string[] = [];

  // 1. Identity assurance
  const idTone = agent.identity === "verified" ? "ok" : agent.identity === "partial" ? "warn" : "bad";
  checks.push({
    key: "identity",
    label: "Agent identity",
    detail:
      agent.identity === "verified"
        ? agent.origin === "external" ? "Partner issuer and signature" : "Workload evidence bound to one deployment"
        : agent.identity === "partial" ? "Some evidence; not bound to a deployment" : "No verifiable credential presented",
    tone: idTone,
    result: agent.identity === "verified" ? "Verified" : agent.identity === "partial" ? "Partial" : "Unverified",
  });

  // 2. Organization link (operator relationship)
  checks.push({
    key: "organization",
    label: "Organization link",
    detail:
      agent.operatorVerified === true ? `Operator: ${agent.operator ?? "verified relationship"}`
        : agent.operatorVerified === false ? "Operator relationship refuted" : "No operator relationship found",
    tone: agent.operatorVerified === true ? "ok" : agent.operatorVerified === false ? "bad" : "unk",
    result: agent.operatorVerified === true ? "Verified" : agent.operatorVerified === false ? "Refuted" : "Unknown",
  });

  // 3. Credential freshness
  const cred = agent.credential;
  const credFresh = !!cred && isActive(cred, now);
  const credentialCovers = !!cred && cred.scope.some((scope) => matches(scope, proposal.action));
  checks.push({
    key: "credential",
    label: "Credential",
    detail: !cred ? "Self-declared identifiers are not proof"
      : cred.revokedAt ? "Credential revoked" : credFresh ? "Scoped and short-lived" : "Credential expired",
    tone: credFresh ? "ok" : "bad",
    result: !cred ? "Not accepted" : credFresh ? "Fresh" : cred.revokedAt ? "Revoked" : "Expired",
  });

  // 4. Delegation (authorization is independent of identity)
  const activeDelegations = delegations.filter((d) => isActive(d, now));
  const covering = coveringDelegation(delegations, proposal.action, proposal.resource, now);
  const restrictionBlocked = !!covering && !delegationRestrictionsSatisfied(covering, proposal, now);
  checks.push({
    key: "delegation",
    label: "Delegation",
    detail: covering
      ? `${proposal.action} is inside the delegation`
      : activeDelegations.length ? `${proposal.action} is outside the current delegation` : "None on record",
    tone: covering ? "ok" : activeDelegations.length ? "warn" : "bad",
    result: covering ? "In scope" : activeDelegations.length ? "Out of scope" : "None",
  });

  // 5. Posture (never read missing evidence as safe)
  const assessment = agent.assessment;
  const assessmentFresh = !assessment || (!!assessment.assessedAt && !!assessment.expiresAt
    && Number.isFinite(Date.parse(assessment.assessedAt)) && Date.parse(assessment.assessedAt) <= now.getTime()
    && Date.parse(assessment.expiresAt) > now.getTime()
    && assessment.assessedRevision === assessment.revision && assessment.policyVersion === input.policyVersion);
  const unsafeAssessment = !!assessment && (!assessmentFresh
    || ["critical_risk", "high_risk", "insufficient_evidence"].includes(assessment.classification));
  const postureTone = unsafeAssessment ? "bad" : agent.posture === "normal" ? "ok" : agent.posture === "insufficient_evidence" ? "mute" : "warn";
  checks.push({
    key: "posture",
    label: "Security posture",
    detail: assessment ? `${assessment.classification} · ${assessment.confidence} evidence · ${assessmentFresh ? "current" : "reassessment required"}`
      : agent.posture === "insufficient_evidence" ? "Insufficient evidence is not treated as safe" : `Posture is ${agent.posture}`,
    tone: postureTone,
    result: assessment ? assessment.classification.replaceAll("_", " ") : { normal: "Normal", elevated: "Elevated", dormant: "Dormant", insufficient_evidence: "Insufficient evidence" }[agent.posture],
  });

  // 6. Policy rules
  const ctx = { outsideDelegation: !covering, unverified: agent.identity !== "verified" };
  const hits = [...rules]
    .filter((r) => ruleMatches(r, input, ctx))
    .sort((a, b) => a.priority - b.priority || SEVERITY[b.response] - SEVERITY[a.response]);
  const worst = hits.reduce<PolicyRule | null>((w, r) => (!w || SEVERITY[r.response] > SEVERITY[w.response] ? r : w), null);

  // --- Combine (fail closed) ---
  let outcome: Decision["outcome"] = "allowed";
  let requiredApprovals = 0;
  let approverRoles: WorkspaceRole[] = [];

  const inactive = agent.lifecycle != null && agent.lifecycle !== "active";
  const hardBlock =
    inactive ||
    (protectedTarget && (agent.identity !== "verified" || !credFresh || !credentialCovers)) ||
    (protectedTarget && !covering) ||
    (protectedTarget && (unsafeAssessment || agent.posture === "insufficient_evidence" || agent.posture === "dormant")) ||
    agent.operatorVerified === false;

  if (hardBlock) {
    outcome = "blocked";
    if (inactive) reasons.push(`Agent is ${agent.lifecycle} in the registry.`);
    if (protectedTarget && agent.identity !== "verified") reasons.push("Protected target requires a verified identity.");
    if (protectedTarget && !credFresh) reasons.push("Protected target requires a fresh scoped credential.");
    if (protectedTarget && credFresh && !credentialCovers) reasons.push("Credential scope does not cover the requested action.");
    if (protectedTarget && !covering) reasons.push("No active delegation covers this action and resource; human review cannot expand originating authority.");
    if (protectedTarget && activeDelegations.length === 0) reasons.push("No active delegation for this agent.");
    if (protectedTarget && (unsafeAssessment || agent.posture === "insufficient_evidence" || agent.posture === "dormant")) reasons.push("Protected execution requires current, sufficient security posture evidence without high or critical risk.");
    if (agent.operatorVerified === false) reasons.push("Operator relationship is refuted.");
  } else if (restrictionBlocked) {
    outcome = "blocked";
    reasons.push("The delegation does not permit this destination, sensitivity or financial limit.");
  } else if (worst?.response === "block") {
    outcome = "blocked";
    reasons.push(`Policy rule "${worst.name}" blocks this request.`);
  } else if (worst?.response === "review" || (!covering && proposal.sensitivity !== "public")) {
    outcome = "review_required";
    const reviewRule = hits.find((r) => r.response === "review");
    requiredApprovals = Math.max(reviewRule?.requiredApprovals ?? DEFAULT_REVIEW_APPROVALS, 1);
    approverRoles = reviewRule?.approverRoles?.length ? reviewRule.approverRoles : DEFAULT_REVIEW_ROLES;
    reasons.push(reviewRule ? `Policy rule "${reviewRule.name}" requires review.` : "Action is outside the current delegation.");
  } else if (agent.posture === "elevated" && protectedTarget) {
    outcome = "review_required";
    requiredApprovals = 1;
    approverRoles = ["security_admin"];
    reasons.push("Elevated posture on a protected target requires a security review.");
  }
  // Separation of duties: never fewer distinct roles than approvals when roles are listed
  if (approverRoles.length > requiredApprovals && requiredApprovals > 0) requiredApprovals = approverRoles.length;

  checks.push({
    key: "policy",
    label: "Policy",
    detail: worst ? `${worst.name} · policy v${input.policyVersion}` : `No rule matched · policy v${input.policyVersion}`,
    tone: outcome === "allowed" ? "ok" : outcome === "blocked" ? "bad" : "warn",
    result: worst ? labelFor(worst.response) : "Default",
  });

  const enforcement = input.enforceable && !hits.some((h) => h.response === "monitor") ? "enforced" : "monitor_only";
  if (enforcement === "monitor_only") reasons.push("Connection is monitor-only: this decision is advisory and nothing was stopped.");

  return {
    outcome,
    enforcement,
    checks,
    matchedRuleIds: hits.map((h) => h.id),
    requiredApprovals,
    approverRoles,
    restricted: hits.some((h) => h.response === "restricted"),
    reasons,
    policyVersion: input.policyVersion,
    decidedAt: now.toISOString(),
  };
}

function ruleMatches(rule: PolicyRule, input: DecisionInput, ctx: { outsideDelegation: boolean; unverified: boolean }) {
  const m = rule.match, p = input.proposal;
  if (!anyMatch(m.actions, p.action)) return false;
  if (!anyMatch(m.resources, p.resource)) return false;
  if (m.sensitivity && !m.sensitivity.includes(p.sensitivity)) return false;
  if (m.origins && !m.origins.includes(input.agent.origin)) return false;
  if (m.minAmount != null && (p.amount ?? 0) < m.minAmount) return false;
  if (m.minRecords != null && (p.recordCount ?? 0) < m.minRecords) return false;
  if (m.outsideDelegation != null && m.outsideDelegation !== ctx.outsideDelegation) return false;
  if (m.unverifiedIdentity != null && m.unverifiedIdentity !== ctx.unverified) return false;
  return true;
}

const labelFor = (r: RuleResponse) =>
  ({ allow: "Allowed", review: "Review required", block: "Blocked", monitor: "Monitor only", restricted: "Restricted" })[r];
