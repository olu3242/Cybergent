"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { APPROVING_ROLES, INVOICE_EXPORT_SCENARIO, Rules, type RuleInput } from "@/lib/admin/schemas";
import type { PolicyAdminView, PolicyFull } from "@/lib/data/types";
import type { Decision, RuleResponse, Sensitivity, WorkspaceRole } from "@/lib/engine/types";
import { dateTime, ROLE_LABEL } from "@/lib/format";
import { Check, ConfirmButton, csv, ErrorNote, Field, inputCls, Section, SuccessNote, useAdmin } from "./kit";

const RESP: Record<RuleResponse, string> = { allow: "Allow", review: "Require review", block: "Block", monitor: "Monitor only", restricted: "Restricted" };
const SENS: Sensitivity[] = ["public", "internal", "protected", "sensitive"];
type Tri = "" | "yes" | "no";
interface UiRule {
  key: string; name: string; condition: string; priority: number; response: RuleResponse; actions: string; resources: string; sensitivity: Sensitivity[];
  minAmount: string; minRecords: string; outsideDelegation: Tri; unverifiedIdentity: Tri; slots: WorkspaceRole[];
  remind: string; backup: "" | WorkspaceRole; escalate: string;
}
const tri = (b: boolean | undefined): Tri => (b === undefined ? "" : b ? "yes" : "no");
const fromTri = (t: Tri) => (t === "" ? undefined : t === "yes");
let seq = 0;
const fromRule = (r: RuleInput): UiRule => ({
  key: `r${seq++}`, name: r.name, condition: r.condition, priority: r.priority, response: r.response,
  actions: (r.match.actions ?? []).join(", "), resources: (r.match.resources ?? []).join(", "), sensitivity: r.match.sensitivity ?? [],
  minAmount: r.match.minAmount?.toString() ?? "", minRecords: r.match.minRecords?.toString() ?? "",
  outsideDelegation: tri(r.match.outsideDelegation), unverifiedIdentity: tri(r.match.unverifiedIdentity), slots: r.approver_roles as WorkspaceRole[],
  remind: r.escalation?.remindBeforeMinutes?.toString() ?? "", backup: r.escalation?.backupRole ?? "", escalate: r.escalation?.escalateBeforeMinutes?.toString() ?? "",
});
function toRule(u: UiRule): RuleInput {
  const match: RuleInput["match"] = {};
  if (csv(u.actions).length) match.actions = csv(u.actions);
  if (csv(u.resources).length) match.resources = csv(u.resources);
  if (u.sensitivity.length) match.sensitivity = u.sensitivity;
  if (u.minAmount !== "") match.minAmount = Number(u.minAmount);
  if (u.minRecords !== "") match.minRecords = Number(u.minRecords);
  if (u.outsideDelegation) match.outsideDelegation = fromTri(u.outsideDelegation);
  if (u.unverifiedIdentity) match.unverifiedIdentity = fromTri(u.unverifiedIdentity);
  const review = u.response === "review";
  const escalation: RuleInput["escalation"] = review && u.remind !== "" ? {
    remindBeforeMinutes: Number(u.remind),
    ...(u.backup ? { backupRole: u.backup as NonNullable<RuleInput["escalation"]>["backupRole"], escalateBeforeMinutes: Number(u.escalate) } : {}),
  } : null;
  return { name: u.name, condition: u.condition, priority: Number(u.priority), response: u.response, match,
    required_approvals: review ? u.slots.length : 0, approver_roles: (review ? u.slots : []) as RuleInput["approver_roles"], escalation };
}
const TEMPLATE: RuleInput = { name: "Invoice export", condition: "Sensitive export of 10 or more invoices", priority: 10, response: "review",
  match: { actions: ["*.export"], sensitivity: ["sensitive", "protected"], minRecords: 10 }, required_approvals: 2, approver_roles: ["approver", "security_admin"] };

