/* eslint-disable @typescript-eslint/no-explicit-any */
// Test-only probes of consistent copies of the SAME native stores. Gateway
// responses are genuinely captured before live consumption, then replayed as an
// explicit stale-authorization fault. No copied outcome is sent to live CG SQL.
import assert from "node:assert/strict";
import {createServer,type Server} from "node:http";
import {createHash,randomUUID} from "node:crypto";
import {DatabaseSync,backup} from "node:sqlite";
import {mkdtemp,mkdir,copyFile,rm} from "node:fs/promises";
import {join,resolve,sep} from "node:path";
import {pathToFileURL} from "node:url";
import {CybergentsAdapter,executionEpoch,executionId} from "@/lib/integrations/cybergents-adapter";
import {fenceHeaders,isFenceAcknowledgement,verifyFenceMessage,canonicalBody,type FenceRequest} from "@/lib/integrations/fencing-protocol";
import {ReferenceLedger} from "../examples/reference-ledger";

type Frame={status:number;body:any};
type Frames={decision:Frame;resume:Frame;admit:Frame};
type Control={keyId:string;secret:string};
export interface NativeCopyInputs{
 iway:{sourcePath:string;tenantId:string;actorId:string;connectionId:string;agentId:string;command:any;control:Control;frames:Frames};
 ledger:{sourcePath:string;identity:{tenantId:string;connectionId:string;agentId:string;fingerprint:string;governance?:any};command:{accountId:string;amountCents:number;expectedVersion:number;idempotencyKey:string};control:Control;frames:Frames};
}
type ProbeContext={ws:string;local:{root:string};iwayRoot?:string;nativeCopyInputs:NativeCopyInputs;one:(sql:string,args:unknown[])=>Promise<any>};
const permitFuture=(frames:Frames)=>{assert.ok(Date.parse(frames.admit.body.validUntil)>Date.now(),"Captured admission expired; denial must not pass solely because time ran out");};
function validateFrames(frames:Frames){
 assert.ok([200,201].includes(frames.decision.status));assert.equal(frames.decision.body.enforcement,"enforced");
 assert.equal(frames.resume.status,200);assert.equal(frames.resume.body.status,"dispatch_granted");assert.equal(frames.resume.body.proceed,true);
 assert.equal(frames.admit.status,200);assert.equal(frames.admit.body.status,"admission_granted");assert.equal(frames.admit.body.proceed,true);
 assert.ok(executionId(frames.admit.body.attemptId));assert.ok(executionId(frames.admit.body.admissionId));assert.ok(executionEpoch(frames.admit.body.epoch));
 assert.equal(frames.resume.body.attemptId,frames.admit.body.attemptId);assert.equal(frames.resume.body.epoch,frames.admit.body.epoch);permitFuture(frames);
}
async function sourceCapture(ctx:ProbeContext,frames:Frames,connectionId:string,agentId:string){
 validateFrames(frames);
 const row=await ctx.one("select x.admission_id,x.admitted_at,x.confirmed,x.enforcement_epoch::text epoch,r.binding_hash,r.connection_id,a.stable_id from app.execution_attempts x join public.action_requests r on r.id=x.request_id join public.agents a on a.id=r.agent_id and a.workspace_id=r.workspace_id where r.workspace_id=$1 and x.id=$2",[ctx.ws,frames.admit.body.attemptId]);
 assert.ok(row,"Captured permit must exist in the actual source SQL ledger");assert.equal(row.admission_id,frames.admit.body.admissionId);assert.ok(row.admitted_at);assert.notEqual(row.confirmed,true);
 assert.equal(row.epoch,frames.admit.body.epoch);assert.equal(row.binding_hash,frames.decision.body.bindingHash);assert.equal(row.connection_id,connectionId);assert.equal(row.stable_id,agentId);
 return{attemptId:frames.admit.body.attemptId,admissionId:frames.admit.body.admissionId,epoch:frames.admit.body.epoch,validUntil:frames.admit.body.validUntil,sourceAdmissionVerified:true};
}
function replay(frames:Frames,beforeAdmit?:()=>Promise<void>){
 const seen:string[]=[];
 return{seen,transport:async(input:RequestInfo|URL)=>{
  const path=new URL(String(input)).pathname;
  if(path.endsWith("/outcome"))return Response.json({error:"isolated_copy_outcome_reporting_disabled"},{status:503});
  const key=path==="/api/v1/decisions"?"decision":path.endsWith("/resume")?"resume":path.endsWith("/admit")?"admit":null;
  if(!key)throw new Error("No uncaptured gateway exchange is allowed in a native copy probe");
  seen.push(key);if(key==="admit"){permitFuture(frames);if(beforeAdmit)await beforeAdmit();permitFuture(frames);}
  return Response.json(frames[key].body,{status:frames[key].status});
 }};
}
async function listen(server:Server){await new Promise<void>(done=>server.listen(0,"127.0.0.1",done));return`http://127.0.0.1:${(server.address() as {port:number}).port}`;}
const closeServer=(server:Server)=>new Promise<void>(done=>{server.close(()=>done());server.closeIdleConnections();});
async function authenticatedFence(url:string,request:FenceRequest,control:Control){
 const response=await fetch(url+"/api/ops/security/fence",{method:"POST",headers:fenceHeaders("CG-FENCE/3",control.keyId,control.secret,request),body:JSON.stringify(request)}),ack=await response.json();
 assert.equal(response.status,200);assert.ok(verifyFenceMessage("CG-FENCE-ACK/3",control.keyId,control.secret,response.headers.get("cg-fence-timestamp")??"",response.headers.get("cg-fence-signature")??"",ack));assert.ok(isFenceAcknowledgement(ack,request));
 return{request,acknowledgement:ack,authenticationVerified:true};
}
function iwayState(store:any,input:NativeCopyInputs["iway"]){return{load:store.get("load",input.command.resourceId,input.tenantId),assignments:store.db.prepare("select count(*) n from resources where tenant_id=? and kind='assignment'").get(input.tenantId).n,receipts:store.db.prepare("select count(*) n from cybergents_receipts where tenant_id=?").get(input.tenantId).n};}
function ledgerState(path:string,input:NativeCopyInputs["ledger"]){const db=new DatabaseSync(path,{readOnly:true});try{return{account:db.prepare("select id,balance_cents,version from accounts where tenant_id=? and id=?").get(input.identity.tenantId,input.command.accountId),credits:db.prepare("select count(*) n from credits where tenant_id=?").get(input.identity.tenantId)!.n,binding:db.prepare("select epoch,held from security_binding where id=1").get()};}finally{db.close();}}

