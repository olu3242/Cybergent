"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, ConfirmButton, Field, inputCls, Section } from "@/components/admin/kit";

type Kind = "sbom" | "vulnerabilities" | "provider_risk";
type Source = { id: string; name: string; reference: string; allowed_kinds: Kind[]; status: string; revision: number };
type View = {
  sources: Source[];
  inventories: { id: string; format: string; source_id: string; components: { ref: string; name: string; version: string | null; purl: string | null }[]; observed_at: string; expires_at: string; limitations: string[] }[];
  vulnerabilities: { id: string; advisory_id: string; title: string; severity: string; reference: string; observed_at: string; expires_at: string; withdrawn: boolean }[];
  providerObservations: { id: string; source_id: string; provider: string; provider_ref: string | null; summary: string; severity: string; observed_at: string; expires_at: string }[];
  limitations: string[];
};
const labels: Record<Kind, string> = { sbom: "SBOM inventory", vulnerabilities: "Vulnerability evidence", provider_risk: "Provider risk observation" };
export function SupplyChain({ slug, stableId, canManage }: { slug: string; stableId: string; canManage: boolean }) {
  const [view, setView] = useState<View | null>(null), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<Kind>("sbom"), [sourceId, setSourceId] = useState(""), [text, setText] = useState("");
  const [observedAt, setObservedAt] = useState(new Date().toISOString()), [expiresAt, setExpiresAt] = useState(new Date(Date.now() + 86400000).toISOString());
  const [sourceName, setSourceName] = useState(""), [sourceRef, setSourceRef] = useState(""), [sourceKinds, setSourceKinds] = useState<Kind[]>(["sbom"]);
  const base = `/api/v1/workspaces/${encodeURIComponent(slug)}/supply-chain`;
  async function load() {
    try { const response = await fetch(`${base}?agent=${encodeURIComponent(stableId)}`, { cache: "no-store" }); const result = await response.json(); if (!response.ok) { setMessage(result.error ?? "Evidence unavailable"); return; } setView(result); }
    catch { setMessage("Supply-chain evidence service unavailable. Coverage remains unverified."); }
  }
  useEffect(() => { void load(); }, [slug, stableId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function submit(payload: object) {
    setBusy(true); setMessage("");
    try { const response = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }); const result = await response.json(); setMessage(response.ok ? "Evidence recorded as source reported. Security reassessment is queued; existing findings still require independent remediation review." : result.error ?? "Evidence rejected"); if (response.ok) { setText(""); await load(); } }
    catch { setMessage("Evidence service unavailable. Refresh the history before retrying."); }
    finally { setBusy(false); }
  }
  async function importEvidence() {
    let payload: unknown;
    try { payload = JSON.parse(text); } catch { setMessage("Enter a valid JSON document"); return; }
    const common = { operation: kind, sourceId, eventId: crypto.randomUUID(), observedAt, expiresAt };
    if (kind === "sbom") await submit({ ...common, agent: stableId, document: payload });
    else if (kind === "vulnerabilities") await submit({ ...common, advisories: payload });
    else if (payload && typeof payload === "object" && !Array.isArray(payload)) await submit({ ...payload, ...common, agent: stableId });
    else setMessage("Provider evidence requires a JSON object");
  }
  return <Section title="Dependencies and source intelligence" description="Import bounded SPDX or CycloneDX inventories and authenticated source evidence. Identity, authorization and posture remain independent. Source assertions do not establish provider reputation or certification." actions={<Button size="sm" onClick={() => void load()}>Refresh evidence</Button>}>
    {message && <p role="status" className="mb-4 text-sm text-ink-muted">{message}</p>}
    {!view ? <p className="text-sm text-ink-muted">Evidence unavailable or loading; no supply-chain coverage is asserted.</p> : <>
      <div className="grid gap-4 md:grid-cols-2"><div><h3 className="font-semibold">Inventory history</h3>{!view.inventories.length ? <p className="mt-2 text-sm text-ink-muted">No dependency inventory submitted. Supply-chain visibility is limited.</p> : <ul className="mt-2 divide-y divide-line">{view.inventories.map((i) => <li key={i.id} className="py-3"><p className="font-medium">{i.format} · {i.components.length} components · {new Date(i.expires_at) <= new Date() ? "expired" : "source reported"}</p><p className="text-xs text-ink-faint">Observed {i.observed_at} · expires {i.expires_at}</p><details className="mt-2 text-sm"><summary className="cursor-pointer">Inspect inventory and limitations</summary><ul className="mt-2 list-disc pl-5 text-ink-muted">{i.components.map((c) => <li key={c.ref}>{c.name} · {c.version ?? "version missing"} · {c.purl ?? "PURL missing"}</li>)}</ul>{i.limitations.map((l) => <p key={l} className="mt-2 text-xs text-ink-faint">{l}</p>)}</details></li>)}</ul>}</div>
      <div><h3 className="font-semibold">Workspace advisory evidence</h3><p className="mt-1 text-xs text-ink-faint">Matches for this agent appear in its assessment and findings. An advisory in this list does not imply this agent is affected.</p><ul className="mt-2 divide-y divide-line">{view.vulnerabilities.map((v) => <li key={v.id} className="py-3"><a className="text-sm underline" href={v.reference} target="_blank" rel="noreferrer">{v.advisory_id}</a><p className="text-sm text-ink-muted">{v.title} · {v.severity} · {v.withdrawn ? "withdrawn" : new Date(v.expires_at) <= new Date() ? "expired" : "source reported"}</p></li>)}</ul><h3 className="mt-5 font-semibold">Provider observations</h3><ul className="mt-2 divide-y divide-line">{view.providerObservations.map((p) => <li key={p.id} className="py-3"><p className="text-sm">{p.provider} · {p.severity} · {new Date(p.expires_at) <= new Date() ? "expired" : "source reported"}</p><p className="text-sm text-ink-muted">{p.summary}</p></li>)}</ul></div></div>
      <ul className="mt-4 list-disc pl-5 text-xs text-ink-faint">{view.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
      <h3 className="mt-5 font-semibold">Authorized intelligence sources</h3><ul className="mt-2 divide-y divide-line">{view.sources.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="text-sm">{s.name} · {s.status} · revision {s.revision} · {s.allowed_kinds.map((k) => labels[k]).join(", ")}</span>{canManage && s.status === "active" && <ConfirmButton danger label="Revoke source" title={`Revoke ${s.name}?`} confirmLabel="Revoke source" disabled={busy} body="New evidence from this source is refused. Existing source records remain in history, posture is invalidated and missing evidence cannot establish safety." onConfirm={() => submit({ operation: "source", id: s.id, name: s.name, reference: s.reference, kinds: s.allowed_kinds, status: "revoked" })} />}</li>)}</ul>
    </>}
    {canManage && <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-2"><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit({ operation: "source", name: sourceName, reference: sourceRef, kinds: sourceKinds, status: "active" }); }}><h3 className="font-semibold">Register an evidence source</h3><Field label="Source name">{(id) => <input id={id} className={inputCls} required maxLength={200} value={sourceName} onChange={(e) => setSourceName(e.currentTarget.value)} />}</Field><Field label="HTTPS source reference" hint="Reference only; the platform does not fetch arbitrary URLs.">{(id, d) => <input id={id} aria-describedby={d} type="url" className={inputCls} required value={sourceRef} onChange={(e) => setSourceRef(e.currentTarget.value)} />}</Field><fieldset className="space-y-2"><legend className="mb-2 text-sm font-semibold">Permitted evidence</legend>{(["sbom", "vulnerabilities", "provider_risk"] as Kind[]).map((k) => <Check key={k} label={labels[k]} checked={sourceKinds.includes(k)} onChange={(enabled) => setSourceKinds(enabled ? [...sourceKinds, k] : sourceKinds.filter((x) => x !== k))} />)}</fieldset><Button disabled={busy || !sourceKinds.length} type="submit">Register source</Button></form>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void importEvidence(); }}><h3 className="font-semibold">Submit source evidence</h3><Field label="Evidence type">{(id) => <select id={id} className={inputCls} value={kind} onChange={(e) => setKind(e.currentTarget.value as Kind)}>{Object.entries(labels).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>}</Field><Field label="Authorized source">{(id) => <select id={id} required className={inputCls} value={sourceId} onChange={(e) => setSourceId(e.currentTarget.value)}><option value="">Choose a source</option>{view?.sources.filter((s) => s.status === "active" && s.allowed_kinds.includes(kind)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Field><Field label="Source observation time (ISO 8601)">{(id) => <input id={id} className={inputCls} required value={observedAt} onChange={(e) => setObservedAt(e.currentTarget.value)} />}</Field><Field label="Evidence expiration (ISO 8601)">{(id) => <input id={id} className={inputCls} required value={expiresAt} onChange={(e) => setExpiresAt(e.currentTarget.value)} />}</Field><Field label="JSON evidence" hint={kind === "sbom" ? "CycloneDX 1.5-1.7 or SPDX 2.2-2.3 JSON; at most 500 components and 256 KiB." : kind === "vulnerabilities" ? "Array of id, title, severity, HTTPS reference, affected [{purl, version}], withdrawn. Exact versions only." : "Object with provider, optional providerRef, summary, severity and HTTPS reference. A stable providerRef explicitly inventories this agent dependency within the selected source and tenant; matching names alone never share risk."}>{(id, d) => <textarea id={id} aria-describedby={d} required maxLength={262144} className={inputCls + " min-h-44 py-3 font-mono text-xs"} value={text} onChange={(e) => setText(e.currentTarget.value)} />}</Field><Button type="submit" disabled={busy || !sourceId}>Submit for reassessment</Button></form></div>}
  </Section>;
}
