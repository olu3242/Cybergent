import {z} from "zod";
import {atomicStepResult,defineWorkflow,type StepHandler} from "@/lib/workflows/runtime";
import {ManifestId,Microsoft365PermissionPolicy,unavailableCredentialResolver,type CredentialResolver,type ProviderTransport} from "./contracts";
import {collectProviderSnapshot} from "./providers";

const Configuration=z.object({workspaceId:z.string().uuid(),connectionId:z.string().uuid(),provider:ManifestId,expectedTenant:z.string().min(3).max(120),credentialRef:z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/),approvedScopes:z.array(z.string()).max(100),approvedUserIds:z.array(z.string()).max(25),installationRevision:z.number().int().positive().safe().optional(),permissionInventory:Microsoft365PermissionPolicy.optional()}).strict();
/** The default resolver intentionally has no installed provider credentials. */
export function connectorSyncHandler(resolve:CredentialResolver=unavailableCredentialResolver,transport:ProviderTransport=fetch):StepHandler{
 return async(db,ctx)=>{
  const context=await db.rpc("connector_sync_context",{p_step:ctx.stepId,p_lease:ctx.lease});
  if(context.error)throw new Error("Connector context unavailable");
  if(context.data&&typeof context.data==="object"&&("fenced" in context.data||"completed" in context.data))return atomicStepResult(context.data);
  const config=Configuration.safeParse(context.data);if(!config.success||config.data.workspaceId!==ctx.workspaceId)throw new Error("Connector binding unavailable");
  const snapshot=await collectProviderSnapshot(config.data,resolve,transport);
  const recorded=await db.rpc("complete_connector_sync",{p_step:ctx.stepId,p_lease:ctx.lease,p_result:snapshot});
  if(recorded.error)throw new Error("Connector observation unavailable");
  return atomicStepResult(recorded.data);
 };
}
export const connectorLifecycle=defineWorkflow("connector_sync",{sync:connectorSyncHandler()});
