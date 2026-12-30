"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { CREDENTIAL_KINDS, explicitActions, explicitResources } from "@/lib/admin/schemas";
import type { AgentDetail, ConnectionRow } from "@/lib/data/types";
import { dateTime } from "@/lib/format";
import { ConfirmButton, csv, dateInDays, endOfDayUtc, ErrorNote, Field, inputCls, Section, SuccessNote, useAdmin } from "./kit";

type Conn = Pick<ConnectionRow, "id" | "name" | "status">;
const CRED_LABEL: Record<string, string> = { workload_jwt: "Workload JWT", mtls_certificate: "mTLS certificate", spiffe_svid: "SPIFFE SVID", signed_request: "Signed request key" };
const LIFECYCLE = { active: "Active", suspended: "Suspended", retired: "Retired" } as const;

export function RegisterAgentForm({ slug, connections }: { slug: string; connections: Conn[] }) {
  const a = useAdmin(slug);
  const [open, setOpen] = useState(false), [done, setDone] = useState("");
  const [f, setF] = useState({ stableId: "", name: "", owner: "", runtimeBinding: "", connectionId: "" });
  async function submit() {
    const r = await a.run<{ stable_id: string }>("agent.save", { ...f, connectionId: f.connectionId || null, owner: f.owner || undefined, runtimeBinding: f.runtimeBinding || undefined });
    if (r) { setDone(`Registered ${r.stable_id}. Next: register its credential and grant a narrow delegation from its profile.`); setOpen(false); setF({ stableId: "", name: "", owner: "", runtimeBinding: "", connectionId: "" }); }
  }
  return (
    <div className="mt-6 space-y-3">
      {done && <SuccessNote>{done}</SuccessNote>}
      {!open ? <Button variant="primary" onClick={() => { setOpen(true); setDone(""); }}>Register internal agent</Button> : (
        <form className="glass space-y-4 p-5 md:p-6" onSubmit={(e) => { e.preventDefault(); void submit(); }} aria-labelledby="reg-h">
          <h2 id="reg-h" className="text-lg font-semibold">Register an internal agent</h2>
          <p className="text-sm text-ink-muted">Registration records who owns the agent. It does not verify identity or grant authority: identity comes from a registered credential the gateway presents, authority from a delegation.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Stable ID" hint="Permanent. The ID your gateway sends, e.g. AGT-INV-01.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} required pattern="[A-Za-z0-9][A-Za-z0-9._\-]{1,63}" value={f.stableId} onChange={(e) => setF({ ...f, stableId: e.currentTarget.value })} />}</Field>
            <Field label="Name">{(id) => <input id={id} className={inputCls} required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.currentTarget.value })} placeholder="Invoice export agent" />}</Field>
            <Field label="Owner" hint="Accountable person or team.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} maxLength={120} value={f.owner} onChange={(e) => setF({ ...f, owner: e.currentTarget.value })} placeholder="Finance operations" />}</Field>
            <Field label="Deployment reference" hint="Runtime binding, e.g. prod · invoice-worker v4. Required for a verified identity.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} maxLength={200} value={f.runtimeBinding} onChange={(e) => setF({ ...f, runtimeBinding: e.currentTarget.value })} />}</Field>
            <Field label="Connection" hint="Origin: internal (registered by this workspace).">{(id, d) => (
              <select id={id} aria-describedby={d} className={inputCls} value={f.connectionId} onChange={(e) => setF({ ...f, connectionId: e.currentTarget.value })}>
                <option value="">None</option>{connections.filter((c) => c.status === "active").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>)}</Field>
          </div>
          <ErrorNote error={a.error} />
          <div className="flex gap-2"><Button type="submit" variant="primary" disabled={!!a.busy}>{a.busy ? "Registering…" : "Register agent"}</Button><Button type="button" onClick={() => { setOpen(false); a.clear(); }}>Cancel</Button></div>
        </form>
      )}
    </div>
  );
}

