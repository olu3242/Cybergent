import {rc1CaptureRoot} from "../rc1-capture";
// Synthetic original-case fixture. It imports implementation modules, never another test module.
import {createServer,type Server} from "node:http";
import {randomUUID,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {createDb} from "../../scripts/db-harness.mjs";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {iwayLoadAssignmentProposal} from "@/lib/integrations/iway-load-assignment";
import {createGovernedFixture} from "../governance-fixture";

export const OWNER="95000000-0000-4000-8000-000000000001",REVIEWER="95000000-0000-4000-8000-000000000002";
export const PEPPER="synthetic-rc1-remaining-boundary-pepper";
export const iwayRoot=process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../../iway-integration");
export const iwayAvailable=existsSync(join(iwayRoot,"server/operations-cybergents.mjs"));
export const moduleAt=(path:string)=>import(/* @vite-ignore */ pathToFileURL(join(iwayRoot,path)).href);
type Harness=Awaited<ReturnType<typeof createDb>>;
type Routes={decisions:(req:Request)=>Promise<Response>;discovery:(req:Request)=>Promise<Response>;resume:(req:Request,context:{params:Promise<{ref:string}>})=>Promise<Response>;admit:(req:Request,context:{params:Promise<{ref:string}>})=>Promise<Response>;outcome:(req:Request,context:{params:Promise<{ref:string}>})=>Promise<Response>};
export type Controls={dropOutcomes:boolean;afterGrant:null|((grant:Record<string,any>)=>Promise<void>);afterAdmission:null|((permit:Record<string,any>)=>Promise<void>)}; // eslint-disable-line @typescript-eslint/no-explicit-any
export type CaseStatus="LOCAL_PASS"|"PARTIAL"|"UNMET";
export async function openBoundaryHarness(){
 const h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2)",[OWNER,REVIEWER]);return h;
}
export async function userRpc(h:Harness,user:string,fn:string,args:unknown[],mfa=true){
 return(await h.as(user,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
}
export function sqlClient(h:Harness){
 const rpc=async(fn:string,args:Record<string,unknown>={})=>{
  const names=Object.keys(args);if(!/^[a-z_]+$/.test(fn)||names.some(name=>!/^p(?:_[a-z_]+)?$/.test(name)))throw new Error("Unexpected SQL identifier");
  const values=Object.values(args).map(value=>value!==null&&typeof value==="object"?JSON.stringify(value):value),expr=`public.${fn}(${names.map((name,i)=>`${name} => $${i+1}`).join(",")})`;
  try{return{data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} r`,values)).r),error:null};}
  catch(error){const e=error as Error&{code?:string};return{data:null,error:{message:e.message,code:e.code}};}
 };
 return{rpc,from:(table:string)=>{
  if(!["action_requests","connections"].includes(table))throw new Error("Unexpected fixture table");const filters:Array<[string,unknown]>=[];
  const q={select:()=>q,eq:(name:string,value:unknown)=>{if(!["workspace_id","resume_gateway_id","ref","id"].includes(name))throw new Error("Unexpected fixture filter");filters.push([name,value]);return q;},maybeSingle:async()=>{
   try{return{data:(await h.service(()=>h.one(`select to_jsonb(t) r from public.${table} t where ${filters.map(([name],i)=>`${name}=$${i+1}`).join(" and ")}`,filters.map(([,value])=>value)))).r,error:null};}
   catch(error){return{data:null,error:{message:(error as Error).message}};}
  }};return q;
 }};
}
export async function drain(h:Harness){
 const client=sqlClient(h);for(let tick=0;tick<20;tick++){const result=await runWorkflowSteps(client,WORKFLOWS,{limit:100});if(result.failed||result.retried||result.unrecorded)throw new Error("Synthetic workflow did not complete: "+JSON.stringify(result));if(!result.claimed)return;}throw new Error("Synthetic workflow did not drain");
}
async function listen(server:Server){await new Promise<void>((done,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",done);});return"http://127.0.0.1:"+(server.address() as {port:number}).port;}
async function close(server:Server){if(!server.listening)return;await new Promise<void>((done,reject)=>{server.close(error=>error?reject(error):done());server.closeIdleConnections();});}
export async function boundaryCase(h:Harness,routes:Routes,setClient:(client:ReturnType<typeof sqlClient>)=>void,id:string,options:{canEnforce?:boolean;review?:boolean;canConfirm?:boolean}={}){
 const cleanup:Array<()=>Promise<void>>=[],rpc=(fn:string,args:unknown[],mfa=true)=>userRpc(h,OWNER,fn,args,mfa);
 const ws=await rpc("create_workspace",["rc1-"+id.toLowerCase()+"-"+randomUUID().slice(0,8),"Synthetic original boundary case "+id]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'security_admin')",[ws,OWNER,REVIEWER]);
 await rpc("configure_consent_applicability",[ws,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic local original case; no real personal data, subject or disclosure is present.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 const conn=(await rpc("admin_save_connection",[ws,null,JSON.stringify({name:"Synthetic "+id+" boundary",kind:"api_gateway",can_discover:true,can_verify:true,can_enforce:options.canEnforce??true,can_confirm:options.canConfirm??true})])).id;
 const stable="SYNTHETIC-RC1-"+id+"-"+randomUUID().slice(0,8),runtime="synthetic-original-boundary/v1";
 const agent=(await rpc("admin_save_agent",[ws,null,JSON.stringify({stable_id:stable,name:"Synthetic "+id+" agent",owner:"Synthetic accountable operator",runtime_binding:runtime,connection_id:conn})])).id;
 const fingerprint="opaque-"+id+"-credential-"+randomUUID();
 const credential=await rpc("admin_add_credential",[ws,agent,JSON.stringify({kind:"workload_jwt",fingerprint,scope:["load.assign"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
 const delegation=await rpc("admin_create_delegation",[ws,agent,JSON.stringify({principal:"Synthetic original-case principal",actions:["load.assign"],resources:["loads"],destination_restrictions:["iway-dispatch"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
 const governed=await createGovernedFixture(h,ws,OWNER,agent,{destinations:["iway-dispatch"],allow_local:false,record_limit:100,action_limit:20,expires_at:new Date(Date.now()+1800000).toISOString()});
 const draft=await rpc("admin_create_policy_draft",[ws]);const review=options.review??true;
 await rpc("admin_save_policy_draft",[ws,draft.id,draft.revision,"Synthetic original case policy",JSON.stringify([{name:"Synthetic scoped assignment",condition:"Synthetic original case "+id,priority:1,match:{actions:["load.assign"]},response:review?"review":"allow",required_approvals:review?2:0,approver_roles:review?["approver","security_admin"]:[]}])]);
 await rpc("admin_publish_policy",[ws,draft.id,1]);
 const generated=generateApiKey(),key=generated.key;
 const keyRecord=await rpc("admin_issue_api_key",[ws,"Synthetic "+id+" connector",generated.prefix,await hmacHex(PEPPER,key),["decisions:write","outcomes:write","discovery:write"],null,conn]);
 setClient(sqlClient(h));
 const controls:Controls={dropOutcomes:false,afterGrant:null,afterAdmission:null},gatewayLog:Array<{path:string;status:number}>=[];
 let cgUrl="";const cg=createServer(async(req,res)=>{
  try{let body="";for await(const chunk of req)body+=chunk;const url=new URL(req.url!,cgUrl),request=new Request(url,{method:"POST",headers:req.headers as Record<string,string>,body});const parts=url.pathname.split("/");let response:Response;
   if(url.pathname==="/api/v1/decisions")response=await routes.decisions(request);
   else if(url.pathname==="/api/v1/discovery/events")response=await routes.discovery(request);
   else if(parts[5]==="resume"){response=await routes.resume(request,{params:Promise.resolve({ref:parts[4]!})});if(controls.afterGrant&&response.ok){const granted=await response.clone().json();if(granted.proceed){const callback=controls.afterGrant;controls.afterGrant=null;await callback(granted);}}}
   else if(parts[5]==="admit"){response=await routes.admit(request,{params:Promise.resolve({ref:parts[4]!})});if(controls.afterAdmission&&response.ok){const permit=await response.clone().json();if(permit.proceed){const callback=controls.afterAdmission;controls.afterAdmission=null;await callback(permit);}}}
   else if(parts[5]==="outcome")response=controls.dropOutcomes?new Response('{"error":"synthetic outcome response unavailable"}',{status:503}):await routes.outcome(request,{params:Promise.resolve({ref:parts[4]!})});
   else response=new Response("{}",{status:404});gatewayLog.push({path:url.pathname,status:response.status});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());
  }catch{gatewayLog.push({path:req.url??"unknown",status:500});res.writeHead(500);res.end('{"error":"synthetic gateway bridge dependency failure"}');}
 });cgUrl=await listen(cg);cleanup.push(()=>close(cg));
 const {fixture,password}=await moduleAt("tests/helpers/operations-fixture.mjs"),{installCybergents,createCybergentsConnector,lookupCybergentsReceipt}=await moduleAt("server/operations-cybergents.mjs"),{makeOperationsApp}=await moduleAt("server/operations-app.mjs");
 const local=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)},{dispatcherPermissions:["load:view","load:dispatch","load:validate"]});
 const binding={tenantId:local.manager.tenantId,actorId:local.dispatcher.id,connectionId:conn,agentId:stable,fingerprint,governance:governed.params};installCybergents(local.store,binding);
 const connectorFor=(value=key)=>createCybergentsConnector({baseUrl:cgUrl,decisionsKey:value,outcomesKey:value,discoveryKey:value}),connector=connectorFor();
 const fencingKeyId="synthetic-case-control",fencingSecret="synthetic-case-fencing-control-secret-at-least-32-bytes";
 const iwayLog:unknown[]=[],server=makeOperationsApp({store:local.store,operations:local.ops,cybergents:connector,fencingControl:{[conn]:{keyId:fencingKeyId,secret:fencingSecret}},logSink:(event:unknown)=>iwayLog.push(event)}),url=await listen(server);cleanup.unshift(()=>close(server));
 const configured=process.env.CG_FENCING_CONNECTORS?JSON.parse(process.env.CG_FENCING_CONNECTORS):{};configured[conn]={endpoint:url+"/api/ops/security/fence",keyId:fencingKeyId,secret:fencingSecret};process.env.CG_FENCING_CONNECTORS=JSON.stringify(configured);
 const login=await fetch(url+"/api/ops/login",{method:"POST",headers:{origin:url,"content-type":"application/json"},body:JSON.stringify({username:local.dispatcher.username,password})});if(login.status!==200)throw new Error("Actual synthetic I-WAY login failed");const session=await login.json();
 const headers={origin:url,"content-type":"application/json",cookie:login.headers.get("set-cookie")!.split(";")[0]!,"x-csrf-token":session.csrf};
 let load=local.createLoad();load=local.command(local.dispatcher,"load:validate",load);
 const command={action:"load:assign",resourceId:load.id,expectedVersion:load.version,idempotencyKey:randomUUID(),payload:{driverId:local.driver.id,vehicleId:local.vehicle.id,reason:"Synthetic original case "+id}};
 await connector.publishTelemetry(local.store);await drain(h);
 const send=(value=command)=>fetch(url+"/api/ops/commands",{method:"POST",headers,body:JSON.stringify(value)});
 const snapshot=()=>({load:local.store.get("load",load.id,local.manager.tenantId),assignments:local.store.list("assignment",local.manager.tenantId).length,receipts:local.store.db.prepare("SELECT count(*) n FROM cybergents_receipts WHERE tenant_id=?").get(local.manager.tenantId).n});
 const request=(value=command)=>h.one("select * from public.action_requests where workspace_id=$1 and idempotency_key=$2",[ws,value.idempotencyKey]);
 const approve=async(value=command)=>{const response=await send(value);if(response.status!==403)throw new Error("Expected original independent review hold");const r=await request(value);if(r.status!=="on_hold")throw new Error("Expected actual pending reviews: "+JSON.stringify({status:r.status,reasons:r.reasons}));await userRpc(h,OWNER,"cast_vote",[r.id,"approve",r.binding_hash,"approver"]);await userRpc(h,REVIEWER,"cast_vote",[r.id,"approve",r.binding_hash,"security_admin"]);return r;};
 const post=async(path:string,body:unknown,value=key,idem?:string)=>{const response=await fetch(cgUrl+path,{method:"POST",headers:{authorization:"Bearer "+value,"content-type":"application/json","cg-contract":"3",...(idem?{"idempotency-key":idem}:{})},body:JSON.stringify(body)});return{status:response.status,body:await response.json()};};
 const proposal=(value=command)=>iwayLoadAssignmentProposal(conn,stable,fingerprint,{loadId:value.resourceId,expectedVersion:value.expectedVersion,driverId:value.payload.driverId,vehicleId:value.payload.vehicleId,reason:value.payload.reason,governance:governed.params});
 const receipt=(value=command)=>lookupCybergentsReceipt(local.store,local.manager.tenantId,local.dispatcher.id,value.idempotencyKey);
 const trail=async(r:Record<string,any>)=>({request:await h.one("select id,ref,status,outcome,binding_hash,reasons,assignment_id,assignment_run_id from public.action_requests where id=$1",[r.id]),attempts:(await h.db.query("select id,valid_until,confirmed,receipt from app.execution_attempts where request_id=$1",[r.id])).rows,budget:(await h.db.query("select request_id,attempt_id,status,actions,records from public.assignment_budget_ledger where request_id=$1",[r.id])).rows}); // eslint-disable-line @typescript-eslint/no-explicit-any
 return{id,h,ws,conn,agent,stable,runtime,fingerprint,credential,delegation,governed,key,keyRecord,rpc,controls,gatewayLog,iwayLog,local,binding,connector,connectorFor,cgUrl,url,headers,load,command,send,snapshot,request,approve,post,proposal,receipt,trail,installCybergents,closeLocal:()=>close(server),close:async()=>{for(const fn of cleanup)await fn();const value=process.env.CG_FENCING_CONNECTORS?JSON.parse(process.env.CG_FENCING_CONNECTORS):{};delete value[conn];process.env.CG_FENCING_CONNECTORS=JSON.stringify(value);}};
}
export type BoundaryCase=Awaited<ReturnType<typeof boundaryCase>>;
export async function contain(c:BoundaryCase){
 await c.rpc("configure_security_response",[c.ws,true,"critical",new Date(Date.now()+3600000).toISOString()]);
 await c.h.db.query("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) values($1,$2,$3,'stale_credential','critical',$4::jsonb)",[c.ws,c.agent,c.stable,JSON.stringify({source:"controlled synthetic original-case compromise",synthetic:true})]);
 await drain(c.h);await drain(c.h);
 return c.h.one("select id,ref,status,local_block_at,provider_revoked_at from public.incidents where workspace_id=$1 and agent_id=$2 order by opened_at desc limit 1",[c.ws,c.agent]);
}
export const commandDigest=(value:unknown)=>{const canonical=(item:any):any=>Array.isArray(item)?item.map(canonical):item&&typeof item==="object"?Object.fromEntries(Object.keys(item).filter(key=>item[key]!==undefined).sort().map(key=>[key,canonical(item[key])])):item;return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");}; // eslint-disable-line @typescript-eslint/no-explicit-any
export async function caseReceipt(id:string,description:string,steps:string[],expected:string,actual:Record<string,unknown>,status:CaseStatus="LOCAL_PASS",limitations:string[]=[]){
 if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1")return;
 const repository=resolve(import.meta.dirname,"../.."),revision=(cwd:string)=>execFileSync("git",["rev-parse","HEAD"],{cwd,encoding:"utf8"}).trim();
 const result={caseId:id,description,recordedAt:new Date().toISOString(),environment:"isolated loopback actual "+(process.env.CG_TEST_DATABASE_URL?"PostgreSQL":"PGlite")+" gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only",backend:process.env.CG_TEST_DATABASE_URL?"real PostgreSQL":"PGlite",sourceRevision:revision(repository),iwayRevision:revision(iwayRoot),actors:[{id:OWNER,role:"synthetic owner/approver with fixture MFA"},{id:REVIEWER,role:"distinct synthetic security reviewer with fixture MFA"}],steps,expected,actual,localVerification:status,hosted:"NOT RUN",humanUat:"NOT RUN",limitations:["Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed.","A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET.",...limitations]};
 const directory=join(rc1CaptureRoot(),"cases");await mkdir(directory,{recursive:true});await writeFile(join(directory,id+".json"),JSON.stringify(result,(_key,value)=>typeof value==="bigint"?value.toString():value,2)+"\n",{flag:"wx"});
}
