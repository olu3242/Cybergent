"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton, Field, inputCls, Section } from "./kit";
import { SupportHistoryPage, type CommercialState, type SupportHistory } from "@/lib/commercial/data";
const when=(value:string|null|undefined)=>value?new Date(value).toISOString().slice(0,19).replace("T"," ") + " UTC":"Not observed";
function CaseHistory({ endpoint, caseId, first }: { endpoint: string; caseId: string; first: SupportHistory }) {
  const [page, setPage] = useState(first), [loading, setLoading] = useState(false), [error, setError] = useState("");
  const [older, setOlder] = useState(false);
  async function loadOlder() {
    if (page.next_before === null || loading) return;
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ case: caseId, before: String(page.next_before) });
      const response = await fetch(`${endpoint}?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const next = SupportHistoryPage.parse(await response.json());
      setPage(next); setOlder(true);
    } catch { setError("Earlier history is unavailable. Retry to load this page."); }
    finally { setLoading(false); }
  }
  return <details className="mt-2">
    <summary>Case history</summary>
    {page.entries.length ? <ol>{page.entries.map(entry => <li key={entry.revision} className="mt-2">
      Revision {entry.revision} · {entry.status} · {when(entry.recorded_at)}
      {entry.actor_id && <span className="break-all"> · User {entry.actor_id}</span>}<p>{entry.reason}</p>
    </li>)}</ol> : <p className="mt-2">No case reviews recorded.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="mt-2 flex flex-wrap gap-2">
      {older && <Button size="sm" disabled={loading} onClick={() => { setPage(first); setOlder(false); setError(""); }}>Latest history</Button>}
      {page.next_before !== null && <Button size="sm" disabled={loading} onClick={() => void loadOlder()}>{loading ? "Loading history…" : "Older history"}</Button>}
    </div>
  </details>;
}
function PlanLifecycle({ state, owner, slug, busy, action }: {
  state: CommercialState;
  owner: boolean;
  slug: string;
  busy: boolean;
  action: (body: object) => Promise<void>;
}) {
  const { subscription, effective_status: status, pinned_plan: pinned } = state;
  const offboarded = status === "cancelled";
  const canRequest = owner && !offboarded && status !== "suspended";
  const canCancel = owner && !offboarded && (!subscription.cancel_at_period_end || subscription.requested_plan !== null);
  const isTrial = subscription.plan_id === "trial";
  const currentPlans = state.available_plans.filter(plan => !state.available_plans.some(other =>
    other.plan_id === plan.plan_id && other.version > plan.version));
  return <>
    <p className="font-medium">{pinned.name} · version {subscription.plan_version} · {offboarded ? "Offboarded" : status}</p>
    <div className="mt-2 space-y-1 text-sm text-ink-muted">
      <p>{isTrial ? "Trial ends" : "Recorded period end"} {when(isTrial ? subscription.trial_expires_at : subscription.current_period_end)}</p>
      <p>New installations {state.can_install ? "available within plan limits" : "unavailable"} · {pinned.integration_limit} installation limit · {pinned.managed_service ? "Managed reviewer access requires an explicit tenant grant" : "No managed reviewer entitlement"}</p>
      <p>Last ordered billing sequence {subscription.billing_sequence}</p>
      {subscription.requested_plan && <p>Requested {subscription.requested_plan} {subscription.requested_plan_version ? `v${subscription.requested_plan_version}` : "(unversioned)"} on {when(subscription.owner_authorized_at)}. Activation requires a matching provider event and owner authorization within 24 hours.</p>}
      {subscription.cancel_at_period_end && !offboarded && <p>Local renewal stopped. Confirm financial cancellation separately with the provider.</p>}
      {status === "transition" && <p>Review the service dates and billing receipts. Restoring optional service requires a current provider event.</p>}
      {status === "suspended" && <p>Optional service is suspended. Recovery requires separate review.</p>}
      {offboarded
        ? <p>Local execution authority is revoked. Downstream containment and provider revocation remain unverified. Reconcile outstanding operations.</p>
        : <p>Mandatory protection, incident response, evidence access and export remain available through commercial transitions.</p>}
      <p className="text-xs text-ink-faint">{state.assurance}</p>
    </div>
    <div className="mt-4 grid gap-3 md:grid-cols-3">
      {currentPlans.map(plan => <article key={plan.plan_id} className="min-w-0 break-words rounded-xl border border-line p-4">
        <h3 className="font-semibold">{plan.name} · v{plan.version}</h3>
        <p className="mt-2 text-sm">{plan.integration_limit} installations{plan.plan_id === "trial" && ` · ${plan.trial_days} trial days`} · unpriced</p>
        {canRequest && plan.plan_id !== "trial" && <div className="mt-3">
          <ConfirmButton label={`Request ${plan.plan_id} v${plan.version}`} title={`Request ${plan.name} v${plan.version}?`}
            confirmLabel="Record request with MFA" disabled={busy}
            body="Fresh MFA records this exact unpriced plan version for 24 hours. A matching signed event is required for activation. No purchase or charge is initiated."
            onConfirm={() => action({ operation: "request_plan", plan: plan.plan_id, version: plan.version })} />
        </div>}
      </article>)}
    </div>
    {owner && <div className="mt-4 flex flex-wrap gap-2">
      {canCancel && <ConfirmButton label="Cancel renewal" title="Cancel renewal?" confirmLabel="Record cancellation" disabled={busy} body="This stops local renewal and clears pending plan requests. Security enforcement and retained evidence are preserved. Contact the billing provider for any existing financial commitment." onConfirm={() => action({ operation: "cancel" })} />}
      {canRequest && <ConfirmButton label="Suspend optional service" title="Suspend optional service?" confirmLabel="Suspend optional service" disabled={busy} body="New optional service use stops. Existing mandatory security enforcement, incident response, evidence access and data export continue." onConfirm={() => action({ operation: "suspend" })} />}
      <ButtonLink size="sm" href={`/api/v1/workspaces/${encodeURIComponent(slug)}/evidence`}>Export retained evidence</ButtonLink>
      {!offboarded && <ConfirmButton danger label="Offboard workspace" title="Suspend connections and offboard?" confirmLabel="Offboard and revoke keys" disabled={busy} body="Fresh MFA is required. Local connector access, gateway keys, workload credentials, delegations and pending invitations are revoked. Evidence and unresolved operation reservations are retained. This does not prove downstream containment or provider revocation. Arrange a governed replacement and reconcile in-flight operations." onConfirm={() => action({ operation: "offboard" })} />}
    </div>}
  </>;
}
export function CommercialConsole({slug,sample,view,initialState=null,canManage,onOffboard}:{
  slug:string;sample:boolean;view:"all"|"billing"|"support"|"settings";initialState?:CommercialState|null;
  canManage:boolean;onOffboard?:()=>Promise<void>;
}) {
 const endpoint=`/api/v1/workspaces/${encodeURIComponent(slug)}/service`;
 const [state,setState]=useState<CommercialState|null>(initialState),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[reason,setReason]=useState("");
 const [summary,setSummary]=useState(""),[category,setCategory]=useState("installation"),[supportKey,setSupportKey]=useState<string|null>(null);
 const owner = canManage && state?.can_manage_service === true;
 const latestRead = useRef(0);
 async function refresh(){
   if(sample)return;
   const id = ++latestRead.current;
   try {
     const response = await fetch(endpoint,{cache:"no-store"});
     if(!response.ok) throw new Error();
     const data = await response.json();
     if(id === latestRead.current) setState(data);
   } catch {
     if(id === latestRead.current) {
       setState(null);
       setMessage("Service observations unavailable. Refresh the report before retrying.");
     }
   }
 }
 useEffect(()=>{void refresh();},[endpoint,sample]); // eslint-disable-line react-hooks/exhaustive-deps
 async function action(body:object){
   setBusy(true);
   setMessage("");
   const {operation} = body as {operation:string};
   try {
     const response=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
     const result=await response.json();
     if(!response.ok) {
       setMessage(result.error??"Operation refused.");
       if([401,403,409,503].includes(response.status)) await refresh();
       return;
     }
     setMessage(operation==="offboard" ? "Local offboarding recorded. Evidence is retained and external status remains unverified."
       : "Recorded. No charge, external message or security authority was created.");
     if(operation==="support"){setSummary("");setSupportKey(null);}
     if(operation==="offboard") await onOffboard?.();
     await refresh();
   } catch {
     setMessage("Receipt unavailable. Check the report before retrying. A support retry keeps the same request key.");
     await refresh();
   } finally {setBusy(false);}
 }
 async function publish(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=new FormData(event.currentTarget),plan=String(form.get("plan"));const current=Math.max(...(state?.available_plans??[]).filter(row=>row.plan_id===plan).map(row=>row.version));await action({operation:"publish_plan",plan,expectedVersion:current,settings:{name:form.get("name"),integration_limit:Number(form.get("limit")),trial_days:Number(form.get("days")),managed_service:form.has("managed")}});}
 if(sample)return <Section title="Service operations" description="Sample workspace. No customer subscription, invoice, support or external delivery evidence is asserted."><p className="text-sm text-ink-muted">Service operations are unavailable in the sample workspace.</p></Section>;
 return <div className="space-y-8">
 <Button size="sm" disabled={busy} onClick={()=>{setMessage("");void refresh();}}>Refresh service report</Button>
 {(view!=="support")&&<Section title="Versioned unpriced configurations and billing history" description="Plan requests require a current owner and fresh MFA. Signed provider events may fulfill that exact request. This product never initiates charges.">
  {!state?<p className="text-sm text-ink-muted">Service observations unavailable.</p>:<>
  <PlanLifecycle state={state} slug={slug} busy={busy} owner={owner} action={action}/>
  <p className="mt-4 text-sm">Usage this UTC month · {Object.entries(state.usage).map(([key,value])=>`${key.replaceAll("_"," ")} ${value}`).join(" · ")||"No recorded events"}</p>
  <p className="mt-2 text-xs text-ink-muted">Invoice and billing history show up to 50 recent entries each for eligible roles.</p>
  <details className="mt-4"><summary>Authenticated invoice assertions ({state.invoices.length})</summary>{!state.invoices.length?<p className="mt-2 text-sm text-ink-muted">No invoice history available to this role.</p>:state.invoices.map(invoice=><p key={invoice.id} className="mt-2 break-words text-sm">{invoice.invoice_ref} · {invoice.status} · {invoice.amount_minor} minor units {invoice.currency} · sequence {invoice.sequence}</p>)}</details>
  <details className="mt-4"><summary>Ordered billing receipts ({state.billing_receipts.length})</summary>{state.billing_receipts.map(receipt=><p key={receipt.provider_event_id} className="mt-2 break-words text-sm">{receipt.sequence} · {receipt.event_type} · {when(receipt.occurred_at)} · {receipt.provider_event_id}</p>)}</details>
  {state.can_publish_plans&&<details className="mt-4"><summary>Publish a new unpriced configuration</summary><p className="mt-2 text-sm text-ink-muted">Platform administrator and fresh MFA required. Existing subscriptions keep their pinned version. No price or purchase is created.</p><form onSubmit={event=>void publish(event)} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Plan<select className={inputCls} name="plan">{["trial","standard","managed"].map(plan=><option key={plan}>{plan}</option>)}</select></label><label className="text-sm">Configuration name<input className={inputCls} name="name" minLength={1} maxLength={100} required/></label><label className="text-sm">Installation limit<input className={inputCls} name="limit" type="number" min={1} max={10000} required/></label><label className="text-sm">Trial days<input className={inputCls} name="days" type="number" min={1} max={90} defaultValue={14} required/></label><label className="text-sm"><input name="managed" type="checkbox"/> Eligible for explicitly granted managed reviewers</label><Button disabled={busy} type="submit">Publish configuration with MFA</Button></form></details>}
  </>}
 </Section>}
 {(view!=="billing")&&<Section title="Support routing and in-app service observations" description="Monitoring checks response deadlines and posts reminders in this workspace. The report shows up to 50 recent cases and 50 observations. External delivery remains unverified.">
  {!state && <p className="text-sm text-ink-muted">Support observations unavailable.</p>}
  {state&&<>
  <p className="text-sm">Monitoring {state.monitoring_controls?.effective ? `authorized until ${when(state.monitoring_controls.enabled_until)}` : "inactive"} · workflow {state.monitoring?.status??"not observed"} · last observation {when(state.monitoring?.last_observation?.checked_at)}
    {state.monitoring_controls?.effective && <> · next check {when(state.monitoring?.next_check_at)}</>}</p>
  <form onSubmit={event=>{event.preventDefault();const key=supportKey??crypto.randomUUID();setSupportKey(key);void action({operation:"support",category,summary,idempotencyKey:key});}} className="mt-5 space-y-3"><label className="text-sm">Category<select className={inputCls} value={category} onChange={event=>{setCategory(event.target.value);setSupportKey(null);}}>{["installation","security","billing","offboarding"].map(item=><option key={item}>{item}</option>)}</select></label><Field label="Support summary" hint="Use opaque references; exclude credentials, payment details and personal customer records.">{(id,d)=><textarea id={id} aria-describedby={d} className={inputCls+" py-3"} maxLength={500} required value={summary} onChange={event=>{setSummary(event.target.value);setSupportKey(null);}}/>}</Field><Button disabled={busy} type="submit">Record support request</Button></form>
  {owner&&state.effective_status!=="cancelled"&&<Button className="mt-4" size="sm" disabled={busy} onClick={()=>void action({operation:"monitoring",enabled:!state.monitoring_controls?.effective,until:new Date(Date.now()+86400000).toISOString()})}>{state.monitoring_controls?.effective?"Disable in-app monitoring with MFA":"Enable in-app monitoring for 24 hours with MFA"}</Button>}
  <label className="mt-4 block text-sm">Attributed case review reason<textarea className={inputCls+" mt-2 py-3"} value={reason} onChange={event=>setReason(event.target.value)} maxLength={1000}/></label>
  <ul className="mt-4 divide-y divide-line">{state.support_cases.map(item => {
    const disabled = busy || reason.trim().length < 10;
    return <li key={item.id} className="py-3 text-sm">
      <p className="font-semibold">{item.category} · {item.status} · revision {item.revision}</p>
      <p className="mt-1 break-words">{item.summary}</p>
      <p className="mt-1 break-words text-ink-muted">Routed role {item.assigned_role} · {item.assignee_id ? `Assigned to ${item.assignee_id}` : "Awaiting assignment"} · response target {when(item.response_due_at)} · first response {when(item.first_response_at)}</p>
      {item.escalated_at && <p>Escalated to workspace owners {when(item.escalated_at)}</p>}
      {item.can_review && item.status !== "resolved" && <div className="mt-2 flex flex-wrap gap-2">
        {item.claim_available && <Button size="sm" disabled={disabled} onClick={() => void action({operation:"route_support",caseId:item.id,revision:item.revision,action:"claim",reason})}>Assign to me</Button>}
        {!item.escalated_at && item.assigned_role !== "owner" && <Button size="sm" disabled={disabled} onClick={() => void action({operation:"route_support",caseId:item.id,revision:item.revision,action:"escalate",reason})}>Escalate to owner</Button>}
        {(["in_review","resolved"] as const).map(status => <Button key={status} size="sm" disabled={disabled} onClick={() => void action({operation:"review_support",caseId:item.id,revision:item.revision,status,reason})}>{status === "resolved" ? "Resolve case" : "Acknowledge review"}</Button>)}
      </div>}
      <CaseHistory key={`${item.id}-${item.revision}`} endpoint={endpoint} caseId={item.id} first={item.history_page} />
    </li>;
  })}</ul>
  <details className="mt-4"><summary>In-app observations ({state.messages.length})</summary>{state.messages.map(item=><article key={item.id} className="mt-3 rounded-xl border border-line p-3 text-sm"><p>{item.kind} · {when(item.recorded_at)}</p><p className="mt-1 text-ink-muted">{item.summary}</p></article>)}</details>
  </>}
 </Section>}
 <p role="status" aria-live="polite" className="text-sm text-ink-muted">{message}</p>
 </div>;
}
