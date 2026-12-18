"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputCls, Section } from "./kit";
import { SupportHistoryPage, type CommercialState, type SupportHistory } from "@/lib/commercial/data";
const when=(value:string|null|undefined)=>value?new Date(value).toISOString():"Not observed";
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
export function CommercialConsole({slug,sample,view,initialState=null}:{slug:string;sample:boolean;view:"all"|"billing"|"support"|"settings";initialState?:CommercialState|null}) {
 const endpoint=`/api/v1/workspaces/${encodeURIComponent(slug)}/service`;
 const [state,setState]=useState<CommercialState|null>(initialState),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[reason,setReason]=useState("");
 const [summary,setSummary]=useState(""),[category,setCategory]=useState("installation"),[supportKey,setSupportKey]=useState<string|null>(null);
 async function refresh(){if(sample)return;try{const response=await fetch(endpoint,{cache:"no-store"});if(!response.ok){setState(null);setMessage("Service observations unavailable; no healthy or empty state is inferred.");return;}setState(await response.json());}catch{setState(null);setMessage("Service observations unavailable.");}}
 useEffect(()=>{void refresh();},[endpoint,sample]); // eslint-disable-line react-hooks/exhaustive-deps
 async function action(body:unknown){setBusy(true);try{const response=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const result=await response.json();setMessage(response.ok?"Recorded. No charge, external message or security authority was created.":result.error??"Operation refused.");if(response.ok){if((body as {operation:string}).operation==="support"){setSummary("");setSupportKey(null);}await refresh();}}catch{setMessage("Receipt unavailable. Keep the same support request key when retrying; no success is assumed.");}finally{setBusy(false);}}
 async function publish(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=new FormData(event.currentTarget),plan=String(form.get("plan"));const current=Math.max(...(state?.available_plans??[]).filter(row=>row.plan_id===plan).map(row=>row.version));await action({operation:"publish_plan",plan,expectedVersion:current,settings:{name:form.get("name"),integration_limit:Number(form.get("limit")),trial_days:Number(form.get("days")),managed_service:form.has("managed")}});}
 if(sample)return <Section title="Service operations" description="Sample workspace. No customer subscription, invoice, support or external delivery evidence is asserted."><p className="text-sm text-ink-muted">Service operations are unavailable in the sample workspace.</p></Section>;
 return <div className="space-y-8">
 {(view!=="support")&&<Section title="Versioned unpriced configurations and billing history" description="Plan requests require a current owner and fresh MFA. Signed ordered billing assertions may fulfill that exact request; this product never initiates charges.">
  {!state?<p className="text-sm text-ink-muted">Service observations unavailable.</p>:<><p>{state.pinned_plan.name} · version {state.subscription.plan_version} · {state.effective_status}</p><p className="mt-2 text-sm text-ink-muted">{state.pinned_plan.integration_limit} installation limit · {state.pinned_plan.managed_service?"Managed reviewers eligible under explicit tenant grants":"Managed reviewer entitlement unavailable"} · last ordered billing sequence {state.subscription.billing_sequence}</p><p className="mt-2 text-sm text-ink-muted">Mandatory protection, incident response, evidence access and export remain protected through commercial transitions.</p><p className="mt-2 text-xs text-ink-faint">{state.assurance}</p>
  <div className="mt-4 grid gap-3 md:grid-cols-3">{state.available_plans.filter(plan=>plan.version===Math.max(...state.available_plans.filter(other=>other.plan_id===plan.plan_id).map(other=>other.version))).map(plan=><article key={plan.plan_id} className="rounded-xl border border-line p-4"><h3 className="font-semibold">{plan.name} · v{plan.version}</h3><p className="mt-2 text-sm">{plan.integration_limit} installations · {plan.trial_days} trial days · unpriced</p>{state.can_manage_service&&plan.plan_id!=="trial"&&<Button size="sm" className="mt-3" disabled={busy} onClick={()=>void action({operation:"request_plan",plan:plan.plan_id,version:plan.version})}>Request exact version with MFA</Button>}</article>)}</div>
  <p className="mt-4 text-sm">Metered UTC-month usage: {Object.entries(state.usage).map(([key,value])=>`${key}: ${value}`).join(" · ")||"No recorded events"}</p>
  <details className="mt-4"><summary>Authenticated invoice assertions ({state.invoices.length})</summary>{!state.invoices.length?<p className="mt-2 text-sm text-ink-muted">No invoice history available to this role.</p>:state.invoices.map(invoice=><p key={invoice.id} className="mt-2 break-words text-sm">{invoice.invoice_ref} · {invoice.status} · {invoice.amount_minor} minor units {invoice.currency} · sequence {invoice.sequence}</p>)}</details>
  <details className="mt-4"><summary>Ordered billing receipts ({state.billing_receipts.length})</summary>{state.billing_receipts.map(receipt=><p key={receipt.provider_event_id} className="mt-2 break-words text-sm">{receipt.sequence} · {receipt.event_type} · {when(receipt.occurred_at)} · {receipt.provider_event_id}</p>)}</details>
  {state.can_publish_plans&&<details className="mt-4"><summary>Publish a new unpriced configuration</summary><p className="mt-2 text-sm text-ink-muted">Platform administrator and fresh MFA required. Existing subscriptions keep their pinned version. No price or purchase is created.</p><form onSubmit={event=>void publish(event)} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Plan<select className={inputCls} name="plan">{["trial","standard","managed"].map(plan=><option key={plan}>{plan}</option>)}</select></label><label className="text-sm">Configuration name<input className={inputCls} name="name" minLength={1} maxLength={100} required/></label><label className="text-sm">Installation limit<input className={inputCls} name="limit" type="number" min={1} max={10000} required/></label><label className="text-sm">Trial days<input className={inputCls} name="days" type="number" min={1} max={90} defaultValue={14} required/></label><label className="text-sm"><input name="managed" type="checkbox"/> Eligible for explicitly granted managed reviewers</label><Button disabled={busy} type="submit">Publish configuration with MFA</Button></form></details>}
  </>}
 </Section>}
 {(view!=="billing")&&<Section title="Support routing and in-app service observations" description="Existing PostgreSQL workflow leases drive deduplicated observations and response-target checks. External email, SMS and payment actions are not configured.">
  {state&&<><p className="text-sm">Monitor {state.monitoring?.status??"unavailable"} · last observation {when(state.monitoring?.last_observation.checked_at)} · next check {when(state.monitoring?.next_check_at)}</p><form onSubmit={event=>{event.preventDefault();const key=supportKey??crypto.randomUUID();setSupportKey(key);void action({operation:"support",category,summary,idempotencyKey:key});}} className="mt-5 space-y-3"><label className="text-sm">Category<select className={inputCls} value={category} onChange={event=>{setCategory(event.target.value);setSupportKey(null);}}>{["installation","security","billing","offboarding"].map(item=><option key={item}>{item}</option>)}</select></label><Field label="Support summary" hint="Use opaque references; exclude credentials, payment details and personal customer records.">{(id,d)=><textarea id={id} aria-describedby={d} className={inputCls+" py-3"} maxLength={500} required value={summary} onChange={event=>{setSummary(event.target.value);setSupportKey(null);}}/>}</Field><Button disabled={busy} type="submit">Record support request</Button></form>
  {state.can_manage_service&&<Button className="mt-4" size="sm" disabled={busy} onClick={()=>void action({operation:"monitoring",enabled:!state.monitoring_controls?.effective,until:new Date(Date.now()+86400000).toISOString()})}>{state.monitoring_controls?.effective?"Disable in-app monitoring with MFA":"Enable in-app monitoring for 24 hours with MFA"}</Button>}
  <label className="mt-4 block text-sm">Attributed case review reason<textarea className={inputCls+" mt-2 py-3"} value={reason} onChange={event=>setReason(event.target.value)} maxLength={1000}/></label>
  <ul className="mt-4 divide-y divide-line">{state.support_cases.map(item => {
    const disabled = busy || reason.trim().length < 10;
    return <li key={item.id} className="py-3 text-sm">
      <p className="font-semibold">{item.category} · {item.status} · revision {item.revision}</p>
      <p className="mt-1">{item.summary}</p>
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
