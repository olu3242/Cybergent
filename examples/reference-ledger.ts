// Independent synthetic reference application. Its SQLite records are the system of record;
// the application uses the universal SDK and has no I-WAY imports or security-engine implementation.
import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {CybergentsAdapter,type CybergentsProposal} from "@/lib/integrations/cybergents-adapter";
type Credit={accountId:string;amountCents:number;expectedVersion:number;idempotencyKey:string};
export class ReferenceLedger {
  private readonly db:DatabaseSync;
  constructor(path:string,private readonly adapter:CybergentsAdapter,private readonly identity:{tenantId:string;connectionId:string;agentId:string;fingerprint:string;governance?:{assignmentId:string;assignmentRevision:number;assignmentRunId:string;deploymentId:string}}){
    this.identity=Object.freeze({...identity,...(identity.governance?{governance:Object.freeze({...identity.governance})}:{})});
    this.db=new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      create table if not exists accounts(tenant_id text not null,id text not null,balance_cents integer not null,version integer not null,primary key(tenant_id,id));
      create table if not exists credits(tenant_id text not null,key text not null,digest text not null,attempt_id text not null unique,receipt text not null,primary key(tenant_id,key));
      create trigger if not exists credits_immutable_update before update on credits begin select raise(abort,'Receipt is append only');end;
      create trigger if not exists credits_immutable_delete before delete on credits begin select raise(abort,'Receipt is append only');end;`);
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
    return this.adapter.enforce(proposal,command.idempotencyKey,async(attemptId,_proposal,validUntil)=>{
      this.db.exec("begin immediate");
      try{
        if(Date.parse(validUntil)<=Date.now())throw new Error("Execution grant expired");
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