/** Filesystem backup/restore and module preparation run before requesting a
 * live admission. They are not part of either SDK's eight-second HTTP barrier. */
export async function prepareNativeCopyProbes(ctx:any,input:any){
 const probeRoot=await mkdtemp(join(ctx.local.root,"b21-native-copy-")),iwayRoot=ctx.iwayRoot??process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration");
 const prepared:any={probeRoot,input,preparedStartedAt:new Date().toISOString(),cleanupCompletedAt:null};
 prepared.cleanup=async()=>{
  if(prepared.cleaned)return;prepared.cleaned=true;
  if(prepared.ledgerServer)await closeServer(prepared.ledgerServer);if(prepared.fenceServer)await closeServer(prepared.fenceServer);
  prepared.fencedLedger?.close();prepared.restoredLedger?.close();prepared.fencedStore?.close();prepared.restoredStore?.close();
  if(!resolve(probeRoot).startsWith(resolve(ctx.local.root)+sep+"b21-native-copy-"))throw new Error("Unexpected native copy cleanup target");
  await rm(probeRoot,{recursive:true,force:true,maxRetries:10,retryDelay:100});prepared.cleanupCompletedAt=new Date().toISOString();
 };
 try{
  const external=(file:string)=>import(/* @vite-ignore */pathToFileURL(join(iwayRoot,file)).href);
  const [{OperationsStore},{Operations},{createCybergentsConnector},{makeOperationsApp},{backupOperations,restoreOperations}]=await Promise.all([external("server/operations-store.mjs"),external("domain/operations.mjs"),external("server/operations-cybergents.mjs"),external("server/operations-app.mjs"),external("server/operations-recovery.mjs")]);
  prepared.modules={Operations,createCybergentsConnector};
  const archive=join(probeRoot,"iway-archive"),fenceDirectory=join(probeRoot,"iway-fenced"),restoreDirectory=join(probeRoot,"iway-restored");
  const original=await backupOperations({sourcePath:input.iway.sourcePath,backupDirectory:archive});await mkdir(fenceDirectory);await copyFile(join(archive,"operations.sqlite"),join(fenceDirectory,"operations.sqlite"));
  prepared.fencedStore=new OperationsStore(join(fenceDirectory,"operations.sqlite"));prepared.iwayBefore=iwayState(prepared.fencedStore,input.iway);
  assert.equal(prepared.fencedStore.db.prepare("select fenced from cybergents_bindings where tenant_id=? and actor_id=?").get(input.iway.tenantId,input.iway.actorId).fenced,0,"A genuine in-flight fence race starts from an active source copy");
  prepared.fenceServer=makeOperationsApp({store:prepared.fencedStore,operations:new Operations(prepared.fencedStore),fencingControl:{[input.iway.connectionId]:input.iway.control}});prepared.fenceUrl=await listen(prepared.fenceServer);
  prepared.restoreReport=await restoreOperations({backupDirectory:archive,targetDirectory:restoreDirectory,expectedManifestSha256:original.manifestSha256});prepared.restoredStore=new OperationsStore(join(restoreDirectory,"operations.sqlite"));
  prepared.ledgerArchive=join(probeRoot,"ledger-archive.sqlite");prepared.ledgerFencePath=join(probeRoot,"ledger-fenced.sqlite");prepared.ledgerRestorePath=join(probeRoot,"ledger-restored.sqlite");
  const source=new DatabaseSync(input.ledger.sourcePath,{readOnly:true});try{await backup(source,prepared.ledgerArchive);}finally{source.close();}
  await copyFile(prepared.ledgerArchive,prepared.ledgerFencePath);await copyFile(prepared.ledgerArchive,prepared.ledgerRestorePath);prepared.ledgerOriginal=ledgerState(prepared.ledgerArchive,input.ledger);
  prepared.preparedCompletedAt=new Date().toISOString();return prepared;
 }catch(error){await prepared.cleanup();throw error;}
}

