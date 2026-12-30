import {z} from "zod";
import {env} from "@/lib/env";
import {passportKeys,type PassportKeys} from "@/lib/identity/passport";
import {atomicStepResult,defineWorkflow,type StepHandler} from "@/lib/workflows/runtime";
import {signAudit} from "./package";

const Context=z.object({activation_id:z.string().uuid(),report_id:z.string().uuid(),workspace:z.object({id:z.string().uuid(),name:z.string()}),
 authorized_by:z.string().uuid(),proposal_hash:z.string().regex(/^[a-f0-9]{64}$/),authorized_until:z.string(),already_stored:z.boolean().optional()});
const RedactedSnapshot=z.object({type:z.literal("cybergents.accountability-audit"),version:z.literal(1),redacted:z.literal(true),generatedAt:z.string(),
 origin:z.object({kind:z.literal("onboarding_activation"),activation_id:z.string().uuid(),proposal_hash:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
 collectionWindow:z.object({startedAt:z.string(),completedAt:z.string(),transactionallyConsistent:z.literal(false)}),
 coverage:z.record(z.string(),z.object({exported:z.number().int().nonnegative(),total:z.number().int().nonnegative(),truncated:z.boolean()})),
 distributions:z.record(z.string(),z.record(z.string(),z.number().int().nonnegative())),controls:z.array(z.unknown()).max(200),limitations:z.array(z.string()).max(20)}).strict();
/** Only a leased, independently approved activation can request this redacted export.
 * Collection always applies the leased workspace filter; no caller-supplied scope or actor is accepted.
 */
export function onboardingAuditHandler(options?:{config:PassportKeys;issuer:string}):StepHandler{
 return async(db,ctx)=>{
  const response=await db.rpc("onboarding_audit_context",{p_step:ctx.stepId,p_lease:ctx.lease});
  if(response.error)throw new Error("Onboarding audit context unavailable");
  if(response.data&&typeof response.data==="object"&&("fenced" in response.data||"completed" in response.data))return atomicStepResult(response.data);
  const parsed=Context.safeParse(response.data);
  if(!parsed.success||parsed.data.workspace.id!==ctx.workspaceId||Date.parse(parsed.data.authorized_until)<=Date.now())throw new Error("Current scoped audit authorization required");
  const c=parsed.data;
  if(!c.already_stored){
   const config=options?.config??(env.CG_PASSPORT_SIGNING_KEYS?passportKeys(env.CG_PASSPORT_SIGNING_KEYS):null);
   if(!config)throw new Error("Audit signing unavailable");
   // The finite, leased SQL collector returns only the approved aggregate snapshot.
   // No service-wide SELECT grant or private tenant row export is needed.
   const collected=await db.rpc("collect_onboarding_audit",{p_step:ctx.stepId,p_lease:ctx.lease});
   const audit=RedactedSnapshot.safeParse(collected.data);
   if(collected.error||!audit.success||audit.data.origin.activation_id!==c.activation_id||audit.data.origin.proposal_hash!==c.proposal_hash)throw new Error("Scoped redacted audit collection unavailable");
   const signed=await signAudit({...audit.data,origin:{kind:"onboarding_activation",activation_id:c.activation_id,proposal_hash:c.proposal_hash}},
    {config,issuer:options?.issuer??env.NEXT_PUBLIC_SITE_URL,id:c.report_id,signedBy:c.authorized_by});
   const stored=await db.rpc("store_onboarding_audit_report",{p_step:ctx.stepId,p_lease:ctx.lease,
    p_payload:signed.payload,p_payload_hash:signed.payloadHash,p_signature:signed.signature,p_kid:signed.kid,p_expires_at:signed.expiresAt});
   if(stored.error)throw new Error("Onboarding audit storage unavailable");
  }
  const completed=await db.rpc("complete_onboarding_audit",{p_step:ctx.stepId,p_lease:ctx.lease,p_report:c.report_id});
  if(completed.error)throw new Error("Onboarding audit completion unavailable");
  return atomicStepResult(completed.data);
 };
}
export const onboardingAudit=defineWorkflow("onboarding_audit",{generate:onboardingAuditHandler()});
