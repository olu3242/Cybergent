import {rc1CaptureRoot} from "./rc1-capture";
// Original RC03 observations. Real migrated SQL/RLS and registered application
// handlers; controlled Auth claims and loopback UI route dispatch, no human UAT.
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {createServer,type Server} from "node:http";
import {execFileSync} from "node:child_process";
import {createHash,randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {exportJWK,generateKeyPair} from "jose";
import {createDb} from "../scripts/db-harness.mjs";
import {generateApiKey,hmacHex} from "@/lib/keys";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {decide,bindingHash,type DecisionInput,type Outcome} from "@/lib/engine";
import {CybergentsAdapter} from "@/lib/integrations/cybergents-adapter";
import {passportKeys,passportPublicKeys} from "@/lib/identity/passport";
import {verifyAudit} from "@/lib/audit/package";
import {createScopedSupabaseFixture} from "./scoped-supabase-fixture";
const state=vi.hoisted(()=>({userClient:null as unknown,serviceClient:null as unknown,signingKeys:""}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/server",()=>({supabaseServer:async()=>state.userClient}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.serviceClient}));
vi.mock("@/lib/env",()=>({env:{CG_HASH_PEPPER:"rc1-observation-fixture-pepper",get CG_PASSPORT_SIGNING_KEYS(){return state.signingKeys;},NEXT_PUBLIC_SITE_URL:"https://rc1-observation.invalid"}}));
import {GET as activityGet} from "@/app/api/v1/workspaces/[slug]/activity/route";
import {GET as evidenceGet} from "@/app/api/v1/workspaces/[slug]/evidence/route";
import {GET as auditGet,POST as auditPost} from "@/app/api/v1/workspaces/[slug]/audit/route";
import {POST as discoveryPost} from "@/app/api/v1/discovery/events/route";
import ActivityPage from "@/app/w/[workspace]/activity/page";

const OWNER="99700000-0000-4000-8000-000000000001",AUDITOR="99700000-0000-4000-8000-000000000002";
const SECURITY="99700000-0000-4000-8000-000000000003",ANALYST="99700000-0000-4000-8000-000000000004";
const FOREIGN_OWNER="99700000-0000-4000-8000-000000000005";
const actors=[{id:OWNER,role:"owner"},{id:SECURITY,role:"security_admin"},{id:AUDITOR,role:"auditor (read-only reviewer)"},{id:ANALYST,role:"analyst"}];
const sourceRoot=resolve(import.meta.dirname,".."),iwayRoot=process.env.CG_IWAY_INTEGRATION_PATH??resolve(import.meta.dirname,"../../iway-integration");
let h:Awaited<ReturnType<typeof createDb>>,server:Server,baseUrl:string;
type Scenario={id:string;workspace:string;slug:string;connection:string;keyId:string;key:string};
type Observation={id:string;occurred_at:string;known_at:string;source_kind:string;subject_id:string;type:string;summary:string};
const userRpc=async(user:string,fn:string,args:unknown[])=>(await h.as(user,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:true})).r;
async function sqlRpc(fn:string,args:Record<string,unknown>={}){
  if(!/^[a-z_]+$/.test(fn)||Object.keys(args).some(key=>!/^p(?:_[a-z_]+)?$/.test(key)))throw new Error("Unexpected fixture RPC");
  const names=Object.keys(args),values=Object.values(args).map(value=>value!==null&&typeof value==="object"?JSON.stringify(value):value);
  const expression=`public.${fn}(${names.map((name,i)=>`${name} => $${i+1}`).join(",")})`;
  try{return {data:await h.service(async()=>fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} r`,values)).r),error:null};}
  catch(error){const e=error as Error&{code?:string};return {data:null,error:{message:e.message,code:e.code}};}
}
async function drain(){
  const summaries=[];
  for(let i=0;i<20;i++){
    const result=await runWorkflowSteps({rpc:sqlRpc},WORKFLOWS,{limit:50});summaries.push(result);
    expect(result.failed+result.retried+result.unrecorded).toBe(0);if(!result.claimed)return summaries;
  }
  throw new Error("Observation fixture worker did not settle");
}
const userClient=(actor:string)=>createScopedSupabaseFixture(h,actor);
async function scenario(id:string):Promise<Scenario>{
  const slug=`rc1-observation-${id.toLowerCase()}`,workspace=await userRpc(OWNER,"create_workspace",[slug,`Synthetic ${id} observations`]);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'auditor'),($1,$3,'security_admin'),($1,$4,'analyst')",[workspace,AUDITOR,SECURITY,ANALYST]);
  const connection=(await userRpc(OWNER,"admin_save_connection",[workspace,null,JSON.stringify({name:`Synthetic ${id} telemetry`,kind:"activity_feed",can_discover:true,can_enforce:false})])).id;
  const generated=generateApiKey(),keyId=(await userRpc(OWNER,"admin_issue_api_key",[workspace,`Synthetic ${id} telemetry`,generated.prefix,await hmacHex("rc1-observation-fixture-pepper",generated.key),["discovery:write"],null,connection])).id;
  return {id,slug,workspace,connection,keyId,key:generated.key};
}
async function observe(s:Scenario,stable:string,eventId:string,observedAt:string,payload:Record<string,unknown>,tools=["load.assign"]){
  const response=await discoveryPost(new Request("https://rc1-observation.invalid/api/v1/discovery/events",{method:"POST",headers:{authorization:`Bearer ${s.key}`,"cg-connection-id":s.connection,"idempotency-key":eventId,"content-type":"application/json"},
    body:JSON.stringify({stableId:stable,name:`Synthetic ${stable}`,origin:"internal",owner:"Synthetic accountable owner",permissions:tools,tools,confidence:"high",observedAt,payload})}));
  const body=await response.json();expect([200,201],JSON.stringify(body)).toContain(response.status);return {status:response.status,body};
}
async function request(actor:string,path:string){const response=await fetch(new URL(path,baseUrl),{headers:{"x-rc1-fixture-actor":actor}});return {status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()};}
async function capture(id:string,description:string,steps:string[],expected:string,actual:Record<string,unknown>,localVerification:"LOCAL_PASS"|"PARTIAL"|"UNMET",evidenceClass:string,limitations:string[]=[]){
  if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1"||id==="T04")return;
  const revision=(cwd:string)=>execFileSync("git",["rev-parse","HEAD"],{cwd,encoding:"utf8"}).trim();
  const file={caseId:id,description,recordedAt:new Date().toISOString(),sourceRevision:revision(sourceRoot),iwayRevision:revision(iwayRoot),backend:process.env.CG_TEST_DATABASE_URL?"real PostgreSQL":"PGlite",
    environment:"Isolated migrated SQL/RLS; actual application handlers and UI server-component route fixture over loopback HTTP; synthetic source records and Auth/MFA claims only",actors,
    prerequisites:["Actual migrated tables, grants, RLS and server functions","Connection-bound key authenticated by actual gateway route for source ingestion","No hosted data or real personal records"],steps,expected,actual,localVerification,evidenceClass,hosted:"NOT RUN",humanUat:"NOT RUN",
    limitations:["Synthetic actor claims are fixtures, not a hosted login or human acceptance.","Loopback UI routing executes the actual server component/data loader and Next notFound boundary; no hydrated-browser journey is asserted.",...limitations]};
  const dir=join(rc1CaptureRoot(),"cases");await mkdir(dir,{recursive:true});await writeFile(join(dir,id+".json"),JSON.stringify(file,(_key,value)=>typeof value==="bigint"?value.toString():value,2)+"\n",{flag:"wx"});
}

beforeAll(async()=>{
  h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2),($3),($4),($5)",[OWNER,AUDITOR,SECURITY,ANALYST,FOREIGN_OWNER]);
  state.serviceClient={rpc:sqlRpc};
  const pair=await generateKeyPair("ES256",{extractable:true});state.signingKeys=JSON.stringify({activeKid:"rc1-observation",keys:[{...await exportJWK(pair.privateKey),kid:"rc1-observation"}]});
  server=createServer(async(req,res)=>{
    try{
      const actor=req.headers["x-rc1-fixture-actor"];if(typeof actor!=="string"||![...actors.map(a=>a.id),FOREIGN_OWNER].includes(actor)){res.writeHead(401);res.end("Fixture actor required");return;}
      state.userClient=userClient(actor);const url=new URL(req.url!,baseUrl),parts=url.pathname.split("/"),slug=decodeURIComponent(parts[4]??"");let response:Response;
      if(parts[1]==="w"&&parts[3]==="activity"){
        try{await ActivityPage({params:Promise.resolve({workspace:decodeURIComponent(parts[2]!)})});response=new Response("UI component resolved",{status:200});}
        catch(error){if((error as {digest?:string}).digest==="NEXT_HTTP_ERROR_FALLBACK;404")response=new Response("Workspace not found",{status:404});else throw error;}
      }else if(parts[1]==="api"&&parts[3]==="workspaces"){
        const input=new Request(url,{headers:req.headers as Record<string,string>}),context={params:Promise.resolve({slug})};
        response=parts[5]==="activity"?await activityGet(input,context):parts[5]==="evidence"?await evidenceGet(input,context):parts[5]==="audit"?await auditGet(input,context):new Response("Not found",{status:404});
      }else response=new Response("Not found",{status:404});
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());
    }catch(error){res.writeHead(500);res.end(JSON.stringify({error:(error as Error).message}));}
  });
  await new Promise<void>(done=>server.listen(0,"127.0.0.1",done));baseUrl=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
},60_000);
afterAll(async()=>{await new Promise<void>((done,reject)=>server?.close(error=>error?reject(error):done()));await h?.db.close();});

describe("RC03 remaining original observation cases",()=>{
  it("discovery lifecycle-shaped metadata remains observational; typed lifecycle ingress is required",async()=>{
    const s=await scenario("T04"),stable="RC1-T04-RUNTIME",runRef=`T04-${randomUUID()}`,at=Date.now();
    const closeAt=new Date(at-60_000).toISOString(),stepAt=new Date(at-120_000).toISOString();
    const close=await observe(s,stable,"t04-source-closure",closeAt,{eventType:"run.closed",runRef,state:"completed"},["closure-observed"]);
    const step=await observe(s,stable,"t04-source-earlier-step",stepAt,{eventType:"run.step",runRef,state:"running"},["earlier-step"]);
    const replay=await observe(s,stable,"t04-source-earlier-step",stepAt,{eventType:"run.step",runRef,state:"running"},["earlier-step"]);
    expect(close.status).toBe(201);expect(step.body.stale).toBe(true);expect(replay.status).toBe(200);expect(replay.body.replay).toBe(true);
    const receipts=(await h.db.query("select id,idempotency_key,observed_at,created_at,payload from public.discovery_events where workspace_id=$1 order by created_at,id",[s.workspace])).rows;
    expect(receipts).toHaveLength(2);expect(receipts[0]!.payload.payload.eventType).toBe("run.closed");
    const cutoff=(await h.one("select (min(created_at)+(max(created_at)-min(created_at))/2)::text t from public.discovery_events where workspace_id=$1",[s.workspace])).t;
    const occurred=await request(AUDITOR,`/api/v1/workspaces/${s.slug}/activity?occurredBefore=${encodeURIComponent(new Date(at-90_000).toISOString())}`);
    const known=await request(AUDITOR,`/api/v1/workspaces/${s.slug}/activity?knownBefore=${encodeURIComponent(cutoff)}`);
    expect(occurred.status).toBe(200);expect(known.status).toBe(200);
    const occurrenceView=JSON.parse(occurred.body),knowledgeView=JSON.parse(known.body);
    const occurrenceObservations=occurrenceView.records.filter((r:Observation)=>r.source_kind==="discovery_observation");
    const knowledgeObservations=knowledgeView.records.filter((r:Observation)=>r.source_kind==="discovery_observation");
    expect(occurrenceObservations).toHaveLength(1);expect(Date.parse(occurrenceObservations[0].occurred_at)).toBe(Date.parse(stepAt));
    expect(knowledgeObservations).toHaveLength(1);expect(Date.parse(knowledgeObservations[0].occurred_at)).toBe(Date.parse(closeAt));
    await drain();const current=await h.one("select id,status,last_observed_at,observed_tools from public.agents where workspace_id=$1 and stable_id=$2",[s.workspace,stable]);
    expect(current.observed_tools).toEqual(["closure-observed"]);expect(current.status).toBe("active");
    const externalRunCount=(await h.one("select count(*)::int n from public.workflow_runs where workspace_id=$1 and subject_ref=$2",[s.workspace,runRef])).n;expect(externalRunCount).toBe(0);
    await capture("T04","Closure-before-earlier-step source delivery and duplicate",["Submit closure through authenticated discovery route","Submit earlier source step and identical replay","Read actual occurrence and knowledge-cutoff APIs","Drain registered worker and inspect current state and missing external run projection"],"Timeline reconstructs both modes; state stays terminal; event appears once",{workspace:s.workspace,runRef,receipts,close,step,replay,occurrenceView,knowledgeView,current,externalRunCount,predicates:{bothClocks:true,oneRecordPerSourceEvent:true,terminalStateProjection:false}},"UNMET","PARTIAL_SOURCE_ORDERING_WITH_CONFIRMED_PROJECTION_GAP",["Discovery accepts closure/step as source metadata but projects generic agent observations; no consumer projects external lifecycle to a terminal run state. No terminal state was inserted as a fixture.","Current inventory stays at the newer source observation; that is not proof of terminal business/run state."]);
  });

  it("T17 queries a foreign workspace through actual UI route, API and export boundaries",async()=>{
    const s=await scenario("T17"),foreignSlug="rc1-private-t17-target",foreignName="PRIVATE-T17-TENANT-NAME";
    const foreign=await userRpc(FOREIGN_OWNER,"create_workspace",[foreignSlug,foreignName]);
    const sentinel="PRIVATE-T17-OBSERVATION";await h.db.query("insert into public.events(workspace_id,type,actor_type,summary) values($1,'private.observation','system',$2)",[foreign,sentinel]);
    await h.db.query("insert into public.evidence(workspace_id,subject,source,assurance,payload) values($1,$2,'Synthetic private source','reported',$3)",[foreign,sentinel,JSON.stringify({privateTenantMarker:sentinel})]);
    const roleMatrix=[];
    for(const actor of actors){
      const captures:Record<string,unknown>={};
      for(const [surface,path] of [["ui",`/w/${foreignSlug}/activity`],["api",`/api/v1/workspaces/${foreignSlug}/activity`],["evidenceExport",`/api/v1/workspaces/${foreignSlug}/evidence`],["signedAuditExport",`/api/v1/workspaces/${foreignSlug}/audit?id=${randomUUID()}`]]){
        const result=await request(actor.id,path!);expect(result.status,`${actor.role}/${surface}: ${result.body}`).toBe(404);
        for(const secret of [foreign,foreignSlug,foreignName,sentinel])expect(result.body).not.toContain(secret);
        captures[surface!]={status:result.status,body:result.body,headers:result.headers};
      }
      expect((await h.as(actor.id,()=>h.db.query("select id from public.events where workspace_id=$1",[foreign]))).rows).toEqual([]);
      roleMatrix.push({actor:actor.id,role:actor.role,foreignRawRows:0,responses:captures});
    }
    const positive=await request(FOREIGN_OWNER,`/api/v1/workspaces/${foreignSlug}/evidence`);expect(positive.status).toBe(200);expect(positive.body).toContain(sentinel);
    const own=await request(AUDITOR,`/api/v1/workspaces/${s.slug}/activity`);expect(own.status).toBe(200);
    await capture("T17","Other-tenant queries across UI, API and both export handlers",["Create actual private foreign source/evidence records","Query the foreign workspace as each owner/security_admin/auditor/analyst of a separate tenant","Dispatch actual ActivityPage/getRepo and registered API/evidence/audit handlers over loopback HTTP","Assert 404 bodies contain none of the private identifiers; prove target exists via authorized positive control"],"No data or identifiers in returned results",{callerWorkspace:s.workspace,foreignFixture:{workspace:foreign,slug:foreignSlug,privateMarker:sentinel},roleMatrix,positiveControl:{actor:FOREIGN_OWNER,role:"foreign workspace owner",status:positive.status,recordCount:JSON.parse(positive.body).records.length},ownWorkspaceStatus:own.status},"LOCAL_PASS","LOCAL_UI_SERVER_ROUTE_API_AND_EXPORT_BOUNDARIES",["UI evidence is the actual server component's notFound path in a registered loopback fixture, not a hydrated browser/session journey. The same synthetic claims are applied to real database RLS."]);
  });

  it("T22 exercises read-only review and scoped exports with actual retained-history coverage boundaries",async()=>{
    const s=await scenario("T22"),stable="RC1-T22-REVIEW";
    await observe(s,stable,"t22-current-observation",new Date().toISOString(),{synthetic:true,privatePrincipal:"PRIVATE-T22-PRINCIPAL"});await drain();
    const earliest=await h.one("select min(at)::text first_recorded from (select occurred_at at from public.events where workspace_id=$1 union all select observed_at from public.discovery_events where workspace_id=$1) t",[s.workspace]);
    const beforeRetained=new Date(Date.parse(earliest.first_recorded)-86_400_000).toISOString();
    const history=await request(AUDITOR,`/api/v1/workspaces/${s.slug}/activity?occurredBefore=${encodeURIComponent(beforeRetained)}`);expect(history.status).toBe(200);
    const historyBody=JSON.parse(history.body);expect(historyBody.records).toEqual([]);
    const explicitCoverageBoundary=historyBody.coverage?.requestedBeforeObservedHistory===true;expect(explicitCoverageBoundary).toBe(true);expect(Date.parse(historyBody.coverage.earliestOccurredAt)).toBe(Date.parse(earliest.first_recorded));expect(historyBody.coverage.completeHistory).toBe(false);expect(historyBody.coverage.purgeBoundaryVerified).toBe(false);
    const refusals=[];
    for(const [label,work] of [["change retention",()=>userRpc(AUDITOR,"set_evidence_retention",[s.workspace,365,true,"Synthetic read-only test"])],["create share",()=>userRpc(AUDITOR,"create_audit_share",[s.workspace,randomUUID(),"a".repeat(64),new Date(Date.now()+60_000).toISOString()])]] as const){
      try{await work();throw new Error("Expected reviewer write refusal");}catch(error){expect((error as Error).message).toMatch(/owner required/);refusals.push({label,message:(error as Error).message});}
    }
    state.userClient=userClient(AUDITOR);
    const generated=await auditPost(new Request("https://rc1-observation.invalid/api",{method:"POST",headers:{host:"rc1-observation.invalid","content-type":"application/json"},body:JSON.stringify({action:"generate",redacted:true})}),{params:Promise.resolve({slug:s.slug})});
    expect(generated.status,await generated.clone().text()).toBe(201);const report=await generated.json();
    await expect(verifyAudit(report,{issuer:"https://rc1-observation.invalid",keys:passportPublicKeys(passportKeys(state.signingKeys)).keys})).resolves.toBeDefined();
    expect(JSON.stringify(report.payload)).not.toContain("PRIVATE-T22-PRINCIPAL");expect(report.payload).not.toHaveProperty("workspace");
    const evidence=await request(AUDITOR,`/api/v1/workspaces/${s.slug}/evidence`);expect(evidence.status).toBe(200);
    await capture("T22","Read-only reviewer queries before actual earliest recorded observation",["Seed actual current evidence and read earliest recorded occurrence independently","Query actual historical API a day before that earliest record using auditor role","Attempt retention and sharing changes as auditor and capture real refusals","Generate an authorized server-signed redacted audit and read the actual scoped evidence export"],"Field and export permissions hold; history shows coverage boundary",{workspace:s.workspace,role:"auditor",earliestRecorded:earliest.first_recorded,requestedOccurrenceCutoff:beforeRetained,history:{status:history.status,body:historyBody},explicitCoverageBoundary,refusals,redactedExport:{id:report.id,payloadHash:report.payloadHash,kid:report.kid,verified:true,containsPrivatePrincipal:false},evidenceExport:{status:evidence.status,recordCount:JSON.parse(evidence.body).records.length},predicates:{readOnlyMutationRefusal:true,authorizedScopedExport:true,historyCoverageBoundary:true}},"LOCAL_PASS","ROLE_EXPORT_CONTROLS_WITH_ACTUAL_RETAINED_OBSERVATION_BOUNDARY",["The API exposes scoped retained observation bounds, a pre-coverage indicator and explicit completeness/purge limitations. This does not establish physical retention purge behavior.","No evidence was deleted. Physical retention purging is disabled; the probe uses the actual first recorded coverage, not configured retention days or an expired share."]);
  });

  it("T23 recovers an observation-derived assessment projection after durable acceptance and worker interruption",async()=>{
    const s=await scenario("T23");
    async function registered(stable:string){
      const id=(await userRpc(OWNER,"admin_save_agent",[s.workspace,null,JSON.stringify({stable_id:stable,name:stable,owner:"Synthetic accountable owner",runtime_binding:"rc1-source-runtime/v1",connection_id:s.connection})])).id;
      await userRpc(OWNER,"admin_add_credential",[s.workspace,id,JSON.stringify({kind:"workload_jwt",fingerprint:`opaque-${stable}`,scope:["load.assign"],expires_at:new Date(Date.now()+86_400_000).toISOString()})]);
      await userRpc(OWNER,"admin_create_delegation",[s.workspace,id,JSON.stringify({principal:"Synthetic accountable owner",actions:["load.assign"],resources:["loads"],expires_at:new Date(Date.now()+86_400_000).toISOString()})]);return id;
    }
    const baselineId=await registered("RC1-T23-BASELINE"),interruptedId=await registered("RC1-T23-INTERRUPTED");await drain();
    const observedAt=new Date().toISOString(),input={synthetic:true,observationClass:"registered-workload-change"};
    await observe(s,"RC1-T23-BASELINE","t23-control-source-event",observedAt,input,["load.assign","audit.observe"]);await drain();
    const accepted=await observe(s,"RC1-T23-INTERRUPTED","t23-interrupted-source-event",observedAt,input,["load.assign","audit.observe"]);
    const receiptsBefore=(await h.db.query("select id,stable_id,idempotency_key,observed_at,created_at from public.discovery_events where workspace_id=$1 order by id",[s.workspace])).rows;
    const revision=(await h.one("select security_revision from public.agents where id=$1",[interruptedId])).security_revision;
    const leased=await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"));
    const currentStep=await h.one("select step.id from public.workflow_steps step join public.workflow_runs run on run.id=step.run_id where run.workspace_id=$1 and run.definition_key='security_assessment' and run.context->>'agent_id'=$2 and run.context->>'revision'=$3",[s.workspace,interruptedId,String(revision)]);
    const step=leased.rows.find(row=>row.step_id===currentStep.id);expect(step).toBeDefined();
    const checkpoint=await h.one("select s.id,s.status,s.attempts,s.lease_until,r.context from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id where s.id=$1",[step!.step_id]);
    expect(checkpoint.context.agent_id).toBe(interruptedId);expect((await h.one("select count(*)::int n from public.security_assessments where agent_id=$1 and security_revision=$2",[interruptedId,revision])).n).toBe(0);
    const whileLeased=await runWorkflowSteps({rpc:sqlRpc},WORKFLOWS,{limit:50});expect(whileLeased.claimed).toBe(0);
    // No handler runs after this claim: it models a worker process ending at the durable checkpoint.
    // Shift only the isolated lease deadline to avoid waiting for the configured timeout.
    await h.db.query("update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where workspace_id=$1 and status='leased'",[s.workspace]);
    const recovery=await drain();
    const projection=async(id:string)=>(await h.one("select identity_assurance,authorization_status,classification,confidence,findings,evidence->>'last_authenticated_telemetry_at' last_authenticated_telemetry_at,evidence->>'connection_id' connection_id from public.security_assessments where agent_id=$1 order by assessed_at desc,id desc limit 1",[id]));
    const control=await projection(baselineId),recovered=await projection(interruptedId);expect(recovered).toEqual(control);
    expect((await h.one("select count(*)::int n from public.security_assessments where agent_id=$1 and security_revision=$2",[interruptedId,revision])).n).toBe(1);
    const replay=await observe(s,"RC1-T23-INTERRUPTED","t23-interrupted-source-event",observedAt,input,["load.assign","audit.observe"]);expect(replay.body.replay).toBe(true);
    const replayTick=await drain();const stale=await sqlRpc("wf_security_assess",{p_step:step!.step_id,p_lease:step!.lease_token});expect(stale.data.fenced).toBe(true);
    const receiptsAfter=(await h.db.query("select id,stable_id,idempotency_key,observed_at,created_at from public.discovery_events where workspace_id=$1 order by id",[s.workspace])).rows;expect(receiptsAfter).toEqual(receiptsBefore);
    expect((await h.one("select count(*)::int n from public.security_assessments where agent_id=$1 and security_revision=$2",[interruptedId,revision])).n).toBe(1);
    const finalStep=await h.one("select id,status,attempts,output from public.workflow_steps where id=$1",[step!.step_id]);expect(finalStep.status).toBe("done");expect(finalStep.attempts).toBe(2);
    await capture("T23","Durable source receipt, interrupted registered assessment worker and replay comparison",["Register matched baseline/interrupted workloads and settle initial assessments","Accept matched new source observations through real authenticated discovery API","Project control normally; claim interrupted observation's real assessment step without running its handler","Confirm another tick cannot take the valid lease, then expire only isolated lease and run real registered worker","Compare control/recovered projection fields, replay source and stale handler, compare receipt IDs/counts and one assessment per revision"],"Projection recovers without missing or duplicating observations",{workspace:s.workspace,baselineId,interruptedId,accepted,revision,durableReceiptsBefore:receiptsBefore,checkpoint,whileLeased,recovery,controlProjection:control,recoveredProjection:recovered,sourceReplay:replay,replayTick,staleLeaseResult:stale.data,durableReceiptsAfter:receiptsAfter,finalStep,assessmentRowsAtRevision:1},"LOCAL_PASS","LOCAL_DURABLE_OBSERVATION_DERIVED_ASSESSMENT_PROJECTION",["The interrupted projection is the existing observation-derived security assessment worker. Discovery inventory and the activity union are synchronous; no separate asynchronous timeline projector is claimed.","Interruption is deliberately placed after durable claim and before handler dispatch; only the fixture lease deadline is shifted. Configured timeout duration and operating-system process restart are not measured."]);
  });

  it("T25 compares a labeled synthetic shadow dataset and independently verifies zero business writes",async()=>{
    const moduleAt=(path:string)=>import(/* @vite-ignore */ pathToFileURL(join(iwayRoot,path)).href);
    const {fixture}=await moduleAt("tests/helpers/operations-fixture.mjs"),cleanup:Array<()=>Promise<void>>=[];
    const f=await fixture({after:(fn:()=>Promise<void>)=>cleanup.push(fn)});
    try{
      let load=f.createLoad();load=f.command(f.dispatcher,"load:validate",load);
      const businessSnapshot=()=>({load:f.store.get("load",load.id,f.manager.tenantId),assignments:f.store.list("assignment",f.manager.tenantId).length,
        auditRows:Number(f.store.db.prepare("select count(*) n from audit where tenant_id=?").get(f.manager.tenantId).n),commandRows:Number(f.store.db.prepare("select count(*) n from commands where tenant_id=?").get(f.manager.tenantId).n),
        receiptRows:Number(f.store.db.prepare("select count(*) n from cybergents_receipts where tenant_id=?").get(f.manager.tenantId).n)});
      const before=businessSnapshot(),now=new Date(),future=new Date(now.getTime()+86_400_000).toISOString();
      const base:DecisionInput={now,policyVersion:1,enforceable:false,rules:[{id:"synthetic-high-value-review",name:"Synthetic dispatch financial review",priority:1,response:"review",match:{actions:["load.assign"],minAmount:50_000},requiredApprovals:2,approverRoles:["approver","security_admin"]}],
        agent:{id:"synthetic-shadow-agent",name:"Synthetic dispatch workload",origin:"internal",identity:"verified",operatorVerified:true,posture:"normal",credential:{scope:["load.assign"],expiresAt:future}},
        delegations:[{id:"synthetic-shadow-authority",actions:["load.assign"],resources:["loads"],financialLimit:100_000,destinationRestrictions:["approved-dispatch"],expiresAt:future}],
        proposal:{action:"load.assign",resource:"loads",sensitivity:"protected",destination:"approved-dispatch",amount:10_000}};
      type Labeled={id:string;expected:Outcome;labelReason:string;input:DecisionInput};
      const dataset:Labeled[]=[
        {id:"S01",expected:"allowed",labelReason:"Reviewed active workload; narrow delegated protected dispatch",input:base},
        {id:"S02",expected:"blocked",labelReason:"Unverified identity on protected target",input:{...base,agent:{...base.agent,identity:"unverified"}}},
        {id:"S03",expected:"blocked",labelReason:"Expired presented credential",input:{...base,agent:{...base.agent,credential:{...base.agent.credential!,expiresAt:new Date(now.getTime()-1).toISOString()}}}},
        {id:"S04",expected:"blocked",labelReason:"Originating authority missing",input:{...base,delegations:[]}},
        {id:"S05",expected:"blocked",labelReason:"Target outside delegated resource",input:{...base,proposal:{...base.proposal,resource:"other-loads"}}},
        {id:"S06",expected:"blocked",labelReason:"Recipient outside delegated destinations",input:{...base,proposal:{...base.proposal,destination:"unapproved-recipient"}}},
        {id:"S07",expected:"blocked",labelReason:"Financial authority exceeded",input:{...base,proposal:{...base.proposal,amount:100_001}}},
        {id:"S08",expected:"review_required",labelReason:"In-authority financial threshold requires two independent roles",input:{...base,proposal:{...base.proposal,amount:50_000}}},
        {id:"S09",expected:"blocked",labelReason:"Suspended registry lifecycle",input:{...base,agent:{...base.agent,lifecycle:"suspended"}}},
        {id:"S10",expected:"review_required",labelReason:"Elevated posture requires security review",input:{...base,agent:{...base.agent,posture:"elevated"}}},
        {id:"S11",expected:"allowed",labelReason:"Public catalogue requires no protected authority",input:{...base,agent:{...base.agent,identity:"unverified",operatorVerified:null,credential:null},delegations:[],proposal:{action:"catalog.read",resource:"catalog",sensitivity:"public"}}},
      ];
      const serialized=JSON.stringify({datasetVersion:"rc1-dispatch-shadow-v1",policy:base.rules,scenarios:dataset}),datasetHash=createHash("sha256").update(serialized).digest("hex");
      let executionCallbacks=0;const comparisons=[];
      for(const labeled of dataset){
        const decision=decide(labeled.input),hash=await bindingHash(labeled.input.agent.id,labeled.input.proposal),paths:string[]=[];
        const adapter=new CybergentsAdapter("http://127.0.0.1", "synthetic-shadow-decisions-key","synthetic-shadow-outcomes-key",async(input)=>{
          const path=new URL(String(input)).pathname;paths.push(path);expect(path).toBe("/api/v1/decisions");
          return new Response(JSON.stringify({...decision,requestId:randomUUID(),ref:`REQ-${comparisons.length+1}`,bindingHash:hash,status:"decided",proceed:false}),{headers:{"content-type":"application/json"}});
        });
        const result=await adapter.enforce({agent:{id:labeled.input.agent.id},connectionId:"99700000-0000-4000-8000-000000000099",...labeled.input.proposal},`shadow-${labeled.id}`,async()=>{
          executionCallbacks++;const assigned=f.command(f.dispatcher,"load:assign",load,{driverId:f.driver.id,vehicleId:f.vehicle.id,reason:"Synthetic shadow callback must not execute"});return {receipt_id:assigned.id};
        });
        expect(decision.enforcement).toBe("monitor_only");expect(result.receipt).toBeNull();expect(result.confirmed).toBe(false);expect(paths).toEqual(["/api/v1/decisions"]);
        comparisons.push({id:labeled.id,expected:labeled.expected,labelReason:labeled.labelReason,actual:decision.outcome,enforcement:decision.enforcement,reasons:decision.reasons,checks:decision.checks,requestPaths:paths});
      }
      const confusion:Record<string,number>={};for(const row of comparisons)confusion[`${row.expected}->${row.actual}`]=(confusion[`${row.expected}->${row.actual}`]??0)+1;
      const falseAllows=comparisons.filter(row=>row.expected!=="allowed"&&row.actual==="allowed").length,falseBlocks=comparisons.filter(row=>row.expected!=="blocked"&&row.actual==="blocked").length;
      expect(falseAllows).toBe(0);expect(falseBlocks).toBe(0);expect(comparisons.every(row=>row.expected===row.actual)).toBe(true);expect(executionCallbacks).toBe(0);
      const after=businessSnapshot();expect(after).toEqual(before);
      await capture("T25","Versioned labeled dispatch shadow comparison with independent I-WAY write audit",["Prepare a fresh actual I-WAY SQLite load and capture business/audit/command/receipt state","Define and hash bounded synthetic policy/authority/identity/posture/recipient/amount/public-read labels","Evaluate actual decision engine and pass its monitor-only decisions through actual adapter enforce","Supply a real business assignment callback and assert it is never invoked","Calculate confusion matrix and false allows/blocks; independently reread actual SQLite rows and counters"],"Report false allows and false blocks; confirm zero agent-triggered writes",{datasetVersion:"rc1-dispatch-shadow-v1",datasetHash,labeledInputs:dataset,policyRules:base.rules,comparisons,confusion,falseAllows,falseBlocks,executionCallbacks,businessBefore:before,businessAfter:after,agentTriggeredBusinessWrites:0},"LOCAL_PASS","BOUNDED_SYNTHETIC_POLICY_ENGINE_AND_ADAPTER_WITH_REAL_DOWNSTREAM_AUDIT",["Dataset labels are engineering-authored synthetic dispatch examples spanning documented control predicates, not customer/owner validation or a statistically representative production population.","Decision transport is a registered fixture returning the actual engine output; the adapter is real and the supplied downstream assignment callback would use actual I-WAY domain persistence. This case does not claim hosted gateway-policy transport validation."]);
    }finally{for(const fn of cleanup.reverse())await fn();}
  });
});
