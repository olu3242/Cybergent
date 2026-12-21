// Additive control plane for conformance and reviewed recovery. Execution and
// containment remain contract3. These MAC domains never authorize a business action.
import {createHash,createHmac,timingSafeEqual} from "node:crypto";
import {canonicalBody,FENCE_MAX_BYTES} from "./fencing-protocol";
export const OPERATIONS_MAX_BYTES=FENCE_MAX_BYTES;
export type ControlPrefix="CG-CONFORMANCE/1"|"CG-CONFORMANCE-ACK/1"|"CG-RECOVERY/1"|"CG-RECOVERY-ACK/1";
export interface ConformanceRequest {
 protocol:1;kind:"conformance";requestId:string;nonce:string;workspaceId:string;connectionId:string;
 bindingId:string;manifestDigest:string;routesDigest:string;routes:string[];environment:"controlled_local"|"isolated_staging";
}
export interface ConformanceProof extends ConformanceRequest {
 verifierRef:string;observedAt:string;validUntil:string;checks:Record<string,boolean|string>;
}
export interface RecoveryRequest {
 protocol:1;kind:"recovery";action:"inspect"|"release";requestId:string;nonce:string;
 workspaceId:string;connectionId:string;agentId:string;proposalHash:string;
 expectedEpoch?:string;epoch?:string;fingerprint?:string;approvedUntil?:string;bindingsDigest?:string;
}
export interface RecoveryAcknowledgement {
 protocol:1;kind:"recovery";action:"inspect"|"release";requestId:string;nonce:string;
 workspaceId:string;connectionId:string;agentId:string;proposalHash:string;observedAt:string;
 bindings:Array<{tenantId:string;actorId:string;generation:string;epoch:string;held:boolean}>;
}
export const controlDigest=(body:unknown)=>createHash("sha256").update(canonicalBody(body)).digest("hex");
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const digest=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const label=(v:unknown,max=200):v is string=>typeof v==="string"&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
/** Length-prefixed UTF-8 identifiers, byte-sorted, shared with PostgreSQL C collation. */
export function recoveryBindingsDigest(bindings:readonly {tenantId:string;actorId:string;generation:string}[]){
 if(!bindings.length||bindings.length>100||bindings.some(b=>!label(b.tenantId)||!label(b.actorId)||!uuid(b.generation)))throw Error("Invalid recovery binding set");
 const rows=bindings.map(b=>({tenant:b.tenantId,actor:b.actorId,generation:b.generation})).sort((a,b)=>Buffer.compare(Buffer.from(a.tenant),Buffer.from(b.tenant))||Buffer.compare(Buffer.from(a.actor),Buffer.from(b.actor)));
 if(new Set(rows.map(row=>JSON.stringify([row.tenant,row.actor]))).size!==rows.length)throw Error("Duplicate recovery binding");
 return createHash("sha256").update("CG-RECOVERY-BINDINGS/1\n"+rows.map(row=>`${Buffer.byteLength(row.tenant)}:${row.tenant}${Buffer.byteLength(row.actor)}:${row.actor}${Buffer.byteLength(row.generation)}:${row.generation}\n`).join("")).digest("hex");
}
export const controlEpoch=(v:unknown):v is string=>typeof v==="string"&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const fresh=(v:unknown,now:number,age=30_000)=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&Math.abs(Date.parse(v)-now)<=age;
export function controlSignature(prefix:ControlPrefix,keyId:string,secret:string,timestamp:string,body:unknown){
 if(!["CG-CONFORMANCE/1","CG-CONFORMANCE-ACK/1","CG-RECOVERY/1","CG-RECOVERY-ACK/1"].includes(prefix)
  ||!/^[-A-Za-z0-9._]{1,64}$/.test(keyId)||Buffer.byteLength(secret)<32||Buffer.byteLength(secret)>512||!/^\d{10}$/.test(timestamp))throw new Error("Invalid control signing configuration");
 return createHmac("sha256",secret).update(`${prefix}\n${keyId}\n${timestamp}\n${controlDigest(body)}`).digest("base64url");
}
export function verifyControl(prefix:ControlPrefix,keyId:string,secret:string,timestamp:string,signature:string,body:unknown,now=Date.now()){
 try{if(!Number.isFinite(now)||Math.abs(Number(timestamp)*1000-now)>30_000||!/^[A-Za-z0-9_-]{43}$/.test(signature))return false;
  return timingSafeEqual(Buffer.from(signature,"base64url"),Buffer.from(controlSignature(prefix,keyId,secret,timestamp,body),"base64url"));
 }catch{return false;}
}
export function controlHeaders(prefix:ControlPrefix,keyId:string,secret:string,body:unknown,now=Date.now()){
 const timestamp=String(Math.floor(now/1000));return {"content-type":"application/json","cg-control-key-id":keyId,"cg-control-timestamp":timestamp,"cg-control-signature":controlSignature(prefix,keyId,secret,timestamp,body)};
}
export function isConformanceRequest(v:unknown):v is ConformanceRequest {
 if(!v||typeof v!=="object"||Array.isArray(v))return false;const r=v as Record<string,unknown>;
 return r.protocol===1&&r.kind==="conformance"&&uuid(r.requestId)&&uuid(r.nonce)&&uuid(r.workspaceId)&&uuid(r.connectionId)
  &&digest(r.bindingId)&&digest(r.manifestDigest)&&digest(r.routesDigest)&&["controlled_local","isolated_staging"].includes(String(r.environment))
  &&Array.isArray(r.routes)&&r.routes.length>0&&r.routes.length<=64&&r.routes.every(v=>label(v,150))&&new Set(r.routes).size===r.routes.length&&Object.keys(r).length===11;
}
export function isConformanceProof(v:unknown,r:ConformanceRequest,verifierRef:string,now=Date.now()):v is ConformanceProof {
 if(!v||typeof v!=="object"||Array.isArray(v))return false;const p=v as Record<string,unknown>;
 const base=Object.fromEntries(Object.keys(r).map(key=>[key,p[key]]));
 if(!isConformanceRequest(base)||canonicalBody(base)!==canonicalBody(r)||p.verifierRef!==verifierRef||!fresh(p.observedAt,now)
  ||typeof p.validUntil!=="string"||!Number.isFinite(Date.parse(p.validUntil))||Date.parse(p.validUntil)<=now
  ||Date.parse(p.validUntil)>Date.parse(String(p.observedAt))+3_600_000||!p.checks||typeof p.checks!=="object"||Array.isArray(p.checks)||Object.keys(p).length!==15)return false;
 const checks=p.checks as Record<string,unknown>;
 return ["authorized_once","unauthorized_no_effect","replay_once","cross_tenant_denied","mandatory_route_gate","fencing_ack","restore_stale_denied"].every(key=>checks[key]===true)
  &&digest(checks.receipt_digest)&&digest(checks.business_state_digest)&&Object.keys(checks).length===9;
}
export function isRecoveryRequest(v:unknown):v is RecoveryRequest {
 if(!v||typeof v!=="object"||Array.isArray(v))return false;const r=v as Record<string,unknown>;
 if(r.protocol!==1||r.kind!=="recovery"||!["inspect","release"].includes(String(r.action))||!uuid(r.requestId)||!uuid(r.nonce)
  ||!uuid(r.workspaceId)||!uuid(r.connectionId)||!label(r.agentId)||!digest(r.proposalHash))return false;
 if(r.action==="inspect")return Object.keys(r).length===9;
 return Object.keys(r).length===14&&digest(r.bindingsDigest)&&controlEpoch(r.expectedEpoch)&&controlEpoch(r.epoch)&&BigInt(r.epoch)>BigInt(r.expectedEpoch)
  &&label(r.fingerprint,200)&&typeof r.approvedUntil==="string"&&Number.isFinite(Date.parse(r.approvedUntil));
}
export function isRecoveryAcknowledgement(v:unknown,r:RecoveryRequest,now=Date.now()):v is RecoveryAcknowledgement {
 if(!v||typeof v!=="object"||Array.isArray(v))return false;const a=v as Record<string,unknown>;
 if(a.protocol!==1||a.kind!=="recovery"||a.action!==r.action||a.requestId!==r.requestId||a.nonce!==r.nonce||a.workspaceId!==r.workspaceId
  ||a.connectionId!==r.connectionId||a.agentId!==r.agentId||a.proposalHash!==r.proposalHash||!fresh(a.observedAt,now)||!Array.isArray(a.bindings)||!a.bindings.length||a.bindings.length>100||Object.keys(a).length!==11)return false;
 const seen=new Set<string>();
 const valid=a.bindings.every(value=>{if(!value||typeof value!=="object"||Array.isArray(value))return false;const b=value as Record<string,unknown>,key=JSON.stringify([b.tenantId,b.actorId]);
  if(!label(b.tenantId)||!label(b.actorId)||!uuid(b.generation)||!controlEpoch(b.epoch)||typeof b.held!=="boolean"||seen.has(key)||Object.keys(b).length!==5)return false;
  seen.add(key);return r.action==="inspect"?b.held===true:b.held===false&&b.epoch===r.epoch;
 });
 if(!valid)return false;
 try{return r.action==="inspect"||recoveryBindingsDigest(a.bindings as Array<{tenantId:string;actorId:string;generation:string}>)===r.bindingsDigest;}catch{return false;}
}