function describe(r: RuleInput) {
  const m = r.match, parts = [
    m.actions && `action ${m.actions.join(" or ")}`, m.resources && `resource ${m.resources.join(" or ")}`, m.sensitivity && `${m.sensitivity.join("/")} data`,
    m.minAmount != null && `amount ≥ ${m.minAmount.toLocaleString()}`, m.minRecords != null && `${m.minRecords}+ records`,
    m.outsideDelegation != null && (m.outsideDelegation ? "outside delegation" : "inside delegation"), m.unverifiedIdentity != null && (m.unverifiedIdentity ? "unverified identity" : "verified identity"),
  ].filter(Boolean);
  const who = r.response === "review" ? ` → ${r.required_approvals === 2 ? "two people" : "one person"}: ${r.approver_roles.map((x) => ROLE_LABEL[x]).join(" + ")}` : "";
  const e = r.response === "review" ? r.escalation : null;
  const esc = e ? `. Remind ${e.remindBeforeMinutes} min before expiry${e.backupRole ? `; tell ${ROLE_LABEL[e.backupRole]} ${e.escalateBeforeMinutes} min before (no vote granted)` : ""}` : "";
  return `${parts.length ? "When " + parts.join(", ") : "Every request"}: ${RESP[r.response].toLowerCase()}${who}${esc}`;
}

export function PolicyAdmin({ slug, view, canEdit, agents }: { slug: string; view: PolicyAdminView; canEdit: boolean; agents: { stableId: string; name: string }[] }) {
  const a = useAdmin(slug);
  const [done, setDone] = useState("");
  const nextVersion = Math.max(0, ...view.versions.map((v) => v.version)) + 1;
  return (
    <>
      {done && <div className="mt-6"><SuccessNote>{done}</SuccessNote></div>}
      <Section title="Versions" description="Active versions are immutable. Every decision records the version that governed it, so changes never rewrite history.">
        <ul className="divide-y divide-line rounded-xl border border-line">
          {view.versions.map((v) => (
            <li key={v.version} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div><span className="font-mono font-semibold">v{v.version}</span> <span className="text-ink-muted">· {v.name}</span></div>
              <div className="flex items-center gap-3 text-sm text-ink-faint">
                {v.publishedAt && <span>published {dateTime(v.publishedAt)}</span>}{v.retiredAt && <span>retired {dateTime(v.retiredAt)}</span>}
                <StatusChip label={{ active: "Active", draft: "Draft", retired: "Retired" }[v.status]} tone={v.status === "active" ? "ok" : v.status === "draft" ? "warn" : "mute"} />
              </div>
            </li>
          ))}
        </ul>
        {canEdit && !view.draft && (
          <div className="mt-4"><ErrorNote error={a.error} />
            <Button variant="primary" className="mt-2" disabled={!!a.busy} onClick={async () => { if (await a.run("policy.draft", {})) setDone(`Draft v${nextVersion} created from v${view.active?.version ?? "–"}.`); }}>
              {a.busy ? "Creating…" : `Start draft v${nextVersion}${view.active ? ` from v${view.active.version}` : ""}`}</Button></div>
        )}
      </Section>
      {canEdit && view.draft && <DraftEditor key={view.draft.id + ":" + view.draft.revision} slug={slug} draft={view.draft} active={view.active} agents={agents} onDone={setDone} />}
    </>
  );
}

