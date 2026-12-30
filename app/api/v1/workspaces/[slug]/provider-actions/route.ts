import {z} from "zod";
import {boundedJson} from "@/lib/security/metadata";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {supabaseServer} from "@/lib/supabase/server";
import {readProviderActions} from "@/lib/connectors/read-provider-actions";
const Change=z.discriminatedUnion("operation",[
 z.object({operation:z.literal("propose"),connectionId:z.string().uuid(),externalId:z.string().min(1).max(200),writeCredentialRef:z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/)}).strict(),
 z.object({operation:z.literal("review"),actionId:z.string().uuid(),slot:z.enum(["owner","security_admin"]),scopeHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
 z.object({operation:z.literal("reconcile"),actionId:z.string().uuid()}).strict(),
]);
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}){
 const db=await supabaseServer();if(!db)return problem(503,"Provider action service unavailable");
 const {data:{user}}=await db.auth.getUser();if(!user)return problem(401,"Sign in required");
 const {slug}=await params;const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return problem(404,"Workspace not found");
 const state=await readProviderActions(ws.id);if(!state.available)return problem(503,"Provider action evidence unavailable");
 return json({...state,sample:false,localContainment:"unchanged",scope:"Google user/client access-token grant readback only; no workload stop or local recovery authority"});
}
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){
 if(!sameOrigin(req))return problem(403,"Cross-origin request refused");
 const db=await supabaseServer();if(!db)return problem(503,"Provider action service unavailable");
 const {data:{user}}=await db.auth.getUser();if(!user)return problem(401,"Sign in required");
 const {slug}=await params;const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return problem(404,"Workspace not found");
 const limited=await protectRateLimit("admin",user.id);if(limited)return limited;
 const parsed=Change.safeParse(await boundedJson(req,8192));if(!parsed.success)return problem(422,"Invalid scoped provider action");const value=parsed.data;
 const result=value.operation==="propose"?await db.rpc("propose_provider_revocation",{p_workspace:ws.id,p_connection:value.connectionId,p_external:value.externalId,p_credential_ref:value.writeCredentialRef})
  :value.operation==="review"?await db.rpc("review_provider_revocation",{p_workspace:ws.id,p_action:value.actionId,p_slot:value.slot,p_hash:value.scopeHash})
  :await db.rpc("reconcile_provider_revocation",{p_workspace:ws.id,p_action:value.actionId});
 return result.error?fromPg(result.error):json(result.data);
}
