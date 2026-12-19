"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import type { DataMode, IncidentView } from "@/lib/data/types";
import { dateTime } from "@/lib/format";

const FACTS = [
  ["localBlockAt", "Local block", "Our enforcement point stopped new work"],
  ["connectorAckAt", "Connector acknowledgment", "Authenticated downstream readback confirmed the execution hold"],
  ["providerRevokedAt", "Provider revocation", "The agent's provider revoked its credentials"],
  ["outcomeReconciledAt", "Reconciled outcome", "In-flight work confirmed downstream"],
] as const;

/** Four separate facts. A local stop is never presented as provider confirmation. */
export function IncidentFacts({ incident, mode }: { incident: IncidentView; mode: DataMode }) {
  const [facts, setFacts] = useState(incident.facts), [msg, setMsg] = useState("");
  const historical=incident.recoveryState === "pending_ack" || incident.recoveryState === "reinstated";
  const simulate = () => {
    if (facts.providerRevokedAt) { setFacts(incident.facts); setMsg("Simulation reset."); return; }
    setFacts({ ...facts, providerRevokedAt: new Date().toISOString() });
    setMsg("Simulated: the partner acknowledged and revoked the credential. Recovery still waits for human review and a reconciled outcome.");
  };
  return (
    <div>
      <p className="mb-3 text-sm text-ink-muted" role="status">{incident.recoveryState === "pending_ack" ? "Reviewed recovery is pending. Downstream hold status is unconfirmed after release dispatch; local admission remains closed." : incident.recoveryState === "reinstated" ? "Reviewed downstream recovery acknowledged. The containment timestamps below are historical; every new action still requires current posture and authority." : facts.connectorAckAt ? "Downstream containment acknowledged. Previously committed operations still require reconciliation." : facts.localBlockAt ? "Local block active. Downstream containment is pending acknowledgment." : "Containment has not been acknowledged."}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FACTS.map(([k, label, hint]) => {
          const v = facts[k];
          return (
            <div key={k} className={`glass p-4 ${v ? "border-ok/30" : ""}`}>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{label}</span><StatusChip label={v ? historical ? "Recorded" : "Complete" : "Pending"} /></div>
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
