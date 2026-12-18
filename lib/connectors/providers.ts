import {discardResponseBody} from "@/lib/security/transport-deadline";
import {safeOperationalMetadata} from "@/lib/security/metadata";
import {Candidate,ProviderSnapshot,connectorManifest,type ProviderConfig,type CredentialResolver,type ProviderTransport} from "./contracts";
import {providerSession} from "./bounded-provider";
import {collectMicrosoft365Permissions,validateMicrosoft365PermissionPolicy} from "./microsoft365-permissions";

const MAX_ITEMS=500,MAX_PAGES=5;
const object=(value:unknown):Record<string,unknown>=>{
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("invalid_response");
 return value as Record<string,unknown>;
};

/** No token storage, redirects, arbitrary hosts, provider writes or implied business enforcement. */
export async function collectProviderSnapshot(config:ProviderConfig,resolve:CredentialResolver,transport:ProviderTransport=fetch):Promise<ProviderSnapshot>{
 // Resolver/transport awaits must not change the reviewed binding or scopes.
 config=structuredClone(config);
 const session=providerSession(transport);
 const base:Omit<ProviderSnapshot,'status'>={observedAt:new Date().toISOString(),provider:config.provider,providerTenant:config.expectedTenant,grantedScopes:[],candidates:[],complete:false,mode:"monitor_only",providerRevocation:"unverified"};
 const fail=(status:ProviderSnapshot["status"]):ProviderSnapshot=>{const failure={...base,candidates:[],complete:false,status};delete failure.permissionInventory;return failure;};
 let candidateBytes=0;const identifiers=new Set<string>();
 const append=(value:unknown)=>{const parsed=Candidate.safeParse(value);if(!parsed.success||identifiers.has(parsed.data.externalId))throw new Error("invalid_response");const size=Buffer.byteLength(JSON.stringify(parsed.data));if(base.candidates.length===MAX_ITEMS||candidateBytes+size>100000)return false;candidateBytes+=size;identifiers.add(parsed.data.externalId);base.candidates.push(parsed.data);return true;};
 try{
  const manifest=connectorManifest(config.provider);
  if(manifest.auth!=="oauth_bearer")return fail("credential_unavailable");
  // The credential store is part of the same bounded read operation. A stuck
  // vault must not hold the worker forever or dispatch GETs after its deadline.
  const resolved=await session.credential(resolve,{workspaceId:config.workspaceId,connectionId:config.connectionId,credentialRef:config.credentialRef});
  const credential=resolved?structuredClone(resolved):null;
  if(!credential||typeof credential.accessToken!=="string"||!credential.accessToken||credential.accessToken.length>16000||/[\r\n]/.test(credential.accessToken))return fail("credential_unavailable");
  if(!Number.isFinite(Date.parse(credential.expiresAt))||Date.parse(credential.expiresAt)<=Date.now())return fail("credential_expired");
  if(!Array.isArray(credential.grantedScopes)||credential.grantedScopes.length>100||credential.grantedScopes.some(scope=>typeof scope!=="string"||scope.length<1||scope.length>200||/\p{Cc}/u.test(scope)))return fail("permission_drift");
  const scopes=[...new Set(credential.grantedScopes)].sort();
  if(!manifest.requiredScopes.every(scope=>scopes.includes(scope))||!scopes.every(scope=>config.approvedScopes.includes(scope)))return fail("permission_drift");
  base.grantedScopes=scopes;
  validateMicrosoft365PermissionPolicy(config,credential);
  const current=()=>{if(Date.parse(credential.expiresAt)<=Date.now())throw new Error("credential_expired");validateMicrosoft365PermissionPolicy(config,credential);};
  const finish=():ProviderSnapshot=>{current();const parsed=ProviderSnapshot.safeParse({...base,status:"observed"});return parsed.success&&safeOperationalMetadata(parsed.data)&&Buffer.byteLength(JSON.stringify(parsed.data))<=131072?parsed.data:fail("invalid_response");};
  const request=async(url:URL)=>{
   current();const response=await session.request(url,credential.accessToken);
   try{current();const body=await session.json(response);current();return body;}
   catch(error){discardResponseBody(response);throw error;}
  };
  if(config.provider==="microsoft365"){
   const tenant=object(await request(new URL("https://graph.microsoft.com/v1.0/organization?$select=id")));
   const organizations=tenant.value;if(!Array.isArray(organizations)||organizations.length!==1||object(organizations[0]).id!==config.expectedTenant)return fail("tenant_mismatch");
   let url:URL|null=new URL("https://graph.microsoft.com/v1.0/servicePrincipals?$select=id,displayName,accountEnabled,servicePrincipalType&$top=100");
   for(let page=0;url&&page<MAX_PAGES;page++){
    const result=object(await request(url));if(!Array.isArray(result.value)||result.value.length>100)throw new Error("invalid_response");
    for(const raw of result.value){const row=object(raw);if(!append({externalId:String(row.id??""),name:String(row.displayName??""),kind:"workload_candidate",declaredPermissions:[],enabled:typeof row.accountEnabled==="boolean"?row.accountEnabled:null}))return config.permissionInventory?fail('invalid_response'):finish();}
    const next=result["@odata.nextLink"];
    if(next){const parsed=new URL(String(next));if(parsed.origin!=="https://graph.microsoft.com"||parsed.pathname!=="/v1.0/servicePrincipals"||parsed.username||parsed.password||parsed.hash||parsed.href.length>4000)throw new Error("invalid_response");url=parsed;}
    else{url=null;base.complete=true;}
   }
   if(config.permissionInventory){
    const policy=config.permissionInventory;
    const permissions=await collectMicrosoft365Permissions(policy,base.candidates.map(candidate=>candidate.externalId),request,()=>Date.parse(credential.expiresAt)>Date.now()&&Date.parse(policy.approvedUntil)>Date.now());
    for(const candidate of base.candidates){const observed=permissions.get(candidate.externalId);if(observed)candidate.declaredPermissions=observed;}
    base.permissionInventory={coverage:'complete_for_approved_targets',servicePrincipalIds:[...policy.servicePrincipalIds],includeDelegatedGrants:policy.includeDelegatedGrants,installationRevision:policy.installationRevision};
   }
  }else if(config.provider==="google_workspace"){
   if(!config.approvedUserIds.length||config.approvedUserIds.length>25||config.approvedUserIds.some(id=>!/^[A-Za-z0-9_-]{1,100}$/.test(id)))return fail("invalid_response");
   const tenant=object(await request(new URL("https://admin.googleapis.com/admin/directory/v1/customers/my_customer")));
   if(tenant.id!==config.expectedTenant)return fail("tenant_mismatch");
   for(const user of config.approvedUserIds){
    const result=object(await request(new URL(`https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(user)}/tokens`)));
    if(result.items!==undefined&&!Array.isArray(result.items))throw new Error("invalid_response");
    for(const raw of (result.items??[]) as unknown[]){
     const row=object(raw);if(row.userKey!==user||!Array.isArray(row.scopes)||row.scopes.some(scope=>typeof scope!=="string"))throw new Error("invalid_response");
     if(!append({externalId:`${user}:${String(row.clientId??"")}`,name:String(row.displayText??""),kind:"application_grant",declaredPermissions:row.scopes as string[],enabled:null}))return finish();
    }
   }
   base.complete=true;
  }else if(config.provider==="quickbooks"){
   if(!/^[0-9]{1,30}$/.test(config.expectedTenant))return fail("invalid_response");
   const result=object(await request(new URL(`https://sandbox-quickbooks.api.intuit.com/v3/company/${config.expectedTenant}/companyinfo/${config.expectedTenant}`)));
   // Authorization is scoped by the provider's realm resource. CompanyInfo.Id is
   // not the realm ID; do not falsely compare it or persist tax/contact records.
   const info=object(result.CompanyInfo);if(typeof info.Id!=="string"||!info.Id)return fail("invalid_response");base.complete=true;
  }else if(config.provider==="salesforce"){
   const result=object(await request(new URL("https://test.salesforce.com/services/oauth2/userinfo")));
   if(result.organization_id!==config.expectedTenant)return fail("tenant_mismatch");
   if(typeof result.user_id!=="string"||!result.user_id)return fail("invalid_response");base.complete=true;
  }
  return finish();
 }catch(error){return fail(error instanceof Error&&error.message==="invalid_response"?"invalid_response":error instanceof Error&&error.message==='permission_drift'?'permission_drift':error instanceof Error&&error.message==='credential_expired'?'credential_expired':"provider_unavailable");}
}
