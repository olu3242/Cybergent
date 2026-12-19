"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Check, ConfirmButton, Field, Section, inputCls } from "@/components/admin/kit";
import { dateTime, titleCase } from "@/lib/format";
import type { OnboardingProfile } from "@/lib/onboarding/schema";
import type { OnboardingState } from "@/lib/onboarding/read";

type Challenge = { record_name: string; record_value: string; expires_at: string; authorized_until: string };
const lines = (value: string) => value.split("\n").map((v) => v.trim()).filter(Boolean);

export function OnboardingOperations({ slug, roles, sample, initialState = null }: { slug: string; roles: string[]; sample: boolean; initialState?: OnboardingState | null }) {
  const [state, setState] = useState<OnboardingState | null>(initialState), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Partial<OnboardingProfile>>(initialState?.profile.profile ?? {}), [challenge, setChallenge] = useState<Challenge | null>(null);
  const [inviteEmail, setInviteEmail] = useState(""), [inviteRole, setInviteRole] = useState("security_admin"), [invitationLink, setInvitationLink] = useState("");
  const offboarded = state?.current.state === "service_offboarded";
  const canManage = !sample && !offboarded && roles.some((r) => r === "owner" || r === "security_admin");
  const owner = !sample && !offboarded && roles.includes("owner"), endpoint = `/api/v1/workspaces/${encodeURIComponent(slug)}/onboarding`;
  const load = useCallback(async (replaceDraft = false) => {
    if (sample) return;
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Setup evidence unavailable");
      setState(body); if (replaceDraft) setDraft(body.profile?.profile ?? {});
    } catch (e) { setState(null); setError(e instanceof Error ? e.message : "Setup evidence unavailable"); }
  }, [endpoint, sample]);
  useEffect(() => { void load(true); }, [load]);
  async function change(body: Record<string, unknown>) {
    setBusy(true); setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Setup change refused");
      await load(body.operation === "save_profile"); return result;
    } catch (e) { setError(e instanceof Error ? e.message : "The response was interrupted. Reload the current checkpoint before retrying."); return null; }
    finally { setBusy(false); }
  }
  const profileValue = (key: "organization_name" | "domain") => function ProfileInput(id: string, describedBy?: string) { return <input id={id} aria-describedby={describedBy} className={inputCls} required maxLength={key === "domain" ? 253 : 120} disabled={!canManage || busy} value={draft[key] ?? ""} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />; };
  const textList = (key: "objectives" | "security_requirements") => function ProfileList(id: string, describedBy?: string) { return <textarea id={id} aria-describedby={describedBy} className={`${inputCls} min-h-24 py-3`} required maxLength={6000} disabled={!canManage || busy} value={(draft[key] ?? []).join("\n")} onChange={(e) => setDraft({ ...draft, [key]: e.target.value.split("\n") })} />; };
  const setApplication = (connectionId: string, values: Partial<OnboardingProfile["applications"][number]> | null) => {
    const applications = draft.applications ?? [], current = applications.find((a) => a.connection_id === connectionId);
    setDraft({ ...draft, applications: [...applications.filter((a) => a.connection_id !== connectionId), ...(values ? [{ connection_id: connectionId, classification: "standard" as const, assets: [], actions: [], resources: [], ...current, ...values }] : [])] });
  };
  if (sample) return <Section title="Resumable organization setup"><p className="text-sm text-ink-muted">The sample does not establish domain control, administrator verification, connector conformance or an activation record. Create your organization to begin an attributable setup.</p></Section>;
  return <>
    <Section title="Resumable organization setup" description="Save the business scope once. The existing durable workflow evaluates discovery, source freshness, posture and current connector evidence; independent reviews remain explicit." actions={<Button size="sm" disabled={busy} onClick={() => void load(true)}>Reload checkpoint</Button>}>
      {error && <p role="alert" className="mb-4 text-sm text-bad">{error}</p>}
      {offboarded && <p className="mb-4 text-sm text-ink-muted">Local service authority has been revoked. Retained setup history is available; reactivation requires a separately reviewed recovery. Downstream containment remains unverified.</p>}
      {!state ? <p className="text-sm text-ink-muted">Setup evidence is unavailable until this workspace and its onboarding migration are accessible.</p> : <>
        <p role="status" className="mb-4 text-sm">Current checkpoint: <strong>{titleCase(state.current.state)}</strong>. Domain control: {state.current.domain_control}. Legal organization identity: unverified.</p>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void change({ operation: "save_profile", revision: state.profile.revision, profile: { ...draft, objectives: lines((draft.objectives ?? []).join("\n")), security_requirements: lines((draft.security_requirements ?? []).join("\n")), applications: draft.applications ?? [], terms_version: "service-evaluation-v1", terms_accepted: draft.terms_accepted === true } }); }}>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Organization name">{profileValue("organization_name")}</Field><Field label="Public business domain" hint="A server-issued DNS TXT challenge establishes domain control separately.">{profileValue("domain")}</Field></div>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Business objectives" hint="One objective per line; up to 10.">{textList("objectives")}</Field><Field label="Security requirements" hint="One requirement per line; up to 20.">{textList("security_requirements")}</Field></div>
          <fieldset className="space-y-3"><legend className="mb-2 font-semibold">Applications and important assets</legend>
            {!state.connections.length && <p className="text-sm text-ink-muted">Configure a tenant-owned connection in Integrations first.</p>}
            {state.connections.map((connection) => {
              const app = draft.applications?.find((a) => a.connection_id === connection.id);
              return <div key={connection.id} className="space-y-3 rounded-xl border border-line p-4"><Check label={`${connection.name} · ${connection.status}`} checked={!!app} disabled={!canManage || busy} onChange={(selected) => setApplication(connection.id, selected ? {} : null)} />
                {app && <div className="grid gap-3 md:grid-cols-2"><Field label="Business importance">{(id) => <select id={id} className={inputCls} disabled={!canManage || busy} value={app.classification} onChange={(e) => setApplication(connection.id, { classification: e.target.value as typeof app.classification })}>{["standard", "important", "critical"].map((v) => <option key={v}>{v}</option>)}</select>}</Field>
                  {(["assets", "actions", "resources"] as const).map((key) => <Field key={key} label={titleCase(key)} hint={key === "actions" ? "Explicit action names separated by commas, such as load.assign. No wildcards." : "Explicit names separated by commas. Declaring scope grants no authority."}>{(id) => <input id={id} className={inputCls} required disabled={!canManage || busy} value={app[key].join(", ")} onChange={(e) => setApplication(connection.id, { [key]: e.target.value.split(",").map((v) => v.trim()) })} />}</Field>)}</div>}
              </div>;
            })}
          </fieldset>
          <Check label="I authorize scoped service evaluation under service-evaluation-v1" hint="Only the applications and read-only evidence described above. This does not supply protected-operation consent, payment authorization or deployment approval." checked={draft.terms_accepted === true} disabled={!canManage || busy} onChange={(accepted) => setDraft({ ...draft, terms_accepted: accepted })} />
          {canManage && <Button type="submit" variant="primary" disabled={busy}>Save setup</Button>}
        </form>
      </>}
    </Section>
    {state && <>
      <Section title="Verify domain control" description="A fresh-MFA administrator can authorize read-only checks of one pinned TXT challenge for 30 days. Publish the initial challenge within 15 minutes; the workflow checks it and renews observations while the authorization remains current.">
        {canManage && <ConfirmButton label="Issue DNS challenge" title="Authorize scoped DNS verification" body="Authorize only public TXT reads at your saved domain's challenge name for 30 days. DNS control does not verify legal organization identity." confirmLabel="Authorize and issue" disabled={busy} onConfirm={async () => { const result = await change({ operation: "issue_domain_challenge" }); if (result) setChallenge(result); }} />}
        {canManage && <div className="mt-3"><ConfirmButton label="Stop DNS checks" title="Revoke domain-check authorization" body="Stop future checks and invalidate current domain-control readiness. An already dispatched public DNS read cannot be recalled, but its stale result cannot become a new verification checkpoint." confirmLabel="Revoke authorization" disabled={busy} onConfirm={async () => { const result = await change({ operation: "revoke_domain_authorization" }); if (result) setChallenge(null); }} /></div>}
        {challenge && <div className="mt-4 space-y-2 rounded-xl border border-line p-4 text-sm"><p>Publish this TXT record. Its value is shown once.</p><dl><dt className="text-ink-muted">Name</dt><dd className="break-all font-mono">{challenge.record_name}</dd><dt className="mt-2 text-ink-muted">Value</dt><dd className="break-all font-mono">{challenge.record_value}</dd></dl><p>Initial deadline: {dateTime(challenge.expires_at)}. Read authorization ends {dateTime(challenge.authorized_until)}.</p></div>}
      </Section>
      <Section title="Independent administrator setup" description="The owner and security administrator must be different people, each with a confirmed email and enrolled MFA. Invitations are email-bound, expire after three days and are shared manually; no email is sent.">
        <div className="flex flex-wrap gap-2"><ButtonLink href={`/w/${slug}/people`}>Manage people and MFA</ButtonLink><ButtonLink href={`/w/${slug}/integrations`}>Configure integrations</ButtonLink></div>
        {owner && <form className="mt-4 grid items-end gap-3 md:grid-cols-3" onSubmit={async (e) => { e.preventDefault(); const result = await change({ operation: "invite_administrator", email: inviteEmail, role: inviteRole }); if (result?.invitation_token) setInvitationLink(`${window.location.origin}/onboarding/invitation#${result.invitation_token}`); }}><Field label="Recipient email">{(id) => <input id={id} className={inputCls} type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} disabled={busy} />}</Field><Field label="Role">{(id) => <select id={id} className={inputCls} value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} disabled={busy}>{["security_admin", "integration_admin", "approver", "auditor"].map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}</select>}</Field><Button type="submit" disabled={busy}>Invite · fresh MFA</Button></form>}
        {invitationLink && <p role="status" className="mt-4 break-all text-sm">Copy and privately share this one-time invitation with the named recipient: <span className="font-mono">{invitationLink}</span></p>}
        {state.invitations.map((invitation) => <div key={invitation.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm"><span>{invitation.email} · {titleCase(invitation.role)} · {invitation.accepted_at ? "Accepted" : invitation.revoked_at ? "Revoked" : `Expires ${dateTime(invitation.expires_at)}`}</span>{owner && !invitation.accepted_at && !invitation.revoked_at && <Button size="sm" disabled={busy} onClick={() => void change({ operation: "revoke_invitation", invitationId: invitation.id })}>Revoke invitation</Button>}</div>)}
      </Section>
      <Section title="Baseline and activation review" description="Monitoring readiness and locally verified protection are separate. Reachability and connector reports cannot qualify an enforcement route. Two different current role holders must review the exact evidence with fresh MFA.">
        <div className="grid gap-4 md:grid-cols-2">{(["base_blockers", "protection_blockers"] as const).map((key) => <div key={key}><h3 className="font-semibold">{key === "base_blockers" ? "Monitoring prerequisites" : "Additional protection prerequisites"}</h3>{state.current[key].length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">{state.current[key].map((item) => <li className="break-words" key={item}>{titleCase(item)}</li>)}</ul> : <p className="mt-2 text-sm text-ink-muted">Current prerequisites satisfied. Independent activation review is still required.</p>}</div>)}</div>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-ink-muted">{state.current.recommendations.map((item) => <li key={item}>{item}</li>)}</ul>
        {canManage && <div className="mt-5 flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void change({ operation: "refresh" })}>Resume evaluation</Button>{(["monitoring", "protection"] as const).map((target) => <ConfirmButton key={target} label={`Review ${target}`} title={`Review ${target} setup`} body="Prepare an exact setup proposal. Both independent reviewers also authorize one signed, redacted initial audit of this workspace, stored here only, within their ten-minute fresh-MFA window. No sharing, action permission or release approval is granted." confirmLabel="Prepare proposal" disabled={busy || !(target === "monitoring" ? state.current.monitoring_ready : state.current.protection_ready)} onConfirm={() => change({ operation: "propose_activation", target })} />)}</div>}
        {state.proposals.map((proposal) => <div key={proposal.id} className="mt-4 space-y-2 rounded-xl border border-line p-4 text-sm"><h3 className="font-semibold">{titleCase(proposal.target)} proposal · {proposal.votes.length} of 2 independent reviews</h3><p className="break-all font-mono text-xs">{proposal.binding_hash}</p><p>Expires {dateTime(proposal.expires_at)}. Includes one redacted, workspace-only initial audit; generation stays pending if signing is unavailable.</p><div className="flex flex-wrap gap-2">{(["owner", "security_admin"] as const).map((slot) => roles.includes(slot) && <ConfirmButton key={slot} label={slot === "owner" ? "Owner review" : "Security admin review"} title="Approve this exact setup evidence" body={`Approve proposal ${proposal.binding_hash}, its stated ${proposal.target} scope and one redacted workspace-only initial audit. A different person must fill the other role; fresh MFA is required. The worker rechecks every prerequisite before recording activation.`} confirmLabel="Approve exact proposal" disabled={busy || Date.parse(proposal.expires_at) <= Date.now() || proposal.votes.some((vote) => vote.slot === slot)} onConfirm={() => change({ operation: "approve_activation", proposalId: proposal.id, bindingHash: proposal.binding_hash, slot })} />)}</div></div>)}
        <p className="mt-4 text-sm text-ink-muted">Initial audit: {state.initial_audit?.status ?? "Awaiting approved activation"}. <a className="text-accent underline" href={`/w/${slug}/evidence`}>Inspect audit evidence</a>. Hosted validation is blocked. T32 remains unaccepted. Live enforcement and production remain NO-GO.</p>
      </Section>
    </>}
  </>;
}
