import {z} from "zod";
import {fromPg,json,problem,sameOrigin} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {supabaseServer} from "@/lib/supabase/server";
const Scope=z.array(z.string().trim().min(1).max(200)).max(50);
const Body=z.discriminatedUnion("operation",[
 z.object({operation:z.literal("registerSelf")}).strict(),
 z.object({operation:z.literal("policy"),id:z.string().uuid().nullable().optional(),action:z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/),resource:z.string().regex(/^[a-z0-9_-]+$/),destinationScope:z.enum(["local","exact","any"]),destination:z.string().max(300).nullable(),applicability:z.enum(["required","inapplicable"]),basis:z.string().trim().min(20).max(2000),accountableOwner:z.string().uuid(),purposes:Scope,dataScope:Scope,enabled:z.boolean()}).strict(),
 z.object({operation:z.literal("registerSubject"),subjectRef:z.string().trim().min(1).max(200),userId:z.string().uuid(),evidenceId:z.number().int().positive()}).strict(),
 z.object({operation:z.literal("decision"),policyId:z.string().uuid(),subjectRef:z.string().trim().min(1).max(200),destination:z.string().max(300).nullable(),purpose:z.string().trim().min(1).max(200),dataScope:Scope.min(1),decision:z.enum(["grant","decline"]),expiresAt:z.string().datetime(),idempotencyKey:z.string().min(8).max(200)}).strict(),
 z.object({operation:z.literal("withdraw"),consentId:z.string().uuid()}).strict(),
]);
async function context(slug:string){const db=await supabaseServer();if(!db)return {response:problem(503,"Live workspaces are not configured")} as const;
 const {data:{user}}=await db.auth.getUser();if(!user)return {response:problem(401,"Sign in required")} as const;
 const {data:ws}=await db.from("workspaces").select("id").eq("slug",slug).maybeSingle();if(!ws)return {response:problem(404,"Workspace not found")} as const;return {db,ws,user} as const;}
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}){const c=await context((await params).slug);if("response" in c)return c.response;
 const [policies,subjects,records,roles,members,evidence]=await Promise.all([
  c.db.from("consent_applicability_policies").select("*").eq("workspace_id",c.ws.id).order("reviewed_at",{ascending:false}),
  c.db.from("consent_subjects").select("*").eq("workspace_id",c.ws.id),
  c.db.from("scoped_consent_records").select("*").eq("workspace_id",c.ws.id).order("decided_at",{ascending:false}).limit(100),
  c.db.from("memberships").select("role").eq("workspace_id",c.ws.id).eq("user_id",c.user.id),
  c.db.rpc("member_security",{p_workspace:c.ws.id}),
  c.db.from("evidence").select("id,subject").eq("workspace_id",c.ws.id).eq("assurance","verified").order("id",{ascending:false}).limit(50),
 ]);
 const error=policies.error??subjects.error??records.error??roles.error??evidence.error;if(error)return fromPg(error);
 return json({userId:c.user.id,myRoles:(roles.data??[]).map(r=>r.role),policies:policies.data,subjects:subjects.data,records:records.data,members:members.error?[]:members.data,identityEvidence:evidence.data,
 limitation:"Applicability and identity/representative mappings require reviewed human evidence. The software does not determine a legal basis or the truth of unsupported claims."});}
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){if(!sameOrigin(req))return problem(403,"Cross-origin request refused");const c=await context((await params).slug);if("response" in c)return c.response;
 const limited=await protectRateLimit("admin",c.user.id);if(limited)return limited;const parsed=Body.safeParse(await req.json().catch(()=>null));if(!parsed.success)return problem(422,"Invalid scoped consent operation");const b=parsed.data;let fn:string,args:Record<string,unknown>;
 switch(b.operation){case "policy":fn="configure_consent_applicability";args={p_workspace:c.ws.id,p_id:b.id??null,p:{action:b.action,resource:b.resource,destination_scope:b.destinationScope,destination:b.destination,applicability:b.applicability,basis:b.basis,accountable_owner:b.accountableOwner,purposes:b.purposes,data_scope:b.dataScope,enabled:b.enabled}};break;
 case "registerSelf":fn="register_self_consent_subject";args={p_workspace:c.ws.id};break;
 case "registerSubject":fn="register_consent_subject";args={p_workspace:c.ws.id,p_subject:b.subjectRef,p_user:b.userId,p_evidence:b.evidenceId};break;
 case "decision":fn="record_scoped_consent";args={p_workspace:c.ws.id,p_policy:b.policyId,p_subject:b.subjectRef,p_destination:b.destination,p_purpose:b.purpose,p_scope:b.dataScope,p_decision:b.decision,p_expires:b.expiresAt,p_idempotency:b.idempotencyKey};break;
 case "withdraw":fn="withdraw_scoped_consent";args={p_workspace:c.ws.id,p_consent:b.consentId};break;}
 const {data,error}=await c.db.rpc(fn,args);if(error?.code==="42501"&&error.message==="a fresh multifactor check is required")return problem(403,error.message,{code:"MFA_REQUIRED"});return error?fromPg(error):json(data);}
