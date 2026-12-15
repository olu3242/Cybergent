import {z} from "zod";
import {supabaseServer} from "@/lib/supabase/server";
import {boundedJson,safeOperationalMetadata} from "@/lib/security/metadata";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
const Mutation=z.discriminatedUnion("action",[
 z.object({action:z.literal("rotate"),agentId:z.string().uuid(),delegationId:z.string().uuid(),fingerprint:z.string().min(8).max(200),expiresAt:z.string().datetime()}).strict(),
 z.object({action:z.literal("propose"),agentId:z.string().uuid(),credentialId:z.string().uuid(),evidenceIds:z.array(z.number().int().positive()).min(1).max(20)}).strict(),
 z.object({action:z.literal("validate"),agentId:z.string().uuid(),credentialId:z.string().uuid()}).strict(),
 z.object({action:z.literal("review"),proposalId:z.string().uuid(),slot:z.enum(["owner","security_admin"]),scopeHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict()
]);
type P={params:Promise<{slug:string}>};
async function context(params:P["params"]){
 const db=await supabaseServer();if(!db)return{error:problem(503,"Live workspaces are not configured")};
 const {data:{user}}=await db.auth.getUser();if(!user)return{error:problem(401,"Sign in required")};
 const {data:ws}=await db.from("workspaces").select("id").eq("slug",(await params).slug).maybeSingle();
 if(!ws)return{error:problem(404,"Workspace not found")};return{db,ws,user};
}
export async function GET(_req:Request,{params}:P){
 const c=await context(params);if(c.error)return c.error;
 const [proposals,votes]=await Promise.all([
  c.db.from("agent_recovery_proposals").select("id,agent_id,credential_id,remediation_ids,scope,scope_hash,state,initial_epoch,release_epoch,created_at,expires_at,completed_at").eq("workspace_id",c.ws.id).order("created_at",{ascending:false}).limit(50),
  c.db.from("agent_recovery_votes").select("proposal_id,user_id,slot,scope_hash,mfa_at").eq("workspace_id",c.ws.id).limit(100)
 ]);
 return proposals.error||votes.error?fromPg(proposals.error??votes.error!):json({proposals:proposals.data,votes:votes.data,
  limitation:"Pending recovery may include an unconfirmed downstream release. Local admission remains closed until current acknowledgment and normal reassessment. Historical containment acknowledgment does not prove a current hold after release dispatch.",t32:"PARTIAL / UNACCEPTED",hosted:"BLOCKED"});
}
export async function POST(req:Request,{params}:P){
 if(!sameOrigin(req))return problem(403,"Cross-origin request refused");const c=await context(params);if(c.error)return c.error;
 const input=await boundedJson(req);if(!safeOperationalMetadata(input))return problem(422,"Use bounded opaque recovery references");
 const parsed=Mutation.safeParse(input);if(!parsed.success)return problem(422,"Invalid recovery operation");
 const limited=await protectRateLimit("admin",c.user.id);if(limited)return limited;
 const b=parsed.data;
 const call=b.action==="rotate"?["prepare_agent_remediation",{p_workspace:c.ws.id,p_agent:b.agentId,p_delegation:b.delegationId,p_fingerprint:b.fingerprint,p_expires:b.expiresAt}] as const
  :b.action==="validate"?["request_agent_remediation_validation",{p_workspace:c.ws.id,p_agent:b.agentId,p_credential:b.credentialId}] as const
  :b.action==="propose"?["propose_agent_recovery",{p_workspace:c.ws.id,p_agent:b.agentId,p_credential:b.credentialId,p_evidence:b.evidenceIds}] as const
  :["review_agent_recovery",{p_workspace:c.ws.id,p_proposal:b.proposalId,p_slot:b.slot,p_hash:b.scopeHash}] as const;
 const {data,error}=await c.db.rpc(call[0],call[1]);return error?fromPg(error):json(data,202);
}
