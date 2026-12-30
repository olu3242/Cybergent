import {createHash} from "node:crypto";
import {z} from "zod";
import {atomicStepResult,defineWorkflow,type StepHandler} from "@/lib/workflows/runtime";
import {safeOperationalMetadata} from "@/lib/security/metadata";
import {providerSession} from "./bounded-provider";
import {unavailableCredentialResolver,type CredentialResolver,type ProviderTransport} from "./contracts";

const CUSTOMER="https://www.googleapis.com/auth/admin.directory.customer.readonly",USER="https://www.googleapis.com/auth/admin.directory.user.readonly",SECURITY="https://www.googleapis.com/auth/admin.directory.user.security";
const atom=z.string().min(1).max(200).refine(v=>!/\p{Cc}/u.test(v));
const Timestamp=z.string().datetime({offset:true}).refine(value=>Number.isFinite(Date.parse(value)));
const DispatchReply=z.discriminatedUnion('dispatch',[
 z.object({dispatch:z.literal(true),permit:z.string().uuid(),validUntil:Timestamp}).strict(),
 z.object({dispatch:z.literal(false)}).strict(),
]);
export const ProviderRevocationContext=z.object({workspaceId:z.string().uuid(),connectionId:z.string().uuid(),provider:z.literal("google_workspace"),installationRevision:z.number().int().positive().safe(),
 manifestDigest:z.string().regex(/^[a-f0-9]{64}$/),expectedTenant:atom,externalId:atom,userKey:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),clientId:z.string().regex(/^[A-Za-z0-9_.-]{1,160}$/),
 writeCredentialRef:z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/),approvedWriteScopes:z.array(atom).max(100),targetScopes:z.array(atom).max(100),
 actionId:z.string().uuid(),scopeHash:z.string().regex(/^[a-f0-9]{64}$/),mode:z.enum(["write_once","inspect_only"]),authorityUntil:Timestamp,localContainment:z.literal("unchanged")}).strict();
export type ProviderRevocationContext=z.infer<typeof ProviderRevocationContext>;
type ProviderStatus="absence_observed"|"pending_readback"|"unavailable"|"scope_changed"|"credential_unavailable";
const object=(raw:unknown):Record<string,unknown>=>{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("invalid_response");return raw as Record<string,unknown>;};
const sorted=(values:string[])=>[...new Set(values)].sort();
const same=(a:string[],b:string[])=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));

/** Google deletes access tokens for one approved user/application pair. This does
 * not rotate passwords/refresh secrets, stop workloads or release local holds.
 * A missing GET alone is insufficient: authenticated tenant and token-list
 * readbacks must also agree. Live transport remains separately unverified. */
