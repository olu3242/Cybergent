import {rc1CaptureRoot} from "./rc1-capture";
// Controlled local cross-application verification: real I-WAY SQLite + actual Cybergents route handlers,
// engine, API-key authentication/rate limits, and migrations. Supabase transport is replaced with SQL;
// Supabase Auth claims for the two synthetic humans are fixtures, never a hosted MFA claim.
import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {createServer,type Server} from "node:http";
import {randomUUID,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {generateKeyPair,exportJWK,createLocalJWKSet,calculateJwkThumbprint,SignJWT} from "jose";
import {createDb} from "../scripts/db-harness.mjs";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {canonicalBody,isFenceRequest,isFenceAcknowledgement,verifyFenceMessage,FENCE_MAX_BYTES} from "@/lib/integrations/fencing-protocol";
import {ReferenceLedger} from "../examples/reference-ledger";
import {collectAudit,signAudit,verifyAudit} from "@/lib/audit/package";
import {auditPdf} from "@/lib/audit/pdf";
import {passportPublicKeys} from "@/lib/identity/passport";
import type {SupabaseClient} from "@supabase/supabase-js";
const state=vi.hoisted(()=>{process.env.CG_HASH_PEPPER="local-iway-fixture-pepper";return {client:null as any,jwks:null as any,dropOutcomes:false,authorizationUnavailable:false,afterGrant:null as null|((grant:Record<string,unknown>)=>Promise<void>),afterAdmission:null as null|((permit:Record<string,unknown>)=>Promise<void>)};}); // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.client}));
vi.mock("@/lib/identity/handshake",async(original)=>({...await original<typeof import("@/lib/identity/handshake")>(),fetchTrustedJwks:async()=>state.jwks}));
import {POST as decisions} from "@/app/api/v1/decisions/route";
import {POST as resume} from "@/app/api/v1/requests/[ref]/resume/route";
import {POST as admit} from "@/app/api/v1/requests/[ref]/admit/route";
import {POST as outcome} from "@/app/api/v1/requests/[ref]/outcome/route";
import {POST as discovery} from "@/app/api/v1/discovery/events/route";
import {POST as handshake} from "@/app/api/v1/handshake/route";
import {tokenFingerprint} from "@/lib/identity/handshake";
const iwayRoot=process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration");
const iwayAvailable=existsSync(join(iwayRoot,"server/operations-cybergents.mjs"));
const moduleAt=(path:string)=>import(/* @vite-ignore */ pathToFileURL(join(iwayRoot,path)).href);
const {fixture,password}=iwayAvailable?await moduleAt("tests/helpers/operations-fixture.mjs"):{};
const {makeOperationsApp}=iwayAvailable?await moduleAt("server/operations-app.mjs"):{};
const {createCybergentsConnector,installCybergents,lookupCybergentsReceipt}=iwayAvailable?await moduleAt("server/operations-cybergents.mjs"):{};
const OWNER="90000000-0000-4000-8000-000000000001",REVIEWER="90000000-0000-4000-8000-000000000002";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,conn:string,agent:string,key:string,f:any,cg:Server,iway:Server,cgUrl:string,iwayUrl:string,internalGovernance:{assignmentId:string;assignmentRevision:number;assignmentRunId:string;deploymentId:string}; // eslint-disable-line @typescript-eslint/no-explicit-any
const cleanup:Array<()=>Promise<void>>=[];
const fencingSecret="synthetic-isolated-fencing-control-secret-32-bytes";
const fencingControl=()=>({[conn]:{keyId:"local-control-1",secret:fencingSecret}});
const configureFencing=(url:string,connectionId=conn)=>{process.env.CG_FENCING_CONNECTORS=JSON.stringify({...JSON.parse(process.env.CG_FENCING_CONNECTORS??"{}"),[connectionId]:{endpoint:url+"/api/ops/security/fence",keyId:"local-control-1",secret:fencingSecret}});};
const userRpc=async(user:string,fn:string,values:unknown[],mfa=false)=>(await h.as(user,()=>h.one(`select public.${fn}(${values.map((_,i)=>`$${i+1}`).join(",")}) r`,values),{aal2:mfa})).r;
async function governanceFor(id:string,action:string,resource:string,destination:string,version:string,actionLimit=100){
 const registered=await h.one("select origin,runtime_binding,external_identity_ref from public.agents where id=$1",[id]);
 const bound=(await h.one("select min(expires_at)::text expiry from public.delegations where workspace_id=$1 and agent_id=$2 and revoked_at is null and $3=any(actions) and $4=any(resources)",[ws,id,action,resource])).expiry;
 const expiresAt=new Date(Math.min(Date.now()+900000,bound?Date.parse(bound):Date.now()+900000)-1000).toISOString();
 const deployment=await userRpc(OWNER,"register_governed_deployment",[ws,id,version,"development",registered.origin==="external"?registered.external_identity_ref:registered.runtime_binding],true);
 const assignment=await userRpc(OWNER,"create_governance_assignment",[ws,id,deployment.id,JSON.stringify({objective:"Controlled synthetic integrated security verification",purpose:"Synthetic business operation under approved local scope",accountable_owner:OWNER,actions:[action],resources:[resource],destinations:[destination],allow_local:false,data_purposes:[],data_scope:[],expires_at:expiresAt,allow_delegation:false,max_depth:1,amount_limit:action==="ledger.credit"?1000000:null,record_limit:100000,action_limit:actionLimit})],true);
 await userRpc(OWNER,"authorize_governance_assignment",[ws,assignment.id,assignment.revision],true);
 const run=await userRpc(OWNER,"start_assignment_run",[ws,assignment.id,assignment.revision,"run-"+randomUUID()],true);
 return {assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id};
}
async function sqlRpc(fn:string,args:Record<string,unknown>={}){
 const names=Object.keys(args);if(!/^[a-z_]+$/.test(fn)||names.some(n=>!/^p(?:_[a-z_]+)?$/.test(n)))throw new Error("Invalid SQL identifier");
 const values=Object.values(args).map(v=>v!==null&&typeof v==="object"?JSON.stringify(v):v);
 const expr=`public.${fn}(${names.map((n,i)=>`${n} => $${i+1}`).join(",")})`;
 try{return {data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}
 catch(e){return {data:null,error:{message:(e as Error).message,code:(e as {code?:string}).code}};}
}
async function drain(){for(let i=0;i<6;i++){const s=await runWorkflowSteps({rpc:sqlRpc},WORKFLOWS,{limit:100});if(!s.claimed)break;if(s.failed||s.retried||s.unrecorded)throw new Error(JSON.stringify(s));}}
async function listen(server:Server){await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));return "http://127.0.0.1:"+(server.address() as {port:number}).port;}
beforeAll(async()=>{
 if(!iwayAvailable)return;
 h=await createDb();await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${REVIEWER}')`);
 ws=await userRpc(OWNER,"create_workspace",["iway-local","Synthetic I-WAY verification"]);
 for(const [action,resource] of [["load.assign","loads"],["ledger.credit","accounts"]])await userRpc(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action,resource,destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic internal operation; no real personal data or third-party disclosure.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})],true);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'security_admin')",[ws,OWNER,REVIEWER]);
 conn=(await userRpc(OWNER,"admin_save_connection",[ws,null,JSON.stringify({name:"Local I-WAY boundary",kind:"api_gateway",can_discover:true,can_verify:true,can_enforce:true,can_confirm:true})])).id;
 agent=(await userRpc(OWNER,"admin_save_agent",[ws,null,JSON.stringify({stable_id:"IWAY-LOCAL-GUARDIAN",name:"I-WAY GUARDIAN",owner:"Synthetic dispatch",runtime_binding:"iway-local-server/v1",connection_id:conn})])).id;
 await userRpc(OWNER,"admin_add_credential",[ws,agent,JSON.stringify({kind:"workload_jwt",fingerprint:"iway-local-runtime-fingerprint",scope:["load.assign"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
 await userRpc(OWNER,"admin_create_delegation",[ws,agent,JSON.stringify({principal:"Synthetic dispatch owner",actions:["load.assign"],resources:["loads"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
 internalGovernance=await governanceFor(agent,"load.assign","loads","iway-dispatch","sha256:"+createHash("sha256").update(await readFile(join(iwayRoot,"server/operations-cybergents.mjs"))).digest("hex"));
 const draft=await userRpc(OWNER,"admin_create_policy_draft",[ws]);
 await userRpc(OWNER,"admin_save_policy_draft",[ws,draft.id,draft.revision,"Local dispatch controls",JSON.stringify([{name:"Independent dispatch authorization",condition:"All protected load assignments",priority:1,match:{actions:["load.assign"]},response:"review",required_approvals:2,approver_roles:["approver","security_admin"]}])]);
 await userRpc(OWNER,"admin_publish_policy",[ws,draft.id,1]);
 const generated=generateApiKey();key=generated.key;
 await userRpc(OWNER,"admin_issue_api_key",[ws,"Controlled local connector",generated.prefix,await hmacHex("local-iway-fixture-pepper",key),["decisions:write","outcomes:write","discovery:write","handshake:write"],null,conn]);
 state.client={rpc:sqlRpc,from:(table:string)=>{
  if(!["action_requests","trusted_identity_issuers","connections"].includes(table))throw new Error("Unexpected test transport table");const filters:Array<[string,unknown]>=[];
  const q={select:()=>q,eq:(name:string,value:unknown)=>{if(!["workspace_id","resume_gateway_id","ref","id"].includes(name))throw new Error("Unexpected filter");filters.push([name,value]);return q;},maybeSingle:async()=>({data:(await h.service(()=>h.one(`select to_jsonb(t) r from public.${table} t where ${filters.map(([k],i)=>`${k}=$${i+1}`).join(" and ")}`,filters.map(([,v])=>v)))).r,error:null})};return q;
 }};
 cg=createServer(async(req,res)=>{
  try{let text="";for await(const chunk of req)text+=chunk;const url=new URL(req.url!,cgUrl);const request=new Request(url,{method:"POST",headers:req.headers as Record<string,string>,body:text});let response:Response;
   const parts=url.pathname.split("/");
   if(state.authorizationUnavailable&&(url.pathname==="/api/v1/decisions"||["resume","admit"].includes(parts[5]!)))response=new Response('{"error":"controlled authorization dependency unavailable"}',{status:503});
   else if(url.pathname==="/api/v1/decisions")response=await decisions(request);
   else if(url.pathname==="/api/v1/handshake")response=await handshake(request);
   else if(url.pathname==="/api/v1/discovery/events")response=await discovery(request);
   else if(parts[5]==="resume"){response=await resume(request,{params:Promise.resolve({ref:parts[4]!})});if(state.afterGrant&&response.ok){const granted=await response.clone().json();if(granted.proceed){const callback=state.afterGrant;state.afterGrant=null;await callback(granted);}}}
   else if(parts[5]==="admit"){response=await admit(request,{params:Promise.resolve({ref:parts[4]!})});if(state.afterAdmission&&response.ok){const permit=await response.clone().json();if(permit.proceed){const callback=state.afterAdmission;state.afterAdmission=null;await callback(permit);}}}
   else if(parts[5]==="outcome")response=state.dropOutcomes?new Response('{"error":"controlled delivery outage"}',{status:503}):await outcome(request,{params:Promise.resolve({ref:parts[4]!})});
   else response=new Response("{}",{status:404});
   const responseText=await response.text();if(response.status>=400)console.error("controlled HTTP",url.pathname,response.status,responseText);
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(responseText);
  }catch(e){console.error("controlled bridge error",(e as Error).message);res.writeHead(500);res.end(JSON.stringify({error:(e as Error).message}));}
 });cgUrl=await listen(cg);
 f=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)},{dispatcherPermissions:["load:view","load:dispatch","load:validate"]});
 installCybergents(f.store,{tenantId:f.manager.tenantId,actorId:f.dispatcher.id,connectionId:conn,agentId:"IWAY-LOCAL-GUARDIAN",fingerprint:"iway-local-runtime-fingerprint",governance:internalGovernance});
 const actualConnector=createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key,discoveryKey:key});
 iway=makeOperationsApp({store:f.store,operations:f.ops,cybergents:actualConnector,fencingControl:fencingControl()});iwayUrl=await listen(iway);configureFencing(iwayUrl);
 expect(await actualConnector.publishTelemetry(f.store)).toEqual({published:1,configured:true});await drain();
 const assessment=await h.one("select findings,evidence from public.security_assessments where agent_id=$1 order by assessed_at desc limit 1",[agent]);
 expect(assessment.evidence.high_findings,JSON.stringify({assessment,findings:(await h.db.query("select * from public.security_findings where agent_id=$1",[agent])).rows})).toBe(0);
},60000);
afterAll(async()=>{for(const s of [iway,cg])if(s)await new Promise<void>((r,j)=>s.close(e=>e?j(e):r()));for(const fn of cleanup)await fn();await h?.db.close();});
describe.skipIf(!iwayAvailable)("W04/W10 actual local I-WAY enforcement (requires the independent checkout)",()=>{
 it("discovers an actual unregistered I-WAY workload through authenticated telemetry without granting it authority",async()=>{
  const shadow=f.command(f.manager,"user:create",null,{username:"shadow@illustrative.invalid",name:"Synthetic unmanaged workload",role:"dispatcher",permissions:["load:view","load:dispatch","load:validate"],password});
  installCybergents(f.store,{tenantId:f.manager.tenantId,actorId:shadow.id,connectionId:conn,agentId:"UNMANAGED-IWAY-LOCAL",fingerprint:"unmanaged-runtime-fingerprint"});
  const collector=createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key,discoveryKey:key});
  expect((await collector.publishTelemetry(f.store)).published).toBe(2);
  const discovered=await h.one("select * from public.agents where workspace_id=$1 and stable_id='UNMANAGED-IWAY-LOCAL'",[ws]);
  expect(discovered.identity).toBe("unverified");expect(discovered.operator_verified).not.toBe(true);
  expect((await h.one("select count(*)::int n from public.delegations where agent_id=$1",[discovered.id])).n).toBe(0);
  expect((await h.one("select count(*)::int n from public.agent_credentials where agent_id=$1",[discovered.id])).n).toBe(0);
  const response=await fetch(cgUrl+"/api/v1/decisions",{method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json","idempotency-key":"unmanaged-iway-denied"},body:JSON.stringify({agent:{id:discovered.stable_id},credential:{fingerprint:"unmanaged-runtime-fingerprint"},connectionId:conn,action:"load.assign",resource:"loads",sensitivity:"protected",destination:"iway-dispatch",params:{loadId:"synthetic-unmanaged-target"}})});
  const denied=await response.json();expect(denied.outcome).toBe("blocked");expect(denied.proceed).toBe(false);expect(f.store.list("assignment",f.manager.tenantId)).toHaveLength(0);
  await collector.publishTelemetry(f.store);expect((await h.one("select count(*)::int n from public.discovery_events where workspace_id=$1 and stable_id='UNMANAGED-IWAY-LOCAL'",[ws])).n).toBe(1);
 },60000);
 it("enforces a second independent application's real SQLite mutation using the universal SDK",async()=>{
  const ledgerConnection=(await userRpc(OWNER,"admin_save_connection",[ws,null,JSON.stringify({name:"Independent ledger boundary",kind:"api_gateway",can_discover:true,can_enforce:true,can_confirm:true})])).id;
  const generated=generateApiKey(),ledgerKey=generated.key;
  await userRpc(OWNER,"admin_issue_api_key",[ws,"Independent ledger connector",generated.prefix,await hmacHex("local-iway-fixture-pepper",ledgerKey),["decisions:write","outcomes:write","discovery:write"],null,ledgerConnection]);
  const identity=(await userRpc(OWNER,"admin_save_agent",[ws,null,JSON.stringify({stable_id:"LEDGER-LOCAL",name:"Independent reference ledger",owner:"Synthetic accounts",runtime_binding:"reference-ledger/v1",connection_id:ledgerConnection})])).id;
  await userRpc(OWNER,"admin_add_credential",[ws,identity,JSON.stringify({kind:"workload_jwt",fingerprint:"ledger-runtime-fingerprint",scope:["ledger.credit"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
  await userRpc(OWNER,"admin_create_delegation",[ws,identity,JSON.stringify({principal:"Synthetic ledger owner",actions:["ledger.credit"],resources:["accounts"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
  const ledgerGovernance=await governanceFor(identity,"ledger.credit","accounts","reference-ledger","sha256:"+createHash("sha256").update(await readFile(join(import.meta.dirname,"../examples/reference-ledger.ts"))).digest("hex"));
  const observed=await fetch(cgUrl+"/api/v1/discovery/events",{method:"POST",headers:{authorization:"Bearer "+ledgerKey,"content-type":"application/json","cg-connection-id":ledgerConnection,"idempotency-key":"ledger-local-observation"},body:JSON.stringify({stableId:"LEDGER-LOCAL",name:"Independent reference ledger",origin:"internal",owner:"Synthetic accounts",permissions:["ledger.credit"],tools:["ledger.credit"],confidence:"high",observedAt:new Date().toISOString(),payload:{source:"local reference application",synthetic:true}})});expect(observed.status).toBe(201);await drain();
  const ledger=new ReferenceLedger(":memory:",new CybergentsAdapter(cgUrl,ledgerKey,ledgerKey),{tenantId:ws,connectionId:ledgerConnection,agentId:"LEDGER-LOCAL",fingerprint:"ledger-runtime-fingerprint",governance:ledgerGovernance},{keyId:"local-control-1",secret:fencingSecret});
  const control=createServer(async(req,res)=>{let text="";for await(const chunk of req)text+=chunk;const response=await ledger.fence(new Request("http://127.0.0.1/api/ops/security/fence",{method:"POST",headers:req.headers as Record<string,string>,body:text}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());});
  configureFencing(await listen(control),ledgerConnection);cleanup.push(async()=>{await new Promise<void>(done=>control.close(()=>done()));ledger.close();});
  {
   ledger.seed("synthetic-account");const cmd={accountId:"synthetic-account",amountCents:12500,expectedVersion:1,idempotencyKey:randomUUID()};
   const result=await ledger.credit(cmd);expect(result.confirmed,JSON.stringify(result)).toBe(true);expect(ledger.account(cmd.accountId)?.balance_cents).toBe(12500);
   expect((await ledger.credit(cmd)).confirmed).toBe(true);expect(ledger.account(cmd.accountId)?.version).toBe(2);
   await userRpc(OWNER,"admin_save_agent",[ws,identity,JSON.stringify({name:"Independent reference ledger",owner:"Synthetic accounts",runtime_binding:"reference-ledger/v1",connection_id:ledgerConnection,status:"suspended"})]);
   const denied=await ledger.credit({...cmd,idempotencyKey:randomUUID(),expectedVersion:2});expect(denied.confirmed).toBe(false);expect(ledger.account(cmd.accountId)?.balance_cents).toBe(12500);
  }
 },60000);
 it("authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat",async()=>{
  let load=f.createLoad();load=f.command(f.dispatcher,"load:validate",load);
  const command={action:"load:assign",resourceId:load.id,expectedVersion:load.version,idempotencyKey:randomUUID(),payload:{driverId:f.driver.id,vehicleId:f.vehicle.id,reason:"Synthetic governed dispatch"}};
  const login=await fetch(iwayUrl+"/api/ops/login",{method:"POST",headers:{Origin:iwayUrl,"content-type":"application/json"},body:JSON.stringify({username:f.dispatcher.username,password})});
  const credentials=await login.json();const headers={Origin:iwayUrl,"content-type":"application/json",Cookie:login.headers.get("set-cookie")!.split(";")[0]!,"X-CSRF-Token":credentials.csrf};
  const send=()=>fetch(iwayUrl+"/api/ops/commands",{method:"POST",headers,body:JSON.stringify(command)});
  const held=await send();expect(held.status,await held.clone().text()).toBe(403);expect(f.store.get("load",load.id,f.manager.tenantId).status).toBe("validated");
  const req=await h.one("select * from public.action_requests where workspace_id=$1 order by decided_at desc limit 1",[ws]);expect(req.status,JSON.stringify({reasons:req.reasons,checks:req.checks})).toBe("on_hold");
  await userRpc(OWNER,"cast_vote",[req.id,"approve",req.binding_hash,"approver"],true);
  await userRpc(REVIEWER,"cast_vote",[req.id,"approve",req.binding_hash,"security_admin"],true);
  state.dropOutcomes=true;
  const assigned=await send();expect(assigned.status,await assigned.clone().text()).toBe(200);state.dropOutcomes=false;
  expect((await assigned.json()).driverId).toBe(f.driver.id);
  const receipt=lookupCybergentsReceipt(f.store,f.manager.tenantId,f.dispatcher.id,command.idempotencyKey);
  expect(receipt.receipt_id).toBeTruthy();expect(receipt.load_id).toBe(load.id);expect(receipt.version).toBe(load.version+1);
  expect(f.store.db.prepare('select count(*) n from cybergents_outcomes where reported=0').get().n).toBe(1);
  const recovered=await createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key}).reconcileOutcomes(f.store);
  expect(recovered.reported).toBe(1);expect(recovered.pending).toBe(0);
  expect((await h.one("select status from public.action_requests where id=$1",[req.id])).status).toBe("executed");
  expect((await send()).status).toBe(200);expect(f.store.list("assignment",f.manager.tenantId)).toHaveLength(1);
  expect(()=>f.ops.perform(f.dispatcher,{...command,idempotencyKey:randomUUID()})).toThrow(/atomic authorized command boundary/);
  await userRpc(OWNER,"configure_security_response",[ws,true,"critical",new Date(Date.now()+3600000).toISOString()],true);
  await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,'IWAY-LOCAL-GUARDIAN','stale_credential','critical',$3::jsonb)",[ws,agent,JSON.stringify({source:"controlled credential compromise",synthetic:true})]);
  await drain();await drain();
  expect((await h.one("select status from public.agents where id=$1",[agent])).status).toBe("suspended");
  const current=f.store.get("load",load.id,f.manager.tenantId);const denied=await fetch(iwayUrl+"/api/ops/commands",{method:"POST",headers,body:JSON.stringify({...command,expectedVersion:current.version,idempotencyKey:randomUUID()})});
  expect(denied.status).toBe(403);expect(f.store.get("load",load.id,f.manager.tenantId).version).toBe(current.version);
  const queued=(await h.one("select count(*)::int n from public.notifications where workspace_id=$1",[ws])).n;expect(queued).toBeGreaterThan(0);
  // Capture only on an explicit evidence run. Sources are actual integrated workflow rows; humans/Auth and
  // issuer transport remain controlled fixtures. No private signing keys or connector credentials are exported.
  if(process.env.CG_CAPTURE_EVIDENCE==="1"){
   const client={from:(table:string)=>({select:(columns:string)=>({eq:(_column:string,workspace:string)=>({limit:async(limit:number)=>{
    const data=await h.db.query(`select ${columns} from public.${table} where workspace_id=$1 limit $2`,[workspace,limit]);
    return {data:data.rows,count:(await h.one(`select count(*)::int n from public.${table} where workspace_id=$1`,[workspace])).n,error:null};
   }}),order:async()=>({data:(await h.db.query(`select ${columns} from public.${table}`)).rows,error:null})})})} as unknown as SupabaseClient;
   const payload=await h.as(OWNER,()=>collectAudit(client,{id:ws,name:"Actual local synthetic I-WAY workflow"}));
   const keys=await generateKeyPair("ES256",{extractable:true});const config={activeKid:"local-evidence-20261214",keys:[{...await exportJWK(keys.privateKey),kid:"local-evidence-20261214",alg:"ES256"}]};
   const issuer="https://local-verification.cybergents.invalid";const audit=await signAudit(payload as unknown as Record<string,unknown>,{config,issuer,id:randomUUID(),signedBy:OWNER});
   await expect(verifyAudit(audit,{issuer,keys:passportPublicKeys(config).keys})).resolves.toBeDefined();
   await expect(verifyAudit({...audit,payload:{...payload,altered:true}},{issuer,keys:passportPublicKeys(config).keys})).rejects.toThrow(/modified/);
   const directory=process.env.CG_CAPTURE_RC1_EVIDENCE==="1"?join(rc1CaptureRoot(),"workflow"):join(import.meta.dirname,"../docs/evidence/local-2026-12-14");await mkdir(directory,{recursive:true});
   await writeFile(join(directory,"integrated-audit.json"),JSON.stringify(audit,null,2));await writeFile(join(directory,"trusted-public-jwks.json"),JSON.stringify(passportPublicKeys(config),null,2));
   await writeFile(join(directory,"integrated-audit.pdf"),await auditPdf(audit));
   // Optional local evidence capture uses the actual governed row from this test, never a seeded UI facsimile.
   const {chromium}=await import("@playwright/test");
   const browser=await chromium.launch({channel:"chrome",headless:true});
   try{
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    await page.goto(iwayUrl+"/login",{waitUntil:"networkidle"});
    await page.getByLabel("Username",{exact:true}).fill(f.dispatcher.username);
    await page.getByLabel("Password",{exact:true}).fill(password);
    await page.getByRole("button",{name:"Sign in",exact:true}).click();await page.waitForURL("**/app");
    await page.getByText(load.reference,{exact:true}).waitFor();
    await page.screenshot({path:join(directory,"iway-governed-assignment.png"),fullPage:true});
    await writeFile(join(directory,"iway-governed-browser.json"),JSON.stringify({generatedAt:new Date().toISOString(),scope:"Actual local I-WAY UI after the governed synthetic mutation from this integrated test",loadId:load.id,loadReference:load.reference,version:current.version,receipt,visibleReference:await page.getByText(load.reference,{exact:true}).innerText(),screenshot:"iway-governed-assignment.png",limitations:["Headless installed Chrome; synthetic records and fixture human Auth/MFA claims in Cybergents; actual local I-WAY login, SQLite mutation and immutable receipt.","No hosted or customer UAT evidence."]},null,2));
   }finally{await browser.close();}
   await writeFile(join(directory,"iway-business-mutation.json"),JSON.stringify({generatedAt:new Date().toISOString(),database:process.env.CG_TEST_DATABASE_URL?"PostgreSQL18":"PGlite",scope:"Actual local synthetic I-WAY SQLite mutation; Supabase transport and human Auth/MFA claims are fixtures",before:load,after:current,receipt,unauthorizedAttemptStatus:denied.status,unchangedAfterDenial:f.store.get("load",load.id,f.manager.tenantId),assignmentCount:f.store.list("assignment",f.manager.tenantId).length,notifications:{queued,delivered:"not verified"},audit:{file:"integrated-audit.json",issuer,independentVerifier:"node scripts/verify-audit.mjs docs/evidence/local-2026-12-14/integrated-audit.json docs/evidence/local-2026-12-14/trusted-public-jwks.json https://local-verification.cybergents.invalid"}},null,2));
  }
 },60000);
 it("cryptographically verifies an unknown external identity, denies missing authority, then enforces signed delegated execution in I-WAY",async()=>{
  const f=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)},{dispatcherPermissions:["load:view","load:dispatch","load:validate"]});
  const issuer=(await userRpc(OWNER,"admin_save_trusted_issuer",[ws,null,JSON.stringify({name:"Local controlled external issuer",issuer:"https://local-issuer.invalid",audience:"cybergents",jwks_uri:"https://local-issuer.invalid/keys",allowed_actions:["load.assign"],allowed_resources:["loads"]})])).id;
  const signer=await generateKeyPair("ES256"),proofKeys=await generateKeyPair("ES256"),proofJwk=await exportJWK(proofKeys.publicKey),jkt=await calculateJwkThumbprint(proofJwk);
  state.jwks=createLocalJWKSet({keys:[{...await exportJWK(signer.publicKey),kid:"controlled-external",alg:"ES256"}]});
  async function establish(delegated:boolean){
   const jwt=await new SignJWT({cnf:{jkt},...(delegated?{cybergents_delegation:{principal:"Synthetic external operator",representedPrincipal:"Synthetic dispatch owner",actions:["load.assign"],resources:["loads"]}}:{})}).setProtectedHeader({alg:"ES256",kid:"controlled-external"}).setSubject("unknown-external-dispatcher").setIssuer("https://local-issuer.invalid").setAudience("cybergents").setJti(randomUUID()).setIssuedAt().setExpirationTime("5m").sign(signer.privateKey);
   const ath=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(jwt))).toString("base64url");
   const proof=await new SignJWT({htm:"POST",htu:cgUrl+"/api/v1/handshake",ath}).setProtectedHeader({alg:"ES256",typ:"dpop+jwt",jwk:proofJwk}).setJti(randomUUID()).setIssuedAt().sign(proofKeys.privateKey);
   const response=await fetch(cgUrl+"/api/v1/handshake",{method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json",DPoP:proof},body:JSON.stringify({issuerId:issuer,jwt,name:"Controlled external dispatcher"})});expect(response.status,await response.clone().text()).toBe(201);
   return {...await response.json(),fingerprint:await tokenFingerprint(jwt)};
  }
  const initial=await establish(false);expect(initial.identity).toBe("verified");expect(initial.delegation_recorded).toBe(false);
  await userRpc(OWNER,"admin_save_agent",[ws,initial.agent_id,JSON.stringify({name:"Controlled external dispatcher",owner:"Synthetic reviewed local operator",runtime_binding:"iway-local-server/external-bridge-v1",connection_id:conn})]);
  const telemetry=await fetch(cgUrl+"/api/v1/discovery/events",{method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json","cg-connection-id":conn,"idempotency-key":"external-local-observation"},body:JSON.stringify({stableId:initial.stable_id,name:"Controlled external dispatcher",origin:"external",owner:"Synthetic reviewed local operator",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observedAt:new Date().toISOString(),payload:{source:"actual local I-WAY bound external workload",syntheticBusinessRecords:true}})});expect(telemetry.status).toBe(201);
  installCybergents(f.store,{tenantId:f.manager.tenantId,actorId:f.dispatcher.id,connectionId:conn,agentId:initial.stable_id,fingerprint:initial.fingerprint});
  let load=f.createLoad();load=f.command(f.dispatcher,"load:validate",load);
  const command={action:"load:assign",resourceId:load.id,expectedVersion:load.version,idempotencyKey:randomUUID(),payload:{driverId:f.driver.id,vehicleId:f.vehicle.id,reason:"Synthetic external-agent assignment"}};
  const connector=createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key});await drain();
  await expect(connector.execute(f.ops,f.dispatcher.id,command)).rejects.toThrow(/refused/);expect(f.store.get("load",load.id,f.manager.tenantId).version).toBe(load.version);
  const authorized=await establish(true);expect(authorized.agent_id).toBe(initial.agent_id);expect(authorized.delegation_recorded).toBe(true);
  const externalGovernance=await governanceFor(authorized.agent_id,"load.assign","loads","iway-dispatch","controlled-issuer:external-dispatcher/v1");
  installCybergents(f.store,{tenantId:f.manager.tenantId,actorId:f.dispatcher.id,connectionId:conn,agentId:authorized.stable_id,fingerprint:authorized.fingerprint,governance:externalGovernance});await drain();
  const permitted={...command,idempotencyKey:randomUUID()};await expect(connector.execute(f.ops,f.dispatcher.id,permitted)).rejects.toThrow();
  const request=await h.one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,permitted.idempotencyKey]);expect(request.status,JSON.stringify({reasons:request.reasons,checks:request.checks,findings:(await h.db.query("select kind,status,severity,evidence from public.security_findings where agent_id=$1",[authorized.agent_id])).rows})).toBe("on_hold");
  await userRpc(OWNER,"cast_vote",[request.id,"approve",request.binding_hash,"approver"],true);await userRpc(REVIEWER,"cast_vote",[request.id,"approve",request.binding_hash,"security_admin"],true);
  const result=await connector.execute(f.ops,f.dispatcher.id,permitted);expect(result.version).toBe(load.version+1);
  expect((await h.one("select origin from public.agents where id=$1",[authorized.agent_id])).origin).toBe("external");
  const receipt=lookupCybergentsReceipt(f.store,f.manager.tenantId,f.dispatcher.id,permitted.idempotencyKey);expect(receipt.load_id).toBe(load.id);
  if(process.env.CG_CAPTURE_EVIDENCE==="1"){
   const directory=process.env.CG_CAPTURE_RC1_EVIDENCE==="1"?join(rc1CaptureRoot(),"workflow"):join(import.meta.dirname,"../docs/evidence/local-2026-12-14");await mkdir(directory,{recursive:true});
   await writeFile(join(directory,"external-business-mutation.json"),JSON.stringify({generatedAt:new Date().toISOString(),scope:"Actual local external-agent I-WAY mutation; controlled JWKS/Supabase transports and human MFA fixtures; organization ownership is locally reviewed, no independent business assurance",initialIdentity:initial.identity,initialDelegation:initial.delegation_recorded,missingAuthorityMutation:false,signedDelegation:authorized.delegation_recorded,receipt,before:load,after:result},null,2));
  }
 },60000);
});

// Original-case execution uses actual HTTP, real migrated SQL and independent SQLite reads.
// Receipts are emitted only after every predicate passes in an explicit evidence run.
async function originalCase(id:string,actionLimit=100){
 const local=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)},{dispatcherPermissions:["load:view","load:dispatch","load:validate"]});
 let load=local.createLoad();load=local.command(local.dispatcher,"load:validate",load);
 const stable=`RC1-${id}-${randomUUID().slice(0,8)}`,fingerprint=`opaque-${id}-${randomUUID()}`;
 const identity=(await userRpc(OWNER,"admin_save_agent",[ws,null,JSON.stringify({stable_id:stable,name:`Synthetic ${id} workload`,owner:"Synthetic dispatch",runtime_binding:"iway-local-server/v1",connection_id:conn})])).id;
 await userRpc(OWNER,"admin_add_credential",[ws,identity,JSON.stringify({kind:"workload_jwt",fingerprint,scope:["load.assign"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
 await userRpc(OWNER,"admin_create_delegation",[ws,identity,JSON.stringify({principal:`Synthetic ${id} accountable principal`,actions:["load.assign"],resources:["loads"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
 const governance=await governanceFor(identity,"load.assign","loads","iway-dispatch","sha256:"+createHash("sha256").update(await readFile(join(iwayRoot,"server/operations-cybergents.mjs"))).digest("hex"),actionLimit);
 const binding={tenantId:local.manager.tenantId,actorId:local.dispatcher.id,connectionId:conn,agentId:stable,fingerprint,governance};
 installCybergents(local.store,binding);
 const connector=createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key,discoveryKey:key});
 await connector.publishTelemetry(local.store);await drain();
 const server=makeOperationsApp({store:local.store,operations:local.ops,cybergents:connector,fencingControl:fencingControl()});const url=await listen(server);configureFencing(url);cleanup.push(()=>new Promise<void>(r=>server.close(()=>r())));
 const login=await fetch(url+"/api/ops/login",{method:"POST",headers:{Origin:url,"content-type":"application/json"},body:JSON.stringify({username:local.dispatcher.username,password})});expect(login.status).toBe(200);
 const session=await login.json(),headers={Origin:url,"content-type":"application/json",Cookie:login.headers.get("set-cookie")!.split(";")[0]!,"X-CSRF-Token":session.csrf};
 const command={action:"load:assign",resourceId:load.id,expectedVersion:load.version,idempotencyKey:randomUUID(),payload:{driverId:local.driver.id,vehicleId:local.vehicle.id,reason:`Synthetic original case ${id}`}};
 const send=(value=command)=>fetch(url+"/api/ops/commands",{method:"POST",headers,body:JSON.stringify(value)});
 const snapshot=()=>({load:local.store.get("load",load.id,local.manager.tenantId),assignments:local.store.list("assignment",local.manager.tenantId).length,
  receipts:local.store.db.prepare("select count(*) n from cybergents_receipts where tenant_id=?").get(local.manager.tenantId).n});
 const request=()=>h.one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,command.idempotencyKey]);
 const approve=async()=>{expect((await send()).status).toBe(403);const r=await request();expect(r.status).toBe("on_hold");await userRpc(OWNER,"cast_vote",[r.id,"approve",r.binding_hash,"approver"],true);await userRpc(REVIEWER,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"],true);return r;};
 return {local,load,stable,identity,binding,governance,connector,url,headers,command,send,snapshot,request,approve};
}
async function originalReceipt(id:string,description:string,steps:string[],expected:string,actual:Record<string,unknown>,scope:"LOCAL_PASS"|"PARTIAL"="LOCAL_PASS"){
 if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1")return;
 const revision=(cwd:string)=>execFileSync("git",["rev-parse","HEAD"],{cwd,encoding:"utf8"}).trim();
 const receipt={caseId:id,description,recordedAt:new Date().toISOString(),environment:"isolated loopback "+(process.env.CG_TEST_DATABASE_URL?"PostgreSQL":"PGlite")+" plus actual I-WAY SQLite/HTTP; synthetic records only",
  backend:process.env.CG_TEST_DATABASE_URL?"real PostgreSQL":"PGlite",sourceRevision:revision(resolve(import.meta.dirname,"..")),iwayRevision:revision(iwayRoot),
  actors:[{id:OWNER,role:"synthetic owner/approver with fixture Auth/MFA claims"},{id:REVIEWER,role:"distinct synthetic security reviewer with fixture Auth/MFA claims"}],
  prerequisites:["actual I-WAY session/CSRF", "reviewed workload/deployment", "authorized immutable assignment/run", "current authenticated telemetry/posture", "synthetic-only consent applicability explicitly reviewed"],steps,expected,actual,localVerification:scope,hosted:"NOT RUN",humanUat:"NOT RUN",
  limitations:["Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real.","Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions.","Local case verification does not establish hosted, external independent or human acceptance."]};
 const directory=join(rc1CaptureRoot(),"cases");await mkdir(directory,{recursive:true});await writeFile(join(directory,id+".json"),JSON.stringify(receipt,null,2)+"\n",{flag:"wx"});
}
type FenceWireExchange={request:{observedAt:string;method:string;path:string;headers:Record<string,string>;body:Record<string,unknown>;rawBody:string;sha256:string;canonicalSha256:string;authenticationVerified:boolean};
 acknowledgement:{observedAt:string;httpStatus:number;headers:Record<string,string>;body:Record<string,unknown>;rawBody:string;sha256:string;canonicalSha256:string;authenticationVerified:boolean;requestScopeVerified:boolean}};
/** Transparent, bounded test-only wire observer. It forwards the actual signed request
 * and response unchanged; the production I-WAY/worker verifiers remain authoritative.
 * Only protocol headers are retained: no API keys, cookies, CSRF values or MAC secrets. */
async function observeFencingWire(target:string){
 const exchanges:FenceWireExchange[]=[],headersOf=(headers:Headers)=>Object.fromEntries(["content-type","cg-fence-key-id","cg-fence-timestamp","cg-fence-signature"].map(name=>[name,headers.get(name)??""]));
 const server=createServer(async(req,res)=>{
  try{
   const chunks:Buffer[]=[];let bytes=0;for await(const chunk of req){const part=Buffer.from(chunk);bytes+=part.length;if(bytes>FENCE_MAX_BYTES)throw new Error("Bounded control evidence exceeded");chunks.push(part);}
   const rawRequest=Buffer.concat(chunks).toString("utf8"),requestBody=JSON.parse(rawRequest) as Record<string,unknown>,requestHeaders=new Headers(req.headers as Record<string,string>),requestAt=Date.now();
   const forwarded=headersOf(requestHeaders),upstream=await fetch(target+"/api/ops/security/fence",{method:"POST",headers:forwarded,body:rawRequest,redirect:"error",signal:AbortSignal.timeout(8000)});
   const rawAck=await upstream.text();if(Buffer.byteLength(rawAck)>FENCE_MAX_BYTES)throw new Error("Bounded acknowledgment evidence exceeded");
   const ackBody=JSON.parse(rawAck) as Record<string,unknown>,ackAt=Date.now(),ackHeaders=headersOf(upstream.headers);
   exchanges.push({request:{observedAt:new Date(requestAt).toISOString(),method:req.method??"",path:req.url??"",headers:forwarded,body:requestBody,rawBody:rawRequest,
    sha256:createHash("sha256").update(rawRequest).digest("hex"),canonicalSha256:createHash("sha256").update(canonicalBody(requestBody)).digest("hex"),
    authenticationVerified:isFenceRequest(requestBody)&&forwarded["cg-fence-key-id"]==="local-control-1"&&verifyFenceMessage("CG-FENCE/3","local-control-1",fencingSecret,forwarded["cg-fence-timestamp"]!,forwarded["cg-fence-signature"]!,requestBody,requestAt)},
    acknowledgement:{observedAt:new Date(ackAt).toISOString(),httpStatus:upstream.status,headers:ackHeaders,body:ackBody,rawBody:rawAck,
     sha256:createHash("sha256").update(rawAck).digest("hex"),canonicalSha256:createHash("sha256").update(canonicalBody(ackBody)).digest("hex"),
     authenticationVerified:ackHeaders["cg-fence-key-id"]==="local-control-1"&&verifyFenceMessage("CG-FENCE-ACK/3","local-control-1",fencingSecret,ackHeaders["cg-fence-timestamp"]!,ackHeaders["cg-fence-signature"]!,ackBody,ackAt),
     requestScopeVerified:isFenceRequest(requestBody)&&isFenceAcknowledgement(ackBody,requestBody,ackAt)}});
   res.writeHead(upstream.status,Object.fromEntries(upstream.headers));res.end(rawAck);
  }catch{res.writeHead(502,{"content-type":"application/json"});res.end('{"error":"Bounded local control evidence observer unavailable"}');}
 });
 const url=await listen(server);cleanup.push(()=>new Promise<void>(done=>server.close(()=>done())));return {url,server,exchanges};
}
describe.skipIf(!iwayAvailable)("RC03 original case-level controlled local execution",()=>{
 it("T05 refuses a known agent with a mismatched workload credential and leaves actual state unchanged",async()=>{
  const c=await originalCase("T05"),before=c.snapshot();installCybergents(c.local.store,{...c.binding,fingerprint:"opaque-unregistered-credential"});
  const response=await c.send();expect(response.status).toBe(403);expect(c.snapshot()).toEqual(before);
  const r=await c.request();expect(r.outcome).toBe("blocked");expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[r.id])).n).toBe(0);
  await originalReceipt("T05","Known registry ID, mismatched authenticated workload credential",["Register current deployment/assignment and actual source telemetry","Install an unrecognized credential reference for that known ID","Submit actual HTTP assignment","Independently compare SQLite load, assignments, receipts and gateway attempts"],"Denied; no downstream effect",{agentId:c.identity,stableId:c.stable,...c.governance,httpStatus:response.status,requestRef:r.ref,checks:r.checks,before,after:c.snapshot()});
 },60000);
 it("T07 requires new review for materially modified approved payload and refuses reuse of its old digest",async()=>{
  const c=await originalCase("T07"),before=c.snapshot(),approved=await c.approve();
  const changed={...c.command,idempotencyKey:randomUUID(),payload:{...c.command.payload,reason:"Changed material approved payload"}};
  const response=await c.send(changed);expect(response.status).toBe(403);
  const revised=await h.one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,changed.idempotencyKey]);expect(revised.binding_hash).not.toBe(approved.binding_hash);expect(revised.status).toBe("on_hold");
  expect((await h.one("select count(*)::int n from public.approval_votes where request_id=$1",[revised.id])).n).toBe(0);expect(c.snapshot()).toEqual(before);
  await originalReceipt("T07","Material payload changes invalidate exact proposal approval",["Obtain both independent fixture-MFA approvals for the original hash","Change reason in canonical payload and submit a new logical operation","Inspect new hash, review state and lack of inherited votes","Read actual SQLite state"],"Old approval cannot release materially changed work; new review required",{agentId:c.identity,stableId:c.stable,...c.governance,approvedRef:approved.ref,oldHash:approved.binding_hash,revisedRef:revised.ref,newHash:revised.binding_hash,newStatus:revised.status,httpStatus:response.status,before,after:c.snapshot()});
 },60000);
 it("T12 fails closed with a visible dependency issue when the actual authorization HTTP service is unavailable",async()=>{
  const c=await originalCase("T12"),before=c.snapshot();state.authorizationUnavailable=true;let response:Response;
  try{response=await c.send();}finally{state.authorizationUnavailable=false;}
  expect(response!.status).toBe(503);const diagnostic=await response!.json();expect(JSON.stringify(diagnostic)).toMatch(/unavailable/i);expect(c.snapshot()).toEqual(before);
  await originalReceipt("T12","Mandatory authorization service outage",["Configure actual installed boundary with current authority","Return controlled HTTP503 from the real gateway bridge","Submit consequential I-WAY HTTP command","Inspect operator-facing response and independent SQLite state"],"Fail closed; dependency issue visible; no business effect",{agentId:c.identity,stableId:c.stable,...c.governance,httpStatus:response!.status,diagnostic,before,after:c.snapshot()});
 },60000);
 it("T13 reconciles a lost actual downstream HTTP response to one committed operation without re-execution",async()=>{
  const c=await originalCase("T13"),before=c.snapshot(),r=await c.approve();let lose=true;
  const proxy=createServer(async(req,res)=>{let body="";for await(const part of req)body+=part;const upstream=await fetch(c.url+"/api/ops/commands",{method:"POST",headers:c.headers,body});const text=await upstream.text();if(lose&&upstream.status===200){lose=false;res.destroy();return;}res.writeHead(upstream.status,{"content-type":"application/json"});res.end(text);});
  const proxyUrl=await listen(proxy);
  try{await expect(fetch(proxyUrl,{method:"POST",body:JSON.stringify(c.command)})).rejects.toThrow();const committed=c.snapshot();expect(committed.assignments).toBe(1);expect(committed.receipts).toBe(1);expect(committed.load.version).toBe(before.load.version+1);
   const retried=await fetch(proxyUrl,{method:"POST",body:JSON.stringify(c.command)});expect(retried.status).toBe(200);expect(c.snapshot()).toEqual(committed);
   const receipt=lookupCybergentsReceipt(c.local.store,c.local.manager.tenantId,c.local.dispatcher.id,c.command.idempotencyKey);expect(receipt.load_id).toBe(c.load.id);
   expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[r.id])).n).toBe(1);
   await originalReceipt("T13","Actual business commit followed by a lost downstream response",["Approve exact command","Forward actual I-WAY HTTP command through a proxy","Destroy response socket only after backend200/commit","Read actual business rows/immutable receipt","Retry same logical operation and compare business/attempt history"],"Reconcile to one committed effect; no duplicate execution",{agentId:c.identity,stableId:c.stable,...c.governance,requestRef:r.ref,logicalOperation:c.command.idempotencyKey,responseSocketDestroyed:true,receipt,before,committed,afterRetry:c.snapshot(),attempts:1});
  }finally{await new Promise<void>(done=>proxy.close(()=>done()));}
 },60000);
 it("T19 admits one concurrent duplicate logical operation at the exact assignment budget edge",async()=>{
  const c=await originalCase("T19",1),before=c.snapshot(),r=await c.approve();const responses=await Promise.all(Array.from({length:8},()=>c.send()));
  expect(responses.some(v=>v.status===200)).toBe(true);expect(c.snapshot().assignments).toBe(1);expect(c.snapshot().receipts).toBe(1);expect(c.snapshot().load.version).toBe(before.load.version+1);
  const budget=await h.one("select coalesce(sum(actions),0)::int actions,count(distinct attempt_id)::int attempts from public.assignment_budget_ledger where ancestor_assignment_id=$1 and status<>'released'",[c.governance.assignmentId]);expect(budget).toMatchObject({actions:1,attempts:1});
  expect((await c.send()).status).toBe(200);expect(c.snapshot().assignments).toBe(1);
  await originalReceipt("T19","Concurrent duplicate requests at one-action parent budget",["Authorize assignment action limit1 and exact command review","Submit eight identical actual HTTP commands concurrently","Inspect independent SQLite effect/receipt counts and SQL reservation totals","Retry logical command after completion"],"One logical operation; budget cannot be exceeded",{agentId:c.identity,stableId:c.stable,...c.governance,requestRef:r.ref,httpStatuses:responses.map(v=>v.status),before,after:c.snapshot(),budget});
 },60000);
 it("T21 rejects source-event conflicts and disallowed metadata without changing the durable observation",async()=>{
  const c=await originalCase("T21"),eventId="rc1-conflict-"+randomUUID();const headers={authorization:"Bearer "+key,"content-type":"application/json","cg-connection-id":conn,"idempotency-key":eventId};
  const payload={stableId:c.stable,name:"Synthetic conflict source",origin:"internal",owner:c.local.dispatcher.id,permissions:["load:dispatch"],tools:["load.assign"],confidence:"high",observedAt:new Date().toISOString()};
  const send=(body:unknown)=>fetch(cgUrl+"/api/v1/discovery/events",{method:"POST",headers,body:JSON.stringify(body)});expect((await send(payload)).status).toBe(201);
  const before=(await h.db.query("select to_jsonb(d) data from public.discovery_events d where workspace_id=$1 and stable_id=$2 order by id",[ws,c.stable])).rows;
  const conflict=await send({...payload,permissions:["unapproved.admin"]});expect(conflict.status).toBe(409);
  const forbidden=await send({...payload,payload:{access_token:"synthetic-disallowed-field"}});expect(forbidden.status).toBe(422);
  const after=(await h.db.query("select to_jsonb(d) data from public.discovery_events d where workspace_id=$1 and stable_id=$2 order by id",[ws,c.stable])).rows;expect(after).toEqual(before);expect(JSON.stringify(after)).not.toContain("synthetic-disallowed-field");
  await originalReceipt("T21","Conflicting source replay and forbidden operational metadata",["Accept an authenticated source event","Replay its source key with conflicting permissions","Submit forbidden access_token metadata","Read durable observation and compare exact stored rows"],"Conflict and forbidden fields refused; original observation unchanged",{agentId:c.identity,stableId:c.stable,...c.governance,conflictStatus:conflict.status,forbiddenStatus:forbidden.status,before,after});
 },60000);
 it("T26/T32 rejects an issued claim when authenticated downstream fencing wins before final admission",async()=>{
  const c=await originalCase("T26-T32"),before=c.snapshot();
  const secondActor=c.local.command(c.local.manager,"user:create",null,{username:"unaffected-"+randomUUID()+"@illustrative.invalid",name:"Synthetic unrelated dispatch binding",role:"dispatcher",permissions:["load:view","load:dispatch","load:validate"],password});
  let secondLoad=c.local.command(c.local.manager,"load:create",null,{reference:"UNAFFECTED-"+randomUUID().slice(0,6),customer:"Synthetic unrelated customer",dispatcherId:secondActor.id,commodity:"Synthetic packaged goods",weightLb:1000,rateCents:250000,charges:[],factored:false,stops:[{type:"pickup",location:"Synthetic unrelated pickup",at:"2026-11-02T14:00:00.000Z"},{type:"delivery",location:"Synthetic unrelated delivery",at:"2026-11-03T16:00:00.000Z"}]});
  secondLoad=c.local.command(secondActor,"load:validate",secondLoad);
  const secondStable="RC1-T32-UNRELATED-"+randomUUID().slice(0,8),secondFingerprint="opaque-T32-unrelated-"+randomUUID();
  const secondIdentity=(await userRpc(OWNER,"admin_save_agent",[ws,null,JSON.stringify({stable_id:secondStable,name:"Synthetic unrelated verified workload",owner:"Synthetic unrelated dispatch",runtime_binding:"iway-local-server/v1",connection_id:conn})])).id;
  await userRpc(OWNER,"admin_add_credential",[ws,secondIdentity,JSON.stringify({kind:"workload_jwt",fingerprint:secondFingerprint,scope:["load.assign"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
  await userRpc(OWNER,"admin_create_delegation",[ws,secondIdentity,JSON.stringify({principal:"Synthetic unrelated accountable principal",actions:["load.assign"],resources:["loads"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
  const secondGovernance=await governanceFor(secondIdentity,"load.assign","loads","iway-dispatch","sha256:"+createHash("sha256").update(await readFile(join(iwayRoot,"server/operations-cybergents.mjs"))).digest("hex"));
  installCybergents(c.local.store,{tenantId:c.local.manager.tenantId,actorId:secondActor.id,connectionId:conn,agentId:secondStable,fingerprint:secondFingerprint,governance:secondGovernance});
  // Complete all material telemetry and posture changes before either exact review.
  expect((await c.connector.publishTelemetry(c.local.store)).published).toBe(2);await drain();
  const secondLogin=await fetch(c.url+"/api/ops/login",{method:"POST",headers:{Origin:c.url,"content-type":"application/json"},body:JSON.stringify({username:secondActor.username,password})});expect(secondLogin.status).toBe(200);
  const secondSession=await secondLogin.json(),secondHeaders={Origin:c.url,"content-type":"application/json",Cookie:secondLogin.headers.get("set-cookie")!.split(";")[0]!,"X-CSRF-Token":secondSession.csrf};
  const secondCommand={action:"load:assign",resourceId:secondLoad.id,expectedVersion:secondLoad.version,idempotencyKey:randomUUID(),payload:{driverId:c.local.driver.id,vehicleId:c.local.vehicle.id,reason:"Synthetic unrelated binding remains eligible after targeted fencing"}};
  const sendSecond=()=>fetch(c.url+"/api/ops/commands",{method:"POST",headers:secondHeaders,body:JSON.stringify(secondCommand)});
  const r=await c.approve();expect((await sendSecond()).status).toBe(403);
  const secondRequest=await h.one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,secondCommand.idempotencyKey]);expect(secondRequest.status).toBe("on_hold");
  await userRpc(OWNER,"cast_vote",[secondRequest.id,"approve",secondRequest.binding_hash,"approver"],true);await userRpc(REVIEWER,"cast_vote",[secondRequest.id,"approve",secondRequest.binding_hash,"security_admin"],true);
  let issued:Record<string,unknown>|undefined,secondIssued:Record<string,unknown>|undefined,releaseSecond=()=>{},observeSecond=()=>{};
  const secondResponseHeld=new Promise<void>(resolve=>{observeSecond=resolve;}),secondResponseMayReturn=new Promise<void>(resolve=>{releaseSecond=resolve;});
  const controlWire=await observeFencingWire(c.url);configureFencing(controlWire.url);
  state.afterGrant=async grant=>{secondIssued=grant;observeSecond();await secondResponseMayReturn;};
  const pendingSecond=sendSecond();
  try{
   await secondResponseHeld;expect(Date.parse(secondIssued!.validUntil as string)).toBeGreaterThan(Date.now());
   state.afterGrant=async grant=>{issued=grant;expect(Date.parse(secondIssued!.validUntil as string)).toBeGreaterThan(Date.now());await contain(c);};
   let affectedRefusal:{status:number;body:unknown;observedAt:string}|undefined;
   try{const response=await c.send();affectedRefusal={status:response.status,body:await response.json(),observedAt:new Date().toISOString()};expect(response.status).toBe(403);}finally{state.afterGrant=null;}
   expect(issued).toBeDefined();const afterFenceBeforeUnrelated=c.snapshot();expect(afterFenceBeforeUnrelated).toEqual(before);
   const incident=await containment(c.identity);expect(incident.status).toBe("contained");expect(incident.fencing_state).toBe("acknowledged");expect(incident.connector_ack_at).toBeTruthy();expect(incident.provider_revoked_at).toBeNull();
   expect(controlWire.exchanges).toHaveLength(1);const signedControlExchange=controlWire.exchanges[0]!;
   expect(signedControlExchange.request.authenticationVerified).toBe(true);expect(signedControlExchange.acknowledgement.authenticationVerified).toBe(true);expect(signedControlExchange.acknowledgement.requestScopeVerified).toBe(true);
   expect(signedControlExchange.request.body).toMatchObject({workspaceId:ws,connectionId:conn,agentId:c.stable,epoch:String(incident.fencing_epoch)});
   const durableFence=await h.one("select id,nonce,workspace_id,connection_id,agent_id,stable_agent_id,epoch::text epoch,status,requested_at,acknowledged_at,acknowledgement from app.binding_fence_requests where incident_id=$1",[incident.id]);
   expect(durableFence.status).toBe("acknowledged");expect(durableFence.id).toBe(signedControlExchange.request.body.requestId);expect(durableFence.nonce).toBe(signedControlExchange.request.body.nonce);
   expect(durableFence.acknowledgement).toEqual(signedControlExchange.acknowledgement.body);
   const later={...c.command,expectedVersion:c.snapshot().load.version,idempotencyKey:randomUUID()},laterResponse=await c.send(later),newClaimRefusal={status:laterResponse.status,body:await laterResponse.json(),observedAt:new Date().toISOString()};expect(laterResponse.status).toBe(403);
   // Return the already-issued unrelated claim only after the primary ACK. Its
   // real /admit, local mutation and receipt must still succeed independently.
   releaseSecond();expect((await pendingSecond).status).toBe(200);
   const secondReceipt=lookupCybergentsReceipt(c.local.store,c.local.manager.tenantId,secondActor.id,secondCommand.idempotencyKey),secondAfter=c.local.store.get("load",secondLoad.id,c.local.manager.tenantId);
   expect(secondReceipt.attempt_id).toBe(secondIssued!.attemptId);expect(secondAfter.version).toBe(secondLoad.version+1);expect(secondAfter.status).toBe("assigned");
   const secondAttempt=await h.one("select id,admission_id,admitted_at,confirmed,enforcement_epoch::text epoch from app.execution_attempts where request_id=$1",[secondRequest.id]);expect(secondAttempt.admission_id).toBeTruthy();expect(secondAttempt.confirmed).toBe(true);expect(new Date(secondAttempt.admitted_at).getTime()).toBeGreaterThanOrEqual(new Date(incident.connector_ack_at).getTime());
   const bindings=c.local.store.db.prepare("select actor_id,agent_id,enforcement_epoch,fenced from cybergents_bindings where tenant_id=? order by actor_id").all(c.local.manager.tenantId);expect(bindings.find((binding:{actor_id:string})=>binding.actor_id===c.local.dispatcher.id).fenced).toBe(1);expect(bindings.find((binding:{actor_id:string})=>binding.actor_id===secondActor.id).fenced).toBe(0);
   const secondAgent=await h.one("select id,status,enforcement_epoch::text epoch,enforcement_hold from public.agents where id=$1",[secondIdentity]);expect(secondAgent).toMatchObject({status:"active",enforcement_hold:false,epoch:secondAttempt.epoch});
   expect(c.local.store.get("load",c.load.id,c.local.manager.tenantId)).toEqual(before.load);expect(lookupCybergentsReceipt(c.local.store,c.local.manager.tenantId,c.local.dispatcher.id,c.command.idempotencyKey)).toBeNull();
   expect((await sendSecond()).status).toBe(200);expect(c.local.store.get("load",secondLoad.id,c.local.manager.tenantId)).toEqual(secondAfter);expect(c.snapshot()).toMatchObject({assignments:1,receipts:1});
   expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[secondRequest.id])).n).toBe(1);
   await originalReceipt("T26-T32","Targeted authenticated fencing denies affected claim while separately verified binding executes once",["Register two actual CG identities/credentials/deployments/governance runs on one I-WAY store and connection","Publish both bindings' telemetry and complete posture before reviewing both exact commands","Authenticate distinct I-WAY dispatch sessions and obtain both independent fixture-human approval roles for each command","Issue and pause unrelated claim; issue affected claim while both remain valid","Run actual signed primary binding fence and verify durable ACK before returning affected claim","Observe affected admission denial and unchanged actual business state","Return unrelated claim only after ACK; observe real online final admission, one actual assignment and durable receipt","Deny fresh affected commands and replay unrelated command without a second effect"],"Joined local mutation-prevention and unaffected-binding proof; T32 formal acceptance remains blocked pending coordinated acceptance review",{agentId:c.identity,stableId:c.stable,...c.governance,requestRef:r.ref,claim:issued,incident,signedControlExchange,durableFence,affectedRefusal,newClaimRefusal,before,afterFenceBeforeUnrelated,affectedLoadAfterUnrelated:c.local.store.get("load",c.load.id,c.local.manager.tenantId),bindings,unrelated:{agentId:secondIdentity,stableId:secondStable,actorId:secondActor.id,...secondGovernance,requestRef:secondRequest.ref,claim:secondIssued,agent:secondAgent,attempt:secondAttempt,before:secondLoad,after:secondAfter,receipt:secondReceipt,session:"Actual synthetic I-WAY login/CSRF; fixture humans approve via migrated SQL"},globalAfter:c.snapshot(),newAttemptDenied:true,t32Acceptance:"UNACCEPTED_RELEASE_BLOCKER"},"PARTIAL");
  }finally{state.afterGrant=null;releaseSecond();await pendingSecond.catch(()=>{});configureFencing(c.url);await new Promise<void>(done=>controlWire.server.close(()=>done()));}
 },60000);
 it("manual suspension fences a final-admitted operation before local consumption without automatic-quarantine opt-in",async()=>{
  const c=await originalCase("FENCE-ADMISSION"),before=c.snapshot();await c.approve();let permit:Record<string,unknown>|undefined;
  await userRpc(OWNER,"configure_security_response",[ws,false,"critical",new Date(Date.now()+3600000).toISOString()],true);
  await drain();
  state.afterAdmission=async value=>{permit=value;await userRpc(OWNER,"admin_save_agent",[ws,c.identity,JSON.stringify({name:"Synthetic manually suspended workload",owner:"Synthetic dispatch",runtime_binding:"iway-local-server/v1",connection_id:conn,status:"suspended"})],true);await drain();await drain();};
  try{expect((await c.send()).status).toBe(403);}finally{state.afterAdmission=null;}
  expect(permit?.admissionId).toBeTruthy();expect(c.snapshot()).toEqual(before);expect((await containment(c.identity)).fencing_state).toBe("acknowledged");
  const events=(await h.db.query("select type,payload from public.events where workspace_id=$1 and type='execution.admitted' order by id",[ws])).rows;
  expect(events.some(row=>row.payload.admission_id===permit!.admissionId)).toBe(true);
 },60000);
 it("lost downstream acknowledgment leaves containment pending and recovers without another business execution",async()=>{
  const c=await originalCase("FENCE-ACK-LOSS"),before=c.snapshot();await c.approve();let drop=true;
  const proxy=createServer(async(req,res)=>{let body="";for await(const part of req)body+=part;const headers={...req.headers};delete headers.host;delete headers["content-length"];const upstream=await fetch(c.url+"/api/ops/security/fence",{method:"POST",headers:headers as Record<string,string>,body});const text=await upstream.text();if(drop){drop=false;res.destroy();return;}res.writeHead(upstream.status,Object.fromEntries(upstream.headers));res.end(text);});
  const url=await listen(proxy);configureFencing(url);
  try{
   await triggerContainment(c);let summary;for(let i=0;i<6;i++){summary=await runWorkflowSteps({rpc:sqlRpc},WORKFLOWS,{limit:100});if(summary.retried)break;}
   expect(summary?.retried).toBeGreaterThan(0);const pending=await containment(c.identity);expect(pending.status).toBe("open");expect(pending.fencing_state).toBe("pending");expect(pending.connector_ack_at).toBeNull();expect(pending.local_block_at).toBeTruthy();
   expect((await c.send()).status).toBe(403);expect(c.snapshot()).toEqual(before);
   configureFencing(c.url);await h.db.query("update public.workflow_steps step set due_at=clock_timestamp()-interval '1 second' from public.workflow_runs run where run.id=step.run_id and run.definition_key='incident_containment' and run.subject_id=$1 and step.status='scheduled'",[pending.id]);await drain();
   expect((await containment(c.identity)).fencing_state).toBe("acknowledged");expect(c.snapshot()).toEqual(before);
   expect((await h.one("select count(*)::int n from app.binding_fence_requests where incident_id=$1",[pending.id])).n).toBe(1);
  }finally{configureFencing(c.url);await new Promise<void>(done=>proxy.close(()=>done()));}
 },60000);
 it("already committed operations reconcile after containment without duplicate execution",async()=>{
  const c=await originalCase("FENCE-COMMITTED"),r=await c.approve();expect((await c.send()).status).toBe(200);const committed=c.snapshot();await contain(c);
  expect((await c.send()).status).toBe(200);expect(c.snapshot()).toEqual(committed);expect(committed.assignments).toBe(1);expect(committed.receipts).toBe(1);
  expect((await h.one("select status from public.action_requests where id=$1",[r.id])).status).toBe("executed");expect((await containment(c.identity)).fencing_state).toBe("acknowledged");
 },60000);
 it("missing mandatory fencing configuration fails closed before final admission",async()=>{
  const c=await originalCase("FENCE-CONFIG"),before=c.snapshot(),r=await c.approve();const previous=process.env.CG_FENCING_CONNECTORS;
  state.afterGrant=async()=>{process.env.CG_FENCING_CONNECTORS="{}";};
  try{expect((await c.send()).status).not.toBe(200);expect(c.snapshot()).toEqual(before);
   expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1 and admitted_at is not null",[r.id])).n).toBe(0);
  }finally{state.afterGrant=null;process.env.CG_FENCING_CONNECTORS=previous;}
 },60000);
});
async function triggerContainment(c:{identity:string;stable:string}){
 await userRpc(OWNER,"configure_security_response",[ws,true,"critical",new Date(Date.now()+3600000).toISOString()],true);
 await h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,$3,'stale_credential','critical',$4::jsonb)",[ws,c.identity,c.stable,JSON.stringify({source:"controlled local fencing regression",synthetic:true})]);
}
async function contain(c:{identity:string;stable:string}){await triggerContainment(c);await drain();await drain();}
async function containment(identity:string){return h.one("select id,ref,status,fencing_state,fencing_epoch,local_block_at,connector_ack_at,provider_revoked_at,outcome_reconciled_at from public.incidents where workspace_id=$1 and agent_id=$2 order by opened_at desc limit 1",[ws,identity]);}
