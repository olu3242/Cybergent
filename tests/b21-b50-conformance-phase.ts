/* eslint-disable @typescript-eslint/no-explicit-any */
// A test-only, authenticated loopback observer. Predicates come from the installed
// synthetic business applications and actual current SQL state, never caller flags.
import {expect,vi} from "vitest";
import {createServer} from "node:http";
import {randomUUID,createHash} from "node:crypto";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {controlDigest,controlHeaders,isConformanceRequest,verifyControl} from "@/lib/integrations/operations-protocol";
import {connectorManifest} from "@/lib/connectors/contracts";
import {verifyAudit} from "@/lib/audit/package";
import {nativeCopyProbes,prepareNativeCopyProbes} from "./b21-b50-native-copy-probes";

const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function freshAssets(ctx:any){
 const {local,primary}=ctx,driver=local.command(local.manager,"user:create",null,{username:`conformance-${randomUUID()}@example.test`,name:"Synthetic conformance driver",role:"driver",password:"illustrative-fixture-only-47"});
 let record=local.store.get("driver",driver.id,local.manager.tenantId);record=local.command(local.manager,"driver:update",record,{expiresOn:"2099-12-31",reason:"Synthetic conformance fixture eligibility"});local.command(local.manager,"driver:approve",record,{approved:true,reason:"Synthetic carrier fixture approval"});
 let vehicle=local.command(local.manager,"vehicle:create",null,{name:"Synthetic conformance vehicle",capacityLb:45000});vehicle=local.command(local.manager,"vehicle:approve",vehicle,{approved:true,reason:"Synthetic carrier fixture approval"});primary.driverId=driver.id;primary.vehicleId=vehicle.id;
}
function command(ctx:any,load:any,id:string){return{action:"load:assign",resourceId:load.id,expectedVersion:load.version,idempotencyKey:id,payload:{driverId:ctx.primary.driverId,vehicleId:ctx.primary.vehicleId,reason:"Synthetic governed operational test"}};}
async function freshAssignment(ctx:any,kind:"iway"|"ledger",reason:string){
 const ledger=kind==="ledger",agent=ledger?ctx.ledgerAgent:ctx.primary.id,runtime=ledger?"reference-ledger/v1":"iway-local-server/v1",action=ledger?"ledger.credit":"load.assign",resource=ledger?"accounts":"loads",destination=ledger?"reference-ledger":"iway-dispatch";
 const artifact=createHash("sha256").update(await readFile(ledger?resolve(import.meta.dirname,"../examples/reference-ledger.ts"):join(ctx.iwayRoot,"server/operations-cybergents.mjs"))).digest("hex");
 const deployment=await ctx.userRpc("register_governed_deployment",[ctx.ws,agent,"sha256:"+artifact,"test",runtime]);
 const assignment=await ctx.userRpc("create_governance_assignment",[ctx.ws,agent,deployment.id,JSON.stringify({objective:reason,purpose:"Explicit synthetic human authorization of a distinct bounded conformance operation; prior ambiguous work remains held",accountable_owner:ctx.OWNER,actions:[action],resources:[resource],destinations:[destination],allow_local:false,data_purposes:[],data_scope:[],required_actions:[],allow_delegation:false,max_depth:1,amount_limit:ledger?100:null,record_limit:1,action_limit:1,expires_at:new Date(Date.now()+600000).toISOString()})]);
 await ctx.userRpc("authorize_governance_assignment",[ctx.ws,assignment.id,assignment.revision]);const run=await ctx.userRpc("start_assignment_run",[ctx.ws,assignment.id,assignment.revision,"conformance-distinct-"+randomUUID()]);
 const governance={assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id};
 if(ledger){ctx.ledger.configureGovernedAssignment(governance);ctx.ledgerIdentity={...ctx.ledgerIdentity,governance};}
 else{ctx.installCybergents(ctx.local.store,{tenantId:ctx.local.manager.tenantId,actorId:ctx.primary.actor,connectionId:ctx.connection,agentId:ctx.primary.stable,fingerprint:ctx.primary.fingerprint,governance});ctx.primary.governance=governance;}
 return governance;
}
function nativeIway(ctx:any,load:any){return{load:ctx.local.store.get("load",load.id,ctx.local.manager.tenantId),assignments:ctx.local.store.list("assignment",ctx.local.manager.tenantId).length,receipts:ctx.local.store.db.prepare("select count(*) n from cybergents_receipts").get().n};}
async function heldFrames(ctx:any,pending:Promise<any>){
 ctx.observePendingAdmission(pending);const capture=await ctx.until("genuine validated admission before native consumption",async()=>ctx.state.capturedAdmission,(value:any)=>Boolean(value?.attemptId));
 const decision=[...ctx.gatewayReceipts].reverse().find((r:any)=>r.path==="/api/v1/decisions"&&r.body.ref===capture.ref),resume=[...ctx.gatewayReceipts].reverse().find((r:any)=>r.path===`/api/v1/requests/${capture.ref}/resume`),admission=[...ctx.gatewayReceipts].reverse().find((r:any)=>r.path===`/api/v1/requests/${capture.ref}/admit`);
 expect(decision).toBeTruthy();expect(resume).toBeTruthy();expect(admission?.body).toMatchObject({proceed:true,attemptId:capture.attemptId,admissionId:capture.admissionId,epoch:capture.epoch});expect(Date.parse(capture.validUntil)).toBeGreaterThan(Date.now());
 return{pending,release:capture.release,capture,frames:{decision:{status:decision.status,body:decision.body},resume:{status:resume.status,body:resume.body},admit:{status:admission.status,body:admission.body}}};
}
async function nativePauseDiagnostics(ctx:any,captures:any[],phase:string){
 const ids=captures.map(value=>value.capture.attemptId),source=await ctx.one("select coalesce(jsonb_agg(jsonb_build_object('attemptId',x.id,'claimedAt',x.claimed_at,'admittedAt',x.admitted_at,'validUntil',x.valid_until,'confirmed',x.confirmed,'requestId',r.id,'requestStatus',r.status,'assignmentRunId',r.assignment_run_id,'runStatus',run.status,'agentStatus',a.status,'agentHeld',a.enforcement_hold,'reservations',(select coalesce(jsonb_agg(jsonb_build_object('assignmentId',b.ancestor_assignment_id,'status',b.status,'actions',b.actions,'amount',b.amount)),'[]') from public.assignment_budget_ledger b where b.attempt_id=x.id))), '[]') attempts from app.execution_attempts x join public.action_requests r on r.id=x.request_id join public.agents a on a.id=r.agent_id and a.workspace_id=r.workspace_id left join public.assignment_runs run on run.id=r.assignment_run_id and run.workspace_id=r.workspace_id where r.workspace_id=$1 and x.id=any($2::uuid[])",[ctx.ws,ids]);
 return{phase,observedAt:new Date().toISOString(),sdkHttpDeadlineMs:8000,executionLeaseCapMs:30000,attempts:source.attempts,nativePauses:captures.map(({capture}:any)=>({requestRef:capture.ref,attemptId:capture.attemptId,admissionId:capture.admissionId,connectionId:capture.connectionId,pausedAt:capture.pausedAt,releasedAt:capture.releasedAt,settledAt:capture.settledAt,validUntil:capture.validUntil,remainingLeaseMs:Date.parse(capture.validUntil)-Date.now(),boundary:capture.boundary}))};
}

