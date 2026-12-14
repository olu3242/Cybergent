import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { PageHeader } from "@/components/workspace/page-header";
import { IssuersAdmin, type TrustedIssuer } from "@/components/admin/issuers-admin";
import { getMyRoles, getRepo } from "@/lib/data";
import { OUTCOME_LABEL, OUTCOME_TONE } from "@/lib/engine/status";
import { supabaseServer } from "@/lib/supabase/server";

type P = { params: Promise<{ workspace: string }> };
export default async function Verification({ params }: P) {
  const repo = await getRepo((await params).workspace), s = repo.workspace.slug;
  const r = await repo.verification();
  const db = repo.workspace.mode === "live" ? await supabaseServer() : null;
  const roles = await getMyRoles(repo.workspace.id);
  const [issuerResult, historyResult] = db ? await Promise.all([
    db.from("trusted_identity_issuers").select("id,name,issuer,audience,jwks_uri,algorithms,allowed_actions,allowed_resources,require_dpop,status,revision").eq("workspace_id", repo.workspace.id).order("created_at", { ascending: false }),
    db.from("external_handshakes").select("id,subject,identity_assurance,delegation_recorded,verified_at,expires_at,revoked_at").eq("workspace_id", repo.workspace.id).order("verified_at", { ascending: false }).limit(50),
  ]) : [null, null];
  return (
    <>
      <PageHeader k="verification" mode={repo.workspace.mode} actions={<><ButtonLink variant="primary" href={r ? `/w/${s}/approvals/${r.ref}` : `/w/${s}/approvals`}>Open review</ButtonLink><ButtonLink href={`/w/${s}/integrations`}>View issuer integrations</ButtonLink></>} />
      {!r ? <p className="glass mt-8 p-8 text-center text-ink-muted">No external agent has requested protected access yet.</p> : (
        <section className="glass-strong ring-gradient mt-8 p-6" aria-labelledby="hs">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="hs" className="text-xl font-semibold">{r.agentName} · handshake</h2>
            <span className="font-mono text-xs text-ink-faint">{r.ref} · policy v{r.policyVersion}</span>
          </div>
          <p className="mt-1 text-ink-muted">Requested <b className="text-ink">{r.action}</b> on {r.resource}{r.recordCount ? ` (${r.recordCount} records)` : ""}{r.destination ? ` to ${r.destination}` : ""}.</p>
          <ul className="mt-4 divide-y divide-line">
            {r.checks.map((c) => <li key={c.key} className="flex items-start justify-between gap-4 py-3"><span><span className="font-medium">{c.label}</span><small className="block text-sm text-ink-muted">{c.detail}</small></span><StatusChip label={c.result} tone={c.tone} /></li>)}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white/[0.02] p-4">
            <StatusChip label={OUTCOME_LABEL[r.outcome]} tone={OUTCOME_TONE[r.outcome]} />
            <span className="text-ink-muted">{r.reasons.join(" ")}</span>
          </div>
        </section>
      )}
      {(issuerResult?.error || historyResult?.error) && <p role="alert" className="glass mt-6 p-4 text-sm">External verification records are unavailable. Identity verification remains unverified until configuration and database migrations are restored.</p>}
      <IssuersAdmin slug={s} issuers={(issuerResult?.data ?? []) as TrustedIssuer[]} canEdit={repo.workspace.mode === "live" && roles.some((role) => role === "owner" || role === "security_admin")} />
      <section className="glass mt-6 p-5" aria-labelledby="identity-history"><h2 id="identity-history" className="text-lg font-semibold">Cryptographic verification history</h2>
        <p className="mt-1 text-sm text-ink-muted">Cryptographic identity does not establish organizational ownership, delegated authority or cybersecurity safety.</p>
        {!historyResult?.data?.length ? <p className="mt-4 text-sm text-ink-faint">No verification history is available for this workspace.</p> : <ul className="mt-4 divide-y divide-line">{historyResult.data.map((h) => <li key={h.id} className="py-3"><p className="font-medium">{h.subject} · {h.revoked_at ? "Revoked" : new Date(h.expires_at) <= new Date() ? "Expired" : h.identity_assurance}</p><p className="text-sm text-ink-muted">{h.delegation_recorded ? "Signed delegation recorded" : "No delegated authority"} · verified {new Date(h.verified_at).toISOString()} · expires {new Date(h.expires_at).toISOString()}</p></li>)}</ul>}
      </section>
    </>
  );
}
