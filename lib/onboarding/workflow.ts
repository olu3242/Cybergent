import { atomicStepResult, defineWorkflow, sqlStep, type StepHandler } from "@/lib/workflows/runtime";
import { matchingDomainProof, type TxtResolver } from "./domain";

export function domainControlHandler(resolver?: TxtResolver): StepHandler {
  return async (db, step) => {
    const context = await db.rpc("onboarding_domain_execution_context", { p_step: step.stepId, p_lease: step.lease });
    if (context.error || !context.data || typeof context.data !== "object") throw new Error("Domain verification context unavailable");
    const value = context.data as { fenced?: boolean; completed?: boolean; record_name?: string; token_hash?: string };
    if (value.fenced === true || value.completed === true) return atomicStepResult(value);
    if (typeof value.record_name !== "string" || typeof value.token_hash !== "string") throw new Error("Domain verification context unavailable");
    const proof = await matchingDomainProof(value.record_name, value.token_hash, resolver);
    if (!proof) return { result: "retry", error: "domain_proof_unavailable" };
    const completed = await db.rpc("complete_onboarding_domain_check", { p_step: step.stepId, p_lease: step.lease, p_digest: proof });
    if (completed.error) throw new Error("Domain verification checkpoint unavailable");
    return atomicStepResult(completed.data);
  };
}

export const onboardingWorkflows = {
  ...defineWorkflow("organization_onboarding", { sync: sqlStep("wf_sync_onboarding_sources"), evaluate: sqlStep("wf_evaluate_onboarding") }),
  ...defineWorkflow("domain_control_check", { verify: domainControlHandler() }),
};
