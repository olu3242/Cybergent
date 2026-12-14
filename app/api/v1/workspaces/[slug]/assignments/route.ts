import {z} from "zod";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {supabaseServer} from "@/lib/supabase/server";
import {boundedJson,safeOperationalMetadata} from "@/lib/security/metadata";
const Items=z.array(z.string().trim().min(1).max(300)).max(100);
const Scope=z.object({objective:z.string().trim().min(5).max(2000),purpose:z.string().trim().min(3).max(300),accountable_owner:z.string().uuid(),actions:Items.min(1).max(50),resources:Items.min(1).max(50),destinations:Items.max(50),allow_local:z.boolean(),
 data_purposes:Items.max(50),data_scope:Items.max(50),data_subjects:Items,required_actions:Items.max(50),expires_at:z.string().datetime({offset:true}),parent_assignment_id:z.string().uuid().nullable(),parent_revision:z.number().int().positive().nullable(),
 allow_delegation:z.boolean(),max_depth:z.number().int().min(1).max(8),amount_limit:z.number().finite().nonnegative().nullable(),record_limit:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(),action_limit:z.number().int().min(1).max(1000000),deployment_id:z.string().uuid().optional()}).strict();
const Body=z.discriminatedUnion("operation",[
 z.object({operation:z.literal("deployment"),agentId:z.string().uuid(),version:z.string().trim().min(1).max(200),environment:z.enum(["test","development","staging","production"]),binding:z.string().min(1).max(1000)}).strict(),
 z.object({operation:z.literal("create"),agentId:z.string().uuid(),deploymentId:z.string().uuid(),scope:Scope}).strict(),
 z.object({operation:z.literal("revise"),assignmentId:z.string().uuid(),expectedRevision:z.number().int().positive(),scope:Scope}).strict(),
 z.object({operation:z.literal("authorize"),assignmentId:z.string().uuid(),revision:z.number().int().positive()}).strict(),
 z.object({operation:z.literal("run"),assignmentId:z.string().uuid(),revision:z.number().int().positive(),idempotencyKey:z.string().min(8).max(200)}).strict(),
 z.object({operation:z.literal("status"),assignmentId:z.string().uuid(),status:z.enum(["under_review","suspended","cancelled","completed","denied"]),reason:z.string().trim().min(5).max(1000)}).strict(),
 z.object({operation:z.literal("runStatus"),runId:z.string().uuid(),status:z.enum(["completed","cancelled","running"]),reason:z.string().trim().min(5).max(1000)}).strict(),
 z.object({operation:z.literal("revokeDeployment"),deploymentId:z.string().uuid(),reason:z.string().trim().min(5).max(1000)}).strict(),
]);
async function context(slug:string){const db=await supabaseServer();if(!db)return{response:problem(503,"Live workspaces are not configured")}as const;const {data:{user}}=await db.auth.getUser();if(!user)return{response:problem(401,"Sign in required")}as const;
 const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return{response:problem(404,"Workspace not found")}as const;return{db,ws,user}as const;}
