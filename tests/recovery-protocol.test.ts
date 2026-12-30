import {describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {controlHeaders,isRecoveryRequest,isRecoveryAcknowledgement,recoveryBindingsDigest,verifyControl,type RecoveryRequest} from "@/lib/integrations/operations-protocol";
import {fenceHeaders} from "@/lib/integrations/fencing-protocol";
import {dispatchRecovery} from "@/lib/integrations/recovery-dispatch";
import {ReferenceLedger} from "../examples/reference-ledger";
const identity={tenantId:randomUUID(),connectionId:randomUUID(),agentId:"SYNTHETIC-RECOVERY-LEDGER",fingerprint:"synthetic-original-fingerprint"};
const key={workspaceId:identity.tenantId,keyId:"synthetic-recovery",secret:"synthetic-recovery-key-material-at-least-32"};
const fixtureGeneration=randomUUID();
const inspect=():RecoveryRequest=>({protocol:1,kind:"recovery",action:"inspect",requestId:randomUUID(),nonce:randomUUID(),workspaceId:key.workspaceId,connectionId:identity.connectionId,agentId:identity.agentId,proposalHash:"a".repeat(64)});
const release=(generation=fixtureGeneration):RecoveryRequest=>({...inspect(),action:"release",expectedEpoch:"2",epoch:"3",fingerprint:"synthetic-rotated-fingerprint",approvedUntil:new Date(Date.now()+120000).toISOString(),bindingsDigest:recoveryBindingsDigest([{tenantId:identity.tenantId,actorId:identity.agentId,generation}])});
const adapter=new CybergentsAdapter("http://127.0.0.1","fixture","fixture",async()=>Response.json({proceed:false}));
const control={keyId:"synthetic-hold",secret:"synthetic-hold-key-material-at-least-32"};
const send=(ledger:ReferenceLedger,r:RecoveryRequest,headers={})=>ledger.recover(new Request("http://127.0.0.1/api/ops/security/recovery",{method:"POST",headers:{...controlHeaders("CG-RECOVERY/1",key.keyId,key.secret,r),...headers},body:JSON.stringify(r)}));
async function hold(ledger:ReferenceLedger){
 const b={contract:3 as const,action:"hold" as const,requestId:randomUUID(),nonce:randomUUID(),workspaceId:key.workspaceId,connectionId:identity.connectionId,agentId:identity.agentId,epoch:"2",incidentRef:"INC-SYNTHETIC"};
 expect((await ledger.fence(new Request("http://127.0.0.1/api/ops/security/fence",{method:"POST",headers:fenceHeaders("CG-FENCE/3",control.keyId,control.secret,b),body:JSON.stringify(b)}))).status).toBe(200);
}
describe("Additive reviewed recovery protocol and actual independent SQLite receiver",()=>{
 it("uses strict domain-separated messages and canonical bounded epochs",()=>{
  const r=release(),headers=controlHeaders("CG-RECOVERY/1",key.keyId,key.secret,r);
  expect(isRecoveryRequest(r)).toBe(true);
  for(const patch of [{epoch:"03"},{epoch:"9223372036854775808"},{epoch:"2"},{unexpected:true},{fingerprint:""}])expect(isRecoveryRequest({...r,...patch})).toBe(false);
  expect(verifyControl("CG-RECOVERY/1",key.keyId,key.secret,headers["cg-control-timestamp"],headers["cg-control-signature"],r)).toBe(true);
  expect(verifyControl("CG-RECOVERY-ACK/1",key.keyId,key.secret,headers["cg-control-timestamp"],headers["cg-control-signature"],r)).toBe(false);
 });
 it("requires authenticated current held inspection and idempotently releases at a newer epoch",async()=>{
  const ledger=new ReferenceLedger(":memory:",adapter,identity,control,key);
  try{
   await hold(ledger);const r=inspect(),response=await send(ledger,r),ack=await response.json();expect(response.status).toBe(200);expect(isRecoveryAcknowledgement(ack,r)).toBe(true);
   expect((await send(ledger,release(),{"cg-control-signature":"a".repeat(43)})).status).toBe(401);
   const command=release(ack.bindings[0].generation);const released=await send(ledger,command),proof=await released.json();expect(released.status).toBe(200);expect(isRecoveryAcknowledgement(proof,command)).toBe(true);
   expect((await send(ledger,command)).status).toBe(200);
   expect((await send(ledger,{...command,epoch:"4"})).status).toBe(409);
   await hold(ledger);expect((await send(ledger,command)).status).toBe(409);
  }finally{ledger.close();}
 });
 it("uses only server-pinned workspace and connection targets, rejects invalid or delayed acknowledgments",async()=>{
  const r=release(),raw=JSON.stringify({[r.workspaceId]:{[r.connectionId]:{endpoint:"http://127.0.0.1/api/ops/security/recovery",...key}}});
  const ack={protocol:1,kind:"recovery",action:r.action,requestId:r.requestId,nonce:r.nonce,workspaceId:r.workspaceId,connectionId:r.connectionId,agentId:r.agentId,proposalHash:r.proposalHash,observedAt:new Date().toISOString(),bindings:[{tenantId:identity.tenantId,actorId:identity.agentId,generation:fixtureGeneration,epoch:r.epoch,held:false}]};
  const transport=async()=>Response.json(ack,{headers:controlHeaders("CG-RECOVERY-ACK/1",key.keyId,key.secret,ack)});
  expect(await dispatchRecovery(r,raw,transport)).toEqual(ack);
  await expect(dispatchRecovery({...r,workspaceId:randomUUID()},raw,transport)).rejects.toThrow(/unavailable/);
  await expect(dispatchRecovery(r,raw,async()=>{const wrong={...ack,nonce:randomUUID()};return Response.json(wrong,{headers:controlHeaders("CG-RECOVERY-ACK/1",key.keyId,key.secret,wrong)});})).rejects.toThrow(/unavailable/);
  await expect(dispatchRecovery(r,raw,async()=>{throw Error("fixture network interruption");})).rejects.toThrow(/unavailable/);
  const stale={...ack,observedAt:new Date(Date.now()-31000).toISOString()};expect(isRecoveryAcknowledgement(stale,r)).toBe(false);
 });
});
