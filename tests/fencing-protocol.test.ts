import {describe,expect,it} from "vitest";
import {canonicalBody,fenceHeaders,isFenceAcknowledgement,isFenceRequest,signFenceMessage,verifyFenceMessage,type FenceRequest} from "@/lib/integrations/fencing-protocol";
import {dispatchFence} from "@/lib/integrations/fencing-dispatch";
import {containWithAcknowledgement} from "@/lib/workflows/security-operations";
const secret="synthetic-isolated-control-secret-32-bytes";
const request:FenceRequest={contract:3,requestId:"99000000-0000-4000-8000-000000000001",nonce:"99000000-0000-4000-8000-000000000002",
  workspaceId:"99000000-0000-4000-8000-000000000003",connectionId:"99000000-0000-4000-8000-000000000004",agentId:"AGT-SYNTHETIC",epoch:"2",incidentRef:"INC-TEST",action:"hold"};
const ack=()=>({contract:3,requestId:request.requestId,nonce:request.nonce,connectionId:request.connectionId,agentId:request.agentId,epoch:request.epoch,
  held:true,status:"fenced",observedAt:new Date().toISOString(),bindings:[{tenantId:"synthetic-tenant",actorId:"synthetic-actor",epoch:"2",held:true,invalidatedGrants:1}]});
const config=(endpoint="http://127.0.0.1/api/ops/security/fence")=>JSON.stringify({[request.connectionId]:{endpoint,keyId:"control-1",secret}});
describe("Authenticated downstream containment protocol",()=>{
  it("authenticates canonical messages and separates request and acknowledgement domains",()=>{
    const time=String(Math.floor(Date.now()/1000)),signed=signFenceMessage("CG-FENCE/3","control-1",secret,time,request);
    expect(canonicalBody({z:[true,null],a:{c:2,b:1}})).toBe('{"a":{"b":1,"c":2},"z":[true,null]}');
    expect(verifyFenceMessage("CG-FENCE/3","control-1",secret,time,signed,{...request})).toBe(true);
    expect(verifyFenceMessage("CG-FENCE-ACK/3","control-1",secret,time,signed,request)).toBe(false);
    expect(verifyFenceMessage("CG-FENCE/3","control-1",secret,time,signed,{...request,epoch:"3"})).toBe(false);
    expect(verifyFenceMessage("CG-FENCE/3","control-1",secret,time,signed,request,Date.now()+31_000)).toBe(false);
    expect(verifyFenceMessage("CG-FENCE/3","control-1",secret,time,"x".repeat(43),request)).toBe(false);
    expect(()=>signFenceMessage("CG-FENCE/3","control-1","short",time,request)).toThrow();
    expect(()=>canonicalBody({bad:undefined})).toThrow();
    expect(()=>canonicalBody({huge:"x".repeat(65_536)})).toThrow();
  });
  it("requires a fresh matching nonce, held binding readback and nondecreasing epoch",()=>{
    expect(isFenceRequest(request)).toBe(true);expect(isFenceRequest({...request,endpoint:"https://untrusted.invalid"})).toBe(false);
    expect(isFenceAcknowledgement(ack(),request)).toBe(true);
    expect(isFenceAcknowledgement({...ack(),nonce:request.requestId},request)).toBe(false);
    expect(isFenceAcknowledgement({...ack(),bindings:[{...ack().bindings[0],epoch:"1"}]},request)).toBe(false);
    expect(isFenceAcknowledgement({...ack(),bindings:[ack().bindings[0],ack().bindings[0]]},request)).toBe(false);
    expect(isFenceAcknowledgement({...ack(),observedAt:new Date(Date.now()-60_000).toISOString()},request)).toBe(false);
  });
  it("dispatches only to configured targets and verifies signed downstream readback",async()=>{
    let calls=0;
    const result=await dispatchFence(request,config(),async(input,init)=>{
      calls++;expect(String(input)).toBe("http://127.0.0.1/api/ops/security/fence");expect(init?.redirect).toBe("error");
      const headers=new Headers(init?.headers),body=JSON.parse(String(init?.body));
      expect(verifyFenceMessage("CG-FENCE/3","control-1",secret,headers.get("cg-fence-timestamp")!,headers.get("cg-fence-signature")!,body)).toBe(true);
      const response=ack();return new Response(JSON.stringify(response),{headers:fenceHeaders("CG-FENCE-ACK/3","control-1",secret,response)});
    });
    expect(calls).toBe(1);expect(result.held).toBe(true);
    for(const endpoint of ["http://untrusted.invalid/api/ops/security/fence","https://approved.invalid/other","https://approved.invalid/api/ops/security/fence?redirect=x"])
      await expect(dispatchFence(request,config(endpoint),async()=>{throw new Error("must not dispatch");})).rejects.toThrow("configuration unavailable");
  });
  it("fails closed for unsigned, delayed, mismatched, oversized or interrupted acknowledgements",async()=>{
    await expect(dispatchFence(request,"{}",async()=>new Response())).rejects.toThrow("configuration unavailable");
    await expect(dispatchFence(request,config(),async()=>{throw new Error("network interrupted");})).rejects.toThrow("acknowledgement unavailable");
    await expect(dispatchFence(request,config(),async()=>new Response(JSON.stringify(ack()),{headers:{"content-type":"application/json"}}))).rejects.toThrow("acknowledgement unavailable");
    for(const response of [{...ack(),nonce:request.requestId},{...ack(),observedAt:new Date(Date.now()-60_000).toISOString()},{...ack(),padding:"x".repeat(65_536)}]){
      const headers="padding" in response?{"content-type":"application/json"}:fenceHeaders("CG-FENCE-ACK/3","control-1",secret,response);
      await expect(dispatchFence(request,config(),async()=>new Response(JSON.stringify(response),{headers}))).rejects.toThrow("acknowledgement unavailable");
    }
  });
  it("never records successful containment when a mandatory connector is unconfigured",async()=>{
    const calls:string[]=[];const previous=process.env.CG_FENCING_CONNECTORS;delete process.env.CG_FENCING_CONNECTORS;
    try {await expect(containWithAcknowledgement({rpc:async(fn)=>{calls.push(fn);return {data:{pending:true,request},error:null};}},
      {stepId:request.requestId,lease:request.nonce,runId:request.workspaceId,workspaceId:request.workspaceId,definitionKey:"incident_containment",stepKey:"contain",attempt:1})).rejects.toThrow("configuration unavailable");
      expect(calls).toEqual(["prepare_incident_fence"]);
    }finally{if(previous===undefined)delete process.env.CG_FENCING_CONNECTORS;else process.env.CG_FENCING_CONNECTORS=previous;}
  });
});
