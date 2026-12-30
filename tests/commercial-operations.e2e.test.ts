import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import { createHmac } from "node:crypto";
vi.mock("server-only",()=>({}));
const session = vi.hoisted(() => ({ client: null as unknown, admin: null as unknown, secret:"synthetic-commercial-lifecycle-fixture" }));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: async () => session.client }));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => session.admin }));
vi.mock("@/lib/env", async original => ({
  ...await original<typeof import("@/lib/env")>(), env: { CG_BILLING_WEBHOOK_SECRET: session.secret },
}));
import {createDb} from "../scripts/db-harness.mjs";
import { createScopedSupabaseFixture } from "./scoped-supabase-fixture";
import { renderActualPage } from "./rc1-browser";
import { GET as readService, POST as changeService } from "@/app/api/v1/workspaces/[slug]/service/route";
import { POST as receiveEvent } from "@/app/api/v1/billing/events/route";
import { GET as exportEvidence } from "@/app/api/v1/workspaces/[slug]/evidence/route";
import type { CommercialState } from "@/lib/commercial/data";
import BillingPage from "@/app/w/[workspace]/billing/page";
import SupportPage from "@/app/w/[workspace]/support/page";
import {WORKFLOWS,runWorkflowSteps} from "@/lib/workflows";
import {customerSuccess} from "@/lib/commercial/workflow";
import type {RpcClient} from "@/lib/workflows/runtime";
const OWNER="98530000-0000-4000-8000-000000000001",PLATFORM="98530000-0000-4000-8000-000000000002",ANALYST="98530000-0000-4000-8000-000000000003",OTHER="98530000-0000-4000-8000-000000000004";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,other:string;let serial:Promise<unknown>=Promise.resolve();
const ordered=<T,>(fn:()=>Promise<T>)=>{const next=serial.then(fn);serial=next.then(()=>undefined,()=>undefined);return next;};
const user=(fn:string,args:unknown[],actor=OWNER,mfa=true)=>ordered(()=>h.as(actor,async()=>(await h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args)).r,{aal2:mfa}));
const service=(fn:string,args:unknown[])=>ordered(()=>h.service(async()=>(await h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(',')}) r`,args)).r));
const errors:{fn:string;code?:string;message:string}[]=[];
const db:RpcClient={rpc:(fn,args={})=>ordered(()=>h.service(async()=>{try{const expression=`public.${fn}(${Object.keys(args).map((key,i)=>`${key}=>$${i+1}`).join(',')})`,values=Object.values(args).map(value=>value!==null&&typeof value==='object'?JSON.stringify(value):value);return {data:fn==='claim_workflow_steps'?(await h.db.query(`select * from ${expression}`,values)).rows:(await h.one(`select ${expression} r`,values)).r,error:null};}catch(error){const e=error as Error&{code?:string};errors.push({fn,code:e.code,message:e.message});return {data:null,error:{message:e.message,code:e.code}};}}))};
const until=()=>new Date(Date.now()+86400000).toISOString();const eventTime=()=>new Date().toISOString();
const event=(eventId:string,sequence:number,type:string,extra:{version?:number;period?:string;invoice?:unknown;digest?:string;subscription?:string}={})=>service('apply_ordered_billing_event',[ws,eventId,type,'standard',extra.version??2,extra.subscription??'fixture-subscription',extra.period??until(),extra.digest??'b'.repeat(64),sequence,eventTime(),extra.invoice?JSON.stringify(extra.invoice):null]);
async function drain(){for(let count=0;count<12;count++){const result=await runWorkflowSteps(db,{...WORKFLOWS,...customerSuccess},{limit:50});if(result.failed)throw new Error(JSON.stringify(errors));if(!result.claimed)return;}throw new Error('Customer workflows did not settle');}
beforeAll(async()=>{h=await createDb();await h.db.query('insert into auth.users(id) values($1),($2),($3),($4)',[OWNER,PLATFORM,ANALYST,OTHER]);await h.db.query('insert into public.platform_admins values($1)',[PLATFORM]);ws=await user('create_workspace',['commercial-operations','Synthetic operations']);other=await user('create_workspace',['commercial-isolated','Other tenant'],OTHER);await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'analyst')",[ws,ANALYST]);},60000);
afterAll(async()=>{await h?.db.close();});
describe('B46–48 local commercial service operations; no charges or outbound delivery',()=>{
 it('preserves legacy workspace scheduling and confines immutable plan publication to a fresh-MFA platform administrator',async()=>{
  expect((await h.one("select count(*)::int n from public.workflow_runs where definition_key='customer_success'")).n).toBe(0);
  const settings=JSON.stringify({name:'Unpriced controlled standard v2',integration_limit:1,managed_service:false,trial_days:21});
  await expect(user('publish_service_plan_version',['standard',settings,1])).rejects.toThrow(/platform administrator/);
  await expect(user('publish_service_plan_version',['standard',settings,1],PLATFORM,false)).rejects.toThrow(/multifactor/);
  expect(await user('publish_service_plan_version',['standard',settings,1],PLATFORM)).toMatchObject({version:2,charge_created:false,commercial_validation:'UNVERIFIED'});
  await expect(user('publish_service_plan_version',['standard',settings,1],PLATFORM)).rejects.toThrow(/changed/);
  await expect(h.db.query("update public.service_plan_versions set integration_limit=99 where plan_id='standard' and version=2")).rejects.toThrow(/append-only/);
 });
 it('pins the exact current-owner request before ordered activation and caps optional installs without weakening protection',async()=>{
  await expect(user('request_service_plan_version',[ws,'standard',2],OWNER,false)).rejects.toThrow(/multifactor/);
  await expect(user('request_service_plan_version',[ws,'standard',2],ANALYST)).rejects.toThrow(/requires/);
  await user('request_service_plan_version',[ws,'standard',2]);
  await user('admin_service_transition',[ws,'request_plan','standard'],OWNER,false);
  await expect(event('legacy-cannot-reuse-version',1,'activated')).rejects.toThrow(/exact plan version/);
  await user('request_service_plan_version',[ws,'standard',2]);
  await expect(event('wrong-version',1,'activated',{version:1})).rejects.toThrow(/exact plan version/);
  expect(await event('activate-v2',1,'activated')).toMatchObject({sequence:1,replay:false,charge_created:false});
  const connection=await user('admin_save_connection',[ws,null,JSON.stringify({name:'Controlled protected install',kind:'api_gateway',can_discover:true,can_enforce:true})]);expect(connection.id).toBeDefined();
  await expect(user('admin_save_connection',[ws,null,JSON.stringify({name:'Over pinned limit',kind:'api_gateway',can_discover:true,can_enforce:false})])).rejects.toThrow(/installation unavailable/);
  expect((await user('customer_service_report',[ws])).subscription).toMatchObject({plan_id:'standard',plan_version:2,billing_sequence:1});
  expect((await h.one("select app.has_entitlement($1,'mandatory_protection') protection,app.has_entitlement($1,'data_export') export",[ws]))).toMatchObject({protection:true,export:true});
 });
 it('rejects gaps, stale/legacy events and shortened periods while retaining idempotent authenticated invoice history',async()=>{
  await expect(event('out-of-order',3,'renewed')).rejects.toThrow(/out of order/);
  await expect(event('shortened',2,'renewed',{period:new Date(Date.now()+3600000).toISOString()})).rejects.toThrow(/cannot shorten/);
  const invoice={ref:'fixture-invoice-1',status:'issued',amount_minor:12000,currency:'USD'};
  expect(await event('invoice-issued',2,'invoice_issued',{invoice})).toMatchObject({sequence:2});
  expect(await event('invoice-issued',2,'invoice_issued',{invoice})).toMatchObject({replay:true});
  await expect(event('invoice-issued',2,'invoice_issued',{invoice,digest:'c'.repeat(64)})).rejects.toThrow(/conflicting/);
  await expect(service('apply_billing_event',[ws,'legacy-stale','payment_failed','standard','fixture-subscription',until(),'d'.repeat(64)])).rejects.toThrow(/ordered billing/);
  expect(await event('invoice-paid',3,'invoice_paid',{invoice:{...invoice,status:'paid'}})).toMatchObject({sequence:3});
  await expect(event('invoice-reopened',4,'invoice_issued',{invoice})).rejects.toThrow(/terminal state/);
  expect((await user('customer_service_report',[ws])).invoices).toHaveLength(2);
  await expect(h.db.query('delete from public.customer_invoice_history where workspace_id=$1',[ws])).rejects.toThrow(/append-only/);
  expect((await h.as(OTHER,()=>h.db.query('select * from public.customer_invoice_history where workspace_id=$1',[ws]))).rows).toHaveLength(0);
  expect((await user('customer_service_report',[ws],ANALYST)).invoices).toHaveLength(0);
 });
 it('records a reviewer assignment, escalates to current owners and preserves case history',async()=>{
  const reviewer = "98530000-0000-4000-8000-000000000005";
  await h.db.query("insert into auth.users(id) values($1)",[reviewer]);
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'security_admin')",[ws,reviewer]);
  const ticket = await user('request_customer_support',[ws,'security','Synthetic case for owner escalation','route-security-01'],ANALYST);
  const route = (revision:number,action:string,actor:string) => user('route_customer_support_case',[ws,ticket.id,revision,action,'Synthetic routing reason'],actor);
  await expect(route(1,'claim',OTHER)).rejects.toThrow(/routed support role/);
  await expect(route(1,'claim',ANALYST)).rejects.toThrow(/routed support role/);
  expect(await route(1,'claim',reviewer)).toMatchObject({assignee_id:reviewer,status:'in_review',revision:2});
  const caseReport = async () => (await user('customer_service_report',[ws])).support_cases.find((item:{id:string})=>item.id===ticket.id);
  expect(await caseReport()).toMatchObject({claim_available:false,can_review:true});
  await expect(route(1,'escalate',reviewer)).rejects.toThrow(/changed/);
  await expect(route(2,'claim',OWNER)).rejects.toThrow(/current assignee/);
  expect(await route(2,'escalate',reviewer)).toMatchObject({assigned_role:'owner',assignee_id:null,revision:3});
  expect(await caseReport()).toMatchObject({claim_available:true,can_review:true});
  await expect(route(3,'claim',reviewer)).rejects.toThrow(/routed support role/);
  await expect(route(3,'escalate',OWNER)).rejects.toThrow(/already escalated/);
  expect(await route(3,'claim',OWNER)).toMatchObject({assignee_id:OWNER,revision:4});
  const close = [ws,ticket.id,4,'resolved','Owner reviewed synthetic case'];
  await expect(user('review_customer_support',close,OWNER,false)).rejects.toThrow(/multifactor/);
  expect(await user('review_customer_support',close)).toMatchObject({status:'resolved',revision:5});
  await expect(route(5,'claim',OWNER)).rejects.toThrow(/resolved/);
  const history = () => h.db.query("select status from public.customer_support_history where case_id=$1 order by revision",[ticket.id]);
  expect((await h.as(OTHER,history)).rows).toEqual([]);
  expect((await h.as(OWNER,history)).rows.map(entry=>entry.status)).toEqual(['assigned','escalated','assigned','resolved']);
 });
 it("keeps each case's history visible, pages by revision and preserves an owner assignment", async () => {
  const slug = "support-history-cursor", scope = await user("create_workspace", [slug, "Synthetic support histories"]);
  const quiet = await user("request_customer_support", [scope, "billing", "Quieter synthetic case", "quiet-history-fixture"]);
  const active = await user("request_customer_support", [scope, "billing", "Active synthetic case", "active-history-fixture"]);
  const claimed = await user("route_customer_support_case", [scope, quiet.id, 1, "claim", "Synthetic case assignment"]);
  expect(claimed).toMatchObject({ revision: 2, assignee_id: OWNER, assigned_role: "owner" });
  await expect(user("route_customer_support_case", [scope, quiet.id, 2, "escalate", "Already routed to an owner"])).rejects.toMatchObject({ code:"P0001" });
  expect(await h.one("select revision,assignee_id,escalated_at from public.customer_support_cases where id=$1",[quiet.id])).toEqual({revision:2,assignee_id:OWNER,escalated_at:null});
  expect((await h.one("select count(*)::int n from public.events where subject_id=$1 and type='support.escalate'",[quiet.id])).n).toBe(0);

  // A synthetic pre-existing long case exceeds the former shared 100-row window.
  await h.db.query(`insert into public.customer_support_history(workspace_id,case_id,revision,status,actor_id,reason)
    select $1,$2,n,'in_review',$3,'Synthetic earlier review' from generate_series(2,106) n`, [scope,active.id,OWNER]);
  await h.db.query("update public.customer_support_cases set revision=106,status='in_review' where id=$1",[active.id]);
  async function get(query: string, actor = OWNER) {
    session.client = createScopedSupabaseFixture(h, actor);
    return readService(new Request(`https://support.example.test/api/v1/workspaces/${slug}/service${query}`),{params:Promise.resolve({slug})});
  }
  const initial = await get("");
  expect(initial.status).toBe(200);
  const report = await initial.json();
  expect(report.support_history).toHaveLength(4);
  expect(report.support_cases.find((item:{id:string})=>item.id===quiet.id)?.history_page).toMatchObject({
    entries:[{revision:2,case_id:quiet.id,status:"assigned"}],next_before:null,
  });
  const first = report.support_cases.find((item:{id:string})=>item.id===active.id).history_page;
  expect(first.entries.map((entry:{revision:number})=>entry.revision)).toEqual([106,105,104]);
  expect(first.next_before).toBe(104);
  const screen = renderActualPage(await SupportPage({params:Promise.resolve({workspace:slug})}), `/w/${slug}/support`);
  expect(screen).toContain("Older history");
  expect(screen).toContain("Synthetic case assignment");
  expect(screen).not.toContain("Escalate to owner");

  await user("review_customer_support",[scope,active.id,106,"in_review","New review between page reads"]);
  const seen = [106,105,104];
  let cursor: number | null = first.next_before;
  while (cursor !== null) {
    const response = await get(`?case=${active.id}&before=${cursor}`);
    expect(response.status).toBe(200);
    const next = await response.json();
    expect(next.entries.length).toBeGreaterThan(0);
    expect(next.entries.length).toBeLessThanOrEqual(20);
    expect(next.entries.every((entry:{case_id:string})=>entry.case_id===active.id)).toBe(true);
    seen.push(...next.entries.map((entry:{revision:number})=>entry.revision));
    expect(next.next_before===null || next.next_before<cursor).toBe(true);
    cursor = next.next_before;
  }
  expect(seen).toEqual(Array.from({length:105},(_,index)=>106-index));
  expect((await get(`?case=${active.id}&before=-1`)).status).toBe(422);
  expect((await get(`?case=${active.id}`, OTHER)).status).toBe(404);
  await expect(user("customer_support_history_page",[other,active.id,null,20],OTHER)).rejects.toMatchObject({code:"P0002"});
  await expect(user("customer_support_history_page",[scope,active.id,null,21])).rejects.toMatchObject({code:"22023"});
 });
 it('creates idempotent scoped support tasks and restricts case transitions to current routed authority',async()=>{
  const first=await user('request_customer_support',[ws,'security','Controlled security review requested','security-support-01'],ANALYST);
  expect(first).toMatchObject({status:'open',assigned_role:'security_admin',revision:1,replay:false});
  expect(await user('request_customer_support',[ws,'security','Controlled security review requested','security-support-01'],ANALYST)).toMatchObject({id:first.id,replay:true});
  await expect(user('request_customer_support',[ws,'billing','Changed support body','security-support-01'],ANALYST)).rejects.toThrow(/different input/);
  await expect(user('request_customer_support',[ws,'security','Cross tenant support attempt','cross-tenant-support'],OTHER)).rejects.toThrow(/requires/);
  await expect(user('request_customer_support',[ws,'security','Bearer synthetic-reusable-secret','secret-support-01'])).rejects.toThrow(/credential|metadata/);
  await expect(user('review_customer_support',[ws,first.id,1,'in_review','Controlled source review acknowledged'],ANALYST)).rejects.toThrow(/routed support role/);
  expect(await user('review_customer_support',[ws,first.id,1,'in_review','Controlled source review acknowledged'])).toMatchObject({status:'in_review',revision:2});
  await expect(user('review_customer_support',[ws,first.id,1,'resolved','Stale support resolution must fail'])).rejects.toThrow(/changed/);
  await expect(user('review_customer_support',[ws,first.id,2,'resolved','Controlled security case resolution'],OWNER,false)).rejects.toThrow(/multifactor/);
  expect(await user('review_customer_support',[ws,first.id,2,'resolved','Controlled security case resolution'])).toMatchObject({status:'resolved',revision:3});
  await expect(h.db.query('delete from public.customer_support_history where case_id=$1',[first.id])).rejects.toThrow(/append-only/);
 });
 it('executes expiring current-role in-app monitoring on the existing queue with deduplicated response-target observations',async()=>{
  await expect(user('configure_customer_success',[ws,true,until()],OWNER,false)).rejects.toThrow(/multifactor/);
  const open=await user('request_customer_support',[ws,'installation','Controlled overdue installation support','overdue-support-01']);await h.db.query("update public.customer_support_cases set response_due_at=clock_timestamp()-interval '1 minute' where id=$1",[open.id]);
  await user('configure_customer_success',[ws,true,until()]);await drain();
  const state=await user('customer_service_report',[ws]);expect(state.messages.some((message:{kind:string})=>message.kind==='support_sla')).toBe(true);expect(state.messages.some((message:{kind:string})=>message.kind==='education')).toBe(true);expect(state.monitoring.last_observation).toMatchObject({channel:'in_app',external_delivery:'NOT_CONFIGURED',charge_created:false,security_authority:'none'});
  const count=state.messages.length;await h.db.query("update public.workflow_steps set due_at=clock_timestamp() where run_id=$1",[state.monitoring.run_id]);await drain();expect((await user('customer_service_report',[ws])).messages).toHaveLength(count);
  expect((await h.one("select count(*)::int n from public.workflow_runs where workspace_id=$1 and definition_key='customer_success'",[ws])).n).toBe(1);
  await user('configure_customer_success',[ws,false,until()]);await h.db.query("update public.workflow_steps set due_at=clock_timestamp() where run_id=$1",[state.monitoring.run_id]);await drain();const disabled=await user('customer_service_report',[ws]);expect(disabled.messages).toHaveLength(count);expect(disabled.monitoring.last_observation).toMatchObject({observations:'policy_disabled_or_expired'});
 });
 it('preserves containment and export on payment failure and terminates monitoring after safe offboard',async()=>{
  expect(await event('payment-failure',4,'payment_failed')).toMatchObject({protection_preserved:true});
  const report=await user('customer_service_report',[ws]);expect(report.effective_status).toBe('transition');expect(report.mandatory_protection).toBe(true);
  const evidenceBefore=(await h.one('select count(*)::int n from public.evidence where workspace_id=$1',[ws])).n;
  await user('admin_service_transition',[ws,'offboard',null]);await h.db.query("update public.workflow_steps set due_at=clock_timestamp() where run_id=$1",[report.monitoring.run_id]);await drain();
  const after=await user('customer_service_report',[ws]);expect(after.monitoring.status).toBe('completed');expect(after.monitoring.last_observation).toMatchObject({reason:'service_offboarded'});expect(after.mandatory_protection).toBe(true);
  expect((await h.one('select count(*)::int n from public.evidence where workspace_id=$1',[ws])).n).toBeGreaterThanOrEqual(evidenceBefore);
  await expect(user('configure_customer_success',[ws,true,until()])).rejects.toThrow(/offboarded/);
  await expect(user('request_service_plan_version',[ws,'standard',2])).rejects.toThrow(/separately reviewed recovery/);
  expect((await h.one("select app.has_entitlement($1,'data_export') allowed",[ws])).allowed).toBe(true);
  await expect(user('customer_service_report',[ws],OTHER)).rejects.toThrow(/requires/);expect((await user('customer_service_report',[other],OTHER)).messages).toHaveLength(0);
 });
});

