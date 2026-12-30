import { defineWorkflow, sqlStep } from "./runtime";

/** Authenticated external observations have no execution-authorizing effects. */
export const externalLifecycleProjection = defineWorkflow("external_lifecycle_projection", {
  project: sqlStep("wf_project_external_lifecycle"),
});
