// Independent synthetic reference application. Its SQLite records are the system of record;
// the application uses the universal SDK and has no I-WAY imports or security-engine implementation.
import {DatabaseSync} from "node:sqlite";
import {createHash,randomUUID} from "node:crypto";
import {CybergentsAdapter,type CybergentsProposal} from "@/lib/integrations/cybergents-adapter";
import {canonicalBody,fenceHeaders,isFenceRequest,verifyFenceMessage,FENCE_MAX_BYTES} from "@/lib/integrations/fencing-protocol";
import {controlDigest,controlHeaders,isRecoveryRequest,recoveryBindingsDigest,verifyControl} from "@/lib/integrations/operations-protocol";
type Credit={accountId:string;amountCents:number;expectedVersion:number;idempotencyKey:string};
type GovernedAssignment={assignmentId:string;assignmentRevision:number;assignmentRunId:string;deploymentId:string};
const sqliteReleaseGuard=(guard:{active:boolean})=>()=>guard.active?1:0;
export class ReferenceLedger {
  private readonly db:DatabaseSync;
  private readonly releaseGuard={active:false};
  private currentFingerprint:string;
  private currentGovernance:GovernedAssignment|undefined;
  private configurationRevision=1;
  private readonly recoveryGeneration=randomUUID();
  constructor(path:string,private readonly adapter:CybergentsAdapter,private readonly identity:{tenantId:string;connectionId:string;agentId:string;fingerprint:string;governance?:{assignmentId:string;assignmentRevision:number;assignmentRunId:string;deploymentId:string}},private readonly control?:{keyId:string;secret:string},private readonly recoveryControl?:{keyId:string;secret:string;workspaceId:string}){
    this.currentFingerprint=identity.fingerprint;
    this.currentGovernance=identity.governance?Object.freeze({...identity.governance}):undefined;
    if(recoveryControl&&control?.secret===recoveryControl.secret)throw Error("Separate recovery and containment control secrets required");
    this.identity=Object.freeze({...identity,...(identity.governance?{governance:Object.freeze({...identity.governance})}:{})});
    this.db=new DatabaseSync(path);
    this.db.function("reviewed_release",sqliteReleaseGuard(this.releaseGuard));
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      create table if not exists accounts(tenant_id text not null,id text not null,balance_cents integer not null,version integer not null,primary key(tenant_id,id));
      create table if not exists credits(tenant_id text not null,key text not null,digest text not null,attempt_id text not null unique,receipt text not null,primary key(tenant_id,key));
      create table if not exists security_binding(id integer primary key check(id=1),epoch text not null,held integer not null check(held in(0,1)));
      create table if not exists admissions(id text primary key,attempt_id text not null unique);
      create table if not exists fence_commands(id text primary key,nonce text not null unique,digest text not null);
      create table if not exists recovery_commands(id text primary key,nonce text not null unique,digest text not null,fingerprint text not null);
      create trigger if not exists credits_immutable_update before update on credits begin select raise(abort,'Receipt is append only');end;
      create trigger if not exists credits_immutable_delete before delete on credits begin select raise(abort,'Receipt is append only');end;`);
    // Reopening/restoring an existing store cannot resurrect an old authorization.
    // Every reopened store requires a new review at a greater epoch.
    const exists=this.db.prepare("select 1 from security_binding where id=1").get();
    if(exists){const current=this.db.prepare("select epoch from security_binding where id=1").get()!;if(BigInt(String(current.epoch))>=9223372036854775807n)throw Error("Epoch exhausted");this.db.prepare("update security_binding set held=1,epoch=? where id=1").run(String(BigInt(String(current.epoch))+1n));}
    else this.db.exec("insert into security_binding values(1,'1',0)");
    this.db.exec(`create trigger if not exists binding_monotonic before update on security_binding when
     length(new.epoch)<length(old.epoch) or (length(new.epoch)=length(old.epoch) and new.epoch<old.epoch)
     or (old.held=1 and new.held=0 and (reviewed_release()<>1 or new.epoch=old.epoch))
     begin select raise(abort,'Reviewed monotonic recovery required');end;
     create trigger if not exists recovery_no_update before update on recovery_commands begin select raise(abort,'Recovery receipt is append only');end;
     create trigger if not exists recovery_no_delete before delete on recovery_commands begin select raise(abort,'Recovery receipt is append only');end;`);
  }
  async recover(request:Request):Promise<Response>{
    const deny=(status:number)=>Response.json({error:"Reviewed recovery unavailable"},{status});
    if(request.method!=="POST"||!this.recoveryControl)return deny(503);
    try{
      if(!request.body||!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")??""))return deny(415);
      const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
      try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>FENCE_MAX_BYTES)return deny(413);chunks.push(value);}}finally{await reader.cancel();}
      const body=JSON.parse(Buffer.concat(chunks).toString("utf8")),key=this.recoveryControl;
      if(!isRecoveryRequest(body))return deny(422);
      if(body.workspaceId!==key.workspaceId||body.connectionId!==this.identity.connectionId||body.agentId!==this.identity.agentId)return deny(403);
      if(request.headers.get("cg-control-key-id")!==key.keyId||!verifyControl("CG-RECOVERY/1",key.keyId,key.secret,request.headers.get("cg-control-timestamp")??"",request.headers.get("cg-control-signature")??"",body))return deny(401);
      this.db.exec("begin immediate");
      try{
        const state=this.db.prepare("select epoch,held from security_binding where id=1").get()!,digest=controlDigest(body);
        const prior=this.db.prepare("select * from recovery_commands where id=? or nonce=?").get(body.requestId,body.nonce);
        if(prior&&(prior.id!==body.requestId||prior.digest!==digest))throw Error("Conflicting replay");
        if(body.action==="inspect"){if(state.held!==1)throw Error("Held inspection required");}
        else{
          if(body.bindingsDigest!==recoveryBindingsDigest([{tenantId:this.identity.tenantId,actorId:this.identity.agentId,generation:this.recoveryGeneration}]))throw Error("Inspected bindings or receiver generation changed");
          if(Date.parse(body.approvedUntil!)<=Date.now()||Date.parse(body.approvedUntil!)>Date.now()+600000)throw Error("Review expired");
          if(prior){if(state.held!==0||state.epoch!==body.epoch||prior.fingerprint!==body.fingerprint)throw Error("Superseded recovery");}
          else{
            if(state.held!==1||state.epoch!==body.expectedEpoch)throw Error("Stale inspected epoch");
            this.releaseGuard.active=true;
            try{this.db.prepare("update security_binding set epoch=?,held=0 where id=1").run(body.epoch!);}finally{this.releaseGuard.active=false;}
            this.db.prepare("insert into recovery_commands values(?,?,?,?)").run(body.requestId,body.nonce,digest,body.fingerprint!);
          }
        }
        const now=this.db.prepare("select epoch,held from security_binding where id=1").get()!;
        const ack={protocol:1,kind:"recovery",action:body.action,requestId:body.requestId,nonce:body.nonce,workspaceId:body.workspaceId,connectionId:body.connectionId,agentId:body.agentId,proposalHash:body.proposalHash,observedAt:new Date().toISOString(),bindings:[{tenantId:this.identity.tenantId,actorId:this.identity.agentId,generation:this.recoveryGeneration,epoch:String(now.epoch),held:now.held===1}]};
        this.db.exec("commit");
        if(body.action==="release"){
          if(this.currentFingerprint!==body.fingerprint){this.currentFingerprint=body.fingerprint!;this.configurationRevision++;}
          if(!prior){this.currentGovernance=undefined;this.configurationRevision++;}
        }
        return Response.json(ack,{headers:controlHeaders("CG-RECOVERY-ACK/1",key.keyId,key.secret,ack)});
      }catch{this.db.exec("rollback");return deny(409);}
    }catch{return deny(400);}
  }
  /** Trusted server installation only, like I-WAY's installCybergents. This
   * never clears a hold or grants authority: CG verifies the exact current human-
   * authorized assignment/run/deployment, consent, budget and approvals online.
   */
  configureGovernedAssignment(governance:GovernedAssignment){
    const state=this.db.prepare("select held from security_binding where id=1").get();
    if(!state||state.held!==0)throw Error("Reviewed recovery required before installing new assignment scope");
    if(!governance||![governance.assignmentId,governance.assignmentRunId,governance.deploymentId].every(v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))||!Number.isSafeInteger(governance.assignmentRevision)||governance.assignmentRevision<1)throw Error("Exact governed assignment references required");
    if(canonicalBody(this.currentGovernance??{})!==canonicalBody(governance)){
      this.currentGovernance=Object.freeze({...governance});this.configurationRevision++;
    }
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
    const revision=this.configurationRevision;
    const proposal:CybergentsProposal={agent:{id:this.identity.agentId},credential:{fingerprint:this.currentFingerprint},connectionId:this.identity.connectionId,action:"ledger.credit",resource:"accounts",sensitivity:"protected",destination:"reference-ledger",amount:command.amountCents,recordCount:1,params:{...material,...(this.currentGovernance??{})}};
    return this.adapter.enforce(proposal,command.idempotencyKey,(attemptId,_proposal,validUntil,authorization)=>{
      this.db.exec("begin immediate");
      try{
        if(Date.parse(validUntil)<=Date.now())throw new Error("Execution grant expired");
        if(revision!==this.configurationRevision)throw new Error("Installed assignment changed before final admission");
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
  close(){this.db.exec("PRAGMA wal_checkpoint(TRUNCATE)");this.db.close();}
}