function DraftEditor({ slug, draft, active, agents, onDone }: { slug: string; draft: PolicyFull; active: PolicyFull | null; agents: { stableId: string; name: string }[]; onDone: (s: string) => void }) {
  const a = useAdmin(slug), pv = useAdmin(slug);
  const [name, setName] = useState(draft.name);
  const [rules, setRules] = useState<UiRule[]>(() => draft.rules.map(fromRule));
  const [dirty, setDirty] = useState(false);
  const parsed = useMemo(() => Rules.safeParse(rules.map(toRule)), [rules]);
  const issues = parsed.success ? [] : parsed.error.issues.map((i) => ({ path: `rule ${Number(i.path[0]) + 1}${i.path.length > 1 ? " · " + i.path.slice(1).join(".") : ""}`, message: i.message }));
  const edit = (k: string, patch: Partial<UiRule>) => { setRules((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r))); setDirty(true); };

  const [sc, setSc] = useState({ agentStableId: agents[0]?.stableId ?? "", credentialPresented: true, ...INVOICE_EXPORT_SCENARIO, amount: "" });
  const [preview, setPreview] = useState<{ draft: Decision; active: Decision | null; agent: { name: string; identity: string } } | null>(null);

  async function save() {
    if (!parsed.success) return;
    if (await a.run("policy.save", { policyId: draft.id, revision: draft.revision, name, rules: parsed.data })) onDone(`Draft v${draft.version} saved.`);
  }
  async function runPreview() {
    if (!parsed.success) return;
    const r = await pv.run<typeof preview>("policy.preview", { rules: parsed.data, scenario: {
      agentStableId: sc.agentStableId || undefined, credentialPresented: sc.credentialPresented, action: sc.action, resource: sc.resource, sensitivity: sc.sensitivity,
      destination: sc.destination || undefined, recordCount: sc.recordCount === undefined || Number.isNaN(Number(sc.recordCount)) ? undefined : Number(sc.recordCount), amount: sc.amount === "" ? undefined : Number(sc.amount),
    } }, { refresh: false });
    if (r) setPreview(r);
  }
  const ruleName = (d: Decision, which: "draft" | "active") => d.matchedRuleIds.map((id) => which === "draft" ? rules[Number(id.split("-")[1])]?.name : active?.rules.find((x) => x.id === id)?.name).filter(Boolean).join(", ") || "None";

  return (
    <>
      <Section title={`Draft v${draft.version}`} description="Edit, preview, then publish. Publishing makes this version govern every new decision; requests already decided keep citing their version."
        actions={<ConfirmButton danger label="Discard draft" disabled={!!a.busy} title={`Discard draft v${draft.version}?`} confirmLabel="Discard" body="The draft and its rules are deleted. The active version is unchanged."
          onConfirm={async () => { if (await a.run("policy.discard", { policyId: draft.id })) onDone(`Draft v${draft.version} discarded.`); }} />}>
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-4">
          <Field label="Policy name">{(id) => <input id={id} className={inputCls} required maxLength={120} value={name} onChange={(e) => { setName(e.currentTarget.value); setDirty(true); }} />}</Field>
          <ol className="space-y-3">
            {rules.map((r, i) => (
              <li key={r.key} className="rounded-xl border border-line bg-white/[0.02] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-ink-faint">Rule {i + 1}</span>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Remove rule ${i + 1}`} disabled={rules.length === 1} onClick={() => { setRules(rules.filter((x) => x.key !== r.key)); setDirty(true); }}>Remove</Button>
                </div>
                <div className="grid gap-3 md:grid-cols-6">
                  <Field label="Name" className="md:col-span-2">{(id) => <input id={id} className={inputCls} value={r.name} maxLength={80} onChange={(e) => edit(r.key, { name: e.currentTarget.value })} />}</Field>
                  <Field label="Condition (shown to reviewers)" className="md:col-span-3">{(id) => <input id={id} className={inputCls} value={r.condition} maxLength={200} onChange={(e) => edit(r.key, { condition: e.currentTarget.value })} />}</Field>
                  <Field label="Priority" hint="Lower runs first">{(id, d) => <input id={id} aria-describedby={d} type="number" min={0} max={1000} className={inputCls} value={r.priority} onChange={(e) => edit(r.key, { priority: Number(e.currentTarget.value) })} />}</Field>
                  <Field label="Actions" hint="Patterns allowed, e.g. *.export" className="md:col-span-2">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} value={r.actions} onChange={(e) => edit(r.key, { actions: e.currentTarget.value })} />}</Field>
                  <Field label="Resources" hint="Blank = any" className="md:col-span-2">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} value={r.resources} onChange={(e) => edit(r.key, { resources: e.currentTarget.value })} />}</Field>
                  <Field label="Min records">{(id) => <input id={id} type="number" min={0} className={inputCls} value={r.minRecords} onChange={(e) => edit(r.key, { minRecords: e.currentTarget.value })} />}</Field>
                  <Field label="Min amount">{(id) => <input id={id} type="number" min={0} className={inputCls} value={r.minAmount} onChange={(e) => edit(r.key, { minAmount: e.currentTarget.value })} />}</Field>
                  <fieldset className="md:col-span-3"><legend className="mb-1.5 text-sm font-semibold">Data sensitivity (blank = any)</legend>
                    <div className="grid grid-cols-2 gap-2">{SENS.map((s) => <Check key={s} label={s[0]!.toUpperCase() + s.slice(1)} checked={r.sensitivity.includes(s)} onChange={(v) => edit(r.key, { sensitivity: v ? [...r.sensitivity, s] : r.sensitivity.filter((x) => x !== s) })} />)}</div></fieldset>
                  <Field label="Delegation" className="md:col-span-1">{(id) => <select id={id} className={inputCls} value={r.outsideDelegation} onChange={(e) => edit(r.key, { outsideDelegation: e.currentTarget.value as Tri })}><option value="">Any</option><option value="yes">Outside</option><option value="no">Inside</option></select>}</Field>
                  <Field label="Identity" className="md:col-span-2">{(id) => <select id={id} className={inputCls} value={r.unverifiedIdentity} onChange={(e) => edit(r.key, { unverifiedIdentity: e.currentTarget.value as Tri })}><option value="">Any</option><option value="yes">Unverified only</option><option value="no">Verified only</option></select>}</Field>
                  <Field label="Response" className="md:col-span-2">{(id) => (
                    <select id={id} className={inputCls} value={r.response} onChange={(e) => { const resp = e.currentTarget.value as RuleResponse; edit(r.key, { response: resp, slots: resp === "review" ? (r.slots.length ? r.slots : ["approver", "security_admin"]) : [] }); }}>
                      {Object.entries(RESP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>)}</Field>
                  {r.response === "review" && <>
                    <Field label="Reviewers" className="md:col-span-1">{(id) => (
                      <select id={id} className={inputCls} value={r.slots.length} onChange={(e) => edit(r.key, { slots: e.currentTarget.value === "1" ? [r.slots[0] ?? "approver"] : [r.slots[0] ?? "approver", r.slots[1] ?? "security_admin"] })}>
                        <option value={1}>One person</option><option value={2}>Two people</option></select>)}</Field>
                    {r.slots.map((slot, j) => (
                      <Field key={j} label={`Slot ${j + 1} role`} className="md:col-span-1">{(id) => (
                        <select id={id} className={inputCls} value={slot} onChange={(e) => edit(r.key, { slots: r.slots.map((x, k) => (k === j ? (e.currentTarget.value as WorkspaceRole) : x)) })}>
                          {APPROVING_ROLES.map((x) => <option key={x} value={x}>{ROLE_LABEL[x]}</option>)}</select>)}</Field>
                    ))}
                    <Field label="Remind (min before expiry)" hint="Blank = no escalation" className="md:col-span-2">{(id, d) => <input id={id} aria-describedby={d} type="number" min={1} max={1440} className={inputCls} value={r.remind} onChange={(e) => edit(r.key, { remind: e.currentTarget.value, ...(e.currentTarget.value === "" ? { backup: "", escalate: "" } : {}) })} />}</Field>
                    <Field label="Backup reviewer role" hint="Notified only; voting still needs a slot role" className="md:col-span-2">{(id, d) => (
                      <select id={id} aria-describedby={d} className={inputCls} value={r.backup} disabled={r.remind === ""} onChange={(e) => edit(r.key, { backup: e.currentTarget.value as UiRule["backup"], escalate: e.currentTarget.value ? (r.escalate || "5") : "" })}>
                        <option value="">None</option>{APPROVING_ROLES.map((x) => <option key={x} value={x}>{ROLE_LABEL[x]}</option>)}</select>)}</Field>
                    <Field label="Escalate (min before expiry)" className="md:col-span-2">{(id) => <input id={id} type="number" min={1} max={1440} className={inputCls} value={r.escalate} disabled={!r.backup} onChange={(e) => edit(r.key, { escalate: e.currentTarget.value })} />}</Field>
                  </>}
                </div>
                {parsed.success && <p className="mt-3 text-sm text-ink-faint">{describe(parsed.data[i]!)}</p>}
              </li>
            ))}
          </ol>
          <Button type="button" onClick={() => { setRules([...rules, fromRule(TEMPLATE)]); setDirty(true); }} disabled={rules.length >= 50}>Add rule</Button>
          {issues.length > 0 && <ErrorNote error={{ kind: "validation", message: "Fix these before saving or previewing.", issues }} />}
          <ErrorNote error={a.error} />
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button type="submit" variant="primary" disabled={!!a.busy || !parsed.success || !dirty}>{a.busy === "policy.save" ? "Saving…" : dirty ? "Save draft" : "Saved"}</Button>
            <ConfirmButton size="md" label={`Publish v${draft.version}`} disabled={!!a.busy || dirty || !parsed.success} title={`Publish policy v${draft.version}?`} confirmLabel="Publish"
              body={<>v{draft.version} becomes the only active version{active ? `, replacing v${active.version}` : ""}, for every new decision. Requests already decided keep citing the version that governed them. If someone publishes first, this is refused and you can review again.</>}
              onConfirm={async () => { const r = await a.run<{ version: number }>("policy.publish", { policyId: draft.id, expectedActive: active?.version ?? null }); if (r) onDone(`Policy v${r.version} is now active.`); }} />
            {dirty && <span className="text-sm text-warn">Unsaved changes: save before publishing.</span>}
          </div>
        </form>
      </Section>

      <Section title="Preview" description="Evaluates the editor's current rules and the active version with the production decision engine. Nothing is recorded and no request is created.">
        <form className="grid gap-3 md:grid-cols-6" onSubmit={(e) => { e.preventDefault(); void runPreview(); }}>
          <Field label="Agent" className="md:col-span-2">{(id) => <select id={id} className={inputCls} value={sc.agentStableId} onChange={(e) => setSc({ ...sc, agentStableId: e.currentTarget.value })}>
            <option value="">Unregistered caller</option>{agents.map((x) => <option key={x.stableId} value={x.stableId}>{x.name} · {x.stableId}</option>)}</select>}</Field>
          <Field label="Action" className="md:col-span-2">{(id) => <input id={id} className={inputCls} value={sc.action} onChange={(e) => setSc({ ...sc, action: e.currentTarget.value })} />}</Field>
          <Field label="Resource" className="md:col-span-2">{(id) => <input id={id} className={inputCls} value={sc.resource} onChange={(e) => setSc({ ...sc, resource: e.currentTarget.value })} />}</Field>
          <Field label="Sensitivity" className="md:col-span-2">{(id) => <select id={id} className={inputCls} value={sc.sensitivity} onChange={(e) => setSc({ ...sc, sensitivity: e.currentTarget.value as typeof sc.sensitivity })}>{SENS.map((s) => <option key={s} value={s}>{s}</option>)}</select>}</Field>
          <Field label="Records">{(id) => <input id={id} type="number" min={0} className={inputCls} value={sc.recordCount} onChange={(e) => setSc({ ...sc, recordCount: Number(e.currentTarget.value) })} />}</Field>
          <Field label="Amount">{(id) => <input id={id} type="number" min={0} className={inputCls} value={sc.amount} onChange={(e) => setSc({ ...sc, amount: e.currentTarget.value })} />}</Field>
          <div className="md:col-span-2"><Check label="Gateway presents a registered credential" checked={sc.credentialPresented} onChange={(v) => setSc({ ...sc, credentialPresented: v })} /></div>
          <div className="flex items-end md:col-span-6"><Button type="submit" disabled={!!pv.busy || !parsed.success}>{pv.busy ? "Evaluating…" : "Run preview"}</Button></div>
        </form>
        <div className="mt-3"><ErrorNote error={pv.error} /></div>
        {preview && (
          <div className="mt-4 grid gap-4 md:grid-cols-2" aria-live="polite">
            {([["active", preview.active, active ? `Active v${active.version}` : "No active version"], ["draft", preview.draft, `Draft v${draft.version} (unsaved edits included)`]] as const).map(([which, d, label]) => (
              <div key={which} className="rounded-xl border border-line p-4">
                <div className="mb-2 font-mono text-[0.7rem] uppercase tracking-wider text-ink-faint">{label}</div>
                {!d ? <p className="text-sm text-ink-muted">Nothing to compare.</p> : <>
                  <StatusChip label={d.outcome === "review_required" ? (d.requiredApprovals >= 2 ? "Two approvals" : "Review required") : d.outcome === "allowed" ? "Allowed" : "Blocked"} />
                  {d.requiredApprovals > 0 && <p className="mt-2 text-sm text-ink-muted">Reviewers: {d.approverRoles.map((r) => ROLE_LABEL[r]).join(" + ")} (distinct people)</p>}
                  <p className="mt-1 text-sm text-ink-muted">Matched: {ruleName(d, which)}</p>
                  <ul className="mt-2 list-disc pl-5 text-sm text-ink-muted">{d.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
                </>}
              </div>
            ))}
            <p className="text-sm text-ink-faint md:col-span-2">Agent: {preview.agent.name} · identity {preview.agent.identity}. Preview assumes an enforcing connection.</p>
          </div>
        )}
      </Section>
    </>
  );
}
