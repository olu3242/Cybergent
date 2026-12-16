import {createHash} from "node:crypto";
import {z} from "zod";
import {CONNECTOR_MANIFESTS,type ConnectorId} from "./catalogue";

const atom=z.string().trim().min(1).max(200).refine(v=>!/\p{Cc}/u.test(v));
export const ManifestId=z.enum(CONNECTOR_MANIFESTS.map(m=>m.id) as [ConnectorId,...ConnectorId[]]);
const packed=(values:readonly string[])=>[...new Set(values)].sort().map(v=>`${Buffer.byteLength(v)}:${v}`).join("|");
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
export function connectorManifest(id:ConnectorId){
 const m=CONNECTOR_MANIFESTS.find(value=>value.id===id)!;
 return {...m,routesDigest:digest("CG-CONNECTOR-ROUTES/1\n"+packed(m.routes)),manifestDigest:digest(["CG-CONNECTOR-MANIFEST/1",m.id,String(m.version),m.auth,String(m.executionContract),packed(m.capabilities),packed(m.requiredScopes),packed(m.routes)].join("\n")),verification:"local_fixture_only" as const};
}
export const Candidate=z.object({externalId:atom,name:atom,kind:z.enum(["workload_candidate","application_grant"]),declaredPermissions:z.array(atom).max(100),enabled:z.boolean().nullable()}).strict();
export const Microsoft365PermissionPolicy=z.object({
 servicePrincipalIds:z.array(z.string().uuid()).min(1).max(5).refine(ids=>new Set(ids).size===ids.length),
 includeDelegatedGrants:z.boolean(),approvedUntil:z.string().datetime(),installationRevision:z.number().int().positive().safe(),
}).strict();
export type Microsoft365PermissionPolicy=z.infer<typeof Microsoft365PermissionPolicy>;
export const PermissionInventoryEvidence=z.object({
 coverage:z.literal("complete_for_approved_targets"),servicePrincipalIds:z.array(z.string().uuid()).min(1).max(5),
 includeDelegatedGrants:z.boolean(),installationRevision:z.number().int().positive().safe(),
}).strict();
export const ProviderSnapshot=z.object({
 status:z.enum(["observed","credential_unavailable","credential_expired","permission_drift","provider_unavailable","invalid_response","tenant_mismatch"]),
 observedAt:z.string().datetime(),provider:ManifestId,providerTenant:atom,
 grantedScopes:z.array(atom).max(100),candidates:z.array(Candidate).max(500),complete:z.boolean(),
 mode:z.literal("monitor_only"),providerRevocation:z.literal("unverified"),
 permissionInventory:PermissionInventoryEvidence.optional(),
}).strict();
export type ProviderSnapshot=z.infer<typeof ProviderSnapshot>;
export type ProviderConfig={workspaceId:string;connectionId:string;provider:ConnectorId;expectedTenant:string;credentialRef:string;approvedUserIds:string[];approvedScopes:string[];installationRevision?:number;permissionInventory?:Microsoft365PermissionPolicy};
export interface ConnectorCredential {accessToken:string;expiresAt:string;grantedScopes:string[]}
export type CredentialResolver=(binding:{workspaceId:string;connectionId:string;credentialRef:string})=>Promise<ConnectorCredential|null>;
export type ProviderTransport=(input:RequestInfo|URL,init?:RequestInit)=>Promise<Response>;
export const unavailableCredentialResolver:CredentialResolver=async()=>null;
/** Optional operator-supplied memory/vault seam. No ref-only/global fallback. */
export function scopedCredentialResolver(bindings:readonly ({workspaceId:string;connectionId:string;credentialRef:string;credential:ConnectorCredential})[]):CredentialResolver{
 const records=new Map<string,ConnectorCredential>();
 const key=(value:{workspaceId:string;connectionId:string;credentialRef:string})=>JSON.stringify([value.workspaceId,value.connectionId,value.credentialRef]);
 for(const binding of bindings){
  const id=key(binding);if(records.has(id))throw new Error("Duplicate scoped connector credential binding");
  records.set(id,{accessToken:binding.credential.accessToken,expiresAt:binding.credential.expiresAt,grantedScopes:[...binding.credential.grantedScopes]});
 }
 return async binding=>{const value=records.get(key(binding));return value?{...value,grantedScopes:[...value.grantedScopes]}:null;};
}
