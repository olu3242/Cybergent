import {atomicStepResult,defineWorkflow,type StepHandler} from "./runtime";
import {isRecoveryRequest,type RecoveryRequest} from "@/lib/integrations/operations-protocol";
import {dispatchRecovery} from "@/lib/integrations/recovery-dispatch";
export function agentRecoveryHandler(dispatch:(request:RecoveryRequest)=>ReturnType<typeof dispatchRecovery>=dispatchRecovery):StepHandler{
 return async(db,ctx)=>{
  let context=await db.rpc("agent_recovery_context",{p_step:ctx.stepId,p_lease:ctx.lease});
  if(context.error)throw new Error("Reviewed recovery context unavailable");
  const terminal=(data:unknown)=>data&&typeof data==="object"&&("fenced" in data||"completed" in data);
  if(terminal(context.data))return atomicStepResult(context.data);
  let request=(context.data as {request?:unknown})?.request;
  if(!isRecoveryRequest(request)||request.workspaceId!==ctx.workspaceId)throw new Error("Current recovery binding required");
  if(request.action==="inspect"){
   const inspected=await dispatch(request);
   context=await db.rpc("prepare_agent_recovery_release",{p_step:ctx.stepId,p_lease:ctx.lease,p_ack:inspected});
   if(context.error)throw new Error("Recovery epoch reservation unavailable");
   if(terminal(context.data))return atomicStepResult(context.data);
   request=(context.data as {request?:unknown})?.request;
  }
  if(!isRecoveryRequest(request)||request.action!=="release"||request.workspaceId!==ctx.workspaceId)throw new Error("Current reviewed release required");
  const acknowledged=await dispatch(request);
  const completed=await db.rpc("complete_agent_recovery",{p_step:ctx.stepId,p_lease:ctx.lease,p_ack:acknowledged});
  if(completed.error)throw new Error("Recovery completion unavailable");
  return atomicStepResult(completed.data);
 };
}
export const agentRecovery=defineWorkflow("agent_recovery",{recover:agentRecoveryHandler()});
export const agentRemediationValidation=defineWorkflow("agent_remediation_validation",{validate:async(db,ctx)=>{
 const context=await db.rpc("agent_remediation_validation_context",{p_step:ctx.stepId,p_lease:ctx.lease});
 if(context.error)throw new Error("Held validation context unavailable");
 if(context.data&&typeof context.data==="object"&&("fenced" in context.data||"completed" in context.data))return atomicStepResult(context.data);
 const request=(context.data as {request?:unknown})?.request;
 if(!isRecoveryRequest(request)||request.action!=="inspect"||request.workspaceId!==ctx.workspaceId)throw new Error("Current scoped held validation required");
 const ack=await dispatchRecovery(request),completed=await db.rpc("complete_agent_remediation_validation",{p_step:ctx.stepId,p_lease:ctx.lease,p_ack:ack});
 if(completed.error)throw new Error("Held validation completion unavailable");return atomicStepResult(completed.data);
}});
