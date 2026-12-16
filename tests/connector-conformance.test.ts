import {afterEach,describe,expect,it,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {controlHeaders,verifyControl,type ConformanceRequest} from "@/lib/integrations/operations-protocol";
import {dispatchConformance,scopedConformanceResolver} from "@/lib/connectors/conformance";
const secret="synthetic-conformance-secret-32-characters",keyId="fixture-control",verifierRef="synthetic-local-verifier";
const request=():ConformanceRequest=>({protocol:1,kind:"conformance",requestId:randomUUID(),nonce:randomUUID(),workspaceId:randomUUID(),connectionId:randomUUID(),bindingId:"a".repeat(64),manifestDigest:"b".repeat(64),routesDigest:"c".repeat(64),routes:["ledger.credit:accounts"],environment:"controlled_local"});
const endpoint={url:"http://127.0.0.1:9034/api/ops/security/conformance",keyId,secret,verifierRef,environment:"controlled_local" as const};
// Explicit failed predicates. These fixtures never assert business conformance.
const failedProof=(r:ConformanceRequest)=>({...r,verifierRef,observedAt:new Date().toISOString(),validUntil:new Date(Date.now()+60000).toISOString(),checks:{authorized_once:false,unauthorized_no_effect:false,replay_once:false,cross_tenant_denied:false,mandatory_route_gate:false,fencing_ack:false,restore_stale_denied:false,receipt_digest:"d".repeat(64),business_state_digest:"e".repeat(64)}});
afterEach(()=>vi.useRealTimers());
describe("trusted conformance transport has no client qualification shortcut",()=>{
 it("binds server endpoint credentials to both workspace and connection",async()=>{
  const r=request(),resolve=scopedConformanceResolver([{...r,endpoint}]),transport=vi.fn();
  expect(await dispatchConformance({...r,workspaceId:randomUUID()},resolve,transport)).toEqual({status:"verifier_unavailable"});expect(await dispatchConformance({...r,connectionId:randomUUID()},resolve,transport)).toEqual({status:"verifier_unavailable"});expect(transport).not.toHaveBeenCalled();
 });
 it("requires the requested environment to match reviewed server configuration",async()=>{
  const r=request(),transport=vi.fn();expect(await dispatchConformance({...r,environment:"isolated_staging"},scopedConformanceResolver([{...r,endpoint}]),transport)).toEqual({status:"verifier_unavailable"});expect(transport).not.toHaveBeenCalled();
 });
 it("authenticates each nonce-bound request but does not promote signed failed predicates",async()=>{
  const r=request(),resolve=scopedConformanceResolver([{...r,endpoint}]);
  const result=await dispatchConformance(r,resolve,async(input,init)=>{
   expect(String(input)).toBe(endpoint.url);expect(init?.method).toBe("POST");expect(init?.redirect).toBe("error");const body=JSON.parse(String(init?.body)),headers=new Headers(init?.headers);
   expect(verifyControl("CG-CONFORMANCE/1",keyId,secret,headers.get("cg-control-timestamp")!,headers.get("cg-control-signature")!,body)).toBe(true);expect(body.nonce).toBe(r.nonce);
   const proof=failedProof(r);return Response.json(proof,{headers:controlHeaders("CG-CONFORMANCE-ACK/1",keyId,secret,proof)});
  });expect(result).toEqual({status:"invalid_proof"});
 });
 it("rejects unsigned or wrong-key ACKs and does not expose secret transport errors",async()=>{
  const r=request(),resolve=scopedConformanceResolver([{...r,endpoint}]);
  expect(await dispatchConformance(r,resolve,async()=>Response.json(failedProof(r)))).toEqual({status:"invalid_proof"});
  const result=await dispatchConformance(r,resolve,async()=>{throw new Error(`Bearer ${secret}`);});expect(result).toEqual({status:"verifier_unavailable"});expect(JSON.stringify(result)).not.toContain(secret);
 });
 it("refuses non-loopback cleartext targets, redirects and oversized proofs",async()=>{
  const r=request(),transport=vi.fn();expect(await dispatchConformance(r,scopedConformanceResolver([{...r,endpoint:{...endpoint,url:"http://unapproved.invalid/conformance"}}]),transport)).toEqual({status:"verifier_unavailable"});expect(transport).not.toHaveBeenCalled();
  const resolve=scopedConformanceResolver([{...r,endpoint}]);expect(await dispatchConformance(r,resolve,async()=>new Response(null,{status:302,headers:{location:"https://attacker.invalid"}}))).toEqual({status:"verifier_unavailable"});
  expect(await dispatchConformance(r,resolve,async()=>new Response("x".repeat(200000),{headers:{"content-type":"application/json"}}))).toEqual({status:"invalid_proof"});
 });
 it('hard-bounds a noncooperative resolver and refuses its late transport dispatch',async()=>{vi.useFakeTimers();let finish!:(value:typeof endpoint)=>void;const r=request(),transport=vi.fn(),resolve=new Promise<typeof endpoint>(done=>{finish=done;});const pending=dispatchConformance(r,async()=>resolve,transport);await vi.advanceTimersByTimeAsync(8001);expect(await pending).toEqual({status:'verifier_unavailable'});finish(endpoint);await Promise.resolve();await Promise.resolve();expect(transport).not.toHaveBeenCalled();});
 it('hard-bounds a transport and response stream that ignore abort and cancellation',async()=>{vi.useFakeTimers();const r=request(),resolve=scopedConformanceResolver([{...r,endpoint}]);const transport=dispatchConformance(r,resolve,async()=>new Promise<Response>(()=>{}));await vi.advanceTimersByTimeAsync(8001);expect(await transport).toEqual({status:'verifier_unavailable'});
  const body=dispatchConformance(r,resolve,async()=>new Response(new ReadableStream({pull:()=>new Promise(()=>{}),cancel:()=>new Promise(()=>{})}),{headers:{'content-type':'application/json'}}));await vi.advanceTimersByTimeAsync(8001);expect(await body).toEqual({status:'verifier_unavailable'});});
});
