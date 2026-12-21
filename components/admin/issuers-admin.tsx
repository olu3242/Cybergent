"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, inputCls, Section, csv } from "@/components/admin/kit";

export type TrustedIssuer = {
  id: string; name: string; issuer: string; audience: string; jwks_uri: string; algorithms: string[];
  allowed_actions: string[]; allowed_resources: string[]; require_dpop: boolean; status: string; revision: number;
};
const empty = { name: "", issuer: "", audience: "", jwks_uri: "", algorithms: ["ES256", "RS256", "PS256", "EdDSA"], allowed_actions: [] as string[], allowed_resources: [] as string[], require_dpop: true, status: "active" };

export function IssuersAdmin({ slug, issuers, canEdit }: { slug: string; issuers: TrustedIssuer[]; canEdit: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<(typeof empty & { id?: string }) | null>(null);
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  async function save() {
    if (!form || busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/issuers`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        id: form.id, name: form.name, issuer: form.issuer, audience: form.audience, jwksUri: form.jwks_uri,
        algorithms: form.algorithms, allowedActions: form.allowed_actions, allowedResources: form.allowed_resources, requireDpop: form.require_dpop, status: form.status,
      }) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? "Issuer was not saved"); return; }
      setMessage("Saved. Trust changes invalidate earlier credentials and delegated authority; agents must verify again."); setForm(null); router.refresh();
    } catch { setMessage("Issuer service unavailable. Refresh to check whether the change was saved."); }
    finally { setBusy(false); }
  }
  return <Section title="Trusted external identity issuers" description="Identity verification and delegated authority remain separate. Empty authority lists allow identity verification only. Owners and security administrators manage trust. Key rotation applies on the next handshake." actions={canEdit && !form ? <Button size="sm" onClick={() => setForm({ ...empty })}>Add issuer</Button> : undefined}>
    {message && <p role="status" className="mb-4 text-sm text-ink-muted">{message}</p>}
    {!issuers.length && <p className="text-sm text-ink-muted">No trusted issuer configured. External identity verification is unavailable.</p>}
    <ul className="divide-y divide-line">{issuers.map((i) => <li key={i.id} className="flex flex-wrap justify-between gap-3 py-4"><div><h3 className="font-semibold">{i.name} · {i.status} · revision {i.revision}</h3><p className="break-all text-sm text-ink-muted">{i.issuer}</p><p className="text-sm text-ink-faint">{i.require_dpop ? "Proof of possession required" : "Bearer identity explicitly configured"} · {i.allowed_actions.length ? i.allowed_actions.join(", ") : "No delegated actions"}</p></div>{canEdit && i.status !== "revoked" && <Button size="sm" onClick={() => setForm({ ...i })}>Manage issuer</Button>}</li>)}</ul>
    {form && <form className="mt-4 space-y-4 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h3 className="font-semibold">{form.id ? "Update trusted issuer" : "Add trusted issuer"}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        {([ ["Name", "name"], ["HTTPS issuer", "issuer"], ["Audience", "audience"], ["HTTPS JWKS URL", "jwks_uri"] ] as const).map(([label, key]) => <Field key={key} label={label}>{(id) => <input id={id} required className={inputCls} value={form[key]} disabled={key === "issuer" && !!form.id} onChange={(e) => setForm({ ...form, [key]: e.currentTarget.value })} />}</Field>)}
        <Field label="Allowed actions" hint="Comma-separated explicit actions. Empty means no execution authority.">{(id, d) => <input id={id} aria-describedby={d} className={inputCls} value={form.allowed_actions.join(", ")} onChange={(e) => setForm({ ...form, allowed_actions: csv(e.currentTarget.value) })} />}</Field>
        <Field label="Allowed resources">{(id) => <input id={id} className={inputCls} value={form.allowed_resources.join(", ")} onChange={(e) => setForm({ ...form, allowed_resources: csv(e.currentTarget.value) })} />}</Field>
        <Field label="Status" hint="Revocation is permanent. Every trust edit invalidates existing credentials.">{(id, d) => <select id={id} aria-describedby={d} className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.currentTarget.value })}><option value="active">Active</option><option value="disabled">Disabled</option><option value="revoked">Revoked</option></select>}</Field>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={form.require_dpop} onChange={(e) => setForm({ ...form, require_dpop: e.currentTarget.checked })} />Require DPoP proof of possession</label>
      <p className="text-sm text-ink-faint">Saving trust changes immediately invalidates earlier identity credentials and delegations from this issuer.</p>
      <div className="flex gap-2"><Button disabled={busy} type="submit">{busy ? "Saving…" : "Save issuer"}</Button><Button type="button" onClick={() => setForm(null)}>Cancel</Button></div>
    </form>}
  </Section>;
}
