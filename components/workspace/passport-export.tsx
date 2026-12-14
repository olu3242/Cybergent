"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PassportExport({ slug, stableId }: { slug: string; stableId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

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
    </section>
  );
}
