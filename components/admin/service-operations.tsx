"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/admin/kit";
import { INSTALLATION_METHODS } from "@/lib/integrations/installation";
import { CommercialConsole } from "./commercial-console";
import type { CommercialState } from "@/lib/commercial/data";

type Diagnostic = { id: string; name: string; state: string; discoveryVerified: boolean; enforcementVerified: boolean; limitations: string[]; enforcementEvidence: { reportedReceipts: number; blockedDecisions: number } };
export function ServiceOperations({ slug, canManage, sample, view="all",initialCommercialState=null }: { slug: string; canManage: boolean; sample: boolean;view?:"all"|"billing"|"support"|"settings";initialCommercialState?:CommercialState|null }) {
  const [connections, setConnections] = useState<Diagnostic[]>([]);
  const [message, setMessage] = useState("");
  async function refresh() {
    if (sample || view === "billing" || view === "support") return;
    try {
      const res = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/installation`, { cache: "no-store" });
      if (!res.ok) { setConnections([]);setMessage("Installation evidence unavailable. Coverage remains unverified."); return; }
      const result = await res.json(); setMessage(""); setConnections(result.connections ?? []);
    } catch { setConnections([]);setMessage("Installation evidence service unavailable. Coverage remains unverified."); }
  }
  useEffect(() => { void refresh(); }, [slug, sample, view]); // eslint-disable-line react-hooks/exhaustive-deps
  if(view==="billing"||view==="support")return <CommercialConsole slug={slug} canManage={canManage} sample={sample} view={view} initialState={initialCommercialState}/>;
  return <>
    <Section title="Installation catalogue" description="Use existing server-side enforcement and authenticated telemetry contracts. Credentials belong in your server secret store. Every protected execution path needs its own conformance evidence.">
      <ul className="grid gap-4 md:grid-cols-2">{INSTALLATION_METHODS.map((m) => <li key={m.id} className="rounded-xl border border-line p-4"><h3 className="font-semibold">{m.name}</h3><p className="mt-1 text-sm text-ink-muted">{m.contract}</p><p className="mt-2 text-xs text-ink-faint">{m.status}</p></li>)}</ul>
    </Section>
    <Section title="Installation diagnostics" description="Configured, connected, authenticated and telemetry verified are separate facts. Independent enforcement verification requires application mutation and bypass testing." actions={!sample ? <Button size="sm" onClick={() => void refresh()}>Refresh evidence</Button> : undefined}>
      {message && <p role="status" className="mb-4 text-sm text-ink-muted">{message}</p>}
      {sample ? <p className="text-sm text-ink-muted">Sample workspace. No live connection coverage or customer subscription is asserted.</p> : !connections.length ? <p className="text-sm text-ink-muted">No connection diagnostics available.</p> : <ul className="divide-y divide-line">{connections.map((c) => <li key={c.id} className="py-4"><h3 className="font-semibold">{c.name} · {c.state.replaceAll("_", " ")}</h3><p className="text-sm text-ink-muted">Discovery {c.discoveryVerified ? "verified from recent authenticated telemetry" : "unverified"} · Enforcement {c.enforcementVerified ? "verified" : "unverified"}</p><p className="text-xs text-ink-faint">{c.enforcementEvidence.reportedReceipts} reported receipts · {c.enforcementEvidence.blockedDecisions} blocked decisions in the diagnostic window.</p><ul className="mt-2 list-disc pl-5 text-xs text-ink-faint">{c.limitations.map((l) => <li key={l}>{l}</li>)}</ul></li>)}</ul>}
    </Section>
    <CommercialConsole slug={slug} canManage={canManage} onOffboard={refresh} sample={sample} view={view} initialState={initialCommercialState}/>
  </>;
}
