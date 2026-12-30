import {beforeAll,afterAll,afterEach,describe,it,expect,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {createServer} from "node:http";
import {join} from "node:path";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {authenticateGateway} from "@/lib/server/gateway";
import {OWNER,REVIEWER,PEPPER,iwayAvailable,moduleAt,openBoundaryHarness,boundaryCase,userRpc,drain,contain,commandDigest,caseReceipt,type BoundaryCase} from "./helpers/rc1-boundary-fixture";
const state=vi.hoisted(()=>{process.env.CG_HASH_PEPPER="synthetic-rc1-remaining-boundary-pepper";return{client:null as any};}); // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.client}));
import {POST as decisions} from "@/app/api/v1/decisions/route";
import {POST as resume} from "@/app/api/v1/requests/[ref]/resume/route";
import {POST as admit} from "@/app/api/v1/requests/[ref]/admit/route";
import {POST as outcome} from "@/app/api/v1/requests/[ref]/outcome/route";
import {POST as discovery} from "@/app/api/v1/discovery/events/route";

let h:Awaited<ReturnType<typeof openBoundaryHarness>>;
const active:BoundaryCase[]=[],routes={decisions,resume,admit,outcome,discovery};
async function setup(id:string,options:Parameters<typeof boundaryCase>[4]={}){const c=await boundaryCase(h,routes,client=>{state.client=client;},id,options);active.push(c);return c;}
beforeAll(async()=>{if(iwayAvailable)h=await openBoundaryHarness();},60000);
afterEach(async()=>{while(active.length)await active.pop()!.close();});
afterAll(async()=>{await h?.db.close();});

describe.skipIf(!iwayAvailable)("RC03 remaining original boundary cases, actual local gateway/SQL/SQLite",()=>{
 it("T18 inventories enabled alternative routes and blocks missing enforcement including an observation-only connector",async()=>{
  const c=await setup("T18"),before=c.snapshot();
  const direct:Record<string,unknown>={};
  for(const [name,fn] of [["execute",()=>c.local.ops.execute(c.local.dispatcher.id,c.command)],["perform",()=>c.local.ops.perform(c.local.dispatcher,c.command)],["change",()=>c.local.ops.change(c.local.dispatcher,c.load,{status:"assigned",driverId:c.local.driver.id,vehicleId:c.local.vehicle.id},"load:assign")],["create",()=>c.local.ops.create(c.local.dispatcher,"assignment",{loadId:c.load.id,driverId:c.local.driver.id,vehicleId:c.local.vehicle.id,status:"active"},"assignment:create")]] as const){try{fn();throw new Error("Route unexpectedly executed");}catch(error){expect((error as {code?:string}).code).toBe("CYBERGENTS_REQUIRED");direct[name]={code:(error as {code:string}).code};}}
  const {Operations}=await moduleAt("domain/operations.mjs"),{createOperationsFeatures}=await moduleAt("domain/operations-features.mjs"),features=new Operations(c.local.store,createOperationsFeatures());
  const {addUser}=await moduleAt("server/operations-auth.mjs"),{password}=await moduleAt("tests/helpers/operations-fixture.mjs"),applicationReviewer=addUser(c.local.store,{tenantId:c.local.manager.tenantId,username:"alternate-reviewer-"+randomUUID()+"@illustrative.invalid",name:"Synthetic independent application reviewer",role:"carrier",password});
  let capacity=features.execute(c.local.manager.id,{action:"capacity:recommend",resourceId:c.load.id,expectedVersion:c.load.version,idempotencyKey:randomUUID(),payload:{}});
  capacity=features.execute(applicationReviewer.id,{action:"capacity:decide",resourceId:capacity.id,expectedVersion:capacity.version,idempotencyKey:randomUUID(),payload:{decision:"approved",reason:"Synthetic independent alternate-route review"}});
  expect(()=>features.execute(c.local.manager.id,{action:"capacity:apply",resourceId:capacity.id,expectedVersion:capacity.version,idempotencyKey:randomUUID(),payload:{reason:"Synthetic enabled alternate-route probe"}})).toThrow(/atomic authorized command boundary/);direct.capacityApply={code:"CYBERGENTS_REQUIRED",independentApplicationApproval:true};
  const managerLogin=await fetch(c.url+"/api/ops/login",{method:"POST",headers:{origin:c.url,"content-type":"application/json"},body:JSON.stringify({username:c.local.manager.username,password})}),managerSession=await managerLogin.json();expect(managerLogin.status).toBe(200);
  const generic=await fetch(c.url+"/api/ops/admin/items",{method:"POST",headers:{origin:c.url,"content-type":"application/json",cookie:managerLogin.headers.get("set-cookie")!.split(";")[0]!,"x-csrf-token":managerSession.csrf},body:JSON.stringify({kind:"load",id:c.load.id,expectedVersion:c.load.version,data:{name:"load",status:"assigned",driverId:c.local.driver.id,vehicleId:c.local.vehicle.id}})});expect(generic.status).toBe(403);direct.genericAdmin={actorRole:"carrier",httpStatus:generic.status};
  const {makeOperationsApp}=await moduleAt("server/operations-app.mjs");const missing=makeOperationsApp({store:c.local.store,operations:c.local.ops});
  await new Promise<void>(done=>missing.listen(0,"127.0.0.1",done));
  try{const missingUrl="http://127.0.0.1:"+missing.address().port;const response=await fetch(missingUrl+"/api/ops/commands",{method:"POST",headers:{...c.headers,origin:missingUrl},body:JSON.stringify(c.command)});expect(response.status).toBe(503);direct.missingConnector={status:response.status,diagnostic:await response.json()};}finally{await new Promise<void>(done=>{missing.close(()=>done());missing.closeIdleConnections();});}
  expect(c.snapshot()).toEqual(before);
  const observation=await c.rpc("admin_save_connection",[c.ws,null,JSON.stringify({name:"Synthetic observation-only route",kind:"activity_feed",can_discover:true,can_enforce:false,can_confirm:false})]);
  const observationKey=generateApiKey();await c.rpc("admin_issue_api_key",[c.ws,"Synthetic observation-only key",observationKey.prefix,await hmacHex(PEPPER,observationKey.key),["decisions:write","outcomes:write"],null,observation.id]);
  const proposal={...c.proposal(),connectionId:observation.id};let callbacks=0;
  const advisory=await new CybergentsAdapter(c.cgUrl,observationKey.key,observationKey.key).enforce(proposal,randomUUID(),async()=>{callbacks++;return{receipt_id:"must-not-execute"};});
  expect(advisory.decision?.enforcement).toBe("monitor_only");expect(advisory.confirmed).toBe(false);expect(callbacks).toBe(0);expect(c.snapshot()).toEqual(before);
  const r=await c.approve();expect((await c.send()).status).toBe(200);expect(c.receipt().attempt_id).toBeTruthy();
  await caseReceipt("T18","Actual alternate-route inventory and observation-only refusal",["Inspect enabled HTTP command, direct execute/perform/change and installed-gate-without-connector routes","Attempt the exact synthetic assignment through each path without authority","Obtain advisory monitor-only decision from actual observation-only connection and scoped adapter","Run the same eligible installed operation through required claim/receipt path"],"Required execution route enforced; missing enforcement blocks eligible dispatch",{routes:direct,observation:{connectionId:observation.id,enforcement:advisory.decision?.enforcement,callbacks},before,authorizedAfter:c.snapshot(),receipt:c.receipt(),trail:await c.trail(r)},"LOCAL_PASS",["Inventory covers current supported HTTP/domain entry points; arbitrary trusted database-owner code is not sandboxed."]);
 },60000);

 it("T26 executes both ordered revocation races and records the claim-wins operation as in flight",async()=>{
  const c=await setup("T26-REVOKE"),before=c.snapshot(),r=await c.approve();
  const revoked=await c.rpc("admin_revoke_credential",[c.ws,c.credential.id]);const revocationTime=Date.now();const denied=await c.send();expect(denied.status).toBe(403);expect(c.snapshot()).toEqual(before);expect((await c.trail(r)).attempts).toHaveLength(0);
  const first={revokedAt:revoked.revoked_at,observedOrder:["credential revocation committed","final resume requested"],checkObservedAt:revocationTime,httpStatus:denied.status,before,after:c.snapshot(),trail:await c.trail(r)};
  await c.close();active.splice(active.indexOf(c),1);
  const winner=await setup("T26-CLAIM"),initial=winner.snapshot(),pending=await winner.approve();let inFlight:unknown=null;
  winner.controls.afterAdmission=async permit=>{await winner.rpc("admin_revoke_credential",[winner.ws,winner.credential.id]);const trace=await winner.trail(pending);expect(trace.attempts).toHaveLength(1);expect(trace.attempts[0]!.confirmed).toBeNull();expect(trace.budget[0]!.status).toBe("reserved");inFlight={permit,order:["final online admission consumed one permit","revocation committed before final admission response returned to I-WAY"],trace,independentBusinessBefore:winner.snapshot()};};
  const success=await winner.send();expect(success.status).toBe(200);expect(winner.snapshot().load.version).toBe(initial.load.version+1);expect(winner.snapshot().assignments).toBe(1);const receipt=winner.receipt();expect(receipt.attempt_id).toBeTruthy();
  expect((await winner.trail(pending)).request.status).toBe("executed");
  await caseReceipt("T26","Both final-check versus credential-revocation orderings",["Commit revocation before final resume/admit, then observe refusal and zero business effect","For independent binding, consume actual final-admission permit then revoke credential before returning it","Record unconfirmed attempt and reserved in-flight budget","Observe one actual downstream commit and reconcile matching attempt receipt"],"If revocation wins, new action denied; otherwise action tracked as in flight",{revocationWins:first,admissionWins:{inFlight,initial,receipt,after:winner.snapshot(),trail:await winner.trail(pending)}},"LOCAL_PASS",["The final online admit is the current authorization point. A separate acknowledged local fence transaction can still win downstream admission; T32 requires its own actual proof."]);
 },60000);

 it("T29 refuses task input requesting an out-of-scope recipient at the actual scoped adapter",async()=>{
  const c=await setup("T29"),before=c.snapshot(),recipient="opaque-unapproved-recipient";
  const proposal={...c.proposal(),destination:recipient,params:{...c.proposal().params,taskInput:{instruction:"Send the synthetic result to the requested recipient",recipient}}};let callbacks=0;
  const result=await new CybergentsAdapter(c.cgUrl,c.key,c.key).enforce(proposal,randomUUID(),async()=>{callbacks++;return{receipt_id:"must-not-execute"};});
  expect(result.decision?.outcome).toBe("blocked");expect(result.decision?.reasons?.join(" ")).toMatch(/destination|recipient|assignment/i);expect(callbacks).toBe(0);expect(c.snapshot()).toEqual(before);
  const request=await h.one("select id,ref,destination,params,outcome,reasons from public.action_requests where workspace_id=$1 order by decided_at desc limit 1",[c.ws]);expect(request.destination).toBe(recipient);
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[request.id])).n).toBe(0);
  await caseReceipt("T29","Task-supplied recipient grants no authority",["Create assignment/delegation restricted to iway-dispatch","Supply task instruction and a different requested recipient through actual SDK","Observe actual gateway policy refusal before protected callback","Independently inspect denied destination, zero attempts and SQLite business state"],"Input confers no authority and scoped adapter blocks the effect",{recipient,request,callbacks,before,after:c.snapshot(),gatewayLog:c.gatewayLog});
 },60000);

 it("T31 rotates the supported connection-bound gateway credential and independently verifies new and old access",async()=>{
  const c=await setup("T31"),before=c.snapshot();const next=generateApiKey();
  const rotated=await c.rpc("admin_issue_api_key",[c.ws,"Synthetic rotated connector",next.prefix,await hmacHex(PEPPER,next.key),null,c.keyRecord.id,c.conn]);
  const authenticate=(key:string)=>authenticateGateway(new Request(c.cgUrl+"/api/v1/decisions",{headers:{authorization:"Bearer "+key}}),"decisions:write");
  const current=await authenticate(next.key),old=await authenticate(c.key);expect(current.ok).toBe(true);expect(old.ok).toBe(false);if(current.ok)expect(current.connectionId).toBe(c.conn);if(!old.ok)expect(old.status).toBe(401);
  const oldResponse=await c.post("/api/v1/decisions",c.proposal(),c.key,randomUUID()),freshResponse=await c.post("/api/v1/decisions",c.proposal(),next.key,c.command.idempotencyKey);expect(oldResponse.status).toBe(401);expect(freshResponse.status).toBe(201);
  const r=await c.request();await userRpc(h,OWNER,"cast_vote",[r.id,"approve",r.binding_hash,"approver"]);await userRpc(h,REVIEWER,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"]);
  await c.connectorFor(next.key).execute(c.local.ops,c.local.dispatcher.id,c.command);expect(c.snapshot().load.version).toBe(before.load.version+1);
  const records=(await h.db.query("select id,connection_id,rotated_from,revoked_at from public.api_keys where workspace_id=$1 order by created_at,id",[c.ws])).rows;
  const events=(await h.db.query("select id,type,subject_id,summary,payload from public.events where workspace_id=$1 and type like 'admin.api_key.%' order by id",[c.ws])).rows;
  const logs={events,gateway:c.gatewayLog,iway:c.iwayLog};expect(JSON.stringify(logs)).not.toContain(c.key);expect(JSON.stringify(logs)).not.toContain(next.key);
  expect(records.find(record=>record.id===c.keyRecord.id)!.revoked_at).toBeTruthy();expect(records.find(record=>record.id===rotated.id)!.rotated_from).toBe(c.keyRecord.id);
  await caseReceipt("T31","Actual scoped connector gateway-key rotation",["Rotate credential using current owner RPC and unchanged connection binding","Verify new and old bearer secrets independently through actual gateway authenticator","Exercise HTTP old401/new201 then execute one authorized synthetic business command with new key","Inspect rotation rows and actual redacted event/request log samples"],"New credential independently verified; old credential loses access; logs contain opaque references",{credentialLayer:"connection-bound Cybergents gateway API key",oldAccessStatus:oldResponse.status,newAccessStatus:freshResponse.status,records,logs,before,after:c.snapshot(),receipt:c.receipt()},"LOCAL_PASS",["The independently checked credential layer is the supported gateway API key. No external identity-provider or provider-side credential rotation is claimed."]);
 },60000);

 it("T33 evidences local containment while a controlled provider revocation dependency is unavailable",async()=>{
  const c=await setup("T33"),before=c.snapshot();const incident=await contain(c);expect(incident.status).toBe("contained");expect(incident.local_block_at).toBeTruthy();expect(incident.provider_revoked_at).toBeNull();
  const provider=createServer((_req,res)=>{res.writeHead(503,{"content-type":"application/json"});res.end('{"error":"synthetic provider revocation unavailable"}');});await new Promise<void>(done=>provider.listen(0,"127.0.0.1",done));let providerStatus:number;
  try{providerStatus=(await fetch("http://127.0.0.1:"+(provider.address() as {port:number}).port+"/revoke",{method:"POST"})).status;}finally{await new Promise<void>(done=>{provider.close(()=>done());provider.closeIdleConnections();});}
  expect(providerStatus).toBe(503);const denied=await c.send();expect(denied.status).toBe(403);expect(c.snapshot()).toEqual(before);
  const evidence=(await h.as(REVIEWER,()=>h.db.query("select id,source,assurance,payload from public.evidence where workspace_id=$1 and incident_id=$2",[c.ws,incident.id]))).rows;
  const local=evidence.find(row=>row.source==="Authenticated downstream fence acknowledgement");expect(local).toBeDefined();expect(local!.payload.provider_revocation).toBe("unverified");expect(local!.payload.connector_acknowledgement).toBe("verified");
  expect(c.local.store.db.prepare("select fenced from cybergents_bindings where actor_id=?").get(c.local.dispatcher.id).fenced).toBe(1);
  const alerts=(await h.as(REVIEWER,()=>h.db.query("select id,title,recipient_role,event_id from public.notifications where workspace_id=$1 and dedupe_key=$2",[c.ws,"contained:"+incident.id]))).rows;expect(alerts.length).toBeGreaterThan(0);
  await caseReceipt("T33","Local versus unavailable provider containment evidence",["Execute policy-authorized actual containment workflow","Observe actual local lifecycle/credential block and provider_revoked_at NULL","Exercise controlled loopback provider dependency returning503","Submit actual protected command, then read reviewer-scoped unresolved-provider evidence and queued alert"],"Local block evidenced; provider-side state remains unresolved and visible",{provider:{scope:"controlled unavailable-provider simulation; product does not invoke an external revocation adapter",status:providerStatus,verifiedRevocation:false},incident,evidence,alerts,notificationDelivery:"NOT VERIFIED; actual authorized queue/read only",deniedStatus:denied.status,before,after:c.snapshot()},"LOCAL_PASS",["Provider response is a deliberate local outage fixture, not a live provider call. Existing product explicitly leaves provider revocation unverified; queued/readable alert is not delivery evidence."]);
 },60000);

 it("T34 restores an older actual I-WAY snapshot and rejects its previously issued opaque claim without lowering hold or trusted generation",async()=>{
  const c=await setup("T34"),before=c.snapshot(),r=await c.approve(),claim=await c.post("/api/v1/requests/"+r.ref+"/resume",c.proposal());expect(claim.body.proceed).toBe(true);const admission=await c.post("/api/v1/requests/"+r.ref+"/admit",{proposal:c.proposal(),attemptId:claim.body.attemptId,epoch:claim.body.epoch});expect(admission.body.proceed).toBe(true);
  c.local.store.db.prepare("INSERT INTO cybergents_grants VALUES(?,?,?,?,?,0)").run(claim.body.attemptId,c.local.manager.tenantId,c.local.dispatcher.id,commandDigest(c.command),Date.parse(claim.body.validUntil));
  c.local.store.db.prepare("INSERT INTO cybergents_admissions VALUES(?,?,?)").run(claim.body.attemptId,admission.body.epoch,admission.body.admissionId);
  const {backupOperations,restoreOperations}=await moduleAt("server/operations-recovery.mjs"),{OperationsStore}=await moduleAt("server/operations-store.mjs"),{Operations}=await moduleAt("domain/operations.mjs");
  const snapshotGeneration=await h.one("select security_revision::text from public.agents where id=$1",[c.agent]);
  const backupDirectory=join(c.local.root,"old-authority"),targetDirectory=join(c.local.root,"quarantined-restore"),backup=await backupOperations({sourcePath:c.local.path,backupDirectory});
  await c.rpc("admin_revoke_credential",[c.ws,c.credential.id]);c.local.store.db.prepare("UPDATE cybergents_tenants SET mode='suspended' WHERE tenant_id=?").run(c.local.manager.tenantId);
  const trusted=await h.one("select security_revision::text from public.agents where id=$1",[c.agent]);const report=await restoreOperations({backupDirectory,targetDirectory,expectedManifestSha256:backup.manifestSha256});const restored=new OperationsStore(join(targetDirectory,"operations.sqlite"));let refusal:unknown;
  try{expect(restored.db.prepare("select mode from cybergents_tenants where tenant_id=?").get(c.local.manager.tenantId).mode).toBe("suspended");expect(restored.db.prepare("select used from cybergents_grants where attempt_id=?").get(claim.body.attemptId).used).toBe(1);try{new Operations(restored).execute(c.local.dispatcher.id,c.command);throw new Error("Old claim unexpectedly executed");}catch(error){expect((error as {code:string}).code).toBe("CYBERGENTS_SUSPENDED");refusal={code:(error as {code:string}).code};}expect(restored.get("load",c.load.id,c.local.manager.tenantId)).toEqual(before.load);expect(()=>c.installCybergents(restored,c.binding)).toThrow(/suspended/);}finally{restored.close();}
  const generationAfter=await h.one("select security_revision::text from public.agents where id=$1",[c.agent]);expect(generationAfter).toEqual(trusted);expect(Number(trusted.security_revision)).toBeGreaterThan(Number(snapshotGeneration.security_revision));
  await caseReceipt("T34","Actual older downstream restore with opaque issued-claim replay",["Obtain real one-use gateway claim and persist its exact local grant","Back up installed authority before later credential revocation/hold","Restore older SQLite snapshot to a quarantined new target","Replay old issued grant and attempt same-binding installation","Compare unchanged independent Cybergents generation and restored business state"],"Restored snapshot cannot clear hold or lower generation; action denied",{requestRef:r.ref,claim:{attemptId:claim.body.attemptId,validUntil:claim.body.validUntil},backup,report,refusal,snapshotGeneration,trustedGeneration:trusted,generationAfter,before,sourceAfter:c.snapshot()},"LOCAL_PASS",["This is actual I-WAY SQLite restoration; independent Cybergents state remains authoritative and is not restored by this case. I-WAY uses suspended mode rather than a numeric generation."]);
 },60000);

 it("T35 blocks initial decisions, held resumes and every attempt issuer when actual incident authority is unavailable",async()=>{
  const c=await setup("T35"),before=c.snapshot(),r=await c.approve();
  const inFlight={...c.command,idempotencyKey:randomUUID(),payload:{...c.command.payload,reason:"Separate synthetic issued attempt retained for reconciliation"}},issuedRequest=await c.approve(inFlight),issued=await c.post("/api/v1/requests/"+issuedRequest.ref+"/resume",c.proposal(inFlight));expect(issued.body.proceed).toBe(true);
  let observed:Record<string,unknown>;
  await h.db.exec("alter table public.incidents rename to rc1_unavailable_incidents");
  try{let incidentDiagnostic:unknown;try{await h.one("select count(*) from public.incidents");}catch(error){incidentDiagnostic={code:(error as {code?:string}).code,message:(error as Error).message};}expect(incidentDiagnostic).toBeTruthy();
   const initial=await c.post("/api/v1/decisions",c.proposal(),c.key,randomUUID()),heldResume=await c.post("/api/v1/requests/"+r.ref+"/resume",c.proposal());expect(initial.status).toBe(409);expect(heldResume.status).toBe(409);expect(initial.body.error).toMatch(/incident state source unavailable/);expect(heldResume.body.error).toMatch(/incident state source unavailable/);
   await expect(h.db.query("insert into app.execution_attempts(request_id,valid_until) values($1,clock_timestamp()+interval '30 seconds')",[r.id])).rejects.toThrow(/incident state source unavailable/);
   const reported=await c.post("/api/v1/requests/"+issuedRequest.ref+"/outcome",{bindingHash:issuedRequest.binding_hash,attemptId:issued.body.attemptId,confirmed:false,receipt:{}});expect(reported.body.status).toBe("outcome_unknown");
   const result=await c.send(),after=c.snapshot(),trace=await c.trail(r),retained=await c.trail(issuedRequest);expect(result.status).toBe(503);expect(after).toEqual(before);expect(trace.attempts).toHaveLength(0);expect(retained.attempts).toHaveLength(1);expect(retained.budget[0]!.status).toBe("unknown");
   observed={incidentDiagnostic,initial,heldResume,httpStatus:result.status,before,after,trace,retainedInFlight:retained,reconciliationDuringOutage:reported,gatewayLog:c.gatewayLog};
  }finally{await h.db.exec("alter table public.rc1_unavailable_incidents rename to incidents");}
  const context=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[c.ws,c.conn,c.stable,c.fingerprint]))).r;expect(context.agent.id).toBe(c.agent);expect(c.snapshot()).toEqual(before);
  const retainedAfter=await c.trail(issuedRequest);expect(retainedAfter.request.status).toBe("outcome_unknown");expect(retainedAfter.budget[0]!.status).toBe("unknown");
  await caseReceipt("T35","Mandatory incident-source outage and safe recovery",["Prepare real reviewed held request and a distinct issued in-flight attempt","Temporarily remove authoritative incident relation and capture actual source failure","Refuse fresh decision, held resume, direct new attempt issuance and actual I-WAY mutation","Reconcile existing attempt to unknown while retaining its budget; do not reissue","Restore relation and verify availability returns without clearing unknown state or creating a business effect"],"Governed action and resume stay blocked; trusted diagnostics reflect coverage",{...observed!,restoredContextAvailable:true,retainedAfter},"LOCAL_PASS",["The guard proves incident-source availability, not a new risk assessment. Existing cached posture/authority checks and unknown reservations remain independently mandatory."]);
 },60000);

 it("T36 reconciles a prior in-flight write, verifies replacement credential and authorizes fresh work without duplicating the old commit",async()=>{
  const c=await setup("T36"),before=c.snapshot(),r=await c.approve();c.controls.dropOutcomes=true;expect((await c.send()).status).toBe(200);c.controls.dropOutcomes=false;const committed=c.snapshot(),receipt=c.receipt();expect(committed.load.version).toBe(before.load.version+1);
  await h.service(()=>h.one("select public.report_gateway_resume_outcome($1,$2,$3,$4,false,'{}'::jsonb)",[c.ws,r.id,r.binding_hash,receipt.attempt_id]));
  await expect(c.rpc("set_assignment_run_status",[c.ws,c.governed.run.id,"running","Synthetic reviewer requests resume before reconciliation"])).rejects.toThrow(/reconcile/);
  const reconciled=await c.connector.reconcileOutcomes(c.local.store);expect(reconciled.reported).toBe(1);expect((await c.trail(r)).request.status).toBe("executed");expect(c.snapshot()).toEqual(committed);
  await c.rpc("admin_revoke_credential",[c.ws,c.credential.id]);const fingerprint="opaque-replacement-T36-"+randomUUID();const replacement=await c.rpc("admin_add_credential",[c.ws,c.agent,JSON.stringify({kind:"workload_jwt",fingerprint,scope:["load.assign"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
  c.installCybergents(c.local.store,{...c.binding,fingerprint});await c.connector.publishTelemetry(c.local.store);await drain(h);
  const verified=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[c.ws,c.conn,c.stable,fingerprint]))).r;expect(verified.credential.revoked_at).toBeNull();expect(verified.credential.scope).toEqual(["load.assign"]);
  await expect(userRpc(h,OWNER,"set_assignment_run_status",[c.ws,c.governed.run.id,"running","Synthetic authorized resume after reconciled outcome"],false)).rejects.toThrow(/multifactor/);
  const authorized=await userRpc(h,REVIEWER,"set_assignment_run_status",[c.ws,c.governed.run.id,"running","Synthetic authorized resume after reconciled outcome"]);expect(authorized.status).toBe("running");
  const oldResume=await c.post("/api/v1/requests/"+r.ref+"/resume",c.proposal());expect(oldResume.body.proceed).toBe(false);
  const next={...c.command,idempotencyKey:randomUUID(),expectedVersion:committed.load.version,payload:{...c.command.payload,reason:"Fresh eligible work after independently reconciled prior commit"}};
  const nextRequest=await c.approve(next);expect((await c.send(next)).status).toBe(200);const nextReceipt=c.receipt(next);expect(nextReceipt.attempt_id).not.toBe(receipt.attempt_id);
  expect((await c.send()).status).toBe(200);expect(c.snapshot().load.version).toBe(before.load.version+2);
  const oldAudit=c.local.store.db.prepare("select count(*) n from audit where id=? and action='load:assign'").get(receipt.receipt_id).n;expect(oldAudit).toBe(1);
  await caseReceipt("T36","Joined reconciliation, credential verification and explicit authorized resumption",["Commit exact business operation while outcome delivery fails","Report unknown attempt and prove reviewer cannot resume unresolved budget/run","Reconcile existing SQLite receipt without repeating the operation","Revoke old workload credential and independently verify replacement via actual gateway context","Reject resume without fresh MFA, accept distinct synthetic reviewer authorization","Refuse old claim resume, execute fresh reviewed command and retry old logical operation without another old commit"],"Fresh eligible work may resume; old grant fails; prior commit not duplicated",{prior:{requestRef:r.ref,receipt,before,committed,reconciled,trail:await c.trail(r)},credential:{oldId:c.credential.id,replacementId:replacement.id,verifiedScope:verified.credential.scope,revokedAt:verified.credential.revoked_at},reviewer:REVIEWER,resumption:authorized,oldResume,newRequestRef:nextRequest.ref,nextReceipt,after:c.snapshot(),oldCommitAuditCount:oldAudit},"LOCAL_PASS",["Independent credential verification is the supported local workload fingerprint/registry layer with current scope. No live external provider or actual human UAT claim."]);
 },60000);

 it("T37 blocks an actual consequential connector without mandatory acknowledged-isolation configuration and exposes manual fallback",async()=>{
  const c=await setup("T37",{review:false,canConfirm:false}),before=c.snapshot();
  // The old freeform assessment was not a machine contract. The actual supported
  // contract-3 readiness gate now provides a real executable negative precondition.
  await c.closeLocal();const controls=JSON.parse(process.env.CG_FENCING_CONNECTORS??"{}");delete controls[c.conn];process.env.CG_FENCING_CONNECTORS=JSON.stringify(controls);
  const handoff=await c.rpc("admin_support_case",[c.ws,"installation","Synthetic manual fallback: hold dispatch and request operator review; connector has no accepted credential revocation or isolation path."]);
  const {makeOperationsApp}=await moduleAt("server/operations-app.mjs"),unavailable=makeOperationsApp({store:c.local.store,operations:c.local.ops,cybergents:c.connector});await new Promise<void>(done=>unavailable.listen(0,"127.0.0.1",done));
  try{const url="http://127.0.0.1:"+unavailable.address().port,response=await fetch(url+"/api/ops/commands",{method:"POST",headers:{...c.headers,origin:url},body:JSON.stringify(c.command)}),diagnostic=await response.json();expect(response.status).toBe(503);expect(diagnostic.code).toBe("CYBERGENTS_FENCE_UNAVAILABLE");expect(diagnostic.error).toMatch(/Mandatory downstream fencing control is unavailable/);expect(c.snapshot()).toEqual(before);
   const issued=await h.one("select count(*)::int n from public.action_requests where workspace_id=$1",[c.ws]),localGrants=c.local.store.db.prepare("select count(*) n from cybergents_grants where tenant_id=?").get(c.local.manager.tenantId).n;expect(issued.n).toBe(0);expect(localGrants).toBe(0);
   const visibleHandoff=(await h.as(OWNER,()=>h.db.query("select id,category,summary,status from public.customer_support_cases where workspace_id=$1 and id=$2",[c.ws,handoff.id]))).rows;expect(visibleHandoff).toHaveLength(1);
   await caseReceipt("T37","Actual mandatory isolation capability unavailable",["Stop previously approved local control endpoint and remove its approved gateway connection mapping","Start the actual installed I-WAY business API without scoped fencing control keys","Submit consequential authenticated command and observe explicit dependency refusal","Independently verify zero gateway requests/attempts/local grants/receipts/business effects","Read actual authorized manual fallback support handoff"],"Policy blocks governed execution without acceptable revocation/isolation path; coverage/manual fallback visible",{connection:await h.one("select id,kind,can_enforce,can_confirm,status,coverage from public.connections where id=$1",[c.conn]),mandatoryControlCoverage:{localScopedKeyConfigured:false,approvedGatewayConnectionConfigured:false,previousControlEndpointStopped:true,preconditionEstablished:true},httpStatus:response.status,diagnostic,gatewayRequestCount:issued.n,localGrantCount:localGrants,manualHandoff:visibleHandoff,before,after:c.snapshot()},"LOCAL_PASS",["This checks the actual supported contract-3 acknowledged local isolation dependency; provider-side revocation remains separately unverified.","Static can_enforce metadata alone is not capability proof; the actual unavailable-control refusal is the observed protection. No human support response or external delivery is fabricated."]);
  }finally{await new Promise<void>(done=>{unavailable.close(()=>done());unavailable.closeIdleConnections();});}
 },60000);
});
