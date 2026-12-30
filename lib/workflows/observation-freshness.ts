import { defineWorkflow, sqlStep } from "./runtime";

/** Existing durable leases evaluate observation expiry without altering run or approval state. */
export const observationFreshness = defineWorkflow("observation_freshness", {
  evaluate: sqlStep("wf_observation_freshness"),
});
