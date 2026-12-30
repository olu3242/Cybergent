"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function PassportExport({ slug, stableId }: { slug: string; stableId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [history, setHistory] = useState<{ id: string; signature_algorithm: string; signed_at: string; expires_at: string | null; revoked_at: string | null }[]>([]);
  const endpoint = `/api/v1/workspaces/${encodeURIComponent(slug)}/passports/${encodeURIComponent(stableId)}`;
  async function loadHistory() {
    const r = await fetch(endpoint); const d = await r.json();
    if (r.ok) setHistory(d.exports ?? []);
  }
  useEffect(() => { void loadHistory().catch(() => setError("Passport history is unavailable")); }, [endpoint]); // eslint-disable-line react-hooks/exhaustive-deps

  async function exportPassport() {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const response = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/passports/${encodeURIComponent(stableId)}/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: "{}",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "Passport export failed");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${stableId}-security-passport.json`;
      link.click();
      URL.revokeObjectURL(url);
      setDone("Signed Security Passport exported and recorded.");
      await loadHistory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Passport export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass mt-6 p-5" aria-label="Security Passport export">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Agent Security Passport</h2>
          <p className="mt-1 text-sm text-ink-muted">Export a signed evidence manifest. This is not a universal safety certification.</p>
        </div>
        <Button type="button" onClick={() => void exportPassport()} disabled={busy}>{busy ? "Exporting…" : "Export signed passport"}</Button>
      </div>
      {done && <p role="status" className="mt-3 rounded-xl border-l-4 border-ok bg-ok/[0.06] px-4 py-3 text-sm text-ink-muted">{done}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl border border-bad/40 bg-bad/[0.07] px-4 py-3 text-sm text-bad">{error}</p>}
      <details className="mt-4 text-sm"><summary>Passport history ({history.length})</summary><ul className="mt-2 space-y-2">{history.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-2">
        <span>{p.signed_at} · {p.signature_algorithm} · {p.revoked_at ? "Revoked" : p.expires_at && Date.parse(p.expires_at) < Date.now() ? "Expired" : "Issued"}</span>
        {!p.revoked_at && <Button disabled={busy} onClick={() => {
          setBusy(true); void fetch(endpoint, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: p.id }) })
            .then(async (r) => { if (!r.ok) throw new Error((await r.json()).error); await loadHistory(); })
            .catch((e: Error) => setError(e.message)).finally(() => setBusy(false));
        }}>Revoke export</Button>}
      </li>)}</ul><p className="mt-2 text-xs text-ink-muted">Offline signature verification cannot discover later export revocation. Consult this authenticated history for current status.</p></details>
    </section>
  );
}