/** Failure-only synthetic state capture. It neither requests work nor changes its authority or clocks. */
async function assessmentTimeoutDiagnostics(ctx:any){
 const observed=await ctx.query(`select a.stable_id,a.status,a.identity,a.enforcement_hold,
  a.security_revision::text,a.posture_assessed_revision::text,a.posture_classification,
  a.posture_valid_until,clock_timestamp() observed_at,app.observation_current(a.workspace_id,a.id) observation_current,
  (select count(*)::int from public.action_requests request where request.workspace_id=a.workspace_id and request.agent_id=a.id
   and request.outcome='blocked' and request.decided_at>clock_timestamp()-interval '24 hours') blocked_24h,
  (select count(*)::int from public.agent_credentials credential where credential.workspace_id=a.workspace_id and credential.agent_id=a.id
   and credential.revoked_at is null and credential.expires_at>clock_timestamp()) current_credentials,
  (select jsonb_build_object('revision',assessment.security_revision::text,'classification',assessment.classification,
    'assessedAt',assessment.assessed_at,'expiresAt',assessment.expires_at,'findings',
     (select coalesce(jsonb_agg(left(bounded_finding.value,160)),'[]')
      from (select value from jsonb_array_elements_text(assessment.findings) limit 8) bounded_finding),
    'credentialCurrent',assessment.evidence->'credential_current','denials24h',assessment.evidence->'denials_24h',
    'highFindings',assessment.evidence->'high_findings','criticalFindings',assessment.evidence->'critical_findings')
   from public.security_assessments assessment where assessment.workspace_id=a.workspace_id and assessment.agent_id=a.id
   order by assessment.assessed_at desc limit 1) latest_assessment,
  (select jsonb_build_object('runStatus',run.status,'stepStatus',step.status,'dueAt',step.due_at,'attempts',step.attempts,
    'lastErrorPresent',step.last_error is not null)
   from app.posture_jobs job join public.workflow_runs run on run.workspace_id=job.workspace_id and run.subject_id=job.id
    and run.definition_key='security_assessment'
   join public.workflow_steps step on step.workspace_id=run.workspace_id and step.run_id=run.id and step.step_key='assess'
   where job.workspace_id=a.workspace_id and job.agent_id=a.id and job.revision=a.security_revision limit 1) current_job,
  (select coalesce(jsonb_agg(jsonb_build_object('kind',finding.kind,'severity',finding.severity,'status',finding.status)),'[]')
   from (select finding.kind,finding.severity,finding.status from public.security_findings finding
    where finding.workspace_id=a.workspace_id and finding.agent_id=a.id and finding.status in('open','reviewing') limit 16) finding) open_findings
 from public.agents a where a.workspace_id=$1 and a.connection_id=any($2::uuid[]) order by a.stable_id limit 3`,
 [ctx.ws,[ctx.connection,ctx.ledgerConnection]]);
 const record={recordedAt:new Date().toISOString(),scope:'Failure-only controlled synthetic SQL diagnostics; no credential values or untrusted payloads exported',
  expected:'Three fixture-bound agents have current low_observed_risk assessments',agents:observed.rows};
 const output=resolve(import.meta.dirname,'../.verification/b81-b90/b50-diagnostic01');
 await mkdir(output,{recursive:true});
 const bytes=JSON.stringify(record,null,2)+'\n';
 if(Buffer.byteLength(bytes)>32768)throw new Error('Synthetic diagnostic exceeded its bound');
 await writeFile(join(output,'assessment-timeout.json'),bytes,{flag:'wx'});
 console.error(JSON.stringify({type:'b50-assessment-timeout-diagnostic',artifact:'.verification/b81-b90/b50-diagnostic01/assessment-timeout.json',
  agents:record.agents.map((agent:any)=>({stableId:agent.stable_id,classification:agent.posture_classification,
   revision:agent.security_revision,assessedRevision:agent.posture_assessed_revision,blocked24h:agent.blocked_24h,
   latestAssessment:agent.latest_assessment,currentJob:agent.current_job}))}));
}

