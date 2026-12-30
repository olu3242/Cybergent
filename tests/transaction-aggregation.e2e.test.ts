import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
import {Client} from "pg";
import {createGovernedFixture} from "./governance-fixture";
const OWNER="70000000-0000-4000-8000-000000000001",APPR="70000000-0000-4000-8000-000000000002",SEC="70000000-0000-4000-8000-000000000003",MEMBER="70000000-0000-4000-8000-000000000004";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,connection:string,key:string,seq=0,policyId:string;
const agents:string[]=[],delegations:string[]=[],bindings=new Map<string,string>();
const assignmentParams:Record<string,unknown>[]=[];
const rpc=async(user:string,fn:string,args:unknown[],mfa=true)=>(await h.as(user,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) as r`,args),{aal2:mfa})).r;
const policy=(patch:Record<string,unknown>={})=>({name:"Cumulative assignment cost",action:"load.assign",resource:"loads",destination:null,window_seconds:3600,amount_threshold:10000,record_threshold:null,action_threshold:null,approver_roles:["approver","security_admin"],enabled:true,...patch});
function payload(index:number,destination:string,patch:Record<string,unknown>={}){return {agent_id:agents[index],agent_label:`Synthetic aggregate agent ${index}`,connection_id:connection,
 credential_fingerprint:`sha256:aggregate-${index}`,authorization_delegation_id:delegations[index],
 params:assignmentParams[index],
 action:"load.assign",resource:"loads",sensitivity:"protected",destination,amount:6000,record_count:null,binding_hash:String(++seq).padStart(64,"0"),idempotency_key:`synthetic-aggregate-${seq}`,
 outcome:"allowed",enforcement:"enforced",checks:[],reasons:[],required_approvals:0,approver_roles:[],policy_version:1,...patch};}
async function record(index:number,destination:string,patch:Record<string,unknown>={}){const p=payload(index,destination,patch),r=(await h.service(()=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(p)]))).r.request;bindings.set(r.id,r.binding_hash);return r;}
async function grant(request:{id:string;ref:string},index=0){const c=(await h.service(()=>h.one("select public.gateway_context($1,$2,$3,$4) as c",[ws,connection,`AGGREGATE-${index}`,`sha256:aggregate-${index}`]))).c;
 const delegation=(await h.one("select id from public.delegations where agent_id=$1",[agents[index]])).id;
 return (await h.service(()=>h.one("select public.claim_gateway_resume($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as r",[ws,request.ref,key,connection,bindings.get(request.id),`sha256:aggregate-${index}`,delegation,JSON.stringify(c)]))).r;}
beforeAll(async()=>{h=await createDb();await h.db.exec(`insert into auth.users(id) values('${OWNER}'),('${APPR}'),('${SEC}'),('${MEMBER}')`);
 ws=await rpc(OWNER,"create_workspace",["aggregate-synthetic","Synthetic aggregate policies"]);
 for(const [action,resource] of [["load.assign","loads"],["data.export","records"]]) await rpc(OWNER,"configure_consent_applicability",[ws,null,JSON.stringify({action,resource,destination_scope:"any",destination:null,applicability:"inapplicable",basis:"Controlled synthetic aggregation records contain no real personal data; the fixture owner explicitly reviews applicability.",accountable_owner:OWNER,purposes:[],data_scope:[],enabled:true})]);
 await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'approver'),($1,$3,'security_admin'),($1,$4,'analyst')",[ws,APPR,SEC,MEMBER]);
 connection=(await h.one("insert into public.connections(workspace_id,name,kind,can_discover,can_enforce) values($1,'Synthetic aggregate gateway','api_gateway',true,true) returning id",[ws])).id;
 for(let index=0;index<3;index++){
  const agent=(await h.one("insert into public.agents(workspace_id,stable_id,name,origin,owner,operator_verified,runtime_binding,connection_id,last_observed_at) values($1,$2,$2,'internal','Synthetic owner',true,'synthetic-runtime',$3,clock_timestamp()) returning id",[ws,`AGGREGATE-${index}`,connection])).id;agents.push(agent);
  await h.db.query("insert into public.agent_credentials(workspace_id,agent_id,kind,fingerprint,scope,expires_at) values($1,$2,'synthetic',$3,array['load.assign','data.export'],clock_timestamp()+interval '1 day')",[ws,agent,`sha256:aggregate-${index}`]);
  delegations.push((await h.one("insert into public.delegations(workspace_id,agent_id,principal,actions,resources,expires_at) values($1,$2,$3,array['load.assign','data.export'],array['loads','records'],clock_timestamp()+interval '1 day') returning id",[ws,agent,index<2?"SYNTHETIC SHARED PRINCIPAL":"Synthetic other principal"])).id);
  assignmentParams.push((await createGovernedFixture(h,ws,OWNER,agent,{actions:["load.assign","data.export"],resources:["loads","records"],destinations:["destination-cumulative","destination-isolation-a","destination-isolation-b","destination-concurrent","destination-dispatch-time","destination-expired-reservation","destination-policy-change","recipient-records","recipient-unmeasured","destination-eight-sessions"]})).params);
 }
 key=(await h.one("insert into public.api_keys(workspace_id,name,prefix,key_hash,scopes) values($1,'Aggregate fixture','aggregate01','fixture',array['decisions:write','outcomes:write','discovery:write']) returning id",[ws])).id;
 for(let index=0;index<3;index++)await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,connection,key,JSON.stringify({idempotency_key:`aggregate-authenticated-telemetry-${index}`,stable_id:`AGGREGATE-${index}`,name:`Synthetic aggregate agent ${index}`,origin:"internal",owner:"Synthetic owner",permissions:["load.assign","data.export"],tools:["load.assign","data.export"],confidence:"high",observed_at:new Date().toISOString(),payload:{synthetic:true}})]));
 for(let tick=0;tick<12;tick++){const summary=await h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{const names=Object.keys(args),expr=`public.${fn}(${names.map((n,i)=>`${n} => $${i+1}`).join(",")})`,values=Object.values(args);return {data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expr}`,values)).rows:(await h.one(`select ${expr} as r`,values)).r,error:null};}},WORKFLOWS,{limit:50}));expect(summary.retried).toBe(0);if(!summary.claimed)break;}
},60000);afterAll(async()=>{await h?.db.close();});
describe("W04 cumulative transaction admission (synthetic PostgreSQL records)",()=>{
 it("requires owner/security authority and fresh MFA for explicit cumulative thresholds",async()=>{
  await expect(rpc(MEMBER,"configure_transaction_aggregation",[ws,null,JSON.stringify(policy())])).rejects.toThrow(/requires one of these roles/);
  await expect(rpc(OWNER,"configure_transaction_aggregation",[ws,null,JSON.stringify(policy())],false)).rejects.toThrow(/multifactor/);
  policyId=(await rpc(OWNER,"configure_transaction_aggregation",[ws,null,JSON.stringify(policy())])).id;
 });
 it("aggregates different agents representing the same principal and rechecks already-reserved actions before a claim",async()=>{
  const first=await record(0,"destination-cumulative"),second=await record(1,"destination-cumulative",{amount:5000});
  expect(first.outcome).toBe("allowed");expect(second.outcome).toBe("review_required");
  expect(await grant(first)).toMatchObject({proceed:false,status:"additional_review_required"});
  await rpc(APPR,"cast_vote",[first.id,"approve",first.binding_hash,"approver"]);await rpc(SEC,"cast_vote",[first.id,"approve",first.binding_hash,"security_admin"]);
  expect((await grant(first)).proceed).toBe(true);
 });
 it("keeps different principals and different actual destinations in distinct aggregate scopes",async()=>{
  expect((await record(0,"destination-isolation-a")).outcome).toBe("allowed");
  expect((await record(1,"destination-isolation-b")).outcome).toBe("allowed");
  expect((await record(2,"destination-isolation-a")).outcome).toBe("allowed");
 });
 it("reserves cumulative exposure atomically for concurrent submissions",async()=>{
  const p1=payload(0,"destination-concurrent"),p2=payload(1,"destination-concurrent");
  const results=await Promise.all([p1,p2].map(p=>h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(p)])));
  expect(results.map(r=>r.r.request.outcome).sort()).toEqual(["allowed","review_required"]);
  expect((await h.one("select count(*)::int n from public.action_requests where workspace_id=$1 and destination='destination-concurrent'",[ws])).n).toBe(2);
 });
 it("counts recent dispatches even when the proposal was decided before the rolling window",async()=>{
  const first=await record(0,"destination-dispatch-time");expect((await grant(first)).proceed).toBe(true);
  await h.db.query("update public.action_requests set decided_at=clock_timestamp()-interval '2 hours' where id=$1",[first.id]);
  expect((await record(1,"destination-dispatch-time")).outcome).toBe("review_required");
  await h.db.query("update app.execution_attempts set claimed_at=clock_timestamp()-interval '2 hours' where request_id=$1",[first.id]);
  await h.db.query("update public.action_requests set status='outcome_unknown',expires_at=clock_timestamp()-interval '1 hour' where id=$1",[first.id]);
  expect((await record(1,"destination-dispatch-time",{amount:5000})).outcome).toBe("review_required");
  // Later tests are separate operator-started intents; the uncertain run remains reconciling.
  const next=await rpc(OWNER,"start_assignment_run",[ws,assignmentParams[0]!.assignmentId,assignmentParams[0]!.assignmentRevision,`aggregate-independent-next-run-${++seq}`]);
  assignmentParams[0]={...assignmentParams[0],assignmentRunId:next.id};
 });
 it("releases only expired unexecuted reservations and preserves replay identity",async()=>{
  const first=await record(0,"destination-expired-reservation");await h.db.query("update public.action_requests set expires_at=clock_timestamp()-interval '1 second' where id=$1",[first.id]);
  const p=payload(1,"destination-expired-reservation");const one=(await h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(p)])).r;
  const replay=(await h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(p)])).r;
  expect(one.request.outcome).toBe("allowed");expect(replay.replay).toBe(true);expect(replay.request.id).toBe(one.request.id);
 });
 it("policy changes cannot leave a weaker two-person authorization executable",async()=>{
  const first=await record(0,"destination-policy-change",{amount:11000});await rpc(APPR,"cast_vote",[first.id,"approve",first.binding_hash,"approver"]);await rpc(SEC,"cast_vote",[first.id,"approve",first.binding_hash,"security_admin"]);
  await rpc(OWNER,"configure_transaction_aggregation",[ws,policyId,JSON.stringify(policy({approver_roles:["approver","security_admin","owner"]}))]);
  expect(await grant(first)).toMatchObject({proceed:false,status:"additional_review_required"});
  expect((await h.one("select required_approvals from public.action_requests where id=$1",[first.id])).required_approvals).toBe(3);
 });
 it("applies nonfinancial record thresholds and blocks unmeasured or replayed measurement omissions",async()=>{
  await rpc(OWNER,"configure_transaction_aggregation",[ws,null,JSON.stringify(policy({name:"Cumulative data disclosure",action:"data.export",resource:"records",amount_threshold:null,record_threshold:10}))]);
  expect((await record(0,"recipient-records",{action:"data.export",resource:"records",amount:null,record_count:6})).outcome).toBe("allowed");
  expect((await record(1,"recipient-records",{action:"data.export",resource:"records",amount:null,record_count:6})).outcome).toBe("review_required");
  const p=payload(0,"recipient-unmeasured",{action:"data.export",resource:"records",amount:null,record_count:null});
  const first=(await h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(p)])).r;
  const replay=(await h.one("select public.record_gateway_decision($1,$2,$3::jsonb) as r",[ws,key,JSON.stringify(p)])).r;
  expect(first.request.outcome).toBe("blocked");expect(replay.replay).toBe(true);expect(replay.request.id).toBe(first.request.id);
  expect((await h.one("select count(*)::int n from app.execution_attempts where request_id=$1",[first.request.id])).n).toBe(0);
 });
 it.skipIf(!process.env.CG_TEST_DATABASE_URL)("serializes cumulative action reservations across eight independent PostgreSQL sessions",async()=>{
  await rpc(OWNER,"configure_transaction_aggregation",[ws,null,JSON.stringify(policy({name:"Eight-session action-count boundary",destination:"destination-eight-sessions",amount_threshold:null,action_threshold:4}))]);
  const target=new URL(process.env.CG_TEST_DATABASE_URL!);target.pathname="/"+(await h.one("select current_database() name")).name;
  const clients:Client[]=[];
  try{
   for(let index=0;index<8;index++){const client=new Client({connectionString:target.href});await client.connect();await client.query("set role service_role");clients.push(client);}
   const rows=await Promise.all(clients.map((client,index)=>client.query("select public.record_gateway_decision($1,$2,$3::jsonb) r",[ws,key,JSON.stringify(payload(index%2,"destination-eight-sessions",{amount:1}))])));
   expect(rows.filter(row=>row.rows[0].r.request.outcome==="allowed")).toHaveLength(3);
   expect(rows.filter(row=>row.rows[0].r.request.outcome==="review_required")).toHaveLength(5);
   expect((await h.one("select count(*)::int n from public.action_requests where workspace_id=$1 and destination='destination-eight-sessions'",[ws])).n).toBe(8);
  }finally{await Promise.all(clients.map(client=>client.end()));}
 },60000);
});