export async function observeGoogleRevocation(context:ProviderRevocationContext,resolve:CredentialResolver,transport:ProviderTransport,
 beforeWrite:()=>Promise<{dispatch:boolean;validUntil?:string}>,assurance:"controlled_fixture"|"provider_transport"="provider_transport"){
 const session=providerSession(transport);let writeRequested=false,deleteStatus:number|null=null,tenantVerified=false;
 const result=(status:ProviderStatus,grantAbsent=false,readbackDigest:string|null=null)=>({protocol:1 as const,actionId:context.actionId,scopeHash:context.scopeHash,provider:"google_workspace" as const,
  status,mode:context.mode,writeRequested,deleteStatus,observedAt:new Date().toISOString(),tenantVerified,grantAbsent,readbackDigest,assurance});
 if(context.externalId!==context.userKey+":"+context.clientId||!Timestamp.safeParse(context.authorityUntil).success||Date.parse(context.authorityUntil)<=Date.now()||!same(context.approvedWriteScopes,[CUSTOMER,USER,SECURITY]))return result("scope_changed");
 try{
  const credential=await session.credential(resolve,{workspaceId:context.workspaceId,connectionId:context.connectionId,credentialRef:context.writeCredentialRef});
  if(!credential||typeof credential.accessToken!=="string"||!credential.accessToken||credential.accessToken.length>16000||/[\r\n]/.test(credential.accessToken)||!Timestamp.safeParse(credential.expiresAt).success||Date.parse(credential.expiresAt)<=Date.now())return result("credential_unavailable");
  if(!Array.isArray(credential.grantedScopes)||!same(credential.grantedScopes,context.approvedWriteScopes))return result("scope_changed");
  const credentialDeadline=Date.parse(credential.expiresAt),authorityDeadline=Date.parse(context.authorityUntil);
  const current=()=>{if(credentialDeadline<=Date.now())throw Error('credential_expired');if(authorityDeadline<=Date.now())throw Error('authority_expired');};
  const request=(url:URL,method:'GET'|'DELETE'='GET')=>{current();return session.request(url,credential.accessToken,method);};
  const tenant=object(await session.json(await request(new URL("https://admin.googleapis.com/admin/directory/v1/customers/my_customer"))));
  if(tenant.id!==context.expectedTenant)return result("scope_changed");
  const user=object(await session.json(await request(new URL(`https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(context.userKey)}?projection=basic&fields=id,customerId`))));
  if(user.id!==context.userKey||user.customerId!==context.expectedTenant)return result("scope_changed");tenantVerified=true;
  const target=new URL(`https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(context.userKey)}/tokens/${encodeURIComponent(context.clientId)}`);
  const inspect=async()=>{
   const response=await request(target);
   if(response.status===404){void response.body?.cancel().catch(()=>{});return null;}
   const grant=object(await session.json(response));
   if(grant.kind!=="admin#directory#token"||grant.clientId!==context.clientId||grant.userKey!==context.userKey||!Array.isArray(grant.scopes)||grant.scopes.length>100||grant.scopes.some(v=>typeof v!=="string"||!safeOperationalMetadata(v)))throw Error("invalid_response");
   return grant;
  };
  let grant=await inspect();
  if(grant&&context.mode==="write_once"){
   if(!same(grant.scopes as string[],context.targetScopes))return result("scope_changed");
   current();const permit=await session.run(()=>{current();return beforeWrite();});
   const validUntil=Timestamp.safeParse(permit.validUntil);
   if(permit.dispatch!==true||!validUntil.success||Date.parse(validUntil.data)<=Date.now()||Date.parse(validUntil.data)>authorityDeadline)return result("scope_changed");
   current();
   // Intent is committed before the write. A lost response never grants another
   // DELETE: subsequent workflow attempts and explicit reconciliation inspect.
   writeRequested=true;
   try{const response=await request(target,"DELETE");deleteStatus=response.status;void response.body?.cancel().catch(()=>{});}catch{/* Attempt may have reached Google; retain ambiguity and try readback only. */}
   grant=await inspect();
  }
  if(grant)return result("pending_readback");
  const list=object(await session.json(await request(new URL(`https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(context.userKey)}/tokens`))));
  if(list.kind!=="admin#directory#tokenList"||(list.items!==undefined&&!Array.isArray(list.items)))return result("unavailable");
  const items=(list.items??[]) as unknown[];if(items.length>500)return result("unavailable");
  for(const raw of items){const item=object(raw);if(item.kind!=="admin#directory#token"||item.userKey!==context.userKey||typeof item.clientId!=="string"||item.clientId.length>160)return result("unavailable");if(item.clientId===context.clientId)return result("pending_readback");}
  const digest=createHash("sha256").update(JSON.stringify({workspaceId:context.workspaceId,connectionId:context.connectionId,actionId:context.actionId,scopeHash:context.scopeHash,tenant:tenant.id,userKey:context.userKey,clientId:context.clientId,specificGet:404,listKind:list.kind,listedClientIds:items.map(v=>object(v).clientId).sort()})).digest("hex");
  return result("absence_observed",true,digest);
 }catch(error){return result(error instanceof Error&&error.message==='credential_expired'?'credential_unavailable':error instanceof Error&&error.message==='authority_expired'?'scope_changed':"unavailable");}
}

export function providerRevocationHandler(resolve:CredentialResolver=unavailableCredentialResolver,transport:ProviderTransport=fetch,assurance:"controlled_fixture"|"provider_transport"="provider_transport"):StepHandler{
 return async(db,ctx)=>{
  const response=await providerSession().run(()=>Promise.resolve(db.rpc("provider_revocation_context",{p_step:ctx.stepId,p_lease:ctx.lease})));if(response.error)throw Error("Provider action context unavailable");
  if(response.data&&typeof response.data==="object"&&("completed" in response.data||"fenced" in response.data))return atomicStepResult(response.data);
  const context=ProviderRevocationContext.safeParse(response.data);if(!context.success||context.data.workspaceId!==ctx.workspaceId)throw Error("Provider action binding unavailable");
  const result=await observeGoogleRevocation(context.data,resolve,transport,async()=>{
   const claimed=await db.rpc("begin_provider_revocation_dispatch",{p_step:ctx.stepId,p_lease:ctx.lease,p_hash:context.data.scopeHash});
   if(claimed.error)return{dispatch:false};const parsed=DispatchReply.safeParse(claimed.data);return parsed.success?parsed.data:{dispatch:false};
  },assurance);
  const saved=await providerSession().run(()=>Promise.resolve(db.rpc("complete_provider_revocation",{p_step:ctx.stepId,p_lease:ctx.lease,p_result:result})));if(saved.error)throw Error("Provider observation not committed; do not repeat writes");
  return atomicStepResult(saved.data);
 };
}
export const providerRevocation=defineWorkflow("provider_revocation",{revoke:providerRevocationHandler()});
