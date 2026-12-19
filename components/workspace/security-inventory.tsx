"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Finding = { id: string; stable_id: string; kind: string; severity: string; status: string; evidence: Record<string, unknown> };
type Inventory = { stable_id: string; observed_permissions: string[]; observed_tools: string[]; last_observed_at: string | null; discovery_confidence: string | null };
type Evidence = { id: string; kind: string; assurance: string; expires_at: string; revoked_at: string | null };
type Organization = { id: string; name: string; domain: string | null; assurance: string; status: string; expires_at: string | null; organization_evidence: Evidence[] };
const input = "rounded-lg border border-line bg-transparent px-3 py-2 text-sm";

export function SecurityInventory({ slug, canEdit }: { slug: string; canEdit: boolean }) {
  const [findings, setFindings] = useState<Finding[]>([]), [inventory, setInventory] = useState<Inventory[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]), [error, setError] = useState("");
  const [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const base = `/api/v1/workspaces/${encodeURIComponent(slug)}`;
  const refresh = useCallback(async () => {
    const responses = await Promise.all([fetch(`${base}/findings`), fetch(`${base}/organizations`)]);
    const [f, o] = await Promise.all(responses.map((r) => r.json()));
    if (!responses[0]?.ok || !responses[1]?.ok) throw new Error(f.error ?? o.error ?? "Unable to load security inventory");
    setFindings(f.findings); setInventory(f.inventory); setOrganizations(o.organizations);
  }, [base]);
  useEffect(() => { void refresh().catch((e: Error) => setError(e.message)); }, [refresh]);
  async function act(path: string, body: unknown, method = "POST") {
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await fetch(`${base}/${path}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Security operation failed");
      setNotice(data.type === "TXT" ? `Publish ${data.name} TXT ${data.value}. Challenge ID: ${data.id}. Expires: ${data.expiresAt}` : "Security record updated.");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Security operation failed"); }
    finally { setBusy(false); }
  }
  return <section className="glass mt-6 space-y-5 p-5" aria-label="Discovery findings and organizational assurance">
    <h2 className="text-lg font-semibold">Discovery and organizational evidence</h2>
    <p className="text-sm text-ink-muted">Source reports describe observed permissions and tools. Discovery never grants authority. Missing telemetry is a visibility limitation. OV-3 independent assurance is unavailable.</p>
    {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    {notice && <p role="status" className="break-words text-sm text-ink-muted">{notice}</p>}
    <details><summary className="cursor-pointer">Observed permission and tool inventory ({inventory.length})</summary>
      <ul className="mt-3 space-y-3">{inventory.map((a) => <li key={a.stable_id} className="rounded-lg border border-line p-3 text-sm">
        <b>{a.stable_id}</b> · {a.discovery_confidence ?? "No discovery confidence"} · {a.last_observed_at ?? "No telemetry"}
        <p>Permissions: {a.observed_permissions.join(", ") || "Not reported"}</p><p>Tools: {a.observed_tools.join(", ") || "Not reported"}</p>
      </li>)}</ul>
    </details>
    <details open><summary className="cursor-pointer">Security findings ({findings.length})</summary>
      {!findings.length && <p className="mt-3 text-sm text-ink-muted">No recorded findings. This does not establish safety or complete coverage.</p>}
      <ul className="mt-3 space-y-3">{findings.map((f) => <li key={f.id} className="rounded-lg border border-line p-3 text-sm">
        <b>{f.stable_id}</b> · {f.kind.replaceAll("_", " ")} · {f.severity} · {f.status}
        <pre role="region" aria-label="Finding evidence" tabIndex={0} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent mt-2 overflow-auto whitespace-pre-wrap text-xs text-ink-muted">{JSON.stringify(f.evidence, null, 2)}</pre>
        {canEdit && <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); void act("findings", { id: f.id, status: form.get("status"), evidence: form.get("evidence") }, "PATCH"); }}>
          <select name="status" aria-label={`Disposition for ${f.kind}`} className={input}><option value="reviewing">Reviewing</option><option value="resolved">Resolved</option><option value="accepted">Accepted residual risk</option></select>
          <input name="evidence" aria-label="Remediation evidence reference" required minLength={8} maxLength={1000} placeholder="Remediation evidence reference" className={input} />
          <Button type="submit" disabled={busy}>Record review</Button>
        </form>}
      </li>)}</ul>
    </details>
    <details><summary className="cursor-pointer">Organizational assurance ({organizations.length})</summary>
      {canEdit && <form className="my-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act("organizations", { action: "save", record: { name: f.get("name"), domain: f.get("domain"), assurance: "OV-0", status: "under_review" } }); }}>
        <input name="name" aria-label="Organization name" placeholder="Organization name" required maxLength={200} className={input} /><input name="domain" aria-label="Organization domain" placeholder="business.example" required maxLength={253} className={input} /><Button type="submit" disabled={busy}>Submit organization</Button>
      </form>}
      <ul className="mt-3 space-y-4">{organizations.map((o) => <li key={o.id} className="rounded-lg border border-line p-3 text-sm">
        <b>{o.name}</b> · {o.domain} · {o.assurance} · {o.expires_at && Date.parse(o.expires_at) < Date.now() ? "Expired" : o.status}
        {canEdit && <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void act("organizations", { action: "domain-start", id: o.id })}>Create DNS challenge</Button>
          {(["OV-1", "OV-2"] as const).map((level) => <Button key={level} disabled={busy} onClick={() => void act("organizations", { action: "save", record: { id: o.id, name: o.name, domain: o.domain ?? "", assurance: level, status: "verified", expiresAt: new Date(Date.now() + 86_400_000).toISOString() } })}>Assess {level}</Button>)}
        </div>}
        {canEdit && <>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void act("organizations", { action: "domain-verify", id: new FormData(e.currentTarget).get("challenge") }); }}>
            <input name="challenge" aria-label="DNS challenge ID" required placeholder="DNS challenge ID" className={input} /><Button type="submit" disabled={busy}>Verify DNS TXT</Button>
          </form>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act("organizations", { action: "submit", record: { organizationId: o.id, kind: f.get("kind"), source: f.get("source"), reference: f.get("reference"), assurance: "reported", expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() } }); }}>
            <select name="kind" aria-label="Organization evidence kind" className={input}><option value="business_registration">Business registration</option><option value="representative_authority">Representative authority</option></select>
            <input name="source" aria-label="Evidence source" placeholder="Evidence source" required maxLength={200} className={input} /><input name="reference" aria-label="Evidence reference" placeholder="Evidence reference" required maxLength={200} className={input} /><Button type="submit" disabled={busy}>Submit evidence</Button>
          </form>
          <p className="mt-2 text-xs text-ink-muted">A different owner or security administrator must review representative and registration evidence. Domain control alone does not prove business legitimacy.</p>
        </>}
        <ul className="mt-3 space-y-2">{o.organization_evidence.map((ev) => <li key={ev.id}>
          {ev.kind.replaceAll("_", " ")} · {ev.revoked_at ? "Revoked" : Date.parse(ev.expires_at) < Date.now() ? "Expired" : ev.assurance}
          {canEdit && !ev.revoked_at && <span className="ml-2 inline-flex flex-wrap gap-2">{ev.assurance === "reported" && ev.kind !== "domain_control" && <Button disabled={busy} onClick={() => void act("organizations", { action: "review", id: ev.id, approve: true })}>Independently approve</Button>}<Button disabled={busy} onClick={() => void act("organizations", { action: "revoke", id: ev.id })}>Revoke evidence</Button></span>}
        </li>)}</ul>
      </li>)}</ul>
    </details>
  </section>;
}
