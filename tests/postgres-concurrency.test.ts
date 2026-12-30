// Separate PostgreSQL connections exercise real concurrent transactions; PGlite cannot establish this evidence.
import {describe,it,expect} from "vitest";
import {Client} from "pg";
import {createDb} from "../scripts/db-harness.mjs";
import {bindingHash,decide} from "@/lib/engine";
import {assembleDecision,DecisionBody,decisionPayload} from "@/lib/gateway/assemble";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
const url=process.env.CG_TEST_DATABASE_URL;
describe.skipIf(!url)("real PostgreSQL concurrent replay",()=>{
 it("commits exactly one credential across eight independent database sessions",async()=>{
  const h=await createDb();const clients:Client[]=[];
  try{
   const owner="99000000-0000-4000-8000-000000000001";await h.db.query("insert into auth.users(id) values($1)",[owner]);
   const ws=(await h.as(owner,()=>h.one("select public.create_workspace('pg-race','Synthetic PostgreSQL concurrency') id"))).id;
   const issuer=(await h.as(owner,()=>h.one("select public.admin_save_trusted_issuer($1,null,$2::jsonb) r",[ws,JSON.stringify({name:"Controlled replay issuer",issuer:"https://race.invalid",audience:"cybergents",jwks_uri:"https://race.invalid/keys",allowed_actions:["load.assign"],allowed_resources:["loads"]})]))).r;
   const name=(await h.one("select current_database() name")).name;const target=new URL(url!);target.pathname="/"+name;
   for(let i=0;i<8;i++){const c=new Client({connectionString:target.href});await c.connect();await c.query("set role service_role");clients.push(c);}
   const results=await Promise.allSettled(clients.map((c,i)=>c.query("select public.record_external_handshake($1,$2,'synthetic-subject','cybergents','single-jti',$3,$4,'EXT-PG-RACE','Controlled concurrent identity',null,$5::jsonb) r",[ws,issuer.id,"a".repeat(64),new Date(Date.now()+300000).toISOString(),JSON.stringify({issuer_revision:1,proof_jti:"proof-"+i,proof_jkt:"synthetic-proof-key"})])));
   expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);expect(results.filter(r=>r.status==="rejected")).toHaveLength(7);
   expect((await h.one("select count(*)::int n from public.external_handshakes where issuer_id=$1",[issuer.id])).n).toBe(1);
  }finally{await Promise.all(clients.map(c=>c.end()));await h.db.close();}
 },60000);
 it("issues exactly one protected execution grant across eight independent sessions",async()=>{
  const h=await createDb(),clients:Client[]=[];const owner="99000000-0000-4000-8000-000000000002";
  const user=async(fn:string,args:unknown[],mfa=false)=>(await h.as(owner,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
  try{
   await h.db.query("insert into auth.users(id) values($1)",[owner]);const ws=await user("create_workspace",["execution-race","Synthetic grant concurrency"]);
   await user("configure_consent_applicability",[ws,null,JSON.stringify({action:"load.assign",resource:"loads",destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic internal assignment; no real personal data or third-party disclosure.",accountable_owner:owner,purposes:[],data_scope:[],enabled:true})],true);
   const conn=(await user("admin_save_connection",[ws,null,JSON.stringify({name:"Controlled race boundary",kind:"api_gateway",can_discover:true,can_enforce:true})])).id;
   const agent=(await user("admin_save_agent",[ws,null,JSON.stringify({stable_id:"PG-CONCURRENT",name:"Controlled concurrency workload",owner:"Synthetic owner",runtime_binding:"pg-race/v1",connection_id:conn})])).id;
   await user("admin_add_credential",[ws,agent,JSON.stringify({kind:"workload_jwt",fingerprint:"pg-concurrency-fingerprint",scope:["load.assign"],expires_at:new Date(Date.now()+3600000).toISOString()})]);
   const delegation=(await user("admin_create_delegation",[ws,agent,JSON.stringify({principal:"Synthetic owner",actions:["load.assign"],resources:["loads"],expires_at:new Date(Date.now()+3600000).toISOString()})])).id;
   const deployment=(await user("register_governed_deployment",[ws,agent,"synthetic-concurrency/v1","development","pg-race/v1"],true)).id;
   const assignment=await user("create_governance_assignment",[ws,agent,deployment,JSON.stringify({objective:"Synthetic concurrent grant verification",purpose:"Validate atomic controlled admission",accountable_owner:owner,actions:["load.assign"],resources:["loads"],destinations:[],allow_local:true,data_purposes:[],data_scope:[],expires_at:new Date(Date.now()+900000).toISOString(),allow_delegation:false,max_depth:1,amount_limit:null,record_limit:null,action_limit:10})],true);
   await user("authorize_governance_assignment",[ws,assignment.id,assignment.revision],true);
   const run=(await user("start_assignment_run",[ws,assignment.id,assignment.revision,"concurrent-controlled-run"],true)).id;
   const key=(await user("admin_issue_api_key",[ws,"Synthetic concurrency key","pgrace01","a".repeat(64),["decisions:write","discovery:write"],null])).id;
   await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,conn,key,JSON.stringify({idempotency_key:"concurrency-observation",stable_id:"PG-CONCURRENT",name:"Controlled concurrency workload",origin:"internal",owner:"Synthetic owner",permissions:["load.assign"],tools:["load.assign"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));
   for(let tick=0;tick<5;tick++){
    const summary=await h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{
     const names=Object.keys(args),values=Object.values(args);const call=`public.${fn}(${names.map((n,i)=>`${n} => $${i+1}`).join(",")})`;
     return {data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${call}`,values)).rows:(await h.one(`select ${call} r`,values)).r,error:null};
    }},WORKFLOWS,{limit:100}));if(!summary.claimed)break;
   }
   const body=DecisionBody.parse({agent:{id:"PG-CONCURRENT"},credential:{fingerprint:"pg-concurrency-fingerprint"},connectionId:conn,action:"load.assign",resource:"loads",sensitivity:"protected",params:{loadId:"synthetic-concurrent",assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run,deploymentId:deployment}});
   const context=async()=>(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) r",[ws,conn,body.agent.id,body.credential!.fingerprint]))).r;
   const assembled=assembleDecision(await context(),body,new Date());if(!assembled.ok)throw new Error(assembled.error);
   const decision=decide(assembled.input);expect(decision.outcome).toBe("allowed");const binding=await bindingHash(agent,assembled.input.proposal);
   const payload=JSON.stringify(decisionPayload(assembled,decision,body,binding,"pg-concurrent-execution"));
   const request=(await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) r",[ws,key,payload]))).r.request;
   const current=JSON.stringify(await context());const target=new URL(url!);target.pathname="/"+(await h.one("select current_database() name")).name;
   for(let i=0;i<8;i++){const c=new Client({connectionString:target.href});await c.connect();await c.query("set role service_role");clients.push(c);}
   const results=await Promise.all(clients.map(c=>c.query("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) r",[ws,request.ref,key,conn,binding,body.credential!.fingerprint,delegation,current])));
   expect(results.filter(r=>r.rows[0].r.proceed===true)).toHaveLength(1);expect(results.filter(r=>r.rows[0].r.proceed===false)).toHaveLength(7);
   expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[request.id])).n).toBe(1);
  }finally{await Promise.all(clients.map(c=>c.end()));await h.db.close();}
 },60000);
});
