// Independent synthetic reference application. Its SQLite records are the system of record;
// the application uses the universal SDK and has no I-WAY imports or security-engine implementation.
import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {CybergentsAdapter,type CybergentsProposal} from "@/lib/integrations/cybergents-adapter";
import {canonicalBody,fenceHeaders,isFenceRequest,verifyFenceMessage,FENCE_MAX_BYTES} from "@/lib/integrations/fencing-protocol";
type Credit={accountId:string;amountCents:number;expectedVersion:number;idempotencyKey:string};
export class ReferenceLedger {
  private readonly db:DatabaseSync;
  constructor(path:string,private readonly adapter:CybergentsAdapter,private readonly identity:{tenantId:string;connectionId:string;agentId:string;fingerprint:string;governance?:{assignmentId:string;assignmentRevision:number;assignmentRunId:string;deploymentId:string}},private readonly control?:{keyId:string;secret:string}){
    this.identity=Object.freeze({...identity,...(identity.governance?{governance:Object.freeze({...identity.governance})}:{})});
    this.db=new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      create table if not exists accounts(tenant_id text not null,id text not null,balance_cents integer not null,version integer not null,primary key(tenant_id,id));
      create table if not exists credits(tenant_id text not null,key text not null,digest text not null,attempt_id text not null unique,receipt text not null,primary key(tenant_id,key));
      create table if not exists security_binding(id integer primary key check(id=1),epoch text not null,held integer not null check(held in(0,1)));
      create table if not exists admissions(id text primary key,attempt_id text not null unique);
      create table if not exists fence_commands(id text primary key,nonce text not null unique,digest text not null);
      create trigger if not exists credits_immutable_update before update on credits begin select raise(abort,'Receipt is append only');end;
      create trigger if not exists credits_immutable_delete before delete on credits begin select raise(abort,'Receipt is append only');end;`);
    // Reopening/restoring an existing store cannot resurrect an old authorization.
    // Resumption is deliberately unavailable in this reference implementation.
    const exists=this.db.prepare("select 1 from security_binding where id=1").get();
    if(exists)this.db.exec("update security_binding set held=1 where id=1");
    else this.db.exec("insert into security_binding values(1,'1',0)");
  }
  /** Mount only as the approved control endpoint. Authentication precedes mutation. */
  async fence(request:Request):Promise<Response>{
    const deny=(status:number)=>Response.json({error:"Containment acknowledgement unavailable"},{status});
    if(request.method!=="POST"||!this.control||request.headers.get("cg-fence-key-id")!==this.control.keyId)return deny(401);
    try{
      if(!request.body)return deny(400);
      const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>FENCE_MAX_BYTES)return deny(413);chunks.push(value);}}
      finally{await reader.cancel();}
      const body:unknown=JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if(!verifyFenceMessage("CG-FENCE/3",this.control.keyId,this.control.secret,request.headers.get("cg-fence-timestamp")??"",request.headers.get("cg-fence-signature")??"",body))return deny(401);
      if(!isFenceRequest(body)||body.connectionId!==this.identity.connectionId||body.agentId!==this.identity.agentId||body.workspaceId!==this.identity.tenantId)return deny(403);
      const digest=createHash("sha256").update(canonicalBody(body)).digest("hex");
      this.db.exec("begin immediate");
      try{
        const prior=this.db.prepare("select nonce,digest from fence_commands where id=? or nonce=?").get(body.requestId,body.nonce);
        if(prior&&(prior.nonce!==body.nonce||prior.digest!==digest))throw new Error("Conflicting fence replay");
        const state=this.db.prepare("select epoch from security_binding where id=1").get()!;
        const epoch=BigInt(String(state.epoch))>BigInt(body.epoch)?String(state.epoch):body.epoch;
        this.db.prepare("update security_binding set epoch=?,held=1 where id=1").run(epoch);
        if(!prior)this.db.prepare("insert into fence_commands values(?,?,?)").run(body.requestId,body.nonce,digest);
        this.db.exec("commit");
        const ack={contract:3,requestId:body.requestId,nonce:body.nonce,connectionId:body.connectionId,agentId:body.agentId,epoch:body.epoch,held:true,status:"fenced",observedAt:new Date().toISOString(),
          bindings:[{tenantId:this.identity.tenantId,actorId:this.identity.agentId,epoch,held:true,invalidatedGrants:0}]};
        return Response.json(ack,{headers:fenceHeaders("CG-FENCE-ACK/3",this.control.keyId,this.control.secret,ack)});
      }catch{this.db.exec("rollback");return deny(409);}
    }catch{return deny(400);}
  }
  seed(accountId:string){this.db.prepare("insert into accounts values(?,?,0,1)").run(this.identity.tenantId,accountId);}
  account(accountId:string){return this.db.prepare("select id,balance_cents,version from accounts where tenant_id=? and id=?").get(this.identity.tenantId,accountId);}
  async credit(command:Credit){
    command=Object.freeze({...command});
    if(!Number.isSafeInteger(command.amountCents)||command.amountCents<=0||!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion<1||command.idempotencyKey.length<8)throw new Error("Invalid ledger command");
    const material={accountId:command.accountId,amountCents:command.amountCents,expectedVersion:command.expectedVersion};
    const digest=createHash("sha256").update(JSON.stringify(material)).digest("hex");
    const prior=this.db.prepare("select digest,receipt from credits where tenant_id=? and key=?").get(this.identity.tenantId,command.idempotencyKey);
    if(prior){if(prior.digest!==digest)throw new Error("Idempotency conflict");return {confirmed:true,receipt:JSON.parse(String(prior.receipt)),reported:false,replay:true};}
    const proposal:CybergentsProposal={agent:{id:this.identity.agentId},credential:{fingerprint:this.identity.fingerprint},connectionId:this.identity.connectionId,action:"ledger.credit",resource:"accounts",sensitivity:"protected",destination:"reference-ledger",amount:command.amountCents,recordCount:1,params:{...material,...(this.identity.governance??{})}};
    return this.adapter.enforce(proposal,command.idempotencyKey,(attemptId,_proposal,validUntil,authorization)=>{
      this.db.exec("begin immediate");
      try{
        if(Date.parse(validUntil)<=Date.now())throw new Error("Execution grant expired");
        const state=this.db.prepare("select epoch,held from security_binding where id=1").get()!;
        if(state.held||BigInt(authorization.epoch)<BigInt(String(state.epoch)))throw new Error("Execution binding fenced");
        this.db.prepare("update security_binding set epoch=? where id=1").run(authorization.epoch);
        this.db.prepare("insert into admissions values(?,?)").run(authorization.admissionId,attemptId);
        const changed=this.db.prepare("update accounts set balance_cents=balance_cents+?,version=version+1 where tenant_id=? and id=? and version=? and balance_cents<=9007199254740991-?").run(command.amountCents,this.identity.tenantId,command.accountId,command.expectedVersion,command.amountCents);
        if(changed.changes!==1)throw new Error("Unknown account, stale version or amount limit");
        const account=this.account(command.accountId)!;
        const receipt={receipt_id:attemptId,account_id:account.id,balance_cents:account.balance_cents,version:account.version};
        this.db.prepare("insert into credits values(?,?,?,?,?)").run(this.identity.tenantId,command.idempotencyKey,digest,attemptId,JSON.stringify(receipt));
        this.db.exec("commit");return receipt;
      }catch(e){this.db.exec("rollback");throw e;}
    });
  }
  close(){this.db.close();}
}
