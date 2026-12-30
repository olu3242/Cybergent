import type {CredentialResolver,ProviderTransport} from "./contracts";
import {discardResponseBody} from "@/lib/security/transport-deadline";

/** Hard wall-clock bounds also cover a transport, body or vault that ignores abort. */
export function providerSession(transport:ProviderTransport=fetch,maximumMs=20000){
 const deadline=performance.now()+maximumMs;
 const responseDeadlines=new WeakMap<Response,number>();
 async function bounded<T>(work:(signal:AbortSignal)=>Promise<T>,maximum=8000){
  const operationDeadline=Math.min(deadline,performance.now()+maximum);
  const remaining=Math.floor(operationDeadline-performance.now());if(remaining<=0)throw new Error("provider_unavailable");
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  try{const value=await Promise.race([work(controller.signal),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error("provider_unavailable"));},remaining);timer.unref?.();})]);
   // Timer callbacks can be delayed by a busy event loop. A late permit or
   // response must still be rejected before a caller can dispatch another action.
   if(controller.signal.aborted||performance.now()>=operationDeadline){if(value instanceof Response)discardResponseBody(value);throw new Error("provider_unavailable");}
   return value;
  }
  catch(error){controller.abort();throw error;}
  finally{if(timer)clearTimeout(timer);}
 }
 return {
  run:bounded,
  credential:(resolver:CredentialResolver,binding:Parameters<CredentialResolver>[0])=>bounded(()=>resolver(binding),maximumMs),
  request:async(url:URL,token:string,method:"GET"|"DELETE"="GET")=>{const end=performance.now()+8000;return bounded(async signal=>{
   const response=await transport(url,{method,redirect:"error",signal,headers:{authorization:`Bearer ${token}`,accept:"application/json"}});
   if(signal.aborted){discardResponseBody(response);throw new Error("provider_unavailable");}
   responseDeadlines.set(response,end);return response;
  });},
  json:async(response:Response)=>bounded(async signal=>{
   if(!response.ok||!response.body){discardResponseBody(response);throw new Error("provider_unavailable");}
   const reader=response.body.getReader(),chunks:Uint8Array[]=[];let bytes=0;
   const abort=()=>{void reader.cancel().catch(()=>{});};signal.addEventListener("abort",abort,{once:true});
   try{for(;;){const part=await reader.read();if(signal.aborted)throw new Error("provider_unavailable");if(part.done)break;bytes+=part.value.length;if(bytes>262144)throw new Error("invalid_response");chunks.push(part.value);}return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;}
   finally{signal.removeEventListener("abort",abort);void reader.cancel().catch(()=>{});try{reader.releaseLock();}catch{/* Pending ignored-abort read cannot retain this worker. */}}
  },Math.max(0,(responseDeadlines.get(response)??deadline)-performance.now())),
 };
}
