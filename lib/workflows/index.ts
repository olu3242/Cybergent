import { approvalEscalation } from "./approval-escalation";
import { securityOperations } from "./security-operations";
import { specialistWorkflow } from "@/lib/workforce/workflow";
import { externalLifecycleProjection } from "./external-lifecycle";
import { observationFreshness } from "./observation-freshness";
import type { Registry } from "./runtime";
import {onboardingWorkflows} from "@/lib/onboarding/workflow";
import {connectorLifecycle} from "@/lib/connectors/workflow";
import {onboardingAudit} from "@/lib/audit/onboarding-workflow";
import {connectorConformance} from "@/lib/connectors/conformance";
import {agentRecovery,agentRemediationValidation} from "./agent-recovery";
import {customerSuccess} from "@/lib/commercial/workflow";
import {providerRevocation} from "@/lib/connectors/provider-revocation";

export { runWorkflowSteps } from "./runtime";
export type { RpcClient, RunSummary, StepHandler } from "./runtime";

/** Every implemented workflow's handlers. Planned credential hygiene has no handler or activation. */
export const WORKFLOWS: Registry = { ...approvalEscalation, ...securityOperations, ...specialistWorkflow, ...externalLifecycleProjection, ...observationFreshness,
 ...onboardingWorkflows,...connectorLifecycle,...onboardingAudit,...connectorConformance,...agentRecovery,...agentRemediationValidation,...customerSuccess,...providerRevocation };
