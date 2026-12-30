import type { WorkspaceRole } from "./types";

export const MFA_FRESHNESS_MS = 10 * 60 * 1000;

export interface ApprovalRequestState {
  agentId: string;
  bindingHash: string;
  requiredApprovals: number;
  approverRoles: WorkspaceRole[];
  expiresAt: string;
}

export interface ApprovalVote {
  approverId: string;
  /** role the approver fills for this request; must be one they hold */
  slotRole: WorkspaceRole;
  approverRoles: WorkspaceRole[];
  decision: "approve" | "reject";
  bindingHash: string;
  mfaVerifiedAt: string | null;
  decidedAt: string;
}

export type ApprovalState = "pending" | "approved" | "rejected" | "expired" | "voided";

export interface ApprovalEvaluation {
  state: ApprovalState;
  filled: number;
  required: number;
  missingRoles: WorkspaceRole[];
  rejected: ApprovalVote[];
  ignored: { vote: ApprovalVote; reason: string }[];
}

/** Validate a single vote before accepting it. Returns a reason when it must be refused. */
export function refuseVote(req: ApprovalRequestState, vote: ApprovalVote, existing: ApprovalVote[], now: Date): string | null {
  if (!Number.isFinite(now.getTime()) || !Number.isFinite(Date.parse(req.expiresAt)) || now.getTime() >= Date.parse(req.expiresAt)) return "Request has expired.";
  if (vote.bindingHash !== req.bindingHash) return "Approval does not match the exact request; the proposal changed.";
  if (vote.approverId === req.agentId) return "An agent cannot approve its own request.";
  if (!vote.approverRoles.includes(vote.slotRole)) return "Approver does not hold the role for this slot.";
  if (!req.approverRoles.includes(vote.slotRole)) return "This role is not an approver for this request.";
  if (existing.some((v) => v.approverId === vote.approverId)) return "The same person cannot fill two approval slots.";
  if (vote.decision === "approve") {
    const slots = req.approverRoles.filter((r) => r === vote.slotRole).length;
    const filled = existing.filter((v) => v.slotRole === vote.slotRole && v.decision === "approve").length;
    if (filled >= slots) return "This approval slot is already filled.";
  }
  if (!vote.mfaVerifiedAt || !Number.isFinite(Date.parse(vote.mfaVerifiedAt)) || Date.parse(vote.mfaVerifiedAt) > now.getTime() || now.getTime() - Date.parse(vote.mfaVerifiedAt) > MFA_FRESHNESS_MS)
    return "A fresh multifactor check is required to decide.";
  return null;
}

export function evaluateApprovals(req: ApprovalRequestState, votes: ApprovalVote[], now: Date, currentBindingHash = req.bindingHash): ApprovalEvaluation {
  const ignored: ApprovalEvaluation["ignored"] = [];
  const valid: ApprovalVote[] = [];
  for (const v of [...votes].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt))) {
    if(!Number.isFinite(Date.parse(v.decidedAt))||Date.parse(v.decidedAt)>now.getTime()){
      ignored.push({vote:v,reason:"Approval timestamp is invalid or in the future."});continue;
    }
    const why = refuseVote(req, v, valid, new Date(v.decidedAt));
    if (why) ignored.push({ vote: v, reason: why });
    else valid.push(v);
  }
  const rejected = valid.filter((v) => v.decision === "reject");
  const approvals = valid.filter((v) => v.decision === "approve");
  const pool = approvals.map((v) => v.slotRole);
  const missingRoles = req.approverRoles.filter((r) => {
    const i = pool.indexOf(r);
    if (i === -1) return true;
    pool.splice(i, 1);
    return false;
  });
  const base = { filled: approvals.length, required: req.requiredApprovals, missingRoles, rejected, ignored };

  if (currentBindingHash !== req.bindingHash) return { ...base, state: "voided" };
  if (rejected.length) return { ...base, state: "rejected" };
  if (!Number.isFinite(now.getTime()) || !Number.isFinite(Date.parse(req.expiresAt)) || now.getTime() >= Date.parse(req.expiresAt)) return { ...base, state: "expired" };
  if (approvals.length >= req.requiredApprovals && missingRoles.length === 0) return { ...base, state: "approved" };
  return { ...base, state: "pending" };
}
