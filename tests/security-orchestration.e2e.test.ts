import {beforeAll,afterAll,describe,it,expect} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
import {runWorkflowSteps,WORKFLOWS} from "@/lib/workflows";
const OWNER="99610000-0000-4000-8000-000000000001",FOREIGN="99610000-0000-4000-8000-000000000002";
let h:Awaited<ReturnType<typeof createDb>>;
const userRpc=async(fn:string,args:unknown[],actor=OWNER,mfa=true)=>(await h.as(actor,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:mfa})).r;
async function tick(){return h.service(()=>runWorkflowSteps({rpc:async(fn,args={})=>{
 const values=Object.values(args).map(value=>value!==null&&typeof value==="object"?JSON.stringify(value):value);
 const expression=`public.${fn}(${Object.keys(args).map((name,i)=>`${name}=>$${i+1}`).join(",")})`;
 try{return {data:fn==="claim_workflow_steps"?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} r`,values)).r,error:null};}
 catch(error){return {data:null,error:{message:(error as Error).message}};}
}},WORKFLOWS,{limit:50}));}
async function drain(){const results=[];for(let i=0;i<12;i++){const result=await tick();results.push(result);expect(result.failed+result.retried+result.unrecorded).toBe(0);if(!result.claimed)return results;}throw new Error("Security event workflow did not settle");}
async function scenario(slug:string){
 const workspace=await userRpc("create_workspace",[slug,"Synthetic autonomous security"]);
 const source=(await userRpc("admin_save_agent",[workspace,null,JSON.stringify({stable_id:"SOURCE-"+slug,name:"Synthetic source workload",owner:"Synthetic accountable owner",runtime_binding:"bounded-test-runtime/v1"})])).id;
 return {workspace,source};
}
async function finding(workspace:string,source:string,kind="stale_credential"){
 return (await h.one("insert into public.security_findings(workspace_id,agent_id,stable_id,kind,severity,evidence) select $1,$2,stable_id,$3,'critical','{\"source\":\"controlled material security event\"}' from public.agents where id=$2 returning id",[workspace,source,kind])).id;
}
beforeAll(async()=>{h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2)",[OWNER,FOREIGN]);},60000);
afterAll(async()=>{await h?.db.close();});
describe("OS01/02/04/06/07 existing-queue security orchestration",()=>{
 it("requires owner authority and fresh MFA for the bounded advisory opt-in",async()=>{
  const s=await scenario("os-policy"),until=new Date(Date.now()+3600000).toISOString();
  await expect(userRpc("configure_security_advisory",[s.workspace,true,until],OWNER,false)).rejects.toThrow(/multifactor/);
  await expect(userRpc("configure_security_advisory",[s.workspace,true,until],FOREIGN)).rejects.toThrow(/requires one of these roles/);
  await expect(userRpc("configure_security_advisory",[s.workspace,true,new Date(Date.now()+31*86400000).toISOString()])).rejects.toThrow(/expiry/);
  expect(await userRpc("configure_security_advisory",[s.workspace,true,until])).toMatchObject({enabled:true,authorized_by:OWNER});
  await drain();
 });
 it("routes one material finding through assessment to all six governed advisory identities without manual analysis dispatch",async()=>{
  const s=await scenario("os-automatic-six");await userRpc("configure_security_advisory",[s.workspace,true,new Date(Date.now()+3600000).toISOString()]);
  await finding(s.workspace,s.source);const summaries=await drain();
  const analyses=(await h.db.query("select analysis.*,specialist.code,run.parent_run_id,run.depends_on_run_id,run.correlation_id,run.cause_kind,run.cause_id,parent.status parent_status from public.specialist_analyses analysis join public.security_specialists specialist on specialist.id=analysis.specialist_id join public.workflow_runs run on run.id=analysis.run_id join public.workflow_runs parent on parent.id=run.parent_run_id where analysis.workspace_id=$1 order by specialist.code",[s.workspace])).rows;
  expect(analyses).toHaveLength(6);expect(analyses.map(row=>row.code)).toEqual(["AUDITOR","GUARDIAN","ORACLE","SENTINEL","TRACE","VERITAS"]);
  expect(analyses.every(row=>row.request_origin==="automatic_security_event"&&row.requested_by===null&&row.mode==="deterministic_fallback"&&row.parent_status==="completed"&&row.depends_on_run_id===row.parent_run_id)).toBe(true);
  expect(new Set(analyses.map(row=>row.correlation_id)).size).toBe(1);expect(summaries.some(summary=>summary.completed>=6)).toBe(true);
  expect((await h.one("select count(*)::int n from public.agent_credentials where workspace_id=$1",[s.workspace])).n).toBe(0);
  expect((await h.one("select count(*)::int n from public.specialist_analyses where workspace_id=$1 and requested_by is not null",[s.workspace])).n).toBe(0);
  await userRpc("request_security_assessment",[s.workspace,s.source]);await drain();
  expect((await h.one("select count(*)::int n from public.specialist_analyses where workspace_id=$1",[s.workspace])).n).toBe(6);
  expect((await h.one("select count(*)::int n from app.security_advisory_dispatches where workspace_id=$1",[s.workspace])).n).toBe(6);
 });
 it("records disabled specialists and policies explicitly while preserving tenant isolation and existing quotas",async()=>{
  const s=await scenario("os-disabled-specialist");await userRpc("configure_security_advisory",[s.workspace,true,new Date(Date.now()+3600000).toISOString()]);
  const specialist=(await h.one("select id from public.security_specialists where workspace_id=$1 and code='TRACE'",[s.workspace])).id;
  await userRpc("manage_security_specialist",[s.workspace,specialist,"paused"]);await finding(s.workspace,s.source);await drain();
  expect((await h.one("select count(*)::int n from public.specialist_analyses where workspace_id=$1",[s.workspace])).n).toBe(5);
  expect((await h.one("select disposition from app.security_advisory_dispatches where workspace_id=$1 and specialist_id=$2",[s.workspace,specialist])).disposition).toBe("specialist_disabled");
  expect((await h.as(FOREIGN,()=>h.db.query("select * from public.security_advisory_policies where workspace_id=$1",[s.workspace]))).rows).toEqual([]);
  await expect(h.as(OWNER,()=>h.db.query("update public.workflow_runs set context=context||'{\"request_origin\":\"automatic_security_event\"}' where workspace_id=$1",[s.workspace]))).rejects.toThrow(/permission denied/);
  await expect(h.service(()=>h.db.query("insert into public.specialist_analyses(workspace_id,specialist_id,run_id,mode,output,evidence_ids,requested_by,request_origin) select workspace_id,specialist_id,run_id,mode,output,evidence_ids,null,'automatic_security_event' from public.specialist_analyses where workspace_id=$1 limit 1",[s.workspace]))).rejects.toThrow(/permission denied/);
  await userRpc("configure_security_advisory",[s.workspace,false,new Date(Date.now()+3600000).toISOString()]);
  await finding(s.workspace,s.source,"unmanaged_agent");await drain();
  expect((await h.one("select count(*)::int n from app.security_advisory_dispatches where workspace_id=$1 and disposition='policy_disabled_or_expired'",[s.workspace])).n).toBe(6);
  expect((await h.one("select count(*)::int n from public.specialist_analyses where workspace_id=$1",[s.workspace])).n).toBe(5);
 });
 it("rolls back deterministic assessment effects when the lease expires before atomic completion",async()=>{
  const s=await scenario("os-final-lease");await drain();await userRpc("request_security_assessment",[s.workspace,s.source]);
  const claimed=await h.service(()=>h.db.query("select * from public.claim_workflow_steps(50)"));
  const row=claimed.rows.find(step=>step.definition_key==="security_assessment");expect(row).toBeDefined();
  const before=(await h.one("select count(*)::int n from public.security_assessments where workspace_id=$1",[s.workspace])).n;
  await h.db.exec("create function app.os_test_expire_at_evidence() returns trigger language plpgsql as $$ begin if new.source='Deterministic assessment v1' then update public.workflow_steps set lease_until=clock_timestamp()-interval '1 second' where workspace_id=new.workspace_id and status='leased';end if;return new;end $$;create trigger os_test_final_lease before insert on public.evidence for each row execute function app.os_test_expire_at_evidence();");
  try{await expect(h.service(()=>h.one("select public.wf_security_assess($1,$2)",[row!.step_id,row!.lease_token]))).rejects.toThrow(/lease expired before atomic completion/);}
  finally{await h.db.exec("drop trigger os_test_final_lease on public.evidence;drop function app.os_test_expire_at_evidence();");}
  expect((await h.one("select count(*)::int n from public.security_assessments where workspace_id=$1",[s.workspace])).n).toBe(before);
  expect((await h.one("select status from public.workflow_steps where id=$1",[row!.step_id])).status).toBe("leased");
 });
});
