import {canonicalBody,fenceHeaders,isFenceAcknowledgement,isFenceRequest,verifyFenceMessage,type FenceAcknowledgement,type FenceRequest,FENCE_MAX_BYTES} from "./fencing-protocol";
import { discardResponseBody, readTransportJson, withTransportDeadline } from "@/lib/security/transport-deadline";

type Connector={endpoint:string;keyId:string;secret:string};
type Transport=(input:RequestInfo|URL,init?:RequestInit)=>Promise<Response>;
// Only server configuration may choose a control target. No incident, agent or
// gateway payload supplies an endpoint or secret. HTTPS targets are operator
// approved; loopback HTTP exists solely for isolated development/integration.
function connector(raw:string|undefined,connectionId:string):Connector {
  try {
    if(!raw||Buffer.byteLength(raw)>100_000)throw new Error();
    const parsed=JSON.parse(raw);
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||!Object.hasOwn(parsed,connectionId))throw new Error();
    const entry=parsed[connectionId];
    if(!entry||typeof entry!=="object"||!/^[-A-Za-z0-9._]{1,64}$/.test(entry.keyId)||typeof entry.secret!=="string"
      ||Buffer.byteLength(entry.secret)<32||Buffer.byteLength(entry.secret)>512||typeof entry.endpoint!=="string")throw new Error();
    const endpoint=new URL(entry.endpoint);
    if(endpoint.username||endpoint.password||endpoint.hash||endpoint.search||endpoint.pathname!=="/api/ops/security/fence"
      ||(endpoint.protocol!=="https:"&&!(endpoint.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(endpoint.hostname))))throw new Error();
    return {endpoint:endpoint.href,keyId:entry.keyId,secret:entry.secret};
  }catch{throw new Error("Downstream fencing configuration unavailable");}
}
export function fencingConnectorConfigured(connectionId:string,raw=process.env.CG_FENCING_CONNECTORS):boolean {
  try{connector(raw,connectionId);return true;}catch{return false;}
}
export async function dispatchFence(request:FenceRequest,raw=process.env.CG_FENCING_CONNECTORS,transport:Transport=fetch):Promise<FenceAcknowledgement> {
  if(!isFenceRequest(request))throw new Error("Invalid durable fence request");
  const target=connector(raw,request.connectionId);
  try {
    return await withTransportDeadline(8_000, async signal => {
      const response=await transport(target.endpoint,{method:"POST",redirect:"error",headers:fenceHeaders("CG-FENCE/3",target.keyId,target.secret,request),body:canonicalBody(request),signal});
      try {
        if(!response.ok||response.headers.get("cg-fence-key-id")!==target.keyId)throw new Error();
        const body=await readTransportJson(response,signal,FENCE_MAX_BYTES);
        if(!verifyFenceMessage("CG-FENCE-ACK/3",target.keyId,target.secret,response.headers.get("cg-fence-timestamp")??"",
          response.headers.get("cg-fence-signature")??"",body)||!isFenceAcknowledgement(body,request))throw new Error();
        return body;
      } finally { discardResponseBody(response); }
    });
  }catch{throw new Error("Downstream containment acknowledgement unavailable");}
}
