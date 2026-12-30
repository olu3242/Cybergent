import { defineWorkflow, sqlStep } from "@/lib/workflows/runtime";

/** Local in-app observations only; no outbound messaging or payment transport. */
export const customerSuccess = defineWorkflow("customer_success", { check: sqlStep("wf_customer_success_check") });
