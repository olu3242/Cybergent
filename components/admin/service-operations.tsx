"use client";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton, Field, inputCls, Section } from "@/components/admin/kit";
import { INSTALLATION_METHODS } from "@/lib/integrations/installation";
import { CommercialConsole } from "./commercial-console";
import type { CommercialState } from "@/lib/commercial/data";

type ServiceReport = { effective_status: string; mandatory_protection: boolean; can_install: boolean; plan: { name: string };available_plans?:{plan_id:string;version:number}[]; subscription: { trial_expires_at: string; requested_plan?: string; cancel_at_period_end: boolean }; usage: Record<string, number> };
type Diagnostic = { id: string; name: string; state: string; discoveryVerified: boolean; enforcementVerified: boolean; limitations: string[]; enforcementEvidence: { reportedReceipts: number; blockedDecisions: number } };
export function ServiceOperations({ slug, canManage, sample, view="all",initialCommercialState=null }: { slug: string; canManage: boolean; sample: boolean;view?:"all"|"billing"|"support"|"settings";initialCommercialState?:CommercialState|null }) {
  const [service, setService] = useState<ServiceReport | null>(null), [connections, setConnections] = useState<Diagnostic[]>([]);
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [summary, setSummary] = useState("");
  const [supportKey,setSupportKey]=useState<string|null>(null);
  async function refresh() {
    if (sample) return;
    try {
      const res = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/installation`, { cache: "no-store" });
      if (!res.ok) { setService(null);setConnections([]);setMessage("Installation evidence unavailable. Coverage remains unverified."); return; }
      const result = await res.json(); setService(result.service); setConnections(result.connections ?? []);
    } catch { setService(null);setConnections([]);setMessage("Installation evidence service unavailable. Coverage remains unverified."); }
  }
  useEffect(() => { void refresh(); }, [slug, sample]); // eslint-disable-line react-hooks/exhaustive-deps
  async function action(body: object) {
    setBusy(true); setMessage("");
    try {
      const res = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/service`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await res.json();
      setMessage(res.ok ? "Request recorded. Mandatory security controls and retained evidence remain protected." : result.error ?? "Service request rejected.");
      if (res.ok) { setSummary("");setSupportKey(null);await refresh(); }
    } catch { setMessage("Service unavailable. Refresh before retrying a request that may have been recorded."); }
    finally { setBusy(false); }
  }
  const planVersion=(plan:string)=>Math.max(1,...(service?.available_plans??[]).filter(row=>row.plan_id===plan).map(row=>row.version));
  if(view==="billing"||view==="support")return <CommercialConsole slug={slug} sample={sample} view={view} initialState={initialCommercialState}/>;
  return <>
    <Section title="Installation catalogue" description="Use existing server-side enforcement and authenticated telemetry contracts. Credentials belong in your server secret store. Every protected execution path needs its own conformance evidence.">
      <ul className="grid gap-4 md:grid-cols-2">{INSTALLATION_METHODS.map((m) => <li key={m.id} className="rounded-xl border border-line p-4"><h3 className="font-semibold">{m.name}</h3><p className="mt-1 text-sm text-ink-muted">{m.contract}</p><p className="mt-2 text-xs text-ink-faint">{m.status}</p></li>)}</ul>
    </Section>
    <Section title="Installation diagnostics" description="Configured, connected, authenticated and telemetry verified are separate facts. Independent enforcement verification requires application mutation and bypass testing." actions={!sample ? <Button size="sm" onClick={() => void refresh()}>Refresh evidence</Button> : undefined}>
      {sample ? <p className="text-sm text-ink-muted">Sample workspace. No live connection coverage or customer subscription is asserted.</p> : !connections.length ? <p className="text-sm text-ink-muted">No connection diagnostics available.</p> : <ul className="divide-y divide-line">{connections.map((c) => <li key={c.id} className="py-4"><h3 className="font-semibold">{c.name} · {c.state.replaceAll("_", " ")}</h3><p className="text-sm text-ink-muted">Discovery {c.discoveryVerified ? "verified from recent authenticated telemetry" : "unverified"} · Enforcement {c.enforcementVerified ? "verified" : "unverified"}</p><p className="text-xs text-ink-faint">{c.enforcementEvidence.reportedReceipts} reported receipts · {c.enforcementEvidence.blockedDecisions} blocked decisions in the diagnostic window.</p><ul className="mt-2 list-disc pl-5 text-xs text-ink-faint">{c.limitations.map((l) => <li key={l}>{l}</li>)}</ul></li>)}</ul>}
    </Section>
    <Section title="Service and support" description="Plan definitions are unpriced local configurations. Paid activation requires owner authorization and a separately configured, authenticated billing adapter. No purchase is initiated here.">
      {message && <p role="status" className="mb-4 text-sm text-ink-muted">{message}</p>}
      {service && <><p className="font-medium">{service.plan.name} · {service.effective_status}</p><p className="mt-1 text-sm text-ink-muted">New installations {service.can_install ? "available within plan limits" : "unavailable"}. {service.effective_status === "cancelled" ? "Local execution authority is revoked. Downstream containment and provider revocation remain unverified." : "Mandatory protection remains active."} {service.subscription.cancel_at_period_end ? "Cancellation requested." : ""}</p><p className="mt-1 text-xs text-ink-faint">Usage this UTC calendar month: {Object.entries(service.usage).map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`).join(" · ") || "No metered events"}</p></>}
      {!sample && canManage && <div className="mt-4 flex flex-wrap gap-2">
        <ConfirmButton label="Request standard plan" title="Record a standard plan request?" confirmLabel="Record owner authorization" disabled={busy} body="Fresh MFA records your exact unpriced plan-version request for the billing adapter. It does not create a paid subscription, charge a card or activate paid services." onConfirm={() => action({ operation: "request_plan", plan: "standard",version:planVersion("standard") })} />
        <ConfirmButton label="Request managed plan" title="Record a managed plan request?" confirmLabel="Record owner authorization" disabled={busy} body="Fresh MFA is required. Managed provider access remains limited to tenants that explicitly grant membership. A plan never grants access to another tenant." onConfirm={() => action({ operation: "request_plan", plan: "managed",version:planVersion("managed") })} />
        <ConfirmButton label="Cancel renewal" title="Cancel renewal?" confirmLabel="Record cancellation" disabled={busy} body="Cancellation records a service transition. Security enforcement and retained evidence are preserved. Contact the billing provider for any existing financial commitment." onConfirm={() => action({ operation: "cancel" })} />
        <ConfirmButton label="Suspend optional service" title="Suspend optional service?" confirmLabel="Suspend optional service" disabled={busy} body="New optional service use stops. Existing mandatory security enforcement, incident response, evidence access and data export continue." onConfirm={() => action({ operation: "suspend" })} />
        <ButtonLink size="sm" href={`/api/v1/workspaces/${encodeURIComponent(slug)}/evidence`}>Export retained evidence</ButtonLink>
        <ConfirmButton danger label="Offboard workspace" title="Suspend connections and offboard?" confirmLabel="Offboard and revoke keys" disabled={busy} body="Fresh MFA is required. Local connector access, gateway keys, workload credentials, delegations and pending invitations are revoked. Evidence and unresolved operation reservations are retained. This does not prove downstream containment or provider revocation. Arrange a governed replacement and reconcile in-flight operations." onConfirm={() => action({ operation: "offboard" })} />
      </div>}
      {!sample && <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault();const key=supportKey??crypto.randomUUID();setSupportKey(key);void action({ operation: "support", category: "installation", summary,idempotencyKey:key }); }}><Field label="Support request" hint="Describe the issue without passwords, API keys or personal customer records.">{(id, d) => <textarea id={id} aria-describedby={d} required maxLength={500} className={inputCls + " py-3"} value={summary} onChange={(e) => {setSummary(e.currentTarget.value);setSupportKey(null);}} />}</Field><Button type="submit" disabled={busy}>Record support case</Button></form>}
    </Section>
    <CommercialConsole slug={slug} sample={sample} view={view} initialState={initialCommercialState}/>
  </>;
}
