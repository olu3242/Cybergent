"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import type { DataMode, IncidentView } from "@/lib/data/types";
import { dateTime } from "@/lib/format";

const FACTS = [
  ["localBlockAt", "Local block", "Our enforcement point stopped new work"],
  ["connectorAckAt", "Connector acknowledgment", "The connection confirmed the suspension"],
  ["providerRevokedAt", "Provider revocation", "The agent's provider revoked its credentials"],
  ["outcomeReconciledAt", "Reconciled outcome", "In-flight work confirmed downstream"],
] as const;

/** Four separate facts. A local stop is never presented as provider confirmation. */
export function IncidentFacts({ incident, mode }: { incident: IncidentView; mode: DataMode }) {
  const [facts, setFacts] = useState(incident.facts), [msg, setMsg] = useState("");
  const simulate = () => {
    if (facts.providerRevokedAt) { setFacts(incident.facts); setMsg("Simulation reset."); return; }
    setFacts({ ...facts, providerRevokedAt: new Date().toISOString() });
    setMsg("Simulated: the partner acknowledged and revoked the credential. Recovery still waits for human review and a reconciled outcome.");
  };
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FACTS.map(([k, label, hint]) => {
          const v = facts[k];
          return (
            <div key={k} className={`glass p-4 ${v ? "border-ok/30" : ""}`}>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{label}</span><StatusChip label={v ? "Complete" : "Pending"} /></div>
              <p className="mt-2 text-sm text-ink-muted">{hint}</p>
              <p className="mt-2 font-mono text-xs text-ink-faint">{v ? dateTime(v) : "Not yet confirmed"}</p>
            </div>
          );
        })}
      </div>
      {mode === "sample" && (
        <div className="mt-4">
          <Button variant="primary" onClick={simulate}>{facts.providerRevokedAt ? "Reset simulation" : "Simulate provider confirmation"}</Button>
          {msg && <p role="status" className="mt-3 rounded-xl border-l-4 border-accent bg-accent/5 px-4 py-3 text-ink-muted">{msg}</p>}
        </div>
      )}
    </div>
  );
}
