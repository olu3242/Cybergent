import { analyzeEvidence, type Analyzer, type SpecialistCode, type SpecialistEvidence } from "./governance";
import { defineWorkflow, type StepHandler } from "@/lib/workflows/runtime";

export function specialistHandler(analyzer?: Analyzer): StepHandler {
  return async (db, step) => {
    const { data, error } = await db.rpc("specialist_execution_context", { p_step: step.stepId, p_lease: step.lease });
    if (error) throw new Error("Specialist context unavailable");
    const context = data as { fenced?: boolean; specialist: SpecialistCode; evidence: SpecialistEvidence[] };
    if (context?.fenced) return { completed: true, fenced: true };
    if (!context || !Array.isArray(context.evidence)) throw new Error("Specialist context unavailable");
    const analysis = await analyzeEvidence(context.specialist, context.evidence, analyzer);
    const result = await db.rpc("complete_specialist_analysis", { p_step: step.stepId, p_lease: step.lease, p_output: analysis });
    if (result.error) throw new Error("Specialist result was not recorded");
    return { completed: true, fenced: (result.data as { fenced?: boolean })?.fenced === true, output: result.data };
  };
}

// No provider is configured by default. Deterministic fallback never interrupts core enforcement.
export const specialistWorkflow = defineWorkflow("specialist_analysis", { analyze: specialistHandler() });