// Actual HTTP handlers, role-scoped SQL, workflow leases and server rendering.
// Auth/MFA claims, response deadlines and the inbound provider are synthetic.
it("B72 carries one trial through ordered renewal, support escalation, failure, owner recovery, cancellation and offboarding", async () => {
  const slug = "commercial-lifecycle", workspaceId = await user("create_workspace", [slug, "Synthetic billing lifecycle"]);
  const context = { params: Promise.resolve({ slug }) };
  const endpoint = `https://commercial.example.test/api/v1/workspaces/${slug}/service`;
  await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'integration_admin')", [workspaceId, ANALYST]);
  session.admin = db;
  async function change(body: object, actor = OWNER, aal2 = true, expected = 200) {
    session.client = createScopedSupabaseFixture(h, actor, { aal2 });
    const response = await changeService(new Request(endpoint, {
      method: "POST", body: JSON.stringify(body), headers: { "content-type":"application/json" },
    }), context);
    const result = await response.json();
    expect(response.status, result.error).toBe(expected);
    return result;
  }
  async function report(actor = OWNER): Promise<CommercialState> {
    session.client = createScopedSupabaseFixture(h, actor);
    const response = await readService(new Request(endpoint), context);
    expect(response.status).toBe(200);
    return response.json();
  }
  async function screen(actor = OWNER) {
    session.client = createScopedSupabaseFixture(h, actor);
    return renderActualPage(await BillingPage({ params: Promise.resolve({ workspace: slug }) }), `/w/${slug}/billing`);
  }
  const initial = await report();
  const plan = { plan:"standard", planVersion:Math.max(...initial.available_plans.filter(item=>item.plan_id==="standard").map(item=>item.version)) };
  const request = { operation:"request_plan", plan:plan.plan, version:plan.planVersion };
  const period = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
  const event = (sequence: number, type: string, periodEnd: string | null = null) => JSON.stringify({
    version:2, eventId:`b72-${type}-${sequence}`, workspaceId, sequence, occurredAt:eventTime(),
    type, ...plan, subscriptionRef:"b72-synthetic-subscription", periodEnd, invoice:null,
  });
  async function deliver(body: string, expected = 200) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", session.secret).update(`${timestamp}.${body}`).digest("hex");
    const response = await receiveEvent(new Request("https://commercial.example.test/api/v1/billing/events", {
      method:"POST", body, headers:{ "cg-billing-timestamp":timestamp, "cg-billing-signature":`v1=${signature}` },
    }));
    const result = await response.json();
    expect(response.status, result.error).toBe(expected);
    return result;
  }
  expect(initial).toMatchObject({effective_status:"trial", can_install:true, subscription:{billing_sequence:0}});
  const initialScreen = await screen();
  expect(initialScreen).toContain(`Request standard v${plan.planVersion}`);
  expect(initialScreen.match(/trial days/g)).toHaveLength(1);
  await change(request, OWNER, false, 403);
  await change(request);
  expect(await report()).toMatchObject({effective_status:"trial", subscription:{requested_plan:"standard",requested_plan_version:plan.planVersion}});
  expect(await deliver(event(1,"activated",period(1)))).toMatchObject({sequence:1, replay:false, charge_created:false});
  const renewedThrough = period(2), renewal = event(2,"renewed",renewedThrough);
  expect(await deliver(renewal)).toMatchObject({sequence:2,replay:false,protection_preserved:true});
  expect(await deliver(renewal)).toMatchObject({sequence:2,replay:true});
  const active = await report();
  expect(active).toMatchObject({effective_status:"active",subscription:{requested_plan:null,billing_sequence:2}});
  expect(Date.parse(active.subscription.current_period_end!)).toBe(Date.parse(renewedThrough));
  expect(active.billing_receipts.map(row => row.event_type)).toEqual(["renewed","activated"]);
  expect((await report(ANALYST)).billing_receipts).toEqual([]);
  expect(await screen(ANALYST)).not.toContain("Offboard workspace");
  expect(await screen()).toContain("Cancel renewal");

  const support = {operation:"support",category:"installation",summary:"Synthetic setup review",idempotencyKey:"b72-support-setup"};
  const ticket = await change(support);
  expect(await change(support)).toMatchObject({id:ticket.id,replay:true});
  await h.db.query("update public.customer_support_cases set response_due_at=clock_timestamp()-interval '1 minute' where id=$1", [ticket.id]);
  await change({operation:"monitoring",enabled:true,until:until()});
  await drain();
  const observed = await report();
  expect(observed.messages.map(item => item.kind)).toEqual(expect.arrayContaining(["support_sla","renewal"]));
  expect(observed.monitoring?.last_observation).toMatchObject({external_delivery:"NOT_CONFIGURED",charge_created:false});
  await change({operation:"route_support",caseId:ticket.id,revision:1,action:"escalate",reason:"Synthetic missed response target"}, ANALYST);
  await change({operation:"route_support",caseId:ticket.id,revision:2,action:"claim",reason:"Owner picked up overdue installation"});
  await change({operation:"review_support",caseId:ticket.id,revision:3,status:"resolved",reason:"Owner reviewed the installation"});
  expect((await report()).support_history.map(entry => entry.status)).toEqual(["resolved","assigned","escalated"]);

  await deliver(event(3,"payment_failed"));
  expect(await report()).toMatchObject({effective_status:"transition", can_install:false, mandatory_protection:true});
  await deliver(event(4,"renewed",period(3)),403);
  await change(request);
  await deliver(event(4,"activated",period(3)));
  expect(await report()).toMatchObject({effective_status:"active", can_install:true});
  await change({operation:"cancel"});
  expect(await report()).toMatchObject({effective_status:"active",subscription:{cancel_at_period_end:true}});
  await deliver(event(5,"renewed",period(4)),403);
  await deliver(event(5,"cancelled"));
  expect(await report()).toMatchObject({effective_status:"transition",mandatory_protection:true});
  await change({operation:"offboard"},OWNER,false,401);
  expect(await change({operation:"offboard"})).toMatchObject({offboarding:{local_access:"revoked",downstream_containment:"UNVERIFIED",evidence:"retained"}});
  expect(await change({operation:"offboard"})).toMatchObject({replay:true,status:"cancelled",offboarding:{local_access:"revoked",evidence:"retained"}});
  await deliver(event(6,"payment_failed"));
  expect(await report()).toMatchObject({effective_status:"cancelled",can_install:false,monitoring_controls:{effective:false}});
  const stopped = await screen();
  expect(stopped).toContain("Export retained evidence");
  expect(stopped).not.toContain("Offboard workspace");
  expect(stopped).not.toContain("Request standard v");
  const access = await exportEvidence(new Request(endpoint.replace("/service","/evidence")),context);
  expect(access.status).toBe(200);
  const evidence = await access.json();
  expect(evidence.exportedBy).toBe(OWNER);
  expect(evidence.records).toEqual(expect.arrayContaining([expect.objectContaining({
    payload: expect.objectContaining({local_access:"revoked",downstream_containment:"UNVERIFIED"}),
  })]));
  expect(await h.one("select count(*)::int n from public.commercial_billing_receipts where workspace_id=$1", [workspaceId])).toEqual({n:6});
  expect(await h.one("select count(*)::int n from public.events where workspace_id=$1 and type='billing.ordered_receipt' and outcome='reported' and payload->>'charge_created'='false'", [workspaceId])).toEqual({n:6});
}, 30000);