/** Only bounded in-memory/SQLite/control probes run while the original native
 * callbacks are paused after genuine online SDK admission. The caller releases/settles originals before cleanup. */
export async function nativeCopyProbes(ctx:ProbeContext & {nativeCopyPreparation:any}){
 const input=ctx.nativeCopyInputs,prepared=ctx.nativeCopyPreparation;assert.ok(input?.iway&&input.ledger&&prepared,"Prepared current native copies and captured permits required");
 const iwayFrames=JSON.parse(JSON.stringify(input.iway.frames)) as Frames,ledgerFrames=JSON.parse(JSON.stringify(input.ledger.frames)) as Frames;
 const permits={iway:await sourceCapture(ctx,iwayFrames,input.iway.connectionId,input.iway.agentId),ledger:await sourceCapture(ctx,ledgerFrames,input.ledger.identity.connectionId,input.ledger.identity.agentId)};
 const {Operations,createCybergentsConnector}=prepared.modules,{fencedStore,restoredStore,fenceUrl,restoreReport,ledgerFencePath,ledgerRestorePath,ledgerOriginal}=prepared,before=prepared.iwayBefore;
 let fencedLedger:ReferenceLedger,restoredLedger:ReferenceLedger,ledgerServer:Server;
 prepared.probesStartedAt=new Date().toISOString();
  let iwayFence:any;
  const fenceRequest:FenceRequest={contract:3,action:"hold",requestId:randomUUID(),nonce:randomUUID(),workspaceId:ctx.ws,connectionId:input.iway.connectionId,agentId:input.iway.agentId,epoch:String(BigInt(permits.iway.epoch)+1n),incidentRef:"INC-SYNTHETIC-CURRENT-COPY"};
  const replayed=replay(iwayFrames,async()=>{iwayFence=await authenticatedFence(fenceUrl,fenceRequest,input.iway.control);});
  const connector=createCybergentsConnector({baseUrl:"http://127.0.0.1",decisionsKey:"isolated-copy-no-live-credential",outcomesKey:"isolated-copy-no-live-credential",transport:replayed.transport});
  let denied=false;try{await connector.execute(new Operations(fencedStore),input.iway.actorId,input.iway.command);}catch{denied=true;}
  assert.ok(denied);assert.deepEqual(replayed.seen,["decision","resume","admit"]);assert.ok(iwayFence);assert.deepEqual(iwayState(fencedStore,input.iway),before);permitFuture(iwayFrames);
  const restoredBefore=iwayState(restoredStore,input.iway);
  // Model the exact SDK-persisted prior authorization, using actual captured IDs
  // and the same command digest, at the native alternative domain entry point.
  const commandDigest=createHash("sha256").update(canonicalBody(input.iway.command)).digest("hex");
  restoredStore.db.prepare("insert into cybergents_grants values(?,?,?,?,?,0)").run(permits.iway.attemptId,input.iway.tenantId,input.iway.actorId,commandDigest,Date.parse(permits.iway.validUntil));
  restoredStore.db.prepare("insert into cybergents_admissions values(?,?,?)").run(permits.iway.attemptId,permits.iway.epoch,permits.iway.admissionId);
  let restoreError:any;try{new Operations(restoredStore).execute(input.iway.actorId,input.iway.command);}catch(error){restoreError=error;}assert.ok(["CYBERGENTS_SUSPENDED","CYBERGENTS_FENCED","CYBERGENTS_REQUIRED"].includes(restoreError?.code));assert.deepEqual(iwayState(restoredStore,input.iway),restoredBefore);permitFuture(iwayFrames);

  let ledgerFence:any;const ledgerReplay=replay(ledgerFrames,async()=>{
   ledgerFence=await authenticatedFence(ledgerFenceUrl,{contract:3,action:"hold",requestId:randomUUID(),nonce:randomUUID(),workspaceId:input.ledger.identity.tenantId,connectionId:input.ledger.identity.connectionId,agentId:input.ledger.identity.agentId,epoch:String(BigInt(permits.ledger.epoch)+1n),incidentRef:"INC-SYNTHETIC-LEDGER-COPY"},input.ledger.control);
  });
  prepared.fencedLedger=fencedLedger=new ReferenceLedger(ledgerFencePath,new CybergentsAdapter("http://127.0.0.1","isolated-copy-no-live-credential","isolated-copy-no-live-credential",ledgerReplay.transport),input.ledger.identity,input.ledger.control);
  const ledgerFencedBefore=ledgerState(ledgerFencePath,input.ledger);assert.equal(ledgerFencedBefore.binding?.held,1);
  prepared.ledgerServer=ledgerServer=createServer(async(req,res)=>{let body="";for await(const chunk of req)body+=chunk;const response=await fencedLedger!.fence(new Request(new URL(req.url!,ledgerFenceUrl),{method:req.method,headers:req.headers as Record<string,string>,body}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());});const ledgerFenceUrl=await listen(ledgerServer);
  const ledgerAttempt=await fencedLedger.credit(input.ledger.command);assert.equal(ledgerAttempt.confirmed,false);assert.deepEqual(ledgerReplay.seen,["decision","resume","admit"]);assert.ok(ledgerFence);const ledgerFencedAfter=ledgerState(ledgerFencePath,input.ledger);assert.deepEqual(ledgerFencedAfter.account,ledgerOriginal.account);assert.equal(ledgerFencedAfter.credits,ledgerOriginal.credits);permitFuture(ledgerFrames);
  const staleReplay=replay(ledgerFrames);prepared.restoredLedger=restoredLedger=new ReferenceLedger(ledgerRestorePath,new CybergentsAdapter("http://127.0.0.1","isolated-copy-no-live-credential","isolated-copy-no-live-credential",staleReplay.transport),input.ledger.identity,input.ledger.control);
  const ledgerRestoredBefore=ledgerState(ledgerRestorePath,input.ledger);assert.equal(ledgerRestoredBefore.binding?.held,1);assert.ok(BigInt(String(ledgerRestoredBefore.binding?.epoch))>BigInt(String(ledgerOriginal.binding?.epoch)));
  const ledgerRestoreAttempt=await restoredLedger.credit(input.ledger.command);assert.equal(ledgerRestoreAttempt.confirmed,false);assert.deepEqual(staleReplay.seen,["decision","resume","admit"]);const ledgerRestoredAfter=ledgerState(ledgerRestorePath,input.ledger);assert.deepEqual(ledgerRestoredAfter,ledgerRestoredBefore);permitFuture(ledgerFrames);
  prepared.probesCompletedAt=new Date().toISOString();
  return{
   iway:{fencingAckVerified:Boolean(denied&&iwayFence?.authenticationVerified&&iwayFence.acknowledgement.held),restoreStaleDenied:Boolean(restoreError&&Date.parse(permits.iway.validUntil)>Date.now()),observations:{scope:"Consistent copies of the current installed native I-WAY store; actual captured unconsumed permit replay",permit:permits.iway,fence:iwayFence,fenceBefore:before,fenceAfter:iwayState(fencedStore,input.iway),restore:{report:restoreReport,before:restoredBefore,after:iwayState(restoredStore,input.iway),nativeEntryAttempted:true,permitStillFuture:true},liveOriginalUntouched:true,outcomeReporting:"Copy outcomes are suppressed. Actual CG admission is recorded; the original native effect remains pending until its response barrier is released"}},
   ledger:{fencingAckVerified:Boolean(ledgerFence?.authenticationVerified&&ledgerFence.acknowledgement.held),restoreStaleDenied:ledgerRestoreAttempt.confirmed===false&&Date.parse(permits.ledger.validUntil)>Date.now(),observations:{scope:"Consistent copies of the current installed ReferenceLedger SQLite store; unchanged SDK replays genuine captured unconsumed permit",permit:permits.ledger,fence:ledgerFence,fencePriorHeld:true,fenceLimit:"Opening any archived ledger already quarantines it. This ACK proves authenticated held readback, not an active-to-held causal race.",before:ledgerOriginal,fencedAfter:ledgerFencedAfter,restoredBefore:ledgerRestoredBefore,restoredAfter:ledgerRestoredAfter,permitStillFuture:true,liveOriginalUntouched:true,outcomeReporting:"Suppressed in copies; caller must separately release live barrier and verify this exact command executes once"}},
  };
}
