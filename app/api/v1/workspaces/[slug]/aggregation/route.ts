import {z} from "zod";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {supabaseServer} from "@/lib/supabase/server";
const Body=z.object({id:z.string().uuid().nullable().optional(),name:z.string().trim().min(1).max(120),action:z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/),resource:z.string().regex(/^[a-z0-9_-]+$/),destination:z.string().trim().max(300).nullable(),windowSeconds:z.number().int().min(60).max(86400),
 amountThreshold:z.number().finite().positive().nullable(),recordThreshold:z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),actionThreshold:z.number().int().positive().max(2147483647).nullable(),
 approverRoles:z.array(z.enum(["owner","security_admin","approver","analyst","integration_admin"])).min(1).max(8),enabled:z.boolean()}).strict().refine(b=>b.amountThreshold!==null||b.recordThreshold!==null||b.actionThreshold!==null,{message:"At least one explicit threshold is required"});
async function context(slug:string){const db=await supabaseServer();if(!db)return {response:problem(503,"Live workspaces are not configured")} as const;const {data:{user}}=await db.auth.getUser();if(!user)return {response:problem(401,"Sign in required")} as const;
 const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return {response:problem(404,"Workspace not found")} as const;return {db,ws,user} as const;}
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}){const c=await context((await params).slug);if("response" in c)return c.response;
 const [policies,reservations]=await Promise.all([c.db.from("transaction_aggregation_policies").select("*").eq("workspace_id",c.ws.id).order("updated_at",{ascending:false}),
  c.db.from("action_requests").select("id,ref,aggregation_principal,action,destination,amount,record_count,outcome,status,decided_at").eq("workspace_id",c.ws.id).not("aggregation_principal","is",null).order("decided_at",{ascending:false}).limit(100)]);
 const error=policies.error??reservations.error;if(error)return fromPg(error);return json({policies:policies.data,reservations:reservations.data,limit:100,scope:"Tenant + represented delegated principal + action + resource + actual destination; rolling policy window."});}
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){if(!sameOrigin(req))return problem(403,"Cross-origin request refused");const c=await context((await params).slug);if("response" in c)return c.response;
 const limited=await protectRateLimit("admin",c.user.id);if(limited)return limited;const body=Body.safeParse(await req.json().catch(()=>null));if(!body.success)return problem(422,"Invalid cumulative transaction policy",{issues:body.error.issues});const b=body.data;
 const {data,error}=await c.db.rpc("configure_transaction_aggregation",{p_workspace:c.ws.id,p_id:b.id??null,p:{name:b.name,action:b.action,resource:b.resource,destination:b.destination,window_seconds:b.windowSeconds,
  amount_threshold:b.amountThreshold,record_threshold:b.recordThreshold,action_threshold:b.actionThreshold,approver_roles:b.approverRoles,enabled:b.enabled}});
 if(error?.code==="42501"&&error.message==="a fresh multifactor check is required")return problem(403,error.message,{code:"MFA_REQUIRED"});return error?fromPg(error):json(data);}