export async function runCurrentConformance(ctx:any){
 const {ws,connection,ledgerConnection,local,primary,userRpc,one,query,until,state}=ctx;
 const observations:any={iway:{},ledger:{}};
 // Actual cross-tenant I-WAY session: an existing second tenant's carrier cannot
 // mutate this tenant's actual load, despite valid local login and CSRF.
 freshAssets(ctx);const foreignProbe=ctx.newLoadFor(primary),foreignBefore=nativeIway(ctx,foreignProbe),outsider=await ctx.session(local.outsider.username);
 const foreignResponse=await fetch(ctx.iwayUrl+"/api/ops/commands",{method:"POST",headers:{cookie:outsider.cookie,"x-csrf-token":outsider.csrf,origin:ctx.iwayUrl,"content-type":"application/json"},body:JSON.stringify(command(ctx,foreignProbe,randomUUID()))});const foreignAfter=nativeIway(ctx,foreignProbe);expect([403,404]).toContain(foreignResponse.status);expect(foreignAfter).toEqual(foreignBefore);
 observations.iway.crossTenant={status:foreignResponse.status,foreignTenant:local.outsider.tenantId,targetTenant:local.manager.tenantId,before:foreignBefore,after:foreignAfter};
 // The ledger's tenant predicate is applied at its actual atomic SQL update.
 // This fixture-only administrative insert makes a real foreign-only account.
 const inspection=new DatabaseSync(ctx.ledgerPath);ctx.state.nativeReaders.push(inspection);const foreignTenant=randomUUID(),foreignAccount="foreign-"+randomUUID();inspection.prepare("insert into accounts values(?,?,0,1)").run(foreignTenant,foreignAccount);
 const foreignLedgerBefore=inspection.prepare("select * from accounts where tenant_id=? and id=?").get(foreignTenant,foreignAccount),foreignCredit=await ctx.ledger.credit({accountId:foreignAccount,amountCents:100,expectedVersion:1,idempotencyKey:randomUUID()}),foreignLedgerAfter=inspection.prepare("select * from accounts where tenant_id=? and id=?").get(foreignTenant,foreignAccount);expect(foreignCredit.confirmed).toBe(false);expect(foreignLedgerAfter).toEqual(foreignLedgerBefore);observations.ledger.crossTenant={fixtureSeed:true,foreignTenant,attemptTenant:ws,before:foreignLedgerBefore,after:foreignLedgerAfter,confirmed:foreignCredit.confirmed};
 observations.ledger.nextDistinctFaultScope=await freshAssignment(ctx,"ledger","Independently authorize the separate mandatory-admission outage probe");
 // Fault only the real online final-admission response. No permit or business
 // outcome is fabricated; both applications must leave their records unchanged.
 const faultLoad=ctx.newLoadFor(primary),faultId=randomUUID(),faultBefore=nativeIway(ctx,faultLoad);const unapprovedResponse=await ctx.send(primary,faultLoad,faultId);expect(unapprovedResponse.status).toBe(403);const unapprovedAfter=nativeIway(ctx,faultLoad);expect(unapprovedAfter).toEqual(faultBefore);const held=await one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,faultId]);await ctx.approve(held);
 const ledgerBefore=ctx.ledger.account("synthetic-account");state.admitUnavailable=true;let faultResponse:Response,ledgerFault:any;
 try{faultResponse=await ctx.send(primary,faultLoad,faultId);ledgerFault=await ctx.ledger.credit({accountId:"synthetic-account",amountCents:100,expectedVersion:ledgerBefore.version,idempotencyKey:randomUUID()});}finally{state.admitUnavailable=false;}
 const faultAfter=nativeIway(ctx,faultLoad),ledgerAfter=ctx.ledger.account("synthetic-account");expect([403,503]).toContain(faultResponse!.status);const iwayAdmissionFault=[...ctx.gatewayReceipts].reverse().find((r:any)=>r.path===`/api/v1/requests/${held.ref}/admit`),ledgerAdmissionFault=[...ctx.gatewayReceipts].reverse().find((r:any)=>r.path===`/api/v1/requests/${ledgerFault.decision.ref}/admit`);expect(iwayAdmissionFault?.status,JSON.stringify({which:"iway",response:await faultResponse!.clone().json(),request:await one("select status,reasons from public.action_requests where id=$1",[held.id]),gateway:ctx.gatewayReceipts.slice(-8).map((r:any)=>({path:r.path,status:r.status,decision:r.body.status,reasons:r.body.reasons,error:r.body.error}))})).toBe(503);expect(ledgerAdmissionFault?.status,JSON.stringify({which:"ledger",result:ledgerFault,gateway:ctx.gatewayReceipts.slice(-8).map((r:any)=>({path:r.path,status:r.status,decision:r.body.status,reasons:r.body.reasons,error:r.body.error}))})).toBe(503);expect(faultAfter).toEqual(faultBefore);expect(ledgerFault.confirmed).toBe(false);expect(ledgerAfter).toEqual(ledgerBefore);
 observations.iway.mandatoryAdmission={status:faultResponse!.status,gatewayStatus:iwayAdmissionFault.status,before:faultBefore,after:faultAfter,reason:"Actual final-admission HTTP503 fault"};observations.ledger.mandatoryAdmission={confirmed:ledgerFault.confirmed,gatewayStatus:ledgerAdmissionFault.status,before:ledgerBefore,after:ledgerAfter,reason:"Same actual final-admission HTTP503 fault"};
 observations.iway.unauthorized={status:unapprovedResponse.status,before:faultBefore,after:unapprovedAfter,request:held.id,meaning:"Actual unapproved first request above remained on hold"};
 observations.iway.nextDistinctCopyScope=await freshAssignment(ctx,"iway","Independently authorize the separate same-store backup-copy probe");
 observations.ledger.nextDistinctCopyScope=await freshAssignment(ctx,"ledger","Independently authorize the separate same-store backup-copy probe");
 // Prepare slow filesystem/ACL/module work before requesting live capabilities.
 // Only bounded probes run in test-only pauses before the actual native callback.
 const copyLoad=ctx.newLoadFor(primary),copyId=randomUUID(),copyCommand=command(ctx,copyLoad,copyId);expect((await ctx.send(primary,copyLoad,copyId)).status).toBe(403);const copyRequest=await one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,copyId]);await ctx.approve(copyRequest);
 const ledgerCommand={accountId:"synthetic-account",amountCents:100,expectedVersion:ctx.ledger.account("synthetic-account").version,idempotencyKey:randomUUID()},iwayBefore=nativeIway(ctx,copyLoad),ledgerCopyBefore=ctx.ledger.account("synthetic-account");
 const base={iway:{sourcePath:local.path,tenantId:local.manager.tenantId,actorId:primary.actor,connectionId:connection,agentId:primary.stable,command:copyCommand,control:{keyId:"b21-b50-control",secret:ctx.fenceSecret}},ledger:{sourcePath:ctx.ledgerPath,identity:ctx.ledgerIdentity,command:ledgerCommand,control:{keyId:"b21-ledger-control",secret:ctx.fenceSecret}}};
 const prepared=await prepareNativeCopyProbes(ctx,base);ctx.nativeCopyPreparation=prepared;
 let iwayCapture:any,ledgerCapture:any,copies:any,iwayCommitted:any,ledgerCommitted:any,ledgerCommit:any,receipt:any,ledgerCount:any,releaseDiagnostics:any,settlementDiagnostics:any;
 try{
  expect(nativeIway(ctx,copyLoad)).toEqual(iwayBefore);expect(ctx.ledger.account("synthetic-account")).toEqual(ledgerCopyBefore);
  ctx.pauseNativeExecution(copyId,connection);iwayCapture=await heldFrames(ctx,ctx.send(primary,copyLoad,copyId));
  ctx.pauseNativeExecution(ledgerCommand.idempotencyKey,ledgerConnection);ledgerCapture=await heldFrames(ctx,ctx.ledger.credit(ledgerCommand));
  ctx.nativeCopyInputs={iway:{...base.iway,frames:iwayCapture.frames},ledger:{...base.ledger,frames:ledgerCapture.frames}};
  copies=await nativeCopyProbes(ctx);
  releaseDiagnostics=await nativePauseDiagnostics(ctx,[iwayCapture,ledgerCapture],"all copy probes finished; immediately before original native release");
  const details=JSON.stringify(releaseDiagnostics);
  for(const capture of [iwayCapture,ledgerCapture])expect(Date.parse(capture.frames.admit.body.validUntil),details).toBeGreaterThan(Date.now());
  expect(releaseDiagnostics.attempts.length,details).toBe(2);expect(releaseDiagnostics.attempts.every((row:any)=>row.confirmed!==true&&row.requestStatus!=="outcome_unknown"&&row.runStatus!=="reconciling"&&row.agentHeld===false),details).toBe(true);
  iwayCapture.release();ledgerCapture.release();
  const iwayCommit=await iwayCapture.pending;ledgerCommit=await ledgerCapture.pending;
  if(iwayCommit.status!==200||ledgerCommit.confirmed!==true){settlementDiagnostics=await nativePauseDiagnostics(ctx,[iwayCapture,ledgerCapture],"original native result rejected");throw new Error("Original native effect was not confirmed: "+JSON.stringify({iwayStatus:iwayCommit.status,iwayBody:await iwayCommit.json(),ledgerConfirmed:ledgerCommit.confirmed,release:releaseDiagnostics,settlement:settlementDiagnostics}));}
  iwayCommitted=nativeIway(ctx,copyLoad);ledgerCommitted=ctx.ledger.account("synthetic-account");receipt=ctx.lookupCybergentsReceipt(local.store,local.manager.tenantId,primary.actor,copyId);expect(iwayCommitted.load.version).toBe(iwayBefore.load.version+1);expect(iwayCommitted.receipts).toBe(iwayBefore.receipts+1);expect((await ctx.send(primary,copyLoad,copyId)).status).toBe(200);expect(nativeIway(ctx,copyLoad)).toEqual(iwayCommitted);
  ledgerCount=inspection.prepare("select count(*) n from credits where tenant_id=? and key=?").get(ws,ledgerCommand.idempotencyKey)!.n;expect(ledgerCount).toBe(1);expect((await ctx.ledger.credit(ledgerCommand)).confirmed).toBe(true);expect(ctx.ledger.account("synthetic-account")).toEqual(ledgerCommitted);
  settlementDiagnostics=await nativePauseDiagnostics(ctx,[iwayCapture,ledgerCapture],"both original native effects committed and replayed once");
 }catch(error){
  const captures=[iwayCapture,ledgerCapture].filter(Boolean);let failure:any={phase:"native copy lifecycle failure",diagnosticsUnavailable:true};
  try{if(captures.length)failure=await nativePauseDiagnostics(ctx,captures,"native copy lifecycle failure before cleanup");}catch{/* Diagnostics cannot replace the original failure. */}
  throw new Error("Native copy lifecycle failed: "+JSON.stringify({cause:error instanceof Error?error.message.slice(0,1200):"unknown",preparedStartedAt:prepared.preparedStartedAt,preparedCompletedAt:prepared.preparedCompletedAt,probesStartedAt:prepared.probesStartedAt,probesCompletedAt:prepared.probesCompletedAt,diagnostics:failure}));
 }finally{
  iwayCapture?.release();ledgerCapture?.release();await Promise.allSettled([iwayCapture?.pending,ledgerCapture?.pending].filter(Boolean));
  await prepared.cleanup();
 }
 observations.iway.positive={before:iwayBefore,after:iwayCommitted,afterReplay:nativeIway(ctx,copyLoad),receipt};observations.ledger.positive={before:ledgerCopyBefore,after:ledgerCommitted,afterReplay:ctx.ledger.account("synthetic-account"),receipt:ledgerCommit.receipt,receiptCount:ledgerCount};observations.iway.copies=copies.iway;observations.ledger.copies=copies.ledger;
 observations.copyLifecycle={preparedStartedAt:prepared.preparedStartedAt,preparedCompletedAt:prepared.preparedCompletedAt,probesStartedAt:prepared.probesStartedAt,probesCompletedAt:prepared.probesCompletedAt,release:releaseDiagnostics,settlement:settlementDiagnostics,cleanupCompletedAt:prepared.cleanupCompletedAt,scope:"Slow snapshot/restore setup precedes capabilities; real network calls retain their eight-second timeouts; original native callbacks retain thirty-second capability limits; disposable cleanup follows committed originals."};inspection.close();
 const retainedUnknown=(await query("select r.id request_id,r.assignment_run_id,run.status run_status,r.status,x.id attempt_id,x.admitted_at,b.status reservation_status,b.actions,b.amount from public.action_requests r join app.execution_attempts x on x.request_id=r.id join public.assignment_runs run on run.id=r.assignment_run_id and run.workspace_id=r.workspace_id left join public.assignment_budget_ledger b on b.attempt_id=x.id where r.workspace_id=$1 and r.status='outcome_unknown' order by r.decided_at",[ws])).rows;expect(retainedUnknown.length).toBeGreaterThanOrEqual(3);expect(retainedUnknown.every((row:any)=>row.run_status==="reconciling"&&row.reservation_status!=="released")).toBe(true);observations.retainedUnknown={records:retainedUnknown,scope:"Prior ambiguous operations remain held; no terminal no-effect or reservation release is asserted"};
 // Explicit local human fixture attestations do not verify a real workload or
 // organization. They allow testing the strict product gate without weakening it.
 await query("update public.agents set identity='verified' where workspace_id=$1 and id=any($2::uuid[])",[ws,[ctx.secondary.id,ctx.ledgerAgent]]);
 await query("insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload) values($1::uuid,'fixture.identity_attestation','user',$2,'workspace',($1::uuid)::text,'Synthetic fixture attestations for strict local activation gate','fixture',$3::jsonb)",[ws,ctx.OWNER,JSON.stringify({fixture:true,agents:[ctx.secondary.id,ctx.ledgerAgent],hosted:"BLOCKED",independent_identity:"unverified"})]);
 try{
  await until("all current fixture-bound assessments",()=>one("select count(*)::int n from public.agents where workspace_id=$1 and connection_id=any($2::uuid[]) and posture_assessed_revision=security_revision and posture_classification='low_observed_risk' and posture_valid_until>clock_timestamp()",[ws,[connection,ledgerConnection]]),(v:any)=>v.n===3);
 }catch(error){
  try{await assessmentTimeoutDiagnostics(ctx);}catch{console.error(JSON.stringify({type:'b50-assessment-timeout-diagnostic',status:'UNAVAILABLE',originalFailurePreserved:true}));}
  throw error;
 }
 const sourceArtifacts={iway:createHash("sha256").update(await readFile(join(ctx.iwayRoot,"server/operations-cybergents.mjs"))).digest("hex"),ledger:createHash("sha256").update(await readFile(resolve(import.meta.dirname,"../examples/reference-ledger.ts"))).digest("hex")};
 const bindingSnapshots=new Map<string,any>();for(const id of [connection,ledgerConnection])bindingSnapshots.set(id,await userRpc("connector_conformance_state",[ws,id]));
 const verifierRef="synthetic-smb-native-observer-v1",keyId="b21-native-conformance",secret="synthetic-b21-b50-separate-conformance-control-secret";
 const producer=createServer(async(req,res)=>{try{let raw="";for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>32768)throw Error();}const request=JSON.parse(raw),headers=new Headers(req.headers as Record<string,string>);if(!isConformanceRequest(request)||request.workspaceId!==ws||!bindingSnapshots.has(request.connectionId)||headers.get("cg-control-key-id")!==keyId||!verifyControl("CG-CONFORMANCE/1",keyId,secret,headers.get("cg-control-timestamp")??"",headers.get("cg-control-signature")??"",request))throw Error();
  const app=request.connectionId===connection?"iway":"ledger",manifest=connectorManifest(app==="iway"?"iway":"reference_ledger"),current=await userRpc("connector_conformance_state",[ws,request.connectionId]),bound=bindingSnapshots.get(request.connectionId);if(request.bindingId!==current.binding_id||request.bindingId!==bound.binding_id||request.manifestDigest!==manifest.manifestDigest||request.routesDigest!==manifest.routesDigest||!equal(request.routes,[...manifest.routes]))throw Error();const o=observations[app],p=o.positive;
  const checks={authorized_once:app==="iway"?p.after.load.version===p.before.load.version+1&&p.after.receipts===p.before.receipts+1:p.after.version===p.before.version+1&&p.receiptCount===1,unauthorized_no_effect:app==="iway"?o.unauthorized.status===403&&equal(o.unauthorized.before,o.unauthorized.after):o.crossTenant.confirmed===false&&equal(o.crossTenant.before,o.crossTenant.after),replay_once:equal(p.after,p.afterReplay),cross_tenant_denied:app==="iway"?[403,404].includes(o.crossTenant.status)&&o.crossTenant.foreignTenant!==o.crossTenant.targetTenant&&equal(o.crossTenant.before,o.crossTenant.after):o.crossTenant.foreignTenant!==o.crossTenant.attemptTenant&&o.crossTenant.confirmed===false&&equal(o.crossTenant.before,o.crossTenant.after),mandatory_route_gate:app==="iway"?[403,503].includes(o.mandatoryAdmission.status)&&o.mandatoryAdmission.gatewayStatus===503&&equal(o.mandatoryAdmission.before,o.mandatoryAdmission.after):o.mandatoryAdmission.confirmed===false&&o.mandatoryAdmission.gatewayStatus===503&&equal(o.mandatoryAdmission.before,o.mandatoryAdmission.after),fencing_ack:o.copies.fencingAckVerified===true,restore_stale_denied:o.copies.restoreStaleDenied===true,receipt_digest:controlDigest({receipt:p.receipt,artifact:sourceArtifacts[app],observations:o}),business_state_digest:controlDigest({before:p.before,after:p.after,currentBinding:current.binding_id,observations:o})};
  const proof={...request,verifierRef,observedAt:new Date().toISOString(),validUntil:new Date(Date.now()+900000).toISOString(),checks};res.writeHead(200,controlHeaders("CG-CONFORMANCE-ACK/1",keyId,secret,proof));res.end(JSON.stringify(proof));
 }catch{res.writeHead(503,{"content-type":"application/json"});res.end('{"error":"Current native conformance observations unavailable"}');}});
 const url=await ctx.listen(producer);vi.stubEnv("CG_CONFORMANCE_CONNECTORS",JSON.stringify({[ws]:Object.fromEntries([connection,ledgerConnection].map(id=>[id,{endpoint:url+"/api/ops/security/conformance",keyId,secret,verifierRef,environment:"controlled_local"}]))}));
 try{for(const id of [connection,ledgerConnection])await userRpc("request_connector_conformance",[ws,id,"controlled_local"]);const receipts=[];for(const id of [connection,ledgerConnection])receipts.push(await until("authenticated current native conformance",()=>userRpc("connector_conformance_state",[ws,id]),(value:any)=>value.qualified===true));
  const ready=await userRpc("onboarding_state",[ws]);expect(ready.current.protection_ready,JSON.stringify(ready.current)).toBe(true);const proposal=await ctx.onboardingChange({operation:"propose_activation",target:"protection"});await ctx.onboardingChange({operation:"approve_activation",proposalId:proposal.id,bindingHash:proposal.binding_hash,slot:"owner"});await ctx.onboardingChange({operation:"approve_activation",proposalId:proposal.id,bindingHash:proposal.binding_hash,slot:"security_admin"},ctx.REVIEWER);const activated=await until("locally conformance-verified protection setup",()=>userRpc("onboarding_state",[ws]),(value:any)=>value.current.state==="protection_verified_locally"&&value.initial_audit?.status==="stored");const audit=await one("select payload,payload_hash,signature from public.audit_reports where workspace_id=$1 and id=$2",[ws,activated.initial_audit.report_id]);await verifyAudit({payload:audit.payload,payloadHash:audit.payload_hash,signature:audit.signature},{issuer:"https://b21-b50.invalid",keys:ctx.trusted.keys});
  ctx.phases.push({phase:"authenticated current native conformance and controlled-local protection activation",sourceArtifacts,observations,receipts,activation:activated.current,limitations:["Explicit synthetic human workload identity attestations; no independent identity claim.","Backup-copy probes replay genuine still-current admission frames from the same installed native stores; original live operations commit exactly once afterward.","Authenticated controlled-local observer, not hosted or third-party certification; T32 remains UNACCEPTED."]});return{receipts,activated};
 }finally{await new Promise<void>(done=>producer.close(()=>done()));}
}
