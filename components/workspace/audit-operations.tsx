"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
type Report = { id: string; created_at: string; redacted: boolean; expires_at: string; payload_hash: string };
type Share = { id: string; report_id: string; expires_at: string; revoked_at: string | null };

export function AuditOperations({ slug }: { slug: string }) {
  const endpoint = `/api/v1/workspaces/${encodeURIComponent(slug)}/audit`;
  const [reports, setReports] = useState<Report[]>([]), [shares, setShares] = useState<Share[]>([]);
  const [owner, setOwner] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    const r = await fetch(endpoint), d = await r.json();
    if (!r.ok) throw new Error(d.error ?? "Audit operations unavailable");
    setReports(d.reports); setShares(d.shares); setOwner(d.owner);
  }, [endpoint]);
  useEffect(() => { void refresh().catch((e: Error) => setError(e.message)); }, [refresh]);
  async function act(body: unknown) {
    setBusy(true); setError(""); setMessage("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Audit operation failed");
      setMessage(d.url ? `${d.notice} ${d.url}` : d.purgingEnabled === false ? "Retention policy recorded. Automatic source-evidence deletion remains disabled." : "Audit record created.");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Audit operation failed"); }
    finally { setBusy(false); }
  }
  return <section className="glass mt-6 space-y-4 p-5" aria-label="Accountability reports and external sharing">
    <h2 className="text-lg font-semibold">Accountability reports and controlled sharing</h2>
    <p className="text-sm text-ink-muted">Reports collect actual tenant records with explicit coverage limits. Public-key signatures protect exported snapshots. Independent historical anchoring is not configured, so privileged database changes before export remain outside the integrity guarantee.</p>
    <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void act({ action: "generate", redacted: false })}>Generate internal audit</Button><Button disabled={busy} onClick={() => void act({ action: "generate", redacted: true })}>Generate redacted external report</Button></div>
    {error && <p role="alert" className="text-sm text-bad">{error}</p>}{message && <p role="status" className="break-all text-sm text-ink-muted">{message}</p>}
    <ul className="space-y-3">{reports.map((r) => <li key={r.id} className="rounded-lg border border-line p-3 text-sm">
      <b>{r.redacted ? "Redacted external report" : "Internal audit"}</b> · {r.created_at} · Signature expires {r.expires_at}
      <p className="break-all text-xs text-ink-muted">SHA-256 {r.payload_hash}</p>
      <div className="mt-2 flex flex-wrap gap-3"><a href={`${endpoint}?id=${r.id}`} download className="underline">Signed JSON</a><a href={`${endpoint}?id=${r.id}&format=pdf`} download className="underline">Printable PDF summary</a>
        {owner && r.redacted && <Button disabled={busy || Date.parse(r.expires_at) <= Date.now()} onClick={() => void act({ action: "share", reportId: r.id, expiresAt: new Date(Math.min(Date.now() + 30 * 60_000, Date.parse(r.expires_at))).toISOString() })}>Share for up to 30 minutes</Button>}
      </div>
    </li>)}</ul>
    {owner && <details><summary className="cursor-pointer">External shares and retention</summary>
      <ul className="mt-3 space-y-2">{shares.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm"><span>{s.id} · {s.revoked_at ? "Revoked" : Date.parse(s.expires_at) < Date.now() ? "Expired" : "Active"} · expires {s.expires_at}</span>{!s.revoked_at && <Button disabled={busy} onClick={() => void act({ action: "revoke", id: s.id })}>Revoke share</Button>}</li>)}</ul>
      <form className="mt-4 flex flex-wrap items-center gap-3 text-sm" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act({ action: "retention", days: Number(f.get("days")), legalHold: f.get("hold") === "on", reason: f.get("reason") }); }}>
        <label>Retention days <input name="days" type="number" min={30} max={3650} defaultValue={365} required className="ml-2 w-24 rounded-lg border border-line bg-transparent px-2 py-2" /></label>
        <label><input name="hold" type="checkbox" /> Legal hold</label><input name="reason" aria-label="Legal hold or retention reason" placeholder="Hold or policy reason" maxLength={1000} className="rounded-lg border border-line bg-transparent px-3 py-2" /><Button type="submit" disabled={busy}>Record policy</Button>
      </form><p className="mt-2 text-xs text-ink-muted">Automatic forensic-source deletion is disabled. Configured retention does not imply that a purge has occurred.</p>
    </details>}
  </section>;
}
