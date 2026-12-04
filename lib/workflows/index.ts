import { approvalEscalation } from "./approval-escalation";
import type { Registry } from "./runtime";

export { runWorkflowSteps } from "./runtime";
export type { RpcClient, RunSummary, StepHandler } from "./runtime";

/** Every active workflow's handlers. Planned workflows (credential hygiene, incident containment) register here when built. */
export const WORKFLOWS: Registry = { ...approvalEscalation };
