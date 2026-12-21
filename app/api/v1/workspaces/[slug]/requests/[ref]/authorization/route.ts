import { z } from "zod";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Role=z.enum(["owner","security_admin","approver","analyst","integration_admin"]);
const Body=z.discriminatedUnion("operation",[
 z.object({operation:z.literal("strengthen"),roles:z.array(Role).min(1).max(8),named:z.array(z.string().uuid()).max(100),order:z.enum(["parallel","sequential"])}).strict(),
 z.object({operation:z.literal("delegate"),delegateId:z.string().uuid(),role:Role,until:z.string().datetime()}).strict(),
 z.object({operation:z.literal("revokeDelegation"),delegationId:z.string().uuid()}).strict(),
 z.object({operation:z.literal("withdraw"),voteId:z.string().uuid(),reason:z.string().trim().min(5).max(500)}).strict(),
 z.object({operation:z.literal("emergency"),necessity:z.string().trim().min(20).max(2000),exhaustion:z.string().trim().min(20).max(2000),reviewers:z.array(z.string().uuid()).min(2).max(8),until:z.string().datetime(),bindingHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
 z.object({operation:z.literal("postreview"),emergencyId:z.string().uuid(),evidenceId:z.number().int().positive()}).strict(),
]);
async function context(slug:string,ref:string){
 const db=await supabaseServer();if(!db)return {response:problem(503,"Live workspaces are not configured")} as const;
 const {data:{user}}=await db.auth.getUser();if(!user)return {response:problem(401,"Sign in required")} as const;
 const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return {response:problem(404,"Workspace not found")} as const;
 const {data:request,error}=await db.from("action_requests").select("id,ref,action,status,binding_hash,required_approvals,approver_roles,named_approvers,approval_order,expires_at,params,consent_receipt_ids,consent_policy_versions,authorization_snapshot,assignment_id,assignment_revision,assignment_run_id,governed_deployment_id").eq("workspace_id",ws.id).eq("ref",ref).maybeSingle();
 if(error)return {response:fromPg(error)} as const;if(!request)return {response:problem(404,"Request not found")} as const;
 return {db,ws,user,request} as const;
}
export async function GET(_req:Request,{params}:{params:Promise<{slug:string;ref:string}>}){
 const {slug,ref}=await params,c=await context(slug,ref);if("response" in c)return c.response;
 const [reviewers,roles,votes,delegations,emergency]=await Promise.all([
  c.db.rpc("member_security",{p_workspace:c.ws.id}),
  c.db.from("memberships").select("role").eq("workspace_id",c.ws.id).eq("user_id",c.user.id),
  c.db.from("approval_votes").select("id,approver_id,slot_role,decision,authority_principal_id,authority_delegation_id").eq("workspace_id",c.ws.id).eq("request_id",c.request.id),
  c.db.from("approval_authority_delegations").select("*").eq("workspace_id",c.ws.id).eq("action",c.request.action).eq("request_id",c.request.id),
  c.db.from("emergency_authorizations").select("*").eq("workspace_id",c.ws.id).eq("request_id",c.request.id).maybeSingle(),
 ]);
 const error=reviewers.error??roles.error??votes.error??delegations.error??emergency.error;if(error)return fromPg(error);
 return json({request:c.request,userId:c.user.id,myRoles:(roles.data??[]).map(r=>r.role),reviewers:reviewers.data,votes:votes.data,delegations:delegations.data,emergency:emergency.data});
}
export async function POST(req:Request,{params}:{params:Promise<{slug:string;ref:string}>}){
 if(!sameOrigin(req))return problem(403,"Cross-origin request refused");
 const {slug,ref}=await params,c=await context(slug,ref);if("response" in c)return c.response;
 const limited=await protectRateLimit("admin",c.user.id);if(limited)return limited;
 const parsed=Body.safeParse(await req.json().catch(()=>null));if(!parsed.success)return problem(422,"Invalid authorization operation");
 const b=parsed.data;
 let fn:string,args:Record<string,unknown>;
 switch(b.operation){
  case "strengthen":fn="strengthen_request_approvals";args={p_workspace:c.ws.id,p_request:c.request.id,p_roles:b.roles,p_named:b.named,p_order:b.order};break;
  case "delegate":fn="delegate_approval_authority";args={p_workspace:c.ws.id,p_request:c.request.id,p_action:c.request.action,p_delegate:b.delegateId,p_slot:b.role,p_expires_at:b.until};break;
  case "revokeDelegation":fn="revoke_approval_authority";args={p_workspace:c.ws.id,p_delegation:b.delegationId};break;
  case "withdraw":fn="withdraw_approval";args={p_workspace:c.ws.id,p_vote:b.voteId,p_reason:b.reason};break;
  case "emergency":fn="request_emergency_authorization";args={p_workspace:c.ws.id,p_request:c.request.id,p_binding:b.bindingHash,p_necessity:b.necessity,p_exhaustion:b.exhaustion,p_reviewers:b.reviewers,p_until:b.until};break;
  case "postreview":fn="complete_emergency_review";args={p_workspace:c.ws.id,p_emergency:b.emergencyId,p_evidence:b.evidenceId};break;
 }
 const {data,error}=await c.db.rpc(fn,args);
 if(error?.code==="42501" && error.message==="a fresh multifactor check is required")return problem(403,error.message,{code:"MFA_REQUIRED"});
 return error?fromPg(error):json(data);
}