it("B72 withholds incomplete, mismatched and unscoped service observations", async () => {
  const client = createScopedSupabaseFixture(h, OWNER);
  const {data:valid} = await client.rpc("customer_service_report", {p_workspace:ws});
  const get = () => readService(new Request("https://commercial.example.test/service"), {params:Promise.resolve({slug:"commercial-operations"})});
  session.client = client;
  expect((await get()).status).toBe(200);
  for (const change of [
    {subscription:{...valid.subscription,workspace_id:other}},
    {pinned_plan:{...valid.pinned_plan,version:9999}},
    {messages:[{id:OWNER,workspace_id:other,kind:"renewal",summary:"Mismatched workspace",recorded_at:eventTime()}]},
    {billing_receipts:null}, {mandatory_protection:false}, {support_cases:[{}]},
  ]) {
    session.client = {...client, rpc:async()=>({data:{...valid,...change},error:null})};
    expect((await get()).status).toBe(503);
  }
  session.client = {...client, rpc:async()=>({data:{next_before:null,entries:[
    {case_id:OTHER,revision:1,status:"open",actor_id:OWNER,reason:"Another case",recorded_at:eventTime()},
  ]},error:null})};
  const anotherCase = await readService(new Request(`https://commercial.example.test/service?case=${OWNER}`), {
    params:Promise.resolve({slug:"commercial-operations"}),
  });
  expect(anotherCase.status).toBe(503);
});

