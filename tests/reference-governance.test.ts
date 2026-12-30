import {describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {controlHeaders,recoveryBindingsDigest,type RecoveryRequest} from "@/lib/integrations/operations-protocol";
import {fenceHeaders} from "@/lib/integrations/fencing-protocol";
import {ReferenceLedger} from "../examples/reference-ledger";
const identity={tenantId:randomUUID(),connectionId:randomUUID(),agentId:"SYNTHETIC-LEDGER-GOVERNANCE",fingerprint:"synthetic-original-identity"};
const governance=()=>({assignmentId:randomUUID(),assignmentRevision:1,assignmentRunId:randomUUID(),deploymentId:randomUUID()});
const holdKey={keyId:"synthetic-hold",secret:"synthetic-hold-secret-at-least-32-bytes"};
const recoveryKey={keyId:"synthetic-recovery",secret:"separate-synthetic-recovery-secret-at-least-32",workspaceId:identity.tenantId};
function transport(epoch:string,beforeAdmission:()=>void=()=>{}){
 let attemptId:string,validUntil:string;const proposals:Record<string,unknown>[]=[];
 const adapter=new CybergentsAdapter("http://127.0.0.1","fixture-decisions","fixture-outcomes",async(input,init)=>{
  const path=new URL(String(input)).pathname,body=JSON.parse(String(init?.body));let data;
  if(path==="/api/v1/decisions"){proposals.push(body);data={requestId:randomUUID(),ref:"REQ-SYNTHETIC",bindingHash:"a".repeat(64),outcome:"allowed",enforcement:"enforced",status:"decided",proceed:false};}
  else if(path.endsWith("/resume")){attemptId=randomUUID();validUntil=new Date(Date.now()+30000).toISOString();data={status:"dispatch_granted",proceed:true,attemptId,epoch,validUntil};}
  else if(path.endsWith("/admit")){beforeAdmission();data={status:"admission_granted",proceed:true,attemptId,epoch,admissionId:randomUUID(),validUntil};}
  else data={status:body.confirmed?"executed":"outcome_unknown"};
  return Response.json(data);
 });return{adapter,proposals};
}
const command=(version=1)=>({accountId:"synthetic-account",amountCents:100,expectedVersion:version,idempotencyKey:randomUUID()});
describe("Existing independent ledger trusted assignment installation (fixture gateway authority)",()=>{
 it("rejects an old in-flight admission after installed assignment changes, then uses the new exact references",async()=>{
  let once=false;const first=governance(),next=governance();
  const {adapter,proposals}=transport("1",()=>{if(!once){once=true;ledger.configureGovernedAssignment(next);}});
  const ledger=new ReferenceLedger(":memory:",adapter,{...identity,governance:first},holdKey,recoveryKey);
  try{
   ledger.seed("synthetic-account");expect((await ledger.credit(command())).confirmed).toBe(false);
   expect(ledger.account("synthetic-account")).toMatchObject({balance_cents:0,version:1});
   expect((await ledger.credit(command())).confirmed).toBe(true);
   expect(proposals[0]?.params).toMatchObject(first);expect(proposals[1]?.params).toMatchObject(next);
   expect(ledger.account("synthetic-account")).toMatchObject({balance_cents:100,version:2});
  }finally{ledger.close();}
 });
 it("never clears a hold through installation and preserves a newly installed assignment on release retry",async()=>{
  const {adapter,proposals}=transport("3"),ledger=new ReferenceLedger(":memory:",adapter,{...identity,governance:governance()},holdKey,recoveryKey);
  const send=(request:RecoveryRequest)=>ledger.recover(new Request("http://127.0.0.1/api/ops/security/recovery",{method:"POST",headers:controlHeaders("CG-RECOVERY/1",recoveryKey.keyId,recoveryKey.secret,request),body:JSON.stringify(request)}));
  try{
   ledger.seed("synthetic-account");const hold={contract:3 as const,action:"hold" as const,requestId:randomUUID(),nonce:randomUUID(),workspaceId:identity.tenantId,connectionId:identity.connectionId,agentId:identity.agentId,epoch:"2",incidentRef:"INC-SYNTHETIC"};
   expect((await ledger.fence(new Request("http://127.0.0.1/api/ops/security/fence",{method:"POST",headers:fenceHeaders("CG-FENCE/3",holdKey.keyId,holdKey.secret,hold),body:JSON.stringify(hold)}))).status).toBe(200);
   expect(()=>ledger.configureGovernedAssignment(governance())).toThrow(/Reviewed recovery/);
   const inspect:RecoveryRequest={protocol:1,kind:"recovery",action:"inspect",requestId:randomUUID(),nonce:randomUUID(),workspaceId:identity.tenantId,connectionId:identity.connectionId,agentId:identity.agentId,proposalHash:"a".repeat(64)};
   const observed=await(await send(inspect)).json();
   const release:RecoveryRequest={...inspect,action:"release",requestId:randomUUID(),nonce:randomUUID(),epoch:"3",expectedEpoch:"2",fingerprint:"synthetic-new-identity",approvedUntil:new Date(Date.now()+120000).toISOString(),bindingsDigest:recoveryBindingsDigest(observed.bindings)};
   expect((await send(release)).status).toBe(200);const next=governance();ledger.configureGovernedAssignment(next);
   expect((await send(release)).status).toBe(200);expect((await ledger.credit(command())).confirmed).toBe(true);
   expect(proposals[0]?.params).toMatchObject(next);expect(ledger.account("synthetic-account")).toMatchObject({balance_cents:100,version:2});
  }finally{ledger.close();}
 });
});
