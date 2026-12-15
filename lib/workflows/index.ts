import { approvalEscalation } from "./approval-escalation";
import { securityOperations } from "./security-operations";
import { specialistWorkflow } from "@/lib/workforce/workflow";
import { externalLifecycleProjection } from "./external-lifecycle";
import { observationFreshness } from "./observation-freshness";
import type { Registry } from "./runtime";

export { runWorkflowSteps } from "./runtime";
export type { RpcClient, RunSummary, StepHandler } from "./runtime";

/** Every implemented workflow's handlers. Planned credential hygiene has no handler or activation. */
export const WORKFLOWS: Registry = { ...approvalEscalation, ...securityOperations, ...specialistWorkflow, ...externalLifecycleProjection, ...observationFreshness };