export function AgentAdmin({ slug, agent, connections, canEdit }: { slug: string; agent: AgentDetail; connections: Conn[]; canEdit: boolean }) {
  const a = useAdmin(slug);
  const [done, setDone] = useState("");
  const [p, setP] = useState({ name: agent.name, owner: agent.owner ?? "", runtimeBinding: agent.runtimeBinding ?? "", connectionId: agent.connectionId ?? "", status: agent.status });
  const [cred, setCred] = useState({ kind: "workload_jwt" as (typeof CREDENTIAL_KINDS)[number], fingerprint: "", scope: "", expires: dateInDays(30) });
  const [del, setDel] = useState({ principal: "", actions: "invoice.read, invoice.export", resources: "invoices", expires: dateInDays(30) });
  const retired = agent.status === "retired", active = agent.status === "active";

  const scope = useMemo(() => {
    const actions = explicitActions.safeParse(csv(del.actions)), resources = explicitResources.safeParse(csv(del.resources));
    return { actions, resources, ok: actions.success && resources.success && !!del.principal.trim() && !!del.expires };
  }, [del]);

  const profileBody = () => ({ id: agent.id, name: p.name, owner: p.owner || undefined, runtimeBinding: p.runtimeBinding || undefined, connectionId: p.connectionId || null, status: p.status });
  async function saveProfile() { if (await a.run("agent.save", profileBody())) setDone(p.status === "retired" ? "Agent retired. Its delegations and credentials were revoked in the same change." : "Profile saved."); }

  return (
    <div className="space-y-4">
      {done && <div className="mt-6"><SuccessNote>{done}</SuccessNote></div>}
      <div className={done ? "" : "mt-6"}><ErrorNote error={a.error} /></div>

      {canEdit && (
        <Section title="Registry profile" description="Stable ID and origin are permanent. Suspending denies every request before policy is consulted; retiring also revokes delegations and credentials and cannot be undone.">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (p.status !== "retired") void saveProfile(); }}>
            <Field label="Name">{(id) => <input id={id} className={inputCls} required maxLength={120} disabled={retired} value={p.name} onChange={(e) => setP({ ...p, name: e.currentTarget.value })} />}</Field>
            <Field label="Owner">{(id) => <input id={id} className={inputCls} maxLength={120} disabled={retired} value={p.owner} onChange={(e) => setP({ ...p, owner: e.currentTarget.value })} />}</Field>
            <Field label="Deployment reference" hint="Without it, a valid credential gives a partial identity.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} maxLength={200} disabled={retired} value={p.runtimeBinding} onChange={(e) => setP({ ...p, runtimeBinding: e.currentTarget.value })} />}</Field>
            <Field label="Connection">{(id) => (
              <select id={id} className={inputCls} disabled={retired} value={p.connectionId} onChange={(e) => setP({ ...p, connectionId: e.currentTarget.value })}>
                <option value="">None</option>{connections.map((c) => <option key={c.id} value={c.id}>{c.name}{c.status === "disabled" ? " (disabled)" : ""}</option>)}
              </select>)}</Field>
            <Field label="Lifecycle status">{(id) => (
              <select id={id} className={inputCls} disabled={retired} value={p.status} onChange={(e) => setP({ ...p, status: e.currentTarget.value as typeof p.status })}>
                {Object.entries(LIFECYCLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>)}</Field>
            <div className="flex items-end gap-2">
              {p.status === "retired" && !retired
                ? <ConfirmButton danger size="md" label="Retire agent" title={`Retire ${agent.stableId}?`} confirmLabel="Retire permanently" onConfirm={saveProfile}
                    body="Every request from this agent is denied, and its delegations and credentials are revoked in the same transaction. A retired agent cannot be reactivated; register a new one instead." />
                : <Button type="submit" variant="primary" disabled={!!a.busy || retired}>{a.busy === "agent.save" ? "Saving…" : "Save profile"}</Button>}
            </div>
          </form>
        </Section>
      )}

      <Section title="Credentials" description="Trust model: your gateway verifies the agent's credential (mTLS, workload JWT, SPIFFE) and sends its fingerprint. Cybergents matches it to an active credential registered here. Identity is verified only with a matching credential and a deployment reference. Cybergents does not verify partner-issued credentials directly yet.">
        {agent.credentials.length === 0 ? <p className="text-sm text-ink-muted">No credential registered. Requests from this agent are unverified, so protected targets are blocked.</p> : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {agent.credentials.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div><div className="font-medium">{CRED_LABEL[c.kind] ?? c.kind}{c.fingerprintTail ? <span className="ml-2 font-mono text-xs text-ink-faint">…{c.fingerprintTail}</span> : null}</div>
                  <small className="text-ink-faint">{c.scope.length ? c.scope.join(", ") : "No scope listed"} · expires {dateTime(c.expiresAt)}</small></div>
                <div className="flex items-center gap-2">
                  <StatusChip label={c.revokedAt ? "Revoked" : c.active ? "Active" : "Expired"} />
                  {canEdit && !c.revokedAt && <ConfirmButton danger label="Revoke" disabled={!!a.busy} title="Revoke this credential?" confirmLabel="Revoke credential"
                    body="Requests presenting this fingerprint become unverified immediately; protected targets will be blocked."
                    onConfirm={async () => { if (await a.run("credential.revoke", { id: c.id })) setDone("Credential revoked."); }} />}
                </div>
              </li>
            ))}
          </ul>
        )}
        {canEdit && active && (
          <form className="mt-4 grid gap-4 md:grid-cols-4" onSubmit={async (e) => { e.preventDefault(); if (await a.run("credential.add", { agentId: agent.id, kind: cred.kind, fingerprint: cred.fingerprint.trim(), scope: csv(cred.scope), expiresAt: endOfDayUtc(cred.expires) })) { setDone("Credential registered."); setCred({ ...cred, fingerprint: "", scope: "" }); } }}>
            <Field label="Kind">{(id) => <select id={id} className={inputCls} value={cred.kind} onChange={(e) => setCred({ ...cred, kind: e.currentTarget.value as typeof cred.kind })}>{CREDENTIAL_KINDS.map((k) => <option key={k} value={k}>{CRED_LABEL[k]}</option>)}</select>}</Field>
            <Field label="Fingerprint" hint="Not a secret: a hash of the public credential." className="md:col-span-2">{(id, d) => <input id={id} aria-describedby={d} className={inputCls + " font-mono"} required value={cred.fingerprint} onChange={(e) => setCred({ ...cred, fingerprint: e.currentTarget.value })} placeholder="sha256:…" autoComplete="off" />}</Field>
            <Field label="Expires">{(id) => <input id={id} type="date" className={inputCls} required min={dateInDays(1)} max={dateInDays(400)} value={cred.expires} onChange={(e) => setCred({ ...cred, expires: e.currentTarget.value })} />}</Field>
            <Field label="Scope (optional)" hint="Explicit actions, comma separated." className="md:col-span-3">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} value={cred.scope} onChange={(e) => setCred({ ...cred, scope: e.currentTarget.value })} placeholder="invoice.read, invoice.export" />}</Field>
            <div className="flex items-end"><Button type="submit" disabled={!!a.busy}>Register credential</Button></div>
          </form>
        )}
      </Section>

      <Section title="Delegated authority" description="A delegation is the authority someone gave this agent: explicit actions on explicit resources, until an expiry. Policy rules still apply inside it.">
        {agent.delegations.length === 0 ? <p className="text-sm text-ink-muted">No delegation on record: this agent has no protected authority. Protected requests are blocked.</p> : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {agent.delegations.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div><div className="font-medium">{d.actions.join(", ")} <span className="text-ink-faint">on</span> {d.resources.join(", ")}</div>
                  <small className="text-ink-faint">From {d.principal}{d.expiresAt ? ` · until ${dateTime(d.expiresAt)}` : " · no expiry"}</small></div>
                <div className="flex items-center gap-2">
                  <StatusChip label={d.revokedAt ? "Revoked" : d.active ? "Active" : "Expired"} />
                  {canEdit && !d.revokedAt && d.active && <ConfirmButton danger label="Revoke" disabled={!!a.busy} title="Revoke this delegation?" confirmLabel="Revoke delegation"
                    body={<>New requests for <b>{d.actions.join(", ")}</b> lose this authority immediately. Requests already decided keep their record.</>}
                    onConfirm={async () => { if (await a.run("delegation.revoke", { id: d.id })) setDone("Delegation revoked."); }} />}
                </div>
              </li>
            ))}
          </ul>
        )}
        {canEdit && active && (
          <form className="mt-4 space-y-4" onSubmit={async (e) => { e.preventDefault(); if (!scope.ok) return; if (await a.run("delegation.create", { agentId: agent.id, principal: del.principal, actions: csv(del.actions), resources: csv(del.resources), expiresAt: endOfDayUtc(del.expires) })) setDone("Delegation granted."); }}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Delegated by" hint="Person or role giving this authority.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} required maxLength={120} value={del.principal} onChange={(e) => setDel({ ...del, principal: e.currentTarget.value })} placeholder="Finance manager" />}</Field>
              <Field label="Expires" hint="Required. At most a year.">{(id, d) => <input id={id} aria-describedby={d} type="date" className={inputCls} required min={dateInDays(1)} max={dateInDays(366)} value={del.expires} onChange={(e) => setDel({ ...del, expires: e.currentTarget.value })} />}</Field>
              <Field label="Actions" error={scope.actions.success ? undefined : scope.actions.error.issues[0]?.message} hint="Explicit names, comma separated. No wildcards.">{(id, d) => <input id={id} aria-describedby={d} aria-invalid={!scope.actions.success} className={inputCls} value={del.actions} onChange={(e) => setDel({ ...del, actions: e.currentTarget.value })} />}</Field>
              <Field label="Resources" error={scope.resources.success ? undefined : scope.resources.error.issues[0]?.message} hint="Explicit names, comma separated.">{(id, d) => <input id={id} aria-describedby={d} aria-invalid={!scope.resources.success} className={inputCls} value={del.resources} onChange={(e) => setDel({ ...del, resources: e.currentTarget.value })} />}</Field>
            </div>
            <div aria-live="polite" className="rounded-xl border border-accent/30 bg-accent/[0.05] px-4 py-3 text-sm text-ink-muted">
              <div className="mb-1 font-mono text-[0.7rem] uppercase tracking-wider text-accent">Effective scope before saving</div>
              {scope.ok ? <><b className="text-ink">{agent.stableId}</b> may request <b className="text-ink">{csv(del.actions).join(", ")}</b> on <b className="text-ink">{csv(del.resources).join(", ")}</b>, on behalf of {del.principal || "…"}, until {dateTime(endOfDayUtc(del.expires))}. Anything else is outside this delegation: sensitive actions go to review and protected targets without an active delegation are blocked. Matching policy rules (for example, two-person review of <code>*.export</code>) still apply.</> : "Complete the fields above to see exactly what this grants."}
            </div>
            <Button type="submit" variant="primary" disabled={!!a.busy || !scope.ok}>{a.busy === "delegation.create" ? "Granting…" : "Grant delegation"}</Button>
          </form>
        )}
        {canEdit && !active && <p className="mt-3 text-sm text-ink-faint">This agent is {agent.status}. Credentials and delegations can be added to active agents only.</p>}
      </Section>
    </div>
  );
}
