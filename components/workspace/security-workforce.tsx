"use client";

import { useEffect, useState } from "react";
type Specialist = { id: string; code: string; responsibilities: string; status: "active" | "paused" | "retired"; allowed_tools: string[] };
type Analysis = { id: string; mode: string; recorded_at: string; output: { analysis: { summary: string; findings: { observation: string; evidenceIds: number[] }[] } } };
type Data = { specialists: Specialist[]; analyses: Analysis[]; availableEvidence: { id: number; subject: string }[]; limitation: string };
export function SecurityWorkforce({ slug, canManage }: { slug: string; canManage: boolean }) {
  const [data, setData] = useState<Data | null>(null), [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = `/api/v1/workspaces/${encodeURIComponent(slug)}/specialists`;
  async function load() {
    const response = await fetch(endpoint);
    if (response.ok) setData(await response.json());
    else setMessage("Specialist evidence is unavailable.");
  }
  useEffect(() => { void load(); }, [endpoint]); // eslint-disable-line react-hooks/exhaustive-deps
  async function run(body: unknown) {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const output = await response.json();
      setMessage(response.ok ? "Recorded. Advisory jobs run on the next reliability tick." : output.error ?? "Operation refused.");
      await load();
    } catch { setMessage("Specialist service unavailable. Core enforcement remains independent."); }
    finally { setBusy(false); }
  }
  return <section className="mt-8" aria-labelledby="security-workforce-title">
    <h2 id="security-workforce-title" className="text-lg font-semibold">Governed security specialists</h2>
    <p className="mt-2 text-sm text-ink-muted">{data?.limitation ?? "Deterministic fallback. No live AI analysis is configured."}</p>
    <div className="mt-4 grid gap-4 md:grid-cols-3">{data?.specialists.map((s) => <article key={s.id} className="glass p-5">
      <h3 className="font-semibold">{s.code} · {s.status}</h3><p className="mt-2 text-sm text-ink-muted">{s.responsibilities}</p>
      <p className="mt-2 text-sm">Approved tools: {s.allowed_tools.join(", ")}</p>
      <button disabled={busy || s.status !== "active" || !data.availableEvidence.length} className="mt-3 rounded-lg border border-line px-3 py-2 text-sm" onClick={() => void run({ operation: "analyze", code: s.code, evidenceIds: data.availableEvidence.map((e) => e.id) })}>Review latest {data.availableEvidence.length} evidence records</button>
      {canManage && s.status !== "retired" && <button disabled={busy} className="ml-2 mt-3 rounded-lg border border-line px-3 py-2 text-sm" onClick={() => void run({ operation: "lifecycle", specialistId: s.id, status: s.status === "active" ? "paused" : "active" })}>{s.status === "active" ? "Pause" : "Resume"}</button>}
    </article>)}</div>
    <p role="status" className="mt-3 text-sm">{message}</p>
    {!!data?.analyses.length && <details className="mt-4"><summary>Advisory execution history ({data.analyses.length})</summary>{data.analyses.map((a) => <article key={a.id} className="mt-3 rounded-lg border border-line p-4 text-sm"><p>{new Date(a.recorded_at).toISOString()} · {a.mode.replaceAll("_", " ")}</p><p className="mt-2">{a.output.analysis.summary}</p><ul className="mt-2 list-disc pl-5">{a.output.analysis.findings.map((f, i) => <li key={i}>{f.observation} · evidence {f.evidenceIds.join(", ")}</li>)}</ul></article>)}</details>}
  </section>;
}
