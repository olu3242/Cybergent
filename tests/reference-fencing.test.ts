import {describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve,sep} from "node:path";
import {ReferenceLedger} from "../examples/reference-ledger";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {fenceHeaders,type FenceRequest,verifyFenceMessage} from "@/lib/integrations/fencing-protocol";
const identity={tenantId:"99100000-0000-4000-8000-000000000001",connectionId:"99100000-0000-4000-8000-000000000002",agentId:"LEDGER-FENCING",fingerprint:"synthetic-ledger-credential"};
const control={keyId:"ledger-control-1",secret:"synthetic-reference-ledger-control-secret-32-bytes"};
const command=()=>({accountId:"synthetic-account",amountCents:100,expectedVersion:1,idempotencyKey:randomUUID()});
const fence=():FenceRequest=>({contract:3,requestId:randomUUID(),nonce:randomUUID(),workspaceId:identity.tenantId,connectionId:identity.connectionId,agentId:identity.agentId,epoch:"2",incidentRef:"INC-SYNTHETIC",action:"hold"});
function adapter(beforeAdmissionReturn?:()=>Promise<void>){
 let attemptId:string,validUntil:string;
 return new CybergentsAdapter("http://127.0.0.1","fixture-decisions","fixture-outcomes",async(input,init)=>{
  const path=new URL(String(input)).pathname,body=JSON.parse(String(init?.body));let data;
  if(path==="/api/v1/decisions")data={requestId:randomUUID(),ref:"REQ-SYNTHETIC",bindingHash:"a".repeat(64),outcome:"allowed",enforcement:"enforced",status:"decided",proceed:false};
  else if(path.endsWith("/resume")){attemptId=randomUUID();validUntil=new Date(Date.now()+30_000).toISOString();data={status:"dispatch_granted",proceed:true,attemptId,epoch:"1",validUntil};}
  else if(path.endsWith("/admit")){if(beforeAdmissionReturn)await beforeAdmissionReturn();data={status:"admission_granted",proceed:true,attemptId,epoch:"1",admissionId:randomUUID(),validUntil};}
  else data={status:body.confirmed?"executed":"outcome_unknown"};
  return Response.json(data);
 });
}
async function apply(ledger:ReferenceLedger,body=fence(),secret=control.secret){return ledger.fence(new Request("http://127.0.0.1/api/ops/security/fence",{method:"POST",headers:fenceHeaders("CG-FENCE/3",control.keyId,secret,body),body:JSON.stringify(body)}));}
describe("Independent reference application's actual SQLite fencing boundary (fixture authorization transport)",()=>{
 it("rejects a final-admitted operation when the authenticated hold wins before local consumption",async()=>{
  const ledger=new ReferenceLedger(":memory:",adapter(async()=>{expect((await apply(ledger)).status).toBe(200);}),identity,control);
  try{ledger.seed("synthetic-account");expect((await ledger.credit(command())).confirmed).toBe(false);expect(ledger.account("synthetic-account")).toMatchObject({balance_cents:0,version:1});}finally{ledger.close();}
 });
 it("preserves committed receipts and never duplicates their effects after a hold",async()=>{
  const ledger=new ReferenceLedger(":memory:",adapter(),identity,control);
  try{ledger.seed("synthetic-account");const cmd=command();expect((await ledger.credit(cmd)).confirmed).toBe(true);expect((await apply(ledger)).status).toBe(200);
   expect((await ledger.credit(cmd)).confirmed).toBe(true);expect((await ledger.credit({...cmd,idempotencyKey:randomUUID(),expectedVersion:2})).confirmed).toBe(false);
   expect(ledger.account(cmd.accountId)).toMatchObject({balance_cents:100,version:2});
  }finally{ledger.close();}
 });
 it("authenticates binding scope and nonce and refuses conflicting replay without clearing a hold",async()=>{
  const ledger=new ReferenceLedger(":memory:",adapter(),identity,control);
  try{const body=fence();expect((await apply(ledger,body,"different-synthetic-control-secret-at-least32" )).status).toBe(401);
   expect((await apply(ledger,{...body,connectionId:randomUUID()})).status).toBe(403);
   const response=await apply(ledger,body),proof=await response.json();expect(response.status).toBe(200);
   expect(verifyFenceMessage("CG-FENCE-ACK/3",control.keyId,control.secret,response.headers.get("cg-fence-timestamp")!,response.headers.get("cg-fence-signature")!,proof)).toBe(true);
   expect((await apply(ledger,body)).status).toBe(200);expect((await apply(ledger,{...body,epoch:"3"})).status).toBe(409);
   const lower=await (await apply(ledger,{...fence(),epoch:"1"})).json();expect(lower.bindings[0]).toMatchObject({epoch:"2",held:true});
  }finally{ledger.close();}
 });
 it("quarantines an opened archive so pre-restore authorization cannot revive",async()=>{
  const directory=await mkdtemp(join(tmpdir(),"cybergents-ledger-fencing-")),path=join(directory,"ledger.sqlite");
  try{const original=new ReferenceLedger(path,adapter(),identity,control);original.seed("synthetic-account");original.close();
   const restored=new ReferenceLedger(path,adapter(),identity,control);try{expect((await restored.credit(command())).confirmed).toBe(false);expect(restored.account("synthetic-account")).toMatchObject({balance_cents:0,version:1});}finally{restored.close();}
  }finally{if(!resolve(directory).startsWith(resolve(tmpdir())+sep))throw new Error("Unsafe fixture cleanup");await rm(directory,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
 });
});
