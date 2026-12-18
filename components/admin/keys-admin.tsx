"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import type { KeyRow } from "@/lib/data/types";
import { GATEWAY_SCOPES, maskedKey } from "@/lib/keys";
import { ago, dateTime } from "@/lib/format";
import { Check, ConfirmButton, ErrorNote, Field, inputCls, useAdmin } from "./kit";

type Issued = { key: string; prefix: string; name: string; revoked_prefix?: string | null };
const SCOPE_LABEL: Record<string, string> = { "decisions:write": "Request decisions", "outcomes:write": "Report outcomes", "discovery:write": "Submit telemetry", "handshake:write": "Verify external identity" };

/** The raw key lives only in this component's memory until dismissed. Never in a URL, storage, log or analytics event. */
function RevealOnce({ issued, onDone }: { issued: Issued; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <section role="region" aria-labelledby="reveal-h" className="glass-strong ring-gradient space-y-3 p-5 md:p-6">
      <h2 id="reveal-h" className="text-lg font-semibold">{issued.revoked_prefix ? "Key rotated: copy the new key now" : "Copy this key now"}</h2>
      <p className="text-sm text-ink-muted">This is the only time it is shown. Cybergents stores a one-way hash, not the key. Put it in your gateway&apos;s secret store as <code>CYBERGENTS_KEY</code>.</p>
      {issued.revoked_prefix && <p className="text-sm text-warn">The previous key <code>{maskedKey(issued.revoked_prefix)}</code> stopped working the moment this key was issued. Update your gateway now.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <input readOnly aria-label="New gateway key" value={issued.key} onFocus={(e) => e.currentTarget.select()} autoComplete="off" spellCheck={false} data-1p-ignore
          className={inputCls + " flex-1 font-mono text-sm"} />
        <Button type="button" onClick={async () => { await navigator.clipboard.writeText(issued.key); setCopied(true); }}>{copied ? "Copied" : "Copy"}</Button>
      </div>
      <Button type="button" variant="primary" onClick={onDone}>I stored it safely</Button>
    </section>
  );
}

export function KeysAdmin({ slug, keys, connections = [], canEdit, issuable }: { slug: string; keys: KeyRow[]; connections?: { id: string; name: string; status: string }[]; canEdit: boolean; issuable: boolean }) {
  const a = useAdmin(slug);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [checkedAt, setCheckedAt] = useState(Date.now);
  useEffect(() => {
    let next = Infinity;
    for (const key of keys) {
      if (!key.revokedAt && key.expiresAt) {
        const deadline = Date.parse(key.expiresAt);
        if (deadline > checkedAt && deadline < next) next = deadline;
      }
    }
    if (!Number.isFinite(next)) return;
    const refresh = () => setCheckedAt(Date.now());
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() >= next) refresh();
    };
    // Browser timers use a signed 32-bit delay. Long-lived keys need a bounded wakeup.
    const timer = window.setTimeout(refresh, Math.min(2_147_483_647, Math.max(0, next - Date.now())));
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [checkedAt, keys]);
  const [form, setForm] = useState<{ name: string; scopes: string[]; connectionId: string; broadCompatibility: boolean; expiresAt: string } | null>(null);
  const prefixOf = (id: string | null) => keys.find((k) => k.id === id)?.prefix;
  const expired = (k: KeyRow) => !!k.expiresAt && Date.parse(k.expiresAt) <= checkedAt;
  const status = (k: KeyRow) => k.revokedAt ? (keys.some((x) => x.rotatedFrom === k.id) ? "Rotated" : "Revoked") : expired(k) ? "Expired" : "Active";

  async function issue() {
    if (!form) return;
    const r = await a.run<Issued>("key.issue", { ...form, connectionId: form.connectionId || null, expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null });
    if (r) { setIssued(r); setForm(null); }
  }

  return (
    <div className="mt-6 space-y-4">
      {issued && <RevealOnce issued={issued} onDone={() => setIssued(null)} />}
      <ErrorNote error={a.error} />
      {canEdit && !issuable && <p role="status" className="rounded-xl border border-warn/40 bg-warn/[0.06] px-4 py-3 text-sm text-ink-muted">Key issuance is unavailable: this deployment has no <code>CG_HASH_PEPPER</code>. Set it server-side (never in the browser), then reload.</p>}

      <section className="glass overflow-hidden p-0" aria-labelledby="keys-h">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="keys-h" className="text-base font-semibold">Gateway keys</h2>
          {canEdit && !form && <Button size="sm" variant="primary" disabled={!issuable || !!issued} onClick={() => { a.clear(); setForm({ name: "", scopes: ["decisions:write", "outcomes:write"], connectionId: connections.find((c) => c.status === "active")?.id ?? "", broadCompatibility: false, expiresAt: "" }); }}>Issue key</Button>}
        </header>
        {keys.length === 0 ? <p className="px-5 py-10 text-center text-ink-muted">No gateway keys yet.{canEdit ? " Issue one for the gateway in front of your protected systems." : ""}</p> : (
          <ul className="divide-y divide-line">
            {keys.map((k) => (
              <li key={k.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-center">
                <div><div className="font-medium">{k.name}</div><code className="font-mono text-xs text-ink-faint">{maskedKey(k.prefix)}</code>
                  {k.rotatedFrom && <small className="block text-ink-faint">Replaces {prefixOf(k.rotatedFrom) ? maskedKey(prefixOf(k.rotatedFrom)!) : "an earlier key"}</small>}</div>
                <div className="text-sm text-ink-muted">{k.scopes.map((sc) => SCOPE_LABEL[sc] ?? sc).join(" · ")}<small className="mt-1 block text-ink-faint">{k.connectionId ? `Bound connection: ${connections.find((c) => c.id === k.connectionId)?.name ?? k.connectionId}` : "Broad workspace compatibility key"}</small></div>
                <div className="text-sm"><StatusChip label={status(k)} tone={status(k) === "Active" ? "ok" : "mute"} />
                  <small className="mt-1 block text-ink-faint">Created {dateTime(k.createdAt)} · {k.expiresAt ? `Expires ${dateTime(k.expiresAt)}` : "No expiration"} · {k.revokedAt ? `ended ${dateTime(k.revokedAt)}` : k.lastUsedAt ? `used ${ago(k.lastUsedAt)}` : "never used"}</small></div>
                {canEdit && !k.revokedAt && (
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <ConfirmButton label="Rotate" disabled={expired(k) || !issuable || !!a.busy || !!issued} title={`Rotate ${maskedKey(k.prefix)}?`} confirmLabel="Rotate now"
                      body="A new key is issued and this one is revoked in the same transaction: either both happen or neither does. The old key stops authorizing new requests immediately, so have your gateway ready to take the new key."
                      onConfirm={async () => { const r = await a.run<Issued>("key.rotate", { id: k.id }); if (r) setIssued(r); }} />
                    <ConfirmButton danger label="Revoke" disabled={!!a.busy} title={`Revoke ${maskedKey(k.prefix)}?`} confirmLabel="Revoke key"
                      body="Requests signed with this key are refused from now on. Its history stays for audit. This cannot be undone."
                      onConfirm={() => a.run("key.revoke", { id: k.id })} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {form && (
        <form className="glass space-y-4 p-5 md:p-6" onSubmit={(e) => { e.preventDefault(); void issue(); }} aria-labelledby="issue-h" autoComplete="off">
          <h2 id="issue-h" className="text-lg font-semibold">Issue a gateway key</h2>
          <Field label="Name" hint="Which gateway or runtime uses it.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.currentTarget.value })} placeholder="Invoice API gateway" />}</Field>
          <Field label="Expiration (optional)" hint="Enter local date and time. Rotation keeps the original expiration.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.currentTarget.value })} />}</Field>
          <Field label="Bound connection" hint="Immutable for the lifetime of this key. Rotation retains this connection.">{(id, d) => <select id={id} aria-describedby={d} required={!form.broadCompatibility} disabled={form.broadCompatibility} className={inputCls} value={form.connectionId} onChange={(e) => setForm({ ...form, connectionId: e.currentTarget.value })}><option value="">Choose an active connection</option>{connections.filter((c) => c.status === "active").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</Field>
          <Check label="Broad workspace compatibility key" hint="Explicit legacy compatibility: this key can address every connection in this workspace. Prefer a separate bound key for each connector." checked={form.broadCompatibility} onChange={(broad) => setForm({ ...form, broadCompatibility: broad, connectionId: broad ? "" : connections.find((c) => c.status === "active")?.id ?? "" })} />
          <fieldset><legend className="mb-2 text-sm font-semibold">Scope</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {GATEWAY_SCOPES.map((sc) => <Check key={sc} label={SCOPE_LABEL[sc]!} hint={sc} checked={form.scopes.includes(sc)} onChange={(v) => setForm({ ...form, scopes: v ? [...form.scopes, sc] : form.scopes.filter((x) => x !== sc) })} />)}
            </div>
          </fieldset>
          <div className="flex gap-2"><Button type="submit" variant="primary" disabled={!!a.busy || !form.scopes.length || (!form.connectionId && !form.broadCompatibility)}>{a.busy ? "Issuing…" : "Issue key"}</Button><Button type="button" onClick={() => { setForm(null); a.clear(); }}>Cancel</Button></div>
        </form>
      )}
    </div>
  );
}
