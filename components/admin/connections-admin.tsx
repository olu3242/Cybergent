"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { CONNECTION_KINDS } from "@/lib/admin/schemas";
import type { ConnectionRow } from "@/lib/data/types";
import type { Tone } from "@/lib/engine/types";
import { ago } from "@/lib/format";
import { Check, ConfirmButton, ErrorNote, Field, inputCls, SuccessNote, useAdmin } from "./kit";

const KIND_LABEL: Record<string, string> = { api_gateway: "API gateway", activity_feed: "Activity feed", identity_issuer: "Identity issuer", inventory: "Inventory source" };
const COVERAGE: Record<ConnectionRow["coverage"], string> = { enforced: "Enforced", verified: "Verified", monitor_only: "Monitor only", none: "Unknown" };

/** Configured capability and observed readiness are separate facts. Never upgrade one into the other. */
export function readiness(c: ConnectionRow): { label: string; tone: Tone; detail: string } {
  if (c.status === "disabled") return { label: "Disabled", tone: "bad", detail: "New decisions are refused. Earlier decisions keep their history." };
  if (!c.enforce && c.coverage === "verified") return { label: "Verify only", tone: "mute", detail: "Checks credentials; cannot stop an action." };
  if (!c.enforce) return { label: "Monitor only", tone: "mute", detail: "Can observe; cannot stop an action. Decisions here are advisory." };
  if (!c.verifiedAt) return { label: "Enforcement unverified", tone: "unk", detail: "Configured to enforce, but no gateway check has passed yet." };
  return { label: "Gateway check passed", tone: "ok", detail: `Key and route verified ${ago(c.verifiedAt)}. Blocking itself is evidenced by decisions and receipts.` };
}

type Draft = { id?: string; name: string; kind: (typeof CONNECTION_KINDS)[number]; primaryCapability: string; canDiscover: boolean; canVerify: boolean; canEnforce: boolean; canConfirm: boolean };
const EMPTY: Draft = { name: "", kind: "api_gateway", primaryCapability: "", canDiscover: true, canVerify: false, canEnforce: true, canConfirm: false };

