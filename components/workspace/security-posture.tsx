"use client";

import { useEffect, useState } from "react";

type Assessment = { id: string; assessed_at: string; classification: string; confidence: string; identity_assurance: string; authorization_status: string; findings: string[]; evidence: { limitations?: string[] } };
type Snapshot = { agent: { id: string; security_revision: number; posture_assessed_revision: number | null; posture_valid_until: string | null }; history: Assessment[]; responsePolicy: { automatic_quarantine: boolean; enabled_until: string } | null; limitations: string[] };

export function SecurityPosture({ slug, stableId, canManage }: { slug: string; stableId: string; canManage: boolean }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = `/api/v1/workspaces/${encodeURIComponent(slug)}/security`;
  async function load() {
    const response = await fetch(`${endpoint}?agent=${encodeURIComponent(stableId)}`);
    if (response.ok) setSnapshot(await response.json());
    else setMessage("Security assessment unavailable; protected actions require current evidence.");
  }
  useEffect(() => { void load(); }, [endpoint, stableId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function mutate(body: unknown) {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      setMessage(response.ok ? "Recorded. Scheduled work runs on the next reliability tick." : result.error ?? "Operation refused.");
      await load();
    } catch { setMessage("Security service unavailable. No authorization was granted."); }
    finally { setBusy(false); }
  }
  const current = snapshot?.history[0];
  const fresh = !!snapshot?.agent.posture_valid_until && Date.parse(snapshot.agent.posture_valid_until) > Date.now()
    && snapshot.agent.security_revision === snapshot.agent.posture_assessed_revision;
  return <section className="glass mt-8 p-5" aria-labelledby="security-posture-title">
    <h2 id="security-posture-title" className="font-semibold">Continuous security posture</h2>
    <p className="mt-2 text-sm text-ink-muted">{fresh ? "Current evidence assessment" : "○ Reassessment required"}. Identity, delegated authority and posture are evaluated separately.</p>
    {current && <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
      <div><dt>Identity assurance</dt><dd>{current.identity_assurance}</dd></div>
      <div><dt>Authorization</dt><dd>{current.authorization_status}</dd></div>
      <div><dt>Posture</dt><dd>{current.classification.replaceAll("_", " ")}</dd></div>
      <div><dt>Evidence confidence</dt><dd>{current.confidence}</dd></div>
    </dl>}
    {current?.findings.length ? <ul className="mt-3 list-disc pl-5 text-sm">{current.findings.map((finding) => <li key={finding}>{finding}</li>)}</ul> : null}
    {snapshot?.limitations.map((limitation) => <p key={limitation} className="mt-2 text-sm text-ink-muted">{limitation}</p>)}
    {canManage && snapshot && <div className="mt-4 flex flex-wrap gap-3">
      <button disabled={busy} className="rounded-lg border border-line px-3 py-2 text-sm" onClick={() => void mutate({ operation: "assess", agentId: snapshot.agent.id })}>Request reassessment</button>
      <button disabled={busy} className="rounded-lg border border-line px-3 py-2 text-sm" onClick={() => void mutate({ operation: "responsePolicy", enabled: !snapshot.responsePolicy?.automatic_quarantine, severity: "critical", until: new Date(Date.now() + 24 * 60 * 60_000).toISOString() })}>{snapshot.responsePolicy?.automatic_quarantine ? "Disable automatic quarantine" : "Authorize critical local quarantine for 24 hours"}</button>
    </div>}
    <p className="mt-2 text-sm text-ink-muted">Changing automatic quarantine requires fresh MFA. It suspends affected agents and revokes local credentials; provider revocation needs separate evidence.</p>
    <p role="status" className="mt-2 text-sm">{message}</p>
    {!!snapshot?.history.length && <details className="mt-4"><summary>Assessment history ({snapshot.history.length})</summary><ul className="mt-2 space-y-2 text-sm">{snapshot.history.map((row) => <li key={row.id}>{new Date(row.assessed_at).toISOString()} · {row.classification.replaceAll("_", " ")} · {row.confidence}</li>)}</ul></details>}
  </section>;
}
