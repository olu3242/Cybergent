import {canonicalBody} from "./fencing-protocol";
import {controlHeaders,isRecoveryAcknowledgement,isRecoveryRequest,verifyControl,OPERATIONS_MAX_BYTES,type RecoveryRequest,type RecoveryAcknowledgement} from "./operations-protocol";
type Transport=(input:RequestInfo|URL,init?:RequestInit)=>Promise<Response>;
export async function dispatchRecovery(request:RecoveryRequest,raw=process.env.CG_RECOVERY_CONNECTORS,transport:Transport=fetch):Promise<RecoveryAcknowledgement>{
 if(!isRecoveryRequest(request))throw new Error("Invalid durable recovery request");
 try{
  if(!raw||Buffer.byteLength(raw)>100000)throw Error();
  const config=JSON.parse(raw),target=config?.[request.workspaceId]?.[request.connectionId];
  if(!target||typeof target!=="object"||typeof target.endpoint!=="string"||typeof target.secret!=="string"||Buffer.byteLength(target.secret)<32||Buffer.byteLength(target.secret)>512||!/^[-A-Za-z0-9._]{1,64}$/.test(target.keyId))throw Error();
  const url=new URL(target.endpoint);
  if(url.username||url.password||url.hash||url.search||url.pathname!=="/api/ops/security/recovery"
   ||(url.protocol!=="https:"&&!(url.protocol==="http:"&&["127.0.0.1","localhost","[::1]"].includes(url.hostname))))throw Error();
  const response=await transport(url,{method:"POST",headers:controlHeaders("CG-RECOVERY/1",target.keyId,target.secret,request),body:canonicalBody(request),redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!response.ok||!response.body||response.headers.get("cg-control-key-id")!==target.keyId||!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type")??""))throw Error();
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>OPERATIONS_MAX_BYTES)throw Error();chunks.push(value);}}finally{await reader.cancel();}
  const ack=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if(!verifyControl("CG-RECOVERY-ACK/1",target.keyId,target.secret,response.headers.get("cg-control-timestamp")??"",response.headers.get("cg-control-signature")??"",ack)||!isRecoveryAcknowledgement(ack,request))throw Error();
  return ack;
 }catch{throw new Error("Authenticated downstream recovery acknowledgement unavailable");}
}
