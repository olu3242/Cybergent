import { type SpecialistCode, type SpecialistEvidence } from "./governance";
import { governedProviderAnalysis, type WorkforceProvider } from "./provider";
import { WORKFORCE_RESPONSIBILITIES } from "./responsibilities";
import { atomicStepResult, defineWorkflow, type StepHandler } from "@/lib/workflows/runtime";

export function specialistHandler(provider?: WorkforceProvider): StepHandler {
  return async (db, step) => {
    const { data, error } = await db.rpc("specialist_execution_context", { p_step: step.stepId, p_lease: step.lease });
    if (error) throw new Error("Specialist context unavailable");
    const context = data as { fenced?: boolean; specialist: SpecialistCode; evidence: SpecialistEvidence[]; task_id?: string; responsibility?: string };
    if (context?.fenced) return { completed: true, fenced: true };
    if (!context || !Array.isArray(context.evidence)) throw new Error("Specialist context unavailable");
    const duty = WORKFORCE_RESPONSIBILITIES.find(item => item.code === context.responsibility && item.specialist === context.specialist);
    if (!duty || !context.task_id) throw new Error("Specialist task scope unavailable");
    const analysis = await governedProviderAnalysis(db, step, context.specialist, context.evidence, provider, duty.code);
    const result = await db.rpc("complete_specialist_analysis", { p_step: step.stepId, p_lease: step.lease,
      p_output: { ...analysis, taskContext: { taskId: context.task_id, responsibility: duty.code } } });
    if (result.error) throw new Error("Specialist result was not recorded");
    return atomicStepResult(result.data);
  };
}

// No provider is configured by default. Deterministic fallback never interrupts core enforcement.
export const specialistWorkflow = defineWorkflow("specialist_analysis", { analyze: specialistHandler() });
