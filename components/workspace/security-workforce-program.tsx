"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { WorkforceData } from "@/lib/workforce/data";
const field = "mt-1 w-full rounded-lg border border-line bg-void p-2 text-sm text-ink";
const button = "rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-50";
const at = (value: string | null) => value ? new Date(value).toISOString() : "Not observed";

export function SecurityWorkforce({ slug, canManage, initialData = null }: { slug: string; canManage: boolean; initialData?: WorkforceData | null }) {
  const [data, setData] = useState(initialData), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const [reason, setReason] = useState(""), [usage, setUsage] = useState("");
  const taskRequests=useRef(new Map<string,string>());
  const endpoint = `/api/v1/workspaces/${encodeURIComponent(slug)}/specialists`;
  async function load() {
    try {
      const response = await fetch(endpoint);
      if (response.ok) setData(await response.json());
      else { setData(null); setMessage("Workforce observations unavailable. No healthy or empty state is inferred."); }
    } catch { setData(null); setMessage("Workforce observations unavailable. Core admission remains independent."); }
  }
  useEffect(() => { void load(); }, [endpoint]); // eslint-disable-line react-hooks/exhaustive-deps
  async function run(body: unknown) {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const output = await response.json();
      if(response.ok&&body&&typeof body==="object"&&"idempotencyKey" in body)for(const [key,value] of taskRequests.current)if(value===body.idempotencyKey)taskRequests.current.delete(key);
      setMessage(response.ok ? "Recorded. Queued tasks use the existing scheduler; review grants no business authority." : output.error ?? "Operation refused.");
      await load();
    } catch { setMessage("Workforce operation was not confirmed. No success is assumed."); }
    finally { setBusy(false); }
  }
  const view = data?.workforce, manage = canManage && data?.permissions.manage === true, review = data?.permissions.review === true;
  async function requestTask(responsibility:string,evidenceIds:number[],parentTask?:string){const binding=JSON.stringify({responsibility,evidenceIds,parentTask});const key=taskRequests.current.get(binding)??crypto.randomUUID();taskRequests.current.set(binding,key);await run({operation:"task",responsibility,evidenceIds,parentTask,idempotencyKey:key});}
  async function configure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    await run({ operation: "controls", until: new Date(Date.now() + Number(form.get("hours")) * 3_600_000).toISOString(), settings: {
      automatic_handoffs: form.has("handoffs"), quarantine_invalid: form.has("quarantine"), provider_enabled: form.has("provider"),
      provider_id: form.get("providerId"), model_id: form.get("modelId"), max_tokens_per_call: Number(form.get("tokens")),
      max_cost_micros_per_call: Number(form.get("cost")), daily_token_budget: Number(form.get("dailyTokens")),
      daily_cost_budget_micros: Number(form.get("dailyCost")), timeout_ms: Number(form.get("timeout")),
    } });
  }
  async function reconcile(callId: string) {
    try { const parsed: unknown = JSON.parse(usage); await run({ operation: "reconcile_provider", callId, usage: parsed, reason }); }
    catch { setMessage("Supply the actual bounded usage receipt as JSON before reconciliation."); }
  }
  return <section className="mt-8" aria-labelledby="security-workforce-title">
    <h2 id="security-workforce-title" className="text-lg font-semibold">Governed security specialists</h2>
    <p className="mt-2 text-sm text-ink-muted">{data?.limitation ?? "Deterministic fallback. No live AI analysis or provider billing is configured or verified."}</p>
    {view && <div className="glass mt-4 p-5 text-sm">
      <p>{data?.specialists.length} persistent identities · {view.responsibilities.length} logical responsibilities · execution authority: none</p>
      <p className="mt-2 text-ink-muted">Controls {view.controls ? view.controls.effective ? `current until ${at(view.controls.enabled_until)}` : "expired or authorizer unavailable" : "not configured"}. Automatic handoffs {view.controls?.automatic_handoffs && view.controls.effective ? "enabled under current policy" : "disabled or unavailable"}.</p>
      <p className="mt-2">Handoffs: {view.handoffs.queued} queued · {view.handoffs.pending} awaiting capacity · {view.handoffs.blocked} blocked</p>
      <p className="mt-2">Provider calls {view.provider_budget.calls} · unresolved {view.provider_budget.unresolved} · held tokens {view.provider_budget.held_tokens} · held micro-cost units {view.provider_budget.held_cost_micros}</p>
      <p className="mt-2 text-ink-muted">Usage/cost remain provider or operator reports. {view.provider_circuit?.open_until ? `Circuit open until ${at(view.provider_circuit.open_until)}.` : "No open provider circuit observed."} Configuring a budget does not select a live adapter.</p>
    </div>}
    <div className="mt-4 grid gap-4 md:grid-cols-3">{data?.specialists.map(s => {
      const health = view?.health.find(item => item.specialist_id === s.id);
      return <article key={s.id} className="glass min-w-0 p-5"><h3 className="font-semibold">{s.code} · {s.status}{health?.quarantined ? " · quarantined" : ""}</h3>
        <p className="mt-2 text-sm text-ink-muted">{s.responsibilities}</p><p className="mt-2 break-words text-sm">Approved tools: {s.allowed_tools.join(", ")}</p>
        <ul className="mt-3 space-y-3">{view?.responsibilities.filter(item => item.specialist_id === s.id).map(duty => <li key={duty.code} className="border-t border-line pt-3 text-sm"><p className="font-semibold">{duty.code}</p><p className="mt-1 text-ink-muted">{duty.purpose}</p>
          <button disabled={busy || !review || s.status !== "active" || !data.availableEvidence.length} className={`${button} mt-2`} onClick={() => void requestTask(duty.code,data.availableEvidence.map(e=>e.id))}>Request {duty.code} review</button>
        </li>)}</ul>
        {manage && s.status !== "retired" && !health?.quarantined && <button disabled={busy} className={`${button} mt-3`} onClick={() => void run({ operation: "lifecycle", specialistId: s.id, status: s.status === "active" ? "paused" : "active" })}>{s.status === "active" ? "Pause" : "Resume"}</button>}
        {manage && health?.quarantined && <button disabled={busy || reason.trim().length < 10} className={`${button} mt-3`} onClick={() => void run({ operation: "resume", specialistId: s.id, healthRevision: health.revision, reason })}>Reinstate after fresh MFA and review</button>}
      </article>;
    })}</div>
    {(review || manage) && <label className="mt-5 block text-sm">Attributed review, feedback or recovery reason<textarea className={field} value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} /></label>}
    {manage && <details className="glass mt-5 p-5"><summary className="cursor-pointer font-semibold">Expiring workforce controls and provider budgets</summary>
      <p className="mt-3 text-sm text-ink-muted">Fresh MFA required. Limits and read-only collaboration do not activate a model, account, API key or paid service. Automatic handoffs also require the current security-advisory policy.</p>
      <form onSubmit={event => void configure(event)} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Provider label<input name="providerId" className={field} defaultValue={view?.controls?.provider_id ?? "unconfigured"} required pattern="[A-Za-z0-9_.:-]+" maxLength={100} /></label>
        <label className="text-sm">Model label<input name="modelId" className={field} defaultValue={view?.controls?.model_id ?? "unconfigured"} required pattern="[A-Za-z0-9_.:-]+" maxLength={100} /></label>
        <NumberField name="tokens" label="Maximum total tokens per call" value={view?.controls?.max_tokens_per_call ?? 4096} min={1024} max={32768} />
        <NumberField name="dailyTokens" label="Daily token budget" value={view?.controls?.daily_token_budget ?? 100000} min={1024} max={10000000} />
        <NumberField name="cost" label="Maximum micro-cost units per call" value={view?.controls?.max_cost_micros_per_call ?? 0} min={0} max={100000000} />
        <NumberField name="dailyCost" label="Daily micro-cost budget" value={view?.controls?.daily_cost_budget_micros ?? 0} min={0} max={1000000000} />
        <NumberField name="timeout" label="Provider timeout milliseconds" value={view?.controls?.timeout_ms ?? 10000} min={100} max={10000} />
        <NumberField name="hours" label="Authorization expires in hours" value={1} min={1} max={720} />
        <label className="text-sm"><input type="checkbox" name="handoffs" defaultChecked={view?.controls?.automatic_handoffs} /> Allow bounded policy-to-assurance handoffs</label>
        <label className="text-sm"><input type="checkbox" name="quarantine" defaultChecked={view?.controls?.quarantine_invalid} /> Pause specialists after three invalid outputs</label>
        <label className="text-sm"><input type="checkbox" name="provider" defaultChecked={view?.controls?.provider_enabled} /> Permit a separately reviewed server adapter within these limits</label>
        <button disabled={busy} className={button}>Record expiring controls</button>
      </form>
    </details>}
    {!!view?.tasks.length && <details className="mt-5"><summary>Persistent tasks and handoffs ({view.tasks.length})</summary><div className="mt-3 space-y-3">{view.tasks.map(task => <article key={task.id} className="rounded-lg border border-line p-4 text-sm">
      <p>{task.responsibility} · {task.state} · {task.origin.replaceAll("_", " ")}</p><p className="mt-1 break-words text-ink-muted">Task {task.id} · run {task.run_id} · parent {task.parent_task_id ?? "none"} · depth {task.depth}</p><p className="mt-1">Started {at(task.created_at)} · finished {at(task.finished_at)}</p>
      {review && task.state === "completed" && task.depth < 3 && <button disabled={busy} className={`${button} mt-2`} onClick={() => void requestTask("ASSURANCE",task.evidence_ids,task.id)}>Request bounded assurance handoff</button>}
      {(manage || task.requested_by === data?.viewerId) && ["queued", "running", "blocked_dependency"].includes(task.state) && <button disabled={busy || reason.trim().length < 10} className={`${button} ml-2 mt-2`} onClick={() => void run({ operation: "cancel", taskId: task.id, reason })}>Cancel task; retain uncertain provider budget</button>}
    </article>)}</div></details>}
    {!!view?.proposals.length && <section className="mt-5" aria-labelledby="workforce-proposals"><h3 id="workforce-proposals" className="font-semibold">Policy recommendations awaiting governed review</h3><p className="mt-2 text-sm text-ink-muted">Review changes no policy. Use the existing Policies workflow for independently authorized drafting and publication.</p>
      {view.proposals.map(proposal => <article key={proposal.id} className="mt-3 rounded-lg border border-line p-4 text-sm"><p>Review-only proposal · {proposal.status} · source policy {proposal.source_policy_version ?? "not present"}</p><ul className="mt-2 list-disc pl-5">{proposal.proposal.recommendations.map((item, index) => <li key={index}>{item.recommendation}</li>)}</ul>
        {manage && proposal.status === "proposed" && <div className="mt-3 flex flex-wrap gap-2">{(["reviewed", "rejected"] as const).map(decision => <button key={decision} className={button} disabled={busy || reason.trim().length < 10} onClick={() => void run({ operation: "proposal", proposalId: proposal.id, digest: proposal.proposal_digest, decision, reason })}>{decision === "reviewed" ? "Mark reviewed with fresh MFA" : "Reject with fresh MFA"}</button>)}</div>}
      </article>)}</section>}
    {!!data?.analyses.length && <details className="mt-5"><summary>Advisory execution history ({data.analyses.length})</summary>{data.analyses.map(analysis => <article key={analysis.id} className="mt-3 rounded-lg border border-line p-4 text-sm"><p>{at(analysis.recorded_at)} · {analysis.mode.replaceAll("_", " ")}</p><p className="mt-2">{analysis.output.analysis.summary}</p><ul className="mt-2 list-disc pl-5">{analysis.output.analysis.findings.map((finding, index) => <li key={index}>{finding.observation} · evidence {finding.evidenceIds.join(", ")}</li>)}</ul>
      {review && <div className="mt-3 flex flex-wrap gap-2">{(["supported", "needs_review", "unsupported"] as const).map(assessment => <button key={assessment} className={button} disabled={busy || !reason.trim() || !view?.analysis_digests.some(item => item.id === analysis.id)} onClick={() => void run({ operation: "feedback", analysisId: analysis.id, digest: view?.analysis_digests.find(item => item.id === analysis.id)?.digest, assessment, comment: reason })}>Record {assessment.replaceAll("_", " ")} feedback</button>)}</div>}
    </article>)}</details>}
    {!!view?.feedback.length && <details className="mt-5"><summary>Versioned reviewer feedback ({view.feedback.length})</summary>{view.feedback.map(item => <p key={item.id} className="mt-2 text-sm">Version {item.version} · {item.assessment.replaceAll("_", " ")} · {item.comment}</p>)}</details>}
    {manage && !!view?.provider_calls.some(call => ["reserved", "uncertain"].includes(call.status)) && <details className="mt-5"><summary>Reconcile unresolved provider calls</summary><p className="mt-2 text-sm text-ink-muted">Unknown work is never refunded/retried automatically. Provide actual usage and an attributable reason; fresh-MFA reconciliation remains operator-reported.</p><label className="mt-3 block text-sm">Actual usage JSON: input_tokens, output_tokens, cost_micros, request_id<textarea className={field} value={usage} onChange={event => setUsage(event.target.value)} /></label>
      {view.provider_calls.filter(call => ["reserved", "uncertain"].includes(call.status)).map(call => <p key={call.id} className="mt-3 break-words text-sm">{call.provider_id}/{call.model_id} · {call.status} · {call.id} <button className={button} disabled={busy || reason.trim().length < 10 || !usage.trim()} onClick={() => void reconcile(call.id)}>Record reconciled usage</button></p>)}
    </details>}
    <p role="status" aria-live="polite" className="mt-3 text-sm">{message}</p>
  </section>;
}
function NumberField({ name, label, value, min, max }: { name: string; label: string; value: number; min: number; max: number }) {
  return <label className="text-sm">{label}<input type="number" name={name} className={field} defaultValue={value} min={min} max={max} step={1} required /></label>;
}
