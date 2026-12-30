import {controlDigest,controlHeaders,isConformanceProof,isConformanceRequest,OPERATIONS_MAX_BYTES,verifyControl,type ConformanceProof,type ConformanceRequest} from "@/lib/integrations/operations-protocol";
import {safeOperationalMetadata} from "@/lib/security/metadata";
import {atomicStepResult,defineWorkflow,type StepHandler} from "@/lib/workflows/runtime";
import type {ProviderTransport} from "./contracts";
import {withTransportDeadline,readTransportJson,discardResponseBody} from "@/lib/security/transport-deadline";

export interface ConformanceEndpoint{url:string;keyId:string;secret:string;verifierRef:string;environment:ConformanceRequest["environment"]}
export type ConformanceResolver=(binding:{workspaceId:string;connectionId:string})=>Promise<ConformanceEndpoint|null>;
/** Operator-owned secret environment; never populated from client input or DB. */
export const configuredConformanceResolver:ConformanceResolver=async binding=>{
 try{
  const raw=process.env.CG_CONFORMANCE_CONNECTORS;if(!raw||Buffer.byteLength(raw)>100000)return null;
  const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||!Object.hasOwn(parsed,binding.workspaceId))return null;
  const workspace=parsed[binding.workspaceId];if(!workspace||typeof workspace!=="object"||Array.isArray(workspace)||!Object.hasOwn(workspace,binding.connectionId))return null;
  const value=workspace[binding.connectionId];
  if(!value||typeof value!=="object"||typeof value.endpoint!=="string"||typeof value.keyId!=="string"||typeof value.secret!=="string"||typeof value.verifierRef!=="string"||!["controlled_local","isolated_staging"].includes(value.environment))return null;
  return{url:value.endpoint,keyId:value.keyId,secret:value.secret,verifierRef:value.verifierRef,environment:value.environment};
 }catch{return null;}
};
/** Reviewed server configuration only. No user-supplied target or ref-only fallback. */
export function scopedConformanceResolver(bindings:readonly({workspaceId:string;connectionId:string;endpoint:ConformanceEndpoint})[]):ConformanceResolver{
 const records=new Map<string,ConformanceEndpoint>();const key=(binding:{workspaceId:string;connectionId:string})=>JSON.stringify([binding.workspaceId,binding.connectionId]);
 for(const binding of bindings){const id=key(binding);if(records.has(id))throw new Error("Duplicate scoped conformance endpoint");records.set(id,{...binding.endpoint});}
 return async binding=>{const endpoint=records.get(key(binding));return endpoint?{...endpoint}:null;};
}
export type ConformanceResult={status:"verified";proof:ConformanceProof;proofDigest:string}|{status:"verifier_unavailable"|"invalid_proof"};
/** A MAC authenticates the trusted verifier's scoped observations, not an independent certification. */
export async function dispatchConformance(request:ConformanceRequest,resolve:ConformanceResolver,transport:ProviderTransport=fetch):Promise<ConformanceResult>{
 try{
  if(!isConformanceRequest(request))return{status:"invalid_proof"};
  return await withTransportDeadline<ConformanceResult>(8000,async signal=>{
  const config=await resolve(request);if(signal.aborted||!config||config.environment!==request.environment)return{status:"verifier_unavailable"};
  const url=new URL(config.url),local=request.environment==="controlled_local"&&["127.0.0.1","[::1]"].includes(url.hostname)&&url.protocol==="http:";
  if((url.protocol!=="https:"&&!local)||url.username||url.password||url.hash||url.search||url.pathname!=="/api/ops/security/conformance"||url.href.length>2000||!config.verifierRef||config.verifierRef.length>120||!safeOperationalMetadata(config.verifierRef))return{status:"verifier_unavailable"};
  const response=await transport(url,{method:"POST",redirect:"error",signal,headers:controlHeaders("CG-CONFORMANCE/1",config.keyId,config.secret,request),body:JSON.stringify(request)});
  if(!response.ok||!response.body||!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type")??"")){discardResponseBody(response);return{status:"verifier_unavailable"};}
  let proof:unknown;try{proof=await readTransportJson(response,signal,OPERATIONS_MAX_BYTES);}catch(error){if(error instanceof Error&&error.message==='Transport response too large')return{status:'invalid_proof'};throw error;}
  if(response.headers.get("cg-control-key-id")!==config.keyId||!verifyControl("CG-CONFORMANCE-ACK/1",config.keyId,config.secret,response.headers.get("cg-control-timestamp")??"",response.headers.get("cg-control-signature")??"",proof)
   ||!isConformanceProof(proof,request,config.verifierRef)||!safeOperationalMetadata(proof))return{status:"invalid_proof"};
  return{status:"verified",proof,proofDigest:controlDigest(proof)};
  });
 }catch{return{status:"verifier_unavailable"};}
}
export function connectorConformanceHandler(resolve:ConformanceResolver=configuredConformanceResolver,transport:ProviderTransport=fetch):StepHandler{
 return async(db,ctx)=>{
  const context=await db.rpc("connector_conformance_context",{p_step:ctx.stepId,p_lease:ctx.lease});if(context.error)throw new Error("Conformance context unavailable");
  if(context.data&&typeof context.data==="object"&&("fenced" in context.data||"completed" in context.data))return atomicStepResult(context.data);
  const value=context.data as {request?:unknown;authorityUntil?:unknown}|null;
  if(!value||!isConformanceRequest(value.request)||value.request.workspaceId!==ctx.workspaceId||typeof value.authorityUntil!=="string"||Date.parse(value.authorityUntil)<=Date.now())throw new Error("Conformance authority unavailable");
  const result=await dispatchConformance(value.request,resolve,transport),recorded=await db.rpc("complete_connector_conformance",{p_step:ctx.stepId,p_lease:ctx.lease,p_result:result});
  if(recorded.error)throw new Error("Conformance completion unavailable");return atomicStepResult(recorded.data);
 };
}
export const connectorConformance=defineWorkflow("connector_conformance",{verify:connectorConformanceHandler()});