export async function GET(req:Request,{params}:{params:Promise<{slug:string}>}){const c=await context((await params).slug);if("response"in c)return c.response;
 const stableId=new URL(req.url).searchParams.get("agent");if(!stableId||stableId.length>100)return problem(400,"Agent reference required");
 const {data:agent,error:agentError}=await c.db.from("agents").select("id,name,stable_id,origin,runtime_binding,external_identity_ref,status").eq("workspace_id",c.ws.id).eq("stable_id",stableId).maybeSingle();if(agentError)return fromPg(agentError);if(!agent)return problem(404,"Agent not found");
 const [deployments,assignments,parents,roles,members]=await Promise.all([
  c.db.from("governed_deployments").select("*").eq("workspace_id",c.ws.id).eq("agent_id",agent.id).order("reviewed_at",{ascending:false}),
  c.db.from("governance_assignments").select("*").eq("workspace_id",c.ws.id).eq("agent_id",agent.id).order("created_at",{ascending:false}).limit(100),
  c.db.from("governance_assignments").select("id,agent_id,current_revision,status").eq("workspace_id",c.ws.id).eq("status","authorized").limit(100),
  c.db.from("memberships").select("role").eq("workspace_id",c.ws.id).eq("user_id",c.user.id),c.db.rpc("member_security",{p_workspace:c.ws.id}),
 ]);const error=deployments.error??assignments.error??parents.error??roles.error??members.error;if(error)return fromPg(error);
 const ids=[...new Set([...(assignments.data??[]).map(a=>a.id),...(parents.data??[]).map(a=>a.id)])];
 const [revisions,runs,ledger]=ids.length?await Promise.all([
  c.db.from("assignment_revisions").select("*").eq("workspace_id",c.ws.id).in("assignment_id",ids).order("created_at",{ascending:false}).limit(1000),
  c.db.from("assignment_runs").select("*").eq("workspace_id",c.ws.id).in("assignment_id",ids).order("started_at",{ascending:false}).limit(100),
  c.db.from("assignment_budget_ledger").select("*").eq("workspace_id",c.ws.id).in("ancestor_assignment_id",ids).order("reserved_at",{ascending:false}).limit(1000),
 ]):[{data:[],error:null},{data:[],error:null},{data:[],error:null}]as const;const readError=revisions.error??runs.error??ledger.error;if(readError)return fromPg(readError);
 return json({agent,userId:c.user.id,myRoles:(roles.data??[]).map(r=>r.role),members:members.data,deployments:deployments.data,assignments:assignments.data,parents:parents.data,revisions:revisions.data,runs:runs.data,ledger:ledger.data,
 limits:{assignments:100,revisions:1000,runs:100,ledger:1000},limitation:"Run and source-reported execution status are separate from independently verified downstream effects. Unknown/in-flight budget remains reserved."});}
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){if(!sameOrigin(req))return problem(403,"Cross-origin request refused");const c=await context((await params).slug);if("response"in c)return c.response;
 const limited=await protectRateLimit("admin",c.user.id);if(limited)return limited;const input=await boundedJson(req);if(input!==null&&!safeOperationalMetadata(input))return problem(422,"Use bounded opaque references; reusable credentials do not belong in assignment metadata.");const parsed=Body.safeParse(input);if(!parsed.success)return problem(422,"Invalid governed assignment operation",{issues:parsed.error.issues});const b=parsed.data;let fn:string,args:Record<string,unknown>;
 switch(b.operation){case"deployment":fn="register_governed_deployment";args={p_workspace:c.ws.id,p_agent:b.agentId,p_version:b.version,p_environment:b.environment,p_binding:b.binding};break;
 case"create":fn="create_governance_assignment";args={p_workspace:c.ws.id,p_agent:b.agentId,p_deployment:b.deploymentId,p_scope:b.scope};break;
 case"revise":fn="revise_governance_assignment";args={p_workspace:c.ws.id,p_assignment:b.assignmentId,p_expected_revision:b.expectedRevision,p_scope:b.scope};break;
 case"authorize":fn="authorize_governance_assignment";args={p_workspace:c.ws.id,p_assignment:b.assignmentId,p_revision:b.revision};break;
 case"run":fn="start_assignment_run";args={p_workspace:c.ws.id,p_assignment:b.assignmentId,p_revision:b.revision,p_idempotency:b.idempotencyKey};break;
 case"status":fn="set_assignment_status";args={p_workspace:c.ws.id,p_assignment:b.assignmentId,p_status:b.status,p_reason:b.reason};break;
 case"runStatus":fn="set_assignment_run_status";args={p_workspace:c.ws.id,p_run:b.runId,p_status:b.status,p_reason:b.reason};break;
 case"revokeDeployment":fn="revoke_governed_deployment";args={p_workspace:c.ws.id,p_deployment:b.deploymentId,p_reason:b.reason};break;}
 const {data,error}=await c.db.rpc(fn,args);if(error?.code==="42501"&&error.message==="a fresh multifactor check is required")return problem(403,error.message,{code:"MFA_REQUIRED"});return error?fromPg(error):json(data);}
