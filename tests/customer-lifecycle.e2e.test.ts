import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {Client} from "pg";
import {createDb} from "../scripts/db-harness.mjs";
import {seedRestoreExecutionClaims,assertRestoreExecutionAmbiguity} from "../scripts/restore-execution-claim-fixture.mjs";
const OWNER="b2300000-0000-4000-8000-000000000001",RECIPIENT="b2300000-0000-4000-8000-000000000002",OTHER="b2300000-0000-4000-8000-000000000003",PENDING="b2300000-0000-4000-8000-000000000004";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,other:string,connection:string,agent:string,pendingToken:string,providerCall:string;
let execution:Awaited<ReturnType<typeof seedRestoreExecutionClaims>>,offboard:Record<string,unknown>,providerSnapshot:unknown;
const until=()=>new Date(Date.now()+3_600_000).toISOString();
const user=async(fn:string,args:unknown[],actor=OWNER,mfa=true)=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
const service=async(fn:string,args:unknown[])=>(await h.service(()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args))).r;
const billing=(id:string,sequence:number,type:string)=>service("apply_ordered_billing_event",[ws,id,type,"standard",1,"fixture-lifecycle-subscription",until(),"a".repeat(64),sequence,new Date().toISOString(),null]);
beforeAll(async()=>{
 h=await createDb();
 await h.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'owner@lifecycle.invalid',clock_timestamp()),($2,'recipient@lifecycle.invalid',clock_timestamp()),($3,'other@lifecycle.invalid',clock_timestamp()),($4,'pending@lifecycle.invalid',clock_timestamp())",[OWNER,RECIPIENT,OTHER,PENDING]);
 await h.db.query("insert into auth.mfa_factors(user_id,status) values($1,'verified'),($2,'verified')",[OWNER,RECIPIENT]);
 ws=(await user("register_organization_workspace",[randomUUID(),"b23-lifecycle","Synthetic lifecycle customer"])).workspace_id;
 other=await user("create_workspace",["b23-other","Other synthetic tenant"],OTHER);
 connection=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic protected lifecycle boundary",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
 agent=(await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"B23-LIFECYCLE",name:"Synthetic lifecycle agent",owner:"Synthetic operator",runtime_binding:"b23-fixture/v1",connection_id:connection})])).id;
 await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','b23-fixture-fingerprint',array['load.assign'],$3)",[ws,agent,until()]);
},60_000);
afterAll(async()=>{await h?.db.close();});
describe("B23/B29 customer lifecycle controls; synthetic local SQL, no provider side effects",()=>{
 it("keeps only the latest normalized recipient invitation usable, including a changed role",async()=>{
  const first=await user("invite_onboarding_administrator",[ws," RECIPIENT@lifecycle.invalid ","security_admin"]);
  const latest=await user("invite_onboarding_administrator",[ws,"recipient@lifecycle.invalid","auditor"]);
  await expect(user("accept_onboarding_invitation",[first.invitation_token],RECIPIENT)).rejects.toThrow(/invitation unavailable/);
  expect((await h.one("select count(*)::int n from app.onboarding_invitations where workspace_id=$1 and email='recipient@lifecycle.invalid' and accepted_at is null and revoked_at is null",[ws])).n).toBe(1);
  expect(await user("accept_onboarding_invitation",[latest.invitation_token],RECIPIENT)).toMatchObject({workspace_id:ws,role:"auditor",replay:false});
  expect(await user("accept_onboarding_invitation",[latest.invitation_token],RECIPIENT)).toMatchObject({replay:true});
  expect((await h.one("select count(*)::int n from public.memberships where workspace_id=$1 and user_id=$2 and role='security_admin'",[ws,RECIPIENT])).n).toBe(0);
  const one=await user("invite_onboarding_administrator",[ws,"pending@lifecycle.invalid","auditor"]),two=await user("invite_onboarding_administrator",[ws,"pending@lifecycle.invalid","auditor"]);
  pendingToken=two.invitation_token;
  await expect(user("accept_onboarding_invitation",[one.invitation_token],PENDING)).rejects.toThrow(/invitation unavailable/);
  expect((await h.one("select count(*)::int n from app.onboarding_invitations where workspace_id=$1 and email='pending@lifecycle.invalid' and accepted_at is null and revoked_at is null",[ws])).n).toBe(1);
  expect(JSON.stringify((await h.db.query("select payload from public.events where workspace_id=$1",[ws])).rows)).not.toContain(two.invitation_token);
 });
 it("activates only the requested configuration and blocks suspended invitation grants",async()=>{
  await user("request_service_plan_version",[ws,"standard",1]);expect(await billing("b23-activated",1,"activated")).toMatchObject({sequence:1});
  const suspended=await user("create_workspace",["b23-suspended","Suspended synthetic tenant"]);
  const invitation=await user("invite_onboarding_administrator",[suspended,"pending@lifecycle.invalid","auditor"]);
  await user("admin_service_transition",[suspended,"suspend",null]);
  await expect(user("invite_onboarding_administrator",[suspended,"pending@lifecycle.invalid","auditor"])).rejects.toThrow(/suspended|offboarded/);
  await expect(user("accept_onboarding_invitation",[invitation.invitation_token],PENDING)).rejects.toThrow(/suspended|offboarded/);
 });
 it("prepares finite existing service grants and real SQL execution reservations without external mutation",async()=>{
  await user("save_onboarding_profile",[ws,1,JSON.stringify({organization_name:"Synthetic lifecycle customer",domain:"lifecycle.invalid",objectives:["Controlled customer lifecycle"],security_requirements:["Retain uncertainty"],applications:[],terms_version:"service-evaluation-v1",terms_accepted:true})]);
  await user("issue_onboarding_domain_challenge",[ws]);
  // The shared fixture explicitly labels its synthetic identity attestation and
  // reported receipt; neither is independently verified native mutation proof.
  execution=await seedRestoreExecutionClaims(h,{workspaceId:ws,ownerId:OWNER,connectionId:connection,agentId:agent});
  await user("configure_workforce_controls",[ws,JSON.stringify({provider_enabled:true,provider_id:"fixture-provider",model_id:"fixture-model",max_tokens_per_call:4096,max_cost_micros_per_call:100,daily_token_budget:16384,daily_cost_budget_micros:400,timeout_ms:1000}),until()]);
  await user("configure_security_advisory",[ws,true,until()]);await user("configure_customer_success",[ws,true,until()]);
  const evidence=(await h.one("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,'Controlled lifecycle evidence','Synthetic local fixture','reported','{\"synthetic\":true}') returning id",[ws])).id;
  const task=await user("request_workforce_task",[ws,"RISK",[evidence],"b23-provider-budget",null]);
  const leases=(await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"))).rows;
  const lease=leases.find(row=>row.run_id===task.run_id)!;expect(lease).toBeDefined();
  const reserved=await service("reserve_workforce_provider_call",[lease.step_id,lease.lease_token,"fixture-provider","fixture-model","fixture-v1","controlled_fixture"]);
  expect(reserved.dispatch).toBe(true);providerCall=reserved.call_id;
  providerSnapshot=(await h.one("select to_jsonb(call) row from app.workforce_provider_calls call where id=$1",[providerCall])).row;
  await billing("b23-pre-offboard-cancelled",2,"cancelled");
  expect((await user("customer_service_report",[ws])).effective_status).toBe("transition");
 });
 it("refuses stale-MFA and foreign-tenant offboarding before making any local change",async()=>{
  await expect(user("admin_service_transition",[ws,"offboard",null],OWNER,false)).rejects.toThrow(/multifactor/);
  await expect(user("admin_service_transition",[ws,"offboard",null],OTHER)).rejects.toThrow(/requires/);
  expect((await h.one("select revoked_at from public.agent_credentials where workspace_id=$1 limit 1",[ws])).revoked_at).toBeNull();
  expect((await h.one("select status from public.tenant_subscriptions where workspace_id=$1",[other])).status).toBe("trial");
 });
 it("revokes local authority and delegated setup exactly once without claiming downstream containment",async()=>{
  offboard=await user("admin_service_transition",[ws,"offboard",null]);
  expect(offboard).toMatchObject({status:"cancelled",replay:false,offboarding:{local_access:"revoked",downstream_containment:"UNVERIFIED",provider_revocation:"NOT_REQUESTED",external_delivery:"NOT_CONFIGURED"}});
  for(const table of ["api_keys","agent_credentials","delegations"])expect((await h.one(`select count(*)::int n from public.${table} where workspace_id=$1 and revoked_at is null`,[ws])).n).toBe(0);
  expect((await h.one("select status,enforcement_hold from public.agents where id=$1",[agent]))).toMatchObject({status:"suspended",enforcement_hold:true});
  expect((await h.one("select status,can_enforce from public.connections where id=$1",[connection]))).toMatchObject({status:"disabled",can_enforce:true});
  expect((await h.one("select enabled,state from public.tenant_onboarding where workspace_id=$1",[ws]))).toMatchObject({enabled:false,state:"service_offboarded"});
  expect((await h.one("select count(*)::int n from app.onboarding_domain_challenges where workspace_id=$1 and superseded_at is null and authorized_until>clock_timestamp()",[ws])).n).toBe(0);
  expect((await h.one("select provider_enabled,automatic_handoffs from public.workforce_controls where workspace_id=$1",[ws]))).toEqual({provider_enabled:false,automatic_handoffs:false});
  expect((await h.one("select enabled from public.security_advisory_policies where workspace_id=$1",[ws])).enabled).toBe(false);
  expect((await h.one("select enabled from public.customer_success_controls where workspace_id=$1",[ws])).enabled).toBe(false);
  await expect(user("accept_onboarding_invitation",[pendingToken],PENDING)).rejects.toThrow(/invitation unavailable/);
  expect((await h.one("select count(*)::int n from public.memberships where workspace_id=$1 and user_id=$2",[ws,PENDING])).n).toBe(0);
  const epoch=(await h.one("select enforcement_epoch::text value from public.agents where id=$1",[agent])).value;
  expect(await user("admin_service_transition",[ws,"offboard",null])).toMatchObject({status:"cancelled",replay:true,offboarding:offboard.offboarding});
  expect((await h.one("select enforcement_epoch::text value from public.agents where id=$1",[agent])).value).toBe(epoch);
  expect((await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='service.local_offboarding'",[ws])).n).toBe(1);
 });
 it("retains prior attempts, provider reservations, evidence and ambiguous operations for reconciliation",async()=>{
  expect(await assertRestoreExecutionAmbiguity(h.db,execution)).toMatchObject({afterStatus:"outcome_unknown",unconfirmedAttemptBytesPreserved:true,existingReportedOutcomeBytesPreserved:true,budgetRowsRetained:2});
  expect((await h.one("select to_jsonb(call) row from app.workforce_provider_calls call where id=$1",[providerCall])).row).toEqual(providerSnapshot);
  const domain=execution.otherClaims.find(row=>row.definition_key==="domain_control_check");expect(domain).toBeDefined();
  expect(await service("onboarding_domain_execution_context",[domain!.step_id,domain!.lease_token])).toMatchObject({completed:true,cancelled:true});
  const report=await user("customer_service_report",[ws]);expect(report).toMatchObject({effective_status:"cancelled",mandatory_protection:true,can_install:false});
  expect(report.messages.filter((message:{dedupe_key:string})=>message.dedupe_key==="local-offboarding")).toHaveLength(1);
  expect((await h.one("select app.has_entitlement($1,'data_export') allowed",[ws])).allowed).toBe(true);
  expect(await user("request_customer_support",[ws,"offboarding","Reconcile controlled outstanding operation","b23-offboard-support"])).toMatchObject({status:"open"});
  expect((await h.as(OTHER,()=>h.db.query("select * from public.customer_service_messages where workspace_id=$1",[ws]))).rows).toHaveLength(0);
 });
 it("blocks older admin reactivation and new local grants while allowing restrictive and metadata changes",async()=>{
  await expect(user("admin_set_connection_status",[ws,connection,"active"])).rejects.toThrow(/offboarded/);
  await expect(user("admin_save_agent",[ws,agent,JSON.stringify({name:"Reopened agent",status:"active",owner:"Synthetic operator",runtime_binding:"b23-fixture/v1",connection_id:connection})])).rejects.toThrow(/offboarded/);
  await expect(user("admin_issue_api_key",[ws,"Reopened key","b23new01","b".repeat(64),"{decisions:write}",null])).rejects.toThrow(/offboarded/);
  await expect(h.one("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope) values($1,$2,'workload_jwt','b23-unapproved',array['load.assign'])",[ws,agent])).rejects.toThrow(/offboarded/);
  await expect(h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic owner',array['load.assign'],array['loads'],$3)",[ws,agent,until()])).rejects.toThrow(/offboarded/);
  await expect(user("invite_onboarding_administrator",[ws,"pending@lifecycle.invalid","auditor"])).rejects.toThrow(/offboarded/);
  await expect(user("configure_security_advisory",[ws,true,until()])).rejects.toThrow(/offboarded/);
  await expect(user("configure_customer_success",[ws,true,until()])).rejects.toThrow(/offboarded/);
  await expect(user("configure_workforce_controls",[ws,JSON.stringify({provider_enabled:true,provider_id:"fixture-provider",model_id:"fixture-model",max_tokens_per_call:4096,max_cost_micros_per_call:100,daily_token_budget:16384,daily_cost_budget_micros:400,timeout_ms:1000}),until()])).rejects.toThrow(/offboarded/);
  const setup=await h.one("select revision,profile from public.tenant_onboarding where workspace_id=$1",[ws]);
  await expect(user("save_onboarding_profile",[ws,setup.revision,JSON.stringify(setup.profile)])).rejects.toThrow(/offboarded/);
  expect(await user("admin_save_connection",[ws,connection,JSON.stringify({name:"Retained connection history",kind:"api_gateway"})])).toMatchObject({status:"disabled"});
  expect(await user("admin_set_connection_status",[ws,connection,"disabled"])).toMatchObject({status:"disabled"});
  expect((await user("customer_service_report",[other],OTHER)).effective_status).toBe("trial");
 });
 it("records late ordered failures without reopening a terminal service or accepting renewal",async()=>{
  expect(await billing("b23-late-failure",3,"payment_failed")).toMatchObject({sequence:3});
  expect(await billing("b23-late-cancelled",4,"cancelled")).toMatchObject({sequence:4});
  expect(await billing("b23-late-cancelled",4,"cancelled")).toMatchObject({replay:true});
  expect((await user("customer_service_report",[ws])).effective_status).toBe("cancelled");
  await expect(billing("b23-late-renewal",5,"renewed")).rejects.toThrow(/owner authorization/);
  await expect(user("admin_service_transition",[ws,"suspend",null])).rejects.toThrow(/reviewed recovery/);
 });
 it.skipIf(!process.env.CG_TEST_DATABASE_URL)("serializes invitation acceptance behind an actual concurrent PostgreSQL offboard transaction",async()=>{
  const workspace=await user("create_workspace",["b23-lock-order","Synthetic concurrent lifecycle"]);
  const invitation=await user("invite_onboarding_administrator",[workspace,"pending@lifecycle.invalid","auditor"]);
  const url=new URL(process.env.CG_TEST_DATABASE_URL!);url.pathname="/"+(await h.one("select current_database() name")).name;
  const stop=new Client({connectionString:url.href}),accept=new Client({connectionString:url.href});await stop.connect();await accept.connect();
  try{
   const claims=(actor:string)=>JSON.stringify({sub:actor,role:"authenticated",aal:"aal2",amr:[{method:"totp",timestamp:Math.floor(Date.now()/1000)-1}]});
   await stop.query("set statement_timeout='5s';begin;set role authenticated");await stop.query("select set_config('request.jwt.claims',$1,false)",[claims(OWNER)]);
   await accept.query("set statement_timeout='5s';set role authenticated");await accept.query("select set_config('request.jwt.claims',$1,false)",[claims(PENDING)]);
   await stop.query("select public.admin_service_transition($1,'offboard',null)",[workspace]);
   const pid=(await accept.query("select pg_backend_pid() pid")).rows[0].pid;
   const accepted=accept.query("select public.accept_onboarding_invitation($1)",[invitation.invitation_token]).then(()=>({ok:true,error:""}),error=>({ok:false,error:(error as Error).message}));
   let blocked=false;for(let i=0;i<100;i++){blocked=(await h.one("select exists(select 1 from pg_stat_activity where pid=$1 and wait_event_type='Lock') blocked",[pid])).blocked;if(blocked)break;await new Promise(done=>setTimeout(done,10));}
   expect(blocked).toBe(true);await stop.query("commit");expect(await accepted).toMatchObject({ok:false,error:expect.stringMatching(/invitation unavailable/)});
   expect((await h.one("select count(*)::int n from public.memberships where workspace_id=$1 and user_id=$2",[workspace,PENDING])).n).toBe(0);
  }finally{await stop.query("rollback").catch(()=>{});await Promise.all([stop.end(),accept.end()]);}
 },15_000);
});

describe("B23 restrictive migration of recorded historical cancelled tenants",()=>{
 it("uses the same private cleanup, repairs stale receipts, and attributes migration/system without an owner session",async()=>{
  let workspace="",untouched="",workload="",boundary="",token="";
  const historical=await createDb({beforeMigration:async({db,file}:{db:{query:(sql:string,args?:unknown[])=>Promise<{rows:Record<string,unknown>[]}>};file:string})=>{
   if(file!=="20261218025725_b23_customer_lifecycle_stop.sql")return;
   await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'owner@lifecycle.invalid',clock_timestamp()),($2,'pending@lifecycle.invalid',clock_timestamp())",[OWNER,PENDING]);
   const claims=JSON.stringify({sub:OWNER,role:"authenticated",aal:"aal2",amr:[{method:"totp",timestamp:Math.floor(Date.now()/1000)-1}]});
   await db.query("select set_config('request.jwt.claims',$1,false)",[claims]);
   const call=async(fn:string,args:unknown[])=>(await db.query(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args)).rows[0]!.r as Record<string,unknown>;
   workspace=await call("create_workspace",["b23-historical","Synthetic cancelled legacy fixture"]) as unknown as string;
   untouched=await call("create_workspace",["b23-untouched","Unchanged trial fixture"]) as unknown as string;
   boundary=(await call("admin_save_connection",[workspace,null,JSON.stringify({name:"Reopened before hardening",kind:"api_gateway",can_enforce:true})])).id as string;
   workload=(await call("admin_save_agent",[workspace,null,JSON.stringify({stable_id:"B23-HISTORICAL",name:"Historical synthetic agent",runtime_binding:"legacy-fixture/v1",owner:"Synthetic owner",connection_id:boundary})])).id as string;
   await db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'workload_jwt','legacy-fixture',array['load.assign'],$3)",[workspace,workload,until()]);
   await db.query("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,'Synthetic owner',array['load.assign'],array['loads'],$3)",[workspace,workload,until()]);
   token=(await call("invite_onboarding_administrator",[workspace,"pending@lifecycle.invalid","auditor"])).invitation_token as string;
   await call("admin_service_transition",[workspace,"offboard",null]);
   // Reproduce the real legacy reopening path before the new migration, not a
   // product bypass added to the hardened runtime. Fixture receipt is labelled.
   await call("admin_set_connection_status",[workspace,boundary,"active"]);
   await call("admin_issue_api_key",[workspace,"Legacy reopened key","b23old01","c".repeat(64),"{decisions:write}",null]);
   await db.query("insert into public.events(workspace_id,type,actor_type,subject_type,subject_id,summary,payload) values($1::uuid,'service.local_offboarding','system','workspace',$1::uuid::text,'Synthetic incomplete historical receipt; never acceptance','{\"local_access\":\"revoked\",\"synthetic_historical_incomplete_receipt\":true}')",[workspace]);
   await db.query("select set_config('request.jwt.claims','',false)");
  }});
  try{
   expect((await historical.one("select status from public.tenant_subscriptions where workspace_id=$1",[workspace])).status).toBe("cancelled");
   expect((await historical.one("select status from public.tenant_subscriptions where workspace_id=$1",[untouched])).status).toBe("trial");
   expect((await historical.one("select status from public.connections where id=$1",[boundary])).status).toBe("disabled");
   expect((await historical.one("select status,enforcement_hold from public.agents where id=$1",[workload]))).toEqual({status:"suspended",enforcement_hold:true});
   for(const table of ["api_keys","agent_credentials","delegations"])expect((await historical.one(`select count(*)::int n from public.${table} where workspace_id=$1 and revoked_at is null`,[workspace])).n).toBe(0);
   const receipt=await historical.one("select actor_type,actor_id,payload from public.events where workspace_id=$1 and type='service.local_offboarding' order by id desc limit 1",[workspace]);
   expect(receipt).toMatchObject({actor_type:"system",actor_id:"migration:20261218025725",payload:{basis:"migration_legacy_cancelled",downstream_containment:"UNVERIFIED",provider_revocation:"NOT_REQUESTED"}});
   await expect(historical.as(PENDING,()=>historical.one("select public.accept_onboarding_invitation($1)",[token]))).rejects.toThrow(/invitation unavailable/);
   await expect(historical.service(()=>historical.one("select app.stop_customer_local_authority($1,'migration_legacy_cancelled')",[workspace]))).rejects.toThrow(/permission denied/);
   const epoch=(await historical.one("select enforcement_epoch::text value from public.agents where id=$1",[workload])).value;
   expect((await historical.as(OWNER,()=>historical.one("select public.admin_service_transition($1,'offboard',null) r",[workspace]),{aal2:true})).r).toMatchObject({replay:true,offboarding:receipt.payload});
   expect((await historical.one("select enforcement_epoch::text value from public.agents where id=$1",[workload])).value).toBe(epoch);
  }finally{await historical.db.close();}
 },60_000);
});
