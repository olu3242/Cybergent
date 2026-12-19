import {z} from "zod";
import {boundedJson} from "@/lib/security/metadata";
import {bindingHash} from "@/lib/engine";
import {DecisionBody} from "@/lib/gateway/assemble";
import {currentGatewayAuthorization} from "@/lib/gateway/current-authorization";
import {executionEpoch} from "@/lib/integrations/cybergents-adapter";
import {fencingConnectorConfigured} from "@/lib/integrations/fencing-dispatch";
import {authenticateGateway} from "@/lib/server/gateway";
import {gatewayConnectionAllowed} from "@/lib/gateway/scope";
import {fromPg,json,problem} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";

const Body=z.object({proposal:DecisionBody,attemptId:z.string().uuid(),epoch:z.string().refine(executionEpoch,"Canonical positive int64 epoch required")}).strict();

/** One online final permit for an existing reserved attempt; never another claim or reservation. */
export async function POST(req:Request,{params}:{params:Promise<{ref:string}>}){
 if(req.headers.get("cg-contract")!=="3")return problem(426,"Execution contract 3 with final admission and fencing is required",{proceed:false});
 const auth=await authenticateGateway(req,"decisions:write");if(!auth.ok)return problem(auth.status,auth.error);
 const limited=await protectRateLimit("decision",auth.keyId,auth.admin);if(limited)return limited;
 const parsed=Body.safeParse(await boundedJson(req));if(!parsed.success)return problem(422,"Original proposal, attempt and canonical epoch required",{proceed:false});
 const {proposal:body,attemptId,epoch}=parsed.data;
 if(!gatewayConnectionAllowed(auth,body.connectionId))return problem(403,"Gateway key is bound to a different connection",{proceed:false});
 if(!fencingConnectorConfigured(body.connectionId))return problem(503,"Mandatory downstream fencing is not configured for this connection",{proceed:false});
 const {ref}=await params,db=auth.admin;
 const {data:request,error}=await db.from("action_requests").select("agent_id,connection_id,sensitivity,binding_hash,status,outcome,expires_at,policy_version,required_approvals,approver_roles")
  .eq("workspace_id",auth.workspaceId).eq("resume_gateway_id",auth.keyId).eq("ref",ref).maybeSingle();
 if(error)return fromPg(error);if(!request)return problem(404,"Unknown resumable request",{proceed:false});
 const hash=await bindingHash(request.agent_id??"unattributed",body);
 if(request.binding_hash!==hash||request.connection_id!==body.connectionId||request.sensitivity!==body.sensitivity)return problem(409,"Admission does not match the approved request",{proceed:false});
 const current=await currentGatewayAuthorization(db,auth.workspaceId,body,request);if(!current.ok)return fromPg(current.error);
 const result=await db.rpc("admit_gateway_execution",{p_workspace:auth.workspaceId,p_ref:ref,p_key:auth.keyId,p_connection:body.connectionId,p_binding:hash,
  p_attempt:attemptId,p_fingerprint:body.credential?.fingerprint??"",p_delegation:current.delegationId,p_context:current.context,p_epoch:epoch});
 if(result.error)return fromPg(result.error);return json(result.data);
}