export function ConnectionsAdmin({ slug, connections, canEdit }: { slug: string; connections: ConnectionRow[]; canEdit: boolean }) {
  const a = useAdmin(slug);
  const [form, setForm] = useState<Draft | null>(null), [done, setDone] = useState("");
  const editing = form?.id ? connections.find((c) => c.id === form.id) : null;

  async function save() {
    if (!form) return;
    const r = await a.run<{ name: string }>("connection.save", { ...form, primaryCapability: form.primaryCapability || undefined });
    if (r) { setDone(form.id ? `Saved ${r.name}.` + (editing?.enforce !== form.canEnforce || editing?.kind !== form.kind ? " Enforcement readiness was reset until the gateway passes a new check." : "") : `Added ${r.name}. Run the gateway check to verify readiness.`); setForm(null); }
  }
  async function setStatus(c: ConnectionRow, status: "active" | "disabled") {
    const r = await a.run("connection.status", { id: c.id, status });
    if (r) setDone(status === "disabled" ? `${c.name} disabled. The gateway receives 409 CONNECTION_DISABLED for new decisions.` : `${c.name} re-enabled. Run the gateway check again to verify readiness.`);
  }

  return (
    <div className="mt-6 space-y-4">
      {done && <SuccessNote>{done}</SuccessNote>}
      <ErrorNote error={a.error} />
      <section className="glass overflow-hidden p-0" aria-labelledby="conn-h">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="conn-h" className="text-base font-semibold">Connected systems</h2>
          {canEdit && !form && <Button size="sm" variant="primary" onClick={() => { setDone(""); a.clear(); setForm({ ...EMPTY }); }}>Add connection</Button>}
        </header>
        {connections.length === 0 ? (
          <p className="px-5 py-10 text-center text-ink-muted">No connections yet.{canEdit ? " Add the API gateway that sits in front of your protected systems." : ""}</p>
        ) : (
          <ul className="divide-y divide-line">
            {connections.map((c) => {
              const r = readiness(c);
              return (
                <li key={c.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1.4fr_1.2fr_1fr_auto] md:items-center">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-sm text-ink-faint">{KIND_LABEL[c.kind] ?? c.kind}{c.primaryCapability ? ` · ${c.primaryCapability}` : ""}</div>
                    <div className="mt-1 break-all font-mono text-[0.7rem] text-ink-faint">ID {c.id}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5" aria-label="Configured capabilities">
                    {([["Discover", c.discover], ["Verify", c.verify], ["Enforce", c.enforce], ["Confirm", c.confirm]] as const).map(([l, on]) => (
                      <span key={l} className={on ? "rounded-md border border-line bg-white/[0.05] px-2 py-0.5 text-xs font-semibold text-ink" : "rounded-md px-2 py-0.5 text-xs text-ink-faint line-through decoration-ink-faint/60"}>
                        {l}<span className="sr-only">{on ? ": configured" : ": not configured"}</span>
                      </span>
                    ))}
                    <span className="w-full text-xs text-ink-faint">Configured coverage: {COVERAGE[c.coverage]}</span>
                  </div>
                  <div><StatusChip label={r.label} tone={r.tone} /><small className="mt-1 block text-ink-faint">{r.detail}</small></div>
                  {canEdit && (
                    <div className="flex flex-wrap gap-2 md:justify-end">
                      <Button size="sm" disabled={!!a.busy} onClick={() => { setDone(""); a.clear(); setForm({ id: c.id, name: c.name, kind: c.kind as Draft["kind"], primaryCapability: c.primaryCapability ?? "", canDiscover: c.discover, canVerify: c.verify, canEnforce: c.enforce, canConfirm: c.confirm }); }}>Edit</Button>
                      {c.status === "active"
                        ? <ConfirmButton danger label="Disable" disabled={!!a.busy} title={`Disable ${c.name}?`} confirmLabel="Disable connection" onConfirm={() => setStatus(c, "disabled")}
                            body={<>New decisions through this connection are refused with <code>409 CONNECTION_DISABLED</code>, and the gateway must not execute them. Earlier requests, approvals and evidence stay unchanged. Readiness resets, so a new gateway check is needed after re-enabling.</>} />
                        : <Button size="sm" disabled={!!a.busy} onClick={() => setStatus(c, "active")}>Re-enable</Button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {form && (
        <form className="glass space-y-4 p-5 md:p-6" onSubmit={(e) => { e.preventDefault(); void save(); }} aria-labelledby="conn-form-h">
          <h2 id="conn-form-h" className="text-lg font-semibold">{form.id ? `Edit ${editing?.name ?? "connection"}` : "Add a connection"}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">{(id) => <input id={id} className={inputCls} required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.currentTarget.value })} placeholder="Invoice API gateway" />}</Field>
            <Field label="Type" hint="Who owns the connection and what it is.">{(id, d) => (
              <select id={id} aria-describedby={d} className={inputCls} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.currentTarget.value as Draft["kind"] })}>
                {CONNECTION_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </select>)}</Field>
            <Field label="Primary capability" hint="Optional, shown to reviewers." className="md:col-span-2">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} maxLength={120} value={form.primaryCapability} onChange={(e) => setForm({ ...form, primaryCapability: e.currentTarget.value })} placeholder="Authorize invoice exports and confirm outcomes" />}</Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">What this connection is configured to do</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <Check label="Discover" hint="Observe agents and activity" checked={form.canDiscover} onChange={(v) => setForm({ ...form, canDiscover: v })} />
              <Check label="Verify" hint="Check agent credentials" checked={form.canVerify} onChange={(v) => setForm({ ...form, canVerify: v })} />
              <Check label="Enforce" hint="Hold or block an action before it runs" checked={form.canEnforce} onChange={(v) => setForm({ ...form, canEnforce: v })} />
              <Check label="Confirm" hint="Report downstream receipts" checked={form.canConfirm} onChange={(v) => setForm({ ...form, canConfirm: v })} />
            </div>
            <p className="mt-2 text-sm text-ink-faint">{form.canEnforce ? "Configured to enforce. It shows as unverified until your gateway passes a check." : "Without Enforce, decisions on this connection are monitor-only: advisory, nothing is stopped."}</p>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={!!a.busy}>{a.busy ? "Saving…" : form.id ? "Save changes" : "Add connection"}</Button>
            <Button type="button" onClick={() => { setForm(null); a.clear(); }}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  );
}
