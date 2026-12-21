import {z} from "zod";
import {CONNECTOR_MANIFESTS} from "@/lib/connectors/catalogue";
import {ManifestId,connectorManifest} from "@/lib/connectors/contracts";
import {boundedJson} from "@/lib/security/metadata";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {supabaseServer} from "@/lib/supabase/server";

export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}){
 const db=await supabaseServer();if(!db)return problem(503,"Connector service unavailable");
 const {data:{user}}=await db.auth.getUser();if(!user)return problem(401,"Sign in required");
 const {slug}=await params;const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return problem(404,"Workspace not found");
 const {data,error}=await db.rpc("connector_lifecycle_state",{p_workspace:ws.id});
 return error?fromPg(error):json({catalogue:CONNECTOR_MANIFESTS.map(m=>connectorManifest(m.id)),state:data,sample:false});
}
const Config=z.object({operation:z.literal("configure"),connectionId:z.string().uuid(),manifestId:ManifestId,credentialRef:z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/),expectedTenant:z.string().regex(/^[A-Za-z0-9_-]{3,120}$/),approvedScopes:z.array(z.string().min(1).max(200)).min(1).max(100),approvedUserIds:z.array(z.string().regex(/^[A-Za-z0-9_-]{1,100}$/)).max(25).default([]),enabledUntil:z.string().datetime(),pollSeconds:z.number().int().min(60).max(86400)}).strict();
const PermissionConfig=z.object({operation:z.literal("microsoft_permissions"),connectionId:z.string().uuid(),revision:z.number().int().positive().safe(),servicePrincipalIds:z.array(z.string().uuid()).max(5).refine(ids=>new Set(ids).size===ids.length),includeDelegatedGrants:z.boolean(),enabledUntil:z.string().datetime()}).strict();
const Change=z.discriminatedUnion("operation",[Config,PermissionConfig,z.object({operation:z.literal("sync"),connectionId:z.string().uuid()}).strict(),z.object({operation:z.literal("pause"),connectionId:z.string().uuid()}).strict(),z.object({operation:z.literal("link"),connectionId:z.string().uuid(),externalId:z.string().min(1).max(200),agentId:z.string().uuid()}).strict(),z.object({operation:z.literal("conformance"),connectionId:z.string().uuid(),environment:z.enum(["controlled_local","isolated_staging"])}).strict()]);
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){
 if(!sameOrigin(req))return problem(403,"Cross-origin request refused");
 const db=await supabaseServer();if(!db)return problem(503,"Connector service unavailable");
 const {data:{user}}=await db.auth.getUser();if(!user)return problem(401,"Sign in required");
 const {slug}=await params;const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return problem(404,"Workspace not found");
 const limited=await protectRateLimit("admin",user.id);if(limited)return limited;
 const parsed=Change.safeParse(await boundedJson(req,32768));if(!parsed.success)return problem(422,"Invalid scoped connector change");
 const value=parsed.data,base={p_workspace:ws.id,p_connection:value.connectionId};
 const result=value.operation==="configure"?await db.rpc("configure_connector_installation",{...base,p_manifest_id:value.manifestId,p_credential_ref:value.credentialRef,p_expected_tenant:value.expectedTenant,p_scopes:value.approvedScopes,p_enabled_until:value.enabledUntil,p_poll_seconds:value.pollSeconds,p_user_ids:value.approvedUserIds})
 :value.operation==="microsoft_permissions"?await db.rpc("configure_microsoft365_permission_inventory",{...base,p_revision:value.revision,p_principals:value.servicePrincipalIds,p_delegated:value.includeDelegatedGrants,p_until:value.enabledUntil})
 :value.operation==="link"?await db.rpc("link_connector_candidate",{...base,p_external_id:value.externalId,p_agent:value.agentId})
 :value.operation==="conformance"?await db.rpc("request_connector_conformance",{...base,p_environment:value.environment})
 :await db.rpc(value.operation==="pause"?"pause_connector_installation":"request_connector_sync",base);
 return result.error?fromPg(result.error):json(result.data);
}
