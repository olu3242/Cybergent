import { defineWorkflow, sqlStep } from "./runtime";

/**
 * Approval escalation v1. Each step runs as one database transaction that rechecks the hold:
 * remind  — notifies holders of unfilled reviewer slots who have not voted;
 * escalate — notifies the policy's backup role (awareness only: voting still requires an open slot role, fresh MFA and the exact binding);
 * settle  — expires the hold at its original deadline if it is still waiting.
 */
export const approvalEscalation = defineWorkflow("approval_escalation", {
  remind: sqlStep("wf_approval_remind"),
  escalate: sqlStep("wf_approval_escalate"),
  settle: sqlStep("wf_approval_settle"),
});
