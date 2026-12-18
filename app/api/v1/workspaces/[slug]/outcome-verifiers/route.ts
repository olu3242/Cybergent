import {z} from "zod";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {supabaseServer} from "@/lib/supabase/server";
import {boundedJson,safeOperationalMetadata} from "@/lib/security/metadata";
const Body=z.discriminatedUnion("operation",[
 z.object({operation:z.literal("configure"),connectionId:z.string().uuid(),keyId:z.string().uuid(),name:z.string().trim().min(1).max(120),contract:z.string().trim().min(20).max(1000)}).strict(),
 z.object({operation:z.literal("review"),verifierId:z.string().uuid(),approve:z.boolean()}).strict(),
]);
async function context(slug:string){const db=await supabaseServer();if(!db)return{response:problem(503,"Live workspaces are not configured")}as const;const{data:{user}}=await db.auth.getUser();if(!user)return{response:problem(401,"Sign in required")}as const;
 const{data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return{response:problem(404,"Workspace not found")}as const;return{db,ws,user}as const;}
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}){const c=await context((await params).slug);if("response"in c)return c.response;
 const[verifiers,connections,keys,roles]=await Promise.all([c.db.from("independent_outcome_verifiers").select("*").eq("workspace_id",c.ws.id),c.db.from("connections").select("id,name,status,can_confirm").eq("workspace_id",c.ws.id).eq("can_confirm",true),
  c.db.from("api_keys").select("id,name,prefix,scopes,connection_id,revoked_at").eq("workspace_id",c.ws.id).is("revoked_at",null).or("expires_at.is.null,expires_at.gt.now"),c.db.from("memberships").select("role").eq("workspace_id",c.ws.id).eq("user_id",c.user.id)]);
 const error=verifiers.error??connections.error??roles.error;if(error)return fromPg(error);return json({userId:c.user.id,myRoles:(roles.data??[]).map(r=>r.role),verifiers:verifiers.data,connections:connections.data,keys:keys.error?[]:keys.data,
 limitation:"A separately authenticated provider must implement the reviewed durable terminal-operation contract. A missing receipt or an expired grant alone never proves final no effect. No live provider finality is asserted by local configuration."});}
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){if(!sameOrigin(req))return problem(403,"Cross-origin request refused");const c=await context((await params).slug);if("response"in c)return c.response;
 const limited=await protectRateLimit("admin",c.user.id);if(limited)return limited;const input=await boundedJson(req);if(input!==null&&!safeOperationalMetadata(input))return problem(422,"Use opaque references; reusable credentials do not belong in finality metadata.");const parsed=Body.safeParse(input);if(!parsed.success)return problem(422,"Invalid independent verifier operation");const b=parsed.data;
 const {data,error}=b.operation==='configure'?await c.db.rpc("configure_independent_outcome_verifier",{p_workspace:c.ws.id,p_connection:b.connectionId,p_key:b.keyId,p_name:b.name,p_contract:b.contract}):await c.db.rpc("review_independent_outcome_verifier",{p_workspace:c.ws.id,p_verifier:b.verifierId,p_approve:b.approve});
 if(error?.code==='42501'&&error.message==='a fresh multifactor check is required')return problem(403,error.message,{code:"MFA_REQUIRED"});return error?fromPg(error):json(data);}
