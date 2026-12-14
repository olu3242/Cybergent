// Controlled local cross-application verification: real I-WAY SQLite + actual Cybergents route handlers,
// engine, API-key authentication/rate limits, and migrations. Supabase transport is replaced with SQL;
// Supabase Auth claims for the two synthetic humans are fixtures, never a hosted MFA claim.
import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {createServer,type Server} from "node:http";
import {randomUUID,createHash} from "node:crypto";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {generateKeyPair,exportJWK,createLocalJWKSet,calculateJwkThumbprint,SignJWT} from "jose";
import {createDb} from "../scripts/db-harness.mjs";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {ReferenceLedger} from "../examples/reference-ledger";
import {collectAudit,signAudit,verifyAudit} from "@/lib/audit/package";
import {auditPdf} from "@/lib/audit/pdf";
import {passportPublicKeys} from "@/lib/identity/passport";
import type {SupabaseClient} from "@supabase/supabase-js";
const state=vi.hoisted(()=>{process.env.CG_HASH_PEPPER="local-iway-fixture-pepper";return {client:null as any,jwks:null as any,dropOutcomes:false};}); // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.client}));
vi.mock("@/lib/identity/handshake",async(original)=>({...await original<typeof import("@/lib/identity/handshake")>(),fetchTrustedJwks:async()=>state.jwks}));
import {POST as decisions} from "@/app/api/v1/decisions/route";
import {POST as resume} from "@/app/api/v1/requests/[ref]/resume/route";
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
const userRpc=async(user:string,fn:string,values:unknown[],mfa=false)=>(await h.as(user,()=>h.one(`select public.${fn}(${values.map((_,i)=>`$${i+1}`).join(",")}) r`,values),{aal2:mfa})).r;
async function governanceFor(id:string,action:string,resource:string,destination:string,version:string){
 const registered=await h.one("select origin,runtime_binding,external_identity_ref from public.agents where id=$1",[id]);
 const bound=(await h.one("select min(expires_at)::text expiry from public.delegations where workspace_id=$1 and agent_id=$2 and revoked_at is null and $3=any(actions) and $4=any(resources)",[ws,id,action,resource])).expiry;
 const expiresAt=new Date(Math.min(Date.now()+900000,bound?Date.parse(bound):Date.now()+900000)-1000).toISOString();
 const deployment=await userRpc(OWNER,"register_governed_deployment",[ws,id,version,"development",registered.origin==="external"?registered.external_identity_ref:registered.runtime_binding],true);
 const assignment=await userRpc(OWNER,"create_governance_assignment",[ws,id,deployment.id,JSON.stringify({objective:"Controlled synthetic integrated security verification",purpose:"Synthetic business operation under approved local scope",accountable_owner:OWNER,actions:[action],resources:[resource],destinations:[destination],allow_local:false,data_purposes:[],data_scope:[],expires_at:expiresAt,allow_delegation:false,max_depth:1,amount_limit:action==="ledger.credit"?1000000:null,record_limit:100000,action_limit:100})],true);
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
   if(url.pathname==="/api/v1/decisions")response=await decisions(request);
   else if(url.pathname==="/api/v1/handshake")response=await handshake(request);
   else if(url.pathname==="/api/v1/discovery/events")response=await discovery(request);
   else if(parts[5]==="resume")response=await resume(request,{params:Promise.resolve({ref:parts[4]!})});
   else if(parts[5]==="outcome")response=state.dropOutcomes?new Response('{"error":"controlled delivery outage"}',{status:503}):await outcome(request,{params:Promise.resolve({ref:parts[4]!})});
   else response=new Response("{}",{status:404});
   const responseText=await response.text();if(response.status>=400)console.error("controlled HTTP",url.pathname,response.status,responseText);
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(responseText);
  }catch(e){console.error("controlled bridge error",(e as Error).message);res.writeHead(500);res.end(JSON.stringify({error:(e as Error).message}));}
 });cgUrl=await listen(cg);
 f=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)},{dispatcherPermissions:["load:view","load:dispatch","load:validate"]});
 installCybergents(f.store,{tenantId:f.manager.tenantId,actorId:f.dispatcher.id,connectionId:conn,agentId:"IWAY-LOCAL-GUARDIAN",fingerprint:"iway-local-runtime-fingerprint",governance:internalGovernance});
 const actualConnector=createCybergentsConnector({baseUrl:cgUrl,decisionsKey:key,outcomesKey:key,discoveryKey:key});
 iway=makeOperationsApp({store:f.store,operations:f.ops,cybergents:actualConnector});iwayUrl=await listen(iway);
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
  const ledger=new ReferenceLedger(":memory:",new CybergentsAdapter(cgUrl,ledgerKey,ledgerKey),{tenantId:ws,connectionId:ledgerConnection,agentId:"LEDGER-LOCAL",fingerprint:"ledger-runtime-fingerprint",governance:ledgerGovernance});
  try{
   ledger.seed("synthetic-account");const cmd={accountId:"synthetic-account",amountCents:12500,expectedVersion:1,idempotencyKey:randomUUID()};
   const result=await ledger.credit(cmd);expect(result.confirmed,JSON.stringify(result)).toBe(true);expect(ledger.account(cmd.accountId)?.balance_cents).toBe(12500);
   expect((await ledger.credit(cmd)).confirmed).toBe(true);expect(ledger.account(cmd.accountId)?.version).toBe(2);
   await userRpc(OWNER,"admin_save_agent",[ws,identity,JSON.stringify({name:"Independent reference ledger",owner:"Synthetic accounts",runtime_binding:"reference-ledger/v1",connection_id:ledgerConnection,status:"suspended"})]);
   const denied=await ledger.credit({...cmd,idempotencyKey:randomUUID(),expectedVersion:2});expect(denied.confirmed).toBe(false);expect(ledger.account(cmd.accountId)?.balance_cents).toBe(12500);
  }finally{ledger.close();}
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
  expect(()=>f.ops.perform(f.dispatcher,{...command,idempotencyKey:randomUUID()})).toThrow(/fresh one-use/);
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
   const directory=join(import.meta.dirname,"../docs/evidence/local-2026-12-14");await mkdir(directory,{recursive:true});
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
  const load=f.store.list("load",f.manager.tenantId)[0];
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
   const directory=join(import.meta.dirname,"../docs/evidence/local-2026-12-14");await mkdir(directory,{recursive:true});
   await writeFile(join(directory,"external-business-mutation.json"),JSON.stringify({generatedAt:new Date().toISOString(),scope:"Actual local external-agent I-WAY mutation; controlled JWKS/Supabase transports and human MFA fixtures; organization ownership is locally reviewed, no independent business assurance",initialIdentity:initial.identity,initialDelegation:initial.delegation_recorded,missingAuthorityMutation:false,signedDelegation:authorized.delegation_recorded,receipt,before:load,after:result},null,2));
  }
 },60000);
});
