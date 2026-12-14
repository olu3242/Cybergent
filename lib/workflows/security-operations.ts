import { defineWorkflow, sqlStep } from "./runtime";

/** Uses the same durable leases, bounded retries and fencing as approval escalation. */
export const securityOperations = {
  ...defineWorkflow("security_assessment", { assess: sqlStep("wf_security_assess") }),
  ...defineWorkflow("incident_containment", { contain: sqlStep("wf_incident_contain") }),
  ...defineWorkflow("emergency_review", { postreview: sqlStep("wf_emergency_postreview") }),
};
