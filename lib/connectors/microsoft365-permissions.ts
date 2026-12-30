import {Microsoft365PermissionPolicy,type ProviderConfig,type ConnectorCredential} from "./contracts";

const guid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=(value:unknown):Record<string,unknown>=>{
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("invalid_response");
 return value as Record<string,unknown>;
};
const opaque=(value:unknown)=>typeof value==="string"&&/^[A-Za-z0-9_-]{1,200}$/.test(value);
export function validateMicrosoft365PermissionPolicy(config:ProviderConfig,credential:ConnectorCredential){
 if(!config.permissionInventory)return;
 const parsed=Microsoft365PermissionPolicy.safeParse(config.permissionInventory);
 if(config.provider!=="microsoft365"||!parsed.success||parsed.data.installationRevision!==config.installationRevision
  ||Date.parse(parsed.data.approvedUntil)<=Date.now())throw new Error("permission_drift");
 const required=["Application.Read.All","Organization.Read.All",...(parsed.data.includeDelegatedGrants?["Directory.Read.All"]:[])];
 if(required.some(scope=>!config.approvedScopes.includes(scope)||!credential.grantedScopes.includes(scope)))throw new Error("permission_drift");
}

/** GET-only candidate evidence. Permission names and role IDs cannot authorize an action. */
export async function collectMicrosoft365Permissions(
 policy:Microsoft365PermissionPolicy,observedPrincipalIds:readonly string[],request:(url:URL)=>Promise<unknown>,current:()=>boolean,
){
 const parsed=Microsoft365PermissionPolicy.safeParse(policy);
 if(!parsed.success||Date.parse(policy.approvedUntil)<=Date.now())throw new Error("permission_drift");
 if(policy.servicePrincipalIds.some(id=>!observedPrincipalIds.includes(id)))throw new Error("invalid_response");
 const inventory=new Map<string,string[]>();
 for(const principal of policy.servicePrincipalIds){
  const permissions=new Set<string>(),seen=new Set<string>();
  for(const endpoint of ["appRoleAssignments",...(policy.includeDelegatedGrants?["oauth2PermissionGrants"]:[])] as const){
   const path=`/v1.0/servicePrincipals/${principal}/${endpoint}`;
   const select=endpoint==="appRoleAssignments"?"id,principalId,principalType,resourceId,appRoleId":"id,clientId,resourceId,consentType,principalId,scope";
   let url:URL|null=new URL(`https://graph.microsoft.com${path}?$select=${select}&$top=100`);
   const rowIds=new Set<string>();
   for(let page=0;url&&page<2;page++){
    if(!current()||Date.parse(policy.approvedUntil)<=Date.now())throw new Error("permission_drift");
    const pageKey=url.href;if(seen.has(pageKey))throw new Error("invalid_response");seen.add(pageKey);
    const result=object(await request(url));
    if(!current()||Date.parse(policy.approvedUntil)<=Date.now())throw new Error("permission_drift");
    if(!Array.isArray(result.value)||result.value.length>100)throw new Error("invalid_response");
    for(const raw of result.value){
     const row=object(raw);if(!opaque(row.id)||rowIds.has(String(row.id))||typeof row.resourceId!=="string"||!guid.test(row.resourceId))throw new Error("invalid_response");rowIds.add(String(row.id));
     if(endpoint==="appRoleAssignments"){
      if(row.principalId!==principal||row.principalType!=="ServicePrincipal"||typeof row.appRoleId!=="string"||!guid.test(row.appRoleId))throw new Error("invalid_response");
      permissions.add(`application:${row.resourceId}:${row.appRoleId}`);
     }else{
      if(row.clientId!==principal||!["AllPrincipals","Principal"].includes(String(row.consentType))
       ||(row.consentType==="Principal"?(typeof row.principalId!=="string"||!guid.test(row.principalId)):row.principalId!==null)
       ||typeof row.scope!=="string"||row.scope.length>3850||!/^[A-Za-z0-9_. -]*$/.test(row.scope))throw new Error("invalid_response");
      for(const scope of row.scope.split(" ").filter(Boolean)){
       if(scope.length>100)throw new Error("invalid_response");
       permissions.add(`delegated:${row.resourceId}:${scope}`);
      }
     }
     if(permissions.size>100)throw new Error("invalid_response");
    }
    const next=result["@odata.nextLink"];
    if(next!==undefined){
     if(typeof next!=="string"||next.length>4000)throw new Error("invalid_response");
     const candidate=new URL(next);
     if(candidate.origin!=="https://graph.microsoft.com"||candidate.pathname!==path||candidate.username||candidate.password||candidate.hash)throw new Error("invalid_response");
     const keys=[...candidate.searchParams.keys()];
     if(keys.some(key=>!["$select","$top","$skiptoken","$skip"].includes(key))||new Set(keys).size!==keys.length
      ||(candidate.searchParams.has("$select")&&candidate.searchParams.get("$select")!==select)
      ||(candidate.searchParams.has("$top")&&!/^(?:[1-9]|[1-9][0-9]|100)$/.test(candidate.searchParams.get("$top")!)))throw new Error("invalid_response");
     // A third page is partial evidence; refuse rather than report empty/complete permissions.
     if(page===1)throw new Error("invalid_response");
     url=candidate;
    }else url=null;
   }
  }
  inventory.set(principal,[...permissions].sort());
 }
 return inventory;
}