it("B72 requires transition-specific receipts before acknowledging an owner request", async () => {
  const client = createScopedSupabaseFixture(h, OWNER, {aal2:true});
  session.admin = db;
  for (const [body, data] of [
    [{operation:"request_plan",plan:"standard",version:2}, {workspace_id:ws,requested_plan:"standard",requested_plan_version:1,owner_authorized_by:OWNER,charge_created:false}],
    [{operation:"cancel"}, {workspace_id:other,cancel_at_period_end:true,requested_plan:null}],
    [{operation:"suspend"}, {workspace_id:ws,status:"transition"}],
    [{operation:"offboard"}, {workspace_id:ws,status:"cancelled"}],
    [{operation:"offboard"}, {workspace_id:ws,status:"cancelled",replay:true,offboarding:{local_access:"revoked"}}],
  ]) {
    session.client = {...client, rpc:async()=>({data,error:null})};
    const response = await changeService(new Request("https://commercial.example.test/service",{
      method:"POST",body:JSON.stringify(body),headers:{"content-type":"application/json"},
    }),{params:Promise.resolve({slug:"commercial-operations"})});
    expect(response.status).toBe(503);
  }
});

it("B72 lets a suspended owner cancel renewal without restoring optional service", async () => {
  const slug = "b72-suspended-owner";
  const workspace = await user("create_workspace",[slug,"Synthetic suspended service"]);
  await user("request_service_plan_version",[workspace,"standard",1]);
  await service("apply_ordered_billing_event",[workspace,"b72-before-suspension","activated","standard",1,
    "b72-suspended-subscription",until(),"d".repeat(64),1,eventTime(),null]);
  session.client = createScopedSupabaseFixture(h,OWNER,{aal2:true});
  session.admin = db;
  const screen = async () => renderActualPage(await BillingPage({params:Promise.resolve({workspace:slug})}),`/w/${slug}/billing`);
  const change = (operation:string) => changeService(new Request("https://commercial.example.test/service",{
    method:"POST",body:JSON.stringify({operation}),headers:{"content-type":"application/json"},
  }),{params:Promise.resolve({slug})});
  expect((await change("suspend")).status).toBe(200);
  const suspended = await screen();
  expect(suspended).toContain("Cancel renewal");
  expect(suspended).not.toContain("Request standard v");
  expect((await change("cancel")).status).toBe(200);
  expect(await screen()).not.toContain("Cancel renewal");
  expect(await user("customer_service_report",[workspace])).toMatchObject({
    effective_status:"suspended",can_install:false,mandatory_protection:true,subscription:{cancel_at_period_end:true},
  });
});
