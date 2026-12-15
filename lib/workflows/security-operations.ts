import { defineWorkflow, sqlStep,type StepHandler } from "./runtime";
import {dispatchFence} from "@/lib/integrations/fencing-dispatch";
import {isFenceRequest} from "@/lib/integrations/fencing-protocol";

/** A local suspension is durable before HTTP dispatch. A missing/invalid ACK
 * retries the existing leased step and leaves containment pending. */
export const containWithAcknowledgement:StepHandler=async(db,ctx)=>{
  const {data,error}=await db.rpc("prepare_incident_fence",{p_step:ctx.stepId,p_lease:ctx.lease});
  if(error)throw new Error("Preparing containment failed");
  const prepared=(data??{}) as Record<string,unknown>;
  if(prepared.fenced===true||prepared.completed===true)return {completed:true,fenced:prepared.fenced===true,output:prepared};
  if(!isFenceRequest(prepared.request))throw new Error("Durable containment request unavailable");
  const acknowledgement=await dispatchFence(prepared.request);
  const recorded=await db.rpc("record_incident_fence_ack",{p_step:ctx.stepId,p_lease:ctx.lease,p_request:prepared.request.requestId,p_ack:acknowledgement});
  if(recorded.error)throw new Error("Recording containment acknowledgement failed");
  const result=(recorded.data??{}) as Record<string,unknown>;
  return {completed:true,fenced:result.fenced===true,output:result};
};

/** Uses the same durable leases, bounded retries and fencing as approval escalation. */
export const securityOperations = {
  ...defineWorkflow("security_assessment", { assess: sqlStep("wf_security_assess") }),
  ...defineWorkflow("incident_containment", { contain: containWithAcknowledgement }),
  ...defineWorkflow("emergency_review", { postreview: sqlStep("wf_emergency_postreview") }),
};
