import type {SupabaseClient} from "@supabase/supabase-js";
import {decide} from "@/lib/engine";
import {coveringDelegation} from "@/lib/engine/decide";
import {matches} from "@/lib/engine/match";
import {assembleDecision,type DecisionBody,type GatewayContext} from "./assemble";

export type ResumableRequest={agent_id:string|null;status:string;outcome:string;expires_at:string;policy_version:number;required_approvals:number;approver_roles:string[]};

/** Preserve the current decision engine and approval constraints at both claim and final admission. */
export async function currentGatewayAuthorization(db:SupabaseClient,workspaceId:string,body:DecisionBody,request:ResumableRequest){
 let context:GatewayContext|false|null=null,delegationId:string|null=null;
 if((request.status==="approved"||(request.status==="decided"&&request.outcome==="allowed"))&&new Date(request.expires_at).getTime()>Date.now()){
  const result=await db.rpc("gateway_context",{p_workspace:workspaceId,p_connection:body.connectionId,p_agent_stable_id:body.agent.id??"",p_fingerprint:body.credential?.fingerprint??""});
  if(result.error)return{ok:false as const,error:result.error};
  context=result.data as GatewayContext;const now=new Date(),assembled=assembleDecision(context,body,now);
  if(assembled.ok){
   const {input}=assembled,delegation=coveringDelegation(input.delegations,body.action,body.resource,now),decision=decide(input),approvedRoles=[...request.approver_roles];
   const rolesCovered=decision.approverRoles.every(role=>{const index=approvedRoles.indexOf(role);if(index<0)return false;approvedRoles.splice(index,1);return true;});
   if(assembled.agentId===request.agent_id&&input.agent.identity==="verified"
    &&input.agent.credential?.scope.some(pattern=>matches(pattern,body.action))&&delegation&&decision.outcome!=="blocked"
    &&decision.enforcement==="enforced"&&!decision.restricted&&decision.policyVersion===request.policy_version
    &&decision.requiredApprovals<=request.required_approvals&&rolesCovered)delegationId=delegation.id;
  }
  if(!delegationId)context=false;
 }
 return{ok:true as const,context,delegationId};
}
