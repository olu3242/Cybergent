/* eslint-disable @typescript-eslint/no-explicit-any */
// Synthetic human boundaries use the same MFA/role-checked RPCs as the UI.
// Only repeated authenticated reliability HTTP ticks dispatch automated jobs.
import {expect} from "vitest";
import {randomUUID,createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {resolve,join} from "node:path";
export async function runCoordinatedRecovery(ctx:any){
 const {ws,connection,primary,local,userRpc,one,query,until,telemetry,phases,OWNER,REVIEWER,installCybergents,send,newLoadFor,approve}=ctx;
 await ctx.stop();
 // Explicit controlled human identity attestation, alongside the existing fixture
 // confirmed Auth/MFA accounts. This is never a product verification predicate or
 // evidence that a real organization/provider verified this synthetic identity.
 await query("update public.agents set identity='verified' where workspace_id=$1 and id=$2",[ws,primary.id]);
 await query("insert into public.events(workspace_id,type,actor_type,actor_id,subject_type,subject_id,summary,outcome,payload) values($1,'fixture.identity_attestation','user',$2,'agent',$3,'Explicit synthetic human identity attestation; no independent provider verification','fixture',$4::jsonb)",
  [ws,OWNER,primary.id,JSON.stringify({fixture:true,identity_scope:"synthetic workload record only",hosted:"BLOCKED"})]);
 const oldMaterial=await one("select id from public.delegations where workspace_id=$1 and agent_id=$2 and parent_delegation_id is null order by created_at limit 1",[ws,primary.id]);
 const fingerprint="synthetic-recovered-"+randomUUID();
 const material=await userRpc("prepare_agent_remediation",[ws,primary.id,oldMaterial.id,fingerprint,new Date(Date.now()+1800000).toISOString()]);
 const findings=await query("select id,kind from public.security_findings where workspace_id=$1 and agent_id=$2 and status in('open','reviewing') and severity in('high','critical')",[ws,primary.id]);
 for(const finding of findings.rows){
  expect(["excessive_permissions","provider_permission_drift"]).toContain(finding.kind);
  await userRpc("review_security_finding",[ws,finding.id,"resolved","Controlled fixture operator restored the declared load.assign permission scope; fresh actual telemetry and held-boundary validation follow. No external provider remediation is asserted."]);
 }
 await telemetry(primary,"b21-recovery-current-source-"+randomUUID(),new Date().toISOString(),["load.assign"]);
 ctx.start();
 await until("fresh held remediation assessment",()=>one("select security_revision,posture_assessed_revision,posture_valid_until from public.agents where workspace_id=$1 and id=$2",[ws,primary.id]),(a:any)=>String(a.security_revision)===String(a.posture_assessed_revision)&&a.posture_valid_until!==null);
 const validation=await userRpc("request_agent_remediation_validation",[ws,primary.id,material.credential_id]);
 const evidence=await until("authenticated held readiness evidence",()=>one("select id,payload from public.evidence where workspace_id=$1 and payload->>'validation_id'=$2 order by id desc limit 1",[ws,validation.validation_id]),(e:any)=>Boolean(e?.id));
 expect(evidence.payload).toMatchObject({agent_id:primary.id,credential_id:material.credential_id,recovery_test_passed:true});
 expect(evidence.payload.authenticated_readback.bindings.every((b:any)=>b.held===true&&typeof b.generation==="string")).toBe(true);
 const proposal=await userRpc("propose_agent_recovery",[ws,primary.id,material.credential_id,`{${evidence.id}}`]);
 await userRpc("review_agent_recovery",[ws,proposal.id,"owner",proposal.scope_hash],OWNER);
 expect((await one("select enforcement_hold from public.agents where workspace_id=$1 and id=$2",[ws,primary.id])).enforcement_hold).toBe(true);
 await userRpc("review_agent_recovery",[ws,proposal.id,"security_admin",proposal.scope_hash],REVIEWER);
 const reinstated=await until("reviewed downstream recovery acknowledgement",()=>one("select state,release_epoch::text,acknowledgement from public.agent_recovery_proposals where workspace_id=$1 and id=$2",[ws,proposal.id]),(p:any)=>p.state==="reinstated");
 expect(reinstated.acknowledgement.bindings.every((b:any)=>b.held===false&&b.epoch===reinstated.release_epoch)).toBe(true);
 await until("normal reassessment after recovery",()=>one("select posture_classification,security_revision,posture_assessed_revision,enforcement_hold from public.agents where workspace_id=$1 and id=$2",[ws,primary.id]),(a:any)=>!a.enforcement_hold&&a.posture_classification==="low_observed_risk"&&String(a.security_revision)===String(a.posture_assessed_revision));
 expect((await one("select count(*)::int n from public.agent_credentials where workspace_id=$1 and agent_id=$2 and revoked_at is null and expires_at>clock_timestamp()",[ws,primary.id])).n).toBe(1);
 // Old downstream assignment/deployment references were explicitly cleared by
 // release. A new accountable human authorizes a separate exact assignment.
 const artifact="sha256:"+createHash("sha256").update(await readFile(join(process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration"),"server/operations-cybergents.mjs"))).digest("hex");
 const deployment=await userRpc("register_governed_deployment",[ws,primary.id,artifact,"test","iway-local-server/v1"]);
 const assignment=await userRpc("create_governance_assignment",[ws,primary.id,deployment.id,JSON.stringify({objective:"Verify a new operation after reviewed recovery",purpose:"Synthetic post-recovery verification",accountable_owner:OWNER,
  actions:["load.assign"],resources:["loads"],destinations:["iway-dispatch"],allow_local:false,data_purposes:[],data_scope:[],required_actions:[],allow_delegation:false,max_depth:1,amount_limit:null,record_limit:1000,action_limit:10,expires_at:new Date(Date.now()+600000).toISOString()})]);
 await userRpc("authorize_governance_assignment",[ws,assignment.id,assignment.revision]);
 const run=await userRpc("start_assignment_run",[ws,assignment.id,assignment.revision,"b21-reviewed-recovery-"+randomUUID()]);
 const governance={assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id};
 installCybergents(local.store,{tenantId:local.manager.tenantId,actorId:primary.actor,connectionId:connection,agentId:primary.stable,fingerprint,governance});
 primary.fingerprint=fingerprint;primary.governance=governance;
 const load=newLoadFor(primary),before=local.store.get("load",load.id,local.manager.tenantId),idempotency=randomUUID();
 const first=await send(primary,load,idempotency);expect(first.status,await first.clone().text()).toBe(403);
 const request=await one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,idempotency]);expect(request.status).toBe("on_hold");
 await approve(request);const response=await send(primary,load,idempotency),result=await response.json();expect(response.status,JSON.stringify(result)).toBe(200);
 const after=local.store.get("load",load.id,local.manager.tenantId);expect(after.version).toBe(before.version+1);
 expect((await send(primary,load,idempotency)).status).toBe(200);expect(local.store.get("load",load.id,local.manager.tenantId)).toEqual(after);
 phases.push({phase:"current material validation, two independent exact recovery reviews, signed downstream release and new governed operation",identityBoundary:"Explicit synthetic human identity attestation, not independent or hosted identity proof",
  material:{credentialId:material.credential_id,delegationId:material.delegation_id},validation:{runId:validation.run_id,evidenceId:evidence.id,payload:evidence.payload},proposal:{id:proposal.id,scopeHash:proposal.scope_hash},
  recovery:reinstated,newAssignment:governance,newAction:{requestId:request.id,before,after,result,replay:"same committed receipt; state unchanged"},t32:"PARTIAL / UNACCEPTED",hosted:"BLOCKED"});
 return{proposal,reinstated,material,before,after,load,idempotency};
}
