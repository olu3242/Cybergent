// Contract 3 control messages. This module is server-side and is generated for
// downstream connectors from this source, alongside the execution SDK.
import {createHash,createHmac,timingSafeEqual} from "node:crypto";

export type FencePrefix = "CG-FENCE/3" | "CG-FENCE-ACK/3";
export type FenceRequest = {
  contract:3; requestId:string; nonce:string; workspaceId:string; connectionId:string;
  agentId:string; epoch:string; incidentRef:string; action:"hold";
};
export type FenceAcknowledgement = {
  contract:3;requestId:string;nonce:string;connectionId:string;agentId:string;epoch:string;
  held:true;status:"fenced";observedAt:string;
  bindings:Array<{tenantId:string;actorId:string;epoch:string;held:true;invalidatedGrants:number}>;
};
export const FENCE_MAX_BYTES=65_536;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const epoch=(v:unknown):v is string=>typeof v==="string"&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const bounded=(v:unknown,max=200):v is string=>typeof v==="string"&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);

export function canonicalBody(value:unknown):string {
  const seen=new Set<object>();
  function encode(item:unknown,depth:number):string {
    if(depth>20)throw new Error("Invalid fencing body");
    if(item===null||typeof item==="string"||typeof item==="boolean")return JSON.stringify(item);
    if(typeof item==="number"&&Number.isFinite(item))return JSON.stringify(item);
    if(typeof item!=="object"||seen.has(item))throw new Error("Invalid fencing body");
    seen.add(item);
    let result:string;
    if(Array.isArray(item))result="["+item.map(v=>encode(v,depth+1)).join(",")+"]";
    else {
      const proto=Object.getPrototypeOf(item);
      if(proto!==Object.prototype&&proto!==null)throw new Error("Invalid fencing body");
      result="{"+Object.keys(item).sort().map(key=>JSON.stringify(key)+":"+encode((item as Record<string,unknown>)[key],depth+1)).join(",")+"}";
    }
    seen.delete(item);return result;
  }
  const result=encode(value,0);
  if(Buffer.byteLength(result)>FENCE_MAX_BYTES)throw new Error("Fencing body is too large");
  return result;
}
export function signFenceMessage(prefix:FencePrefix,keyId:string,secret:string,timestamp:string,body:unknown):string {
  if(!["CG-FENCE/3","CG-FENCE-ACK/3"].includes(prefix)||!/^[A-Za-z0-9._-]{1,64}$/.test(keyId)
    ||Buffer.byteLength(secret)<32||!/^\d{10}$/.test(timestamp))throw new Error("Invalid fencing signing configuration");
  const digest=createHash("sha256").update(canonicalBody(body)).digest("hex");
  return createHmac("sha256",secret).update(`${prefix}\n${keyId}\n${timestamp}\n${digest}`).digest("base64url");
}
export function verifyFenceMessage(prefix:FencePrefix,keyId:string,secret:string,timestamp:string,signature:string,body:unknown,nowMs=Date.now()):boolean {
  try {
    if(!/^[A-Za-z0-9_-]{43}$/.test(signature)||!Number.isFinite(nowMs)||Math.abs(Number(timestamp)*1000-nowMs)>30_000)return false;
    const expected=Buffer.from(signFenceMessage(prefix,keyId,secret,timestamp,body),"base64url"),actual=Buffer.from(signature,"base64url");
    return actual.length===expected.length&&timingSafeEqual(actual,expected);
  }catch{return false;}
}
export function fenceHeaders(prefix:FencePrefix,keyId:string,secret:string,body:unknown,nowMs=Date.now()):Record<string,string> {
  const timestamp=String(Math.floor(nowMs/1000));
  return {"content-type":"application/json","cg-fence-key-id":keyId,"cg-fence-timestamp":timestamp,
    "cg-fence-signature":signFenceMessage(prefix,keyId,secret,timestamp,body)};
}
export function isFenceRequest(value:unknown):value is FenceRequest {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const v=value as Record<string,unknown>;
  return v.contract===3&&uuid(v.requestId)&&uuid(v.nonce)&&uuid(v.workspaceId)&&uuid(v.connectionId)
    &&bounded(v.agentId)&&epoch(v.epoch)&&bounded(v.incidentRef,100)&&v.action==="hold"
    &&Object.keys(v).length===9;
}
export function isFenceAcknowledgement(value:unknown,request:FenceRequest,nowMs=Date.now()):value is FenceAcknowledgement {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const v=value as Record<string,unknown>;
  if(v.contract!==3||v.requestId!==request.requestId||v.nonce!==request.nonce||v.connectionId!==request.connectionId
    ||v.agentId!==request.agentId||v.epoch!==request.epoch||v.held!==true||v.status!=="fenced"
    ||typeof v.observedAt!=="string"||!Number.isFinite(Date.parse(v.observedAt))
    ||Math.abs(Date.parse(v.observedAt)-nowMs)>30_000||!Array.isArray(v.bindings)||v.bindings.length<1||v.bindings.length>100)return false;
  const seen=new Set<string>();
  return v.bindings.every(value=>{
    if(!value||typeof value!=="object"||Array.isArray(value))return false;
    const b=value as Record<string,unknown>,identity=JSON.stringify([b.tenantId,b.actorId]);
    if(!bounded(b.tenantId)||!bounded(b.actorId)||!epoch(b.epoch)||BigInt(b.epoch)<BigInt(request.epoch)||b.held!==true
      ||!Number.isSafeInteger(b.invalidatedGrants)||Number(b.invalidatedGrants)<0||seen.has(identity))return false;
    seen.add(identity);return true;
  });
}
