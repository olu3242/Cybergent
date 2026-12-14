import {supabaseServer} from "@/lib/supabase/server";
import {fromPg,json,problem} from "@/lib/server/http";
export async function GET(req:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params,db=await supabaseServer();if(!db)return problem(503,"Live workspaces are not configured");
 const {data:{user}}=await db.auth.getUser();if(!user)return problem(401,"Sign in required");
 const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return problem(404,"Workspace not found");
 const query=new URL(req.url).searchParams;const cutoff=(key:string)=>{const value=query.get(key);if(!value)return null;const date=new Date(value);return Number.isFinite(date.getTime())?date.toISOString():false;};
 const occurred=cutoff("occurredBefore"),known=cutoff("knownBefore");if(occurred===false||known===false)return problem(422,"Enter valid occurrence and knowledge cutoff dates");
 const {data,error}=await db.rpc("activity_as_of",{p_workspace:ws.id,p_occurred_before:occurred,p_known_before:known,p_limit:100});
 return error?fromPg(error):json(data);
}
