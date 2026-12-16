import { ArrowRight, Fingerprint, KeyRound, Radar, ScrollText } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { HeroVisual } from "@/components/marketing/hero-visual";
import { HandshakeDemo } from "@/components/marketing/handshake-demo";
import { RoleCards } from "@/components/marketing/role-cards";
import { EarlyAccessForm } from "@/components/marketing/early-access";
import { Reveal } from "@/components/marketing/reveal";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, Glass } from "@/components/ui/primitives";
import { StatusChip } from "@/components/ui/status-chip";
import { Logo } from "@/components/logo";
import { handshakeScenarios } from "@/lib/data/sample";
import { deployment, env } from "@/lib/env";
import type { ReactNode } from "react";
import Link from "next/link";

function Section({ id, eyebrow, title, children, lead }: { id: string; eyebrow: string; title: ReactNode; lead?: string; children?: ReactNode }) {
  return (
    <section id={id} className="relative py-20 md:py-28">
      <div className="container">
        <Reveal>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="max-w-3xl text-3xl font-semibold md:text-[2.6rem]">{title}</h2>
          {lead && <p className="lead mt-4 max-w-3xl">{lead}</p>}
        </Reveal>
        {children && <div className="mt-10">{children}</div>}
      </div>
    </section>
  );
}

function Cards({ items, cols = 4 }: { items: { title: string; body: ReactNode; icon?: ReactNode }[]; cols?: 3 | 4 }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${cols === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
      {items.map((c, i) => (
        <Reveal key={c.title} delay={i * 0.05}>
          <Glass className="h-full transition duration-300 hover:border-accent/30">
            {c.icon && <div className="mb-4 inline-flex rounded-xl border border-line bg-accent/10 p-2.5 text-accent">{c.icon}</div>}
            <h3 className="text-lg font-semibold">{c.title}</h3>
            <div className="mt-2 text-[0.95rem] text-ink-muted">{c.body}</div>
          </Glass>
        </Reveal>
      ))}
    </div>
  );
}

function Steps({ steps, gates = [] }: { steps: [string, string][]; gates?: number[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map(([t, s], i) => (
        <Reveal key={t} delay={i * 0.04} as="li">
          <div className={`glass relative h-full p-5 pl-16 ${gates.includes(i) ? "border-ok/50 shadow-[0_0_0_1px_rgba(92,214,155,0.2)]" : ""}`}>
            <span className="absolute left-5 top-5 grid h-8 w-8 place-items-center rounded-full border border-line bg-raised font-mono text-sm font-bold text-accent">{i + 1}</span>
            <b className="block font-semibold">{t}</b>
            <span className="text-sm text-ink-muted">{s}</span>
            {gates.includes(i) && <span className="mt-2 block"><StatusChip label="Enforcement gate" tone="ok" /></span>}
          </div>
        </Reveal>
      ))}
    </ol>
  );
}

const COVERAGE: [string, boolean, boolean, boolean, boolean, string][] = [
  ["Inventory API", true, true, true, false, "Enforced"],
  ["Customer records API", true, true, true, true, "Enforced"],
  ["CRM activity feed", true, false, false, false, "Monitor only"],
  ["Partner identity issuer", false, true, false, false, "Verified"],
];

const FAQ: [string, string][] = [
  ["Does Cybergents replace my identity provider or agent platform?", "No. It is designed to work with them and to make its own decisions about authority and evidence."],
  ["Do outside agents have to register with Cybergents?", "No. Unknown agents can reach public resources. Protected actions require verifiable credentials and valid delegated authority."],
  ["If an agent's identity is verified, is it safe to let it act?", "No. Identity, authorization, and posture are judged separately, and trust is rechecked when conditions change."],
  ["What if a system can only be observed, not controlled?", "It is labeled monitor-only. Monitoring never counts as enforcement, and the gap shows in your coverage."],
  ["Can AI make the security decisions?", "Authorization and enforcement are deterministic rules. AI can help summarize and recommend, with human review, and the product works without it."],
  ["What does it cost?", "Pricing is not set. Early access partners help shape it."],
];

export default function Home() {
  const scenarios = handshakeScenarios();
  return (
    <>
      <div className="border-b border-line bg-surface/60 px-4 py-2 text-center text-sm text-ink-muted">
        {deployment.restricted ? "Protected preview · demonstration records · backend operations disabled" : "Illustrative product examples · operational coverage depends on your installed connections"}
      </div>
      <SiteHeader />

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="bg-grid absolute inset-0" aria-hidden="true" />
          <div className="pointer-events-none absolute left-1/2 top-[-20%] h-[640px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(var(--accent-rgb)/0.18),transparent)] blur-2xl" aria-hidden="true" />
          <div className="container relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.1fr_0.9fr]">
            <Reveal>
              <Eyebrow>AI agent security and accountability</Eyebrow>
              <h1 className="text-[2.6rem] font-semibold leading-[1.02] md:text-6xl lg:text-[4.1rem]">
                Know which agent acted, what it was allowed to do, and <span className="text-gradient">what really happened.</span>
              </h1>
              <p className="lead mt-6 max-w-2xl">
                AI agents now read your records, move money, and call your systems. Cybergents sits between those agents and your business: it verifies who an agent is, limits what it may do, asks the right people before sensitive actions, and keeps evidence that does not depend on the agent&apos;s own word.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="#early" variant="primary" size="lg">Request early access <ArrowRight className="h-4 w-4" /></ButtonLink>
                <ButtonLink href="/w/demo/overview" size="lg">Explore the workspace</ButtonLink>
              </div>
            </Reveal>
            <Reveal delay={0.15}><HeroVisual /></Reveal>
          </div>
        </section>

        <Section id="problem" eyebrow="The problem" title="Agents act faster than most businesses can see.">
          <Cards items={[
            { title: "Who is this?", body: "Agents arrive from partners, vendors, and your own tools. A name in a request proves nothing." },
            { title: "Who allowed it?", body: "Delegations drift, permissions pile up, and dormant agents keep access nobody remembers granting." },
            { title: "What actually happened?", body: "An agent saying \"done\" is a claim. Without independent evidence, you cannot investigate, dispute, or insure it." },
            { title: "Can you stop it?", body: "Stopping new work is not the same as knowing what is already in flight. Both need an answer." },
          ]} />
        </Section>

        <Section id="principle" eyebrow="The principle" title={<>Identity is not authorization. <span className="text-ink-muted">Authorization is not safety.</span></>}
          lead="Cybergents keeps four judgments separate, and never lets a good score on one hide a gap in another.">
          <Cards items={[
            { icon: <Fingerprint className="h-5 w-5" />, title: "Identity assurance", body: <><p className="flex flex-wrap gap-1.5"><StatusChip label="Verified" /><StatusChip label="Partial" /><StatusChip label="Unverified" tone="unk" /></p><p className="mt-3">Is this really that agent, from that organization?</p></> },
            { icon: <KeyRound className="h-5 w-5" />, title: "Authorization", body: <><p className="flex flex-wrap gap-1.5"><StatusChip label="Authorized" /><StatusChip label="Restricted" /><StatusChip label="Revoked" /></p><p className="mt-3">Is it allowed to do this exact thing, for this principal, right now?</p></> },
            { icon: <Radar className="h-5 w-5" />, title: "Security posture", body: <><p className="flex flex-wrap gap-1.5"><StatusChip label="Normal" /><StatusChip label="Elevated" /><StatusChip label="Insufficient evidence" /></p><p className="mt-3">Does its behavior and exposure look safe? No evidence is never read as safe.</p></> },
            { icon: <ScrollText className="h-5 w-5" />, title: "Evidence confidence", body: <><p className="flex flex-wrap gap-1.5"><StatusChip label="Verified" /><StatusChip label="Reported" /><StatusChip label="Unknown" /></p><p className="mt-3">Where did each fact come from, and can it be independently confirmed?</p></> },
          ]} />
        </Section>

        <section id="handshake" className="relative border-y border-line bg-surface/40 py-20 md:py-28">
          <div className="container">
            <Reveal>
              <Eyebrow>Security handshake · live engine, sample data</Eyebrow>
              <h2 className="max-w-3xl text-3xl font-semibold md:text-[2.6rem]">Pick a request and watch the decision form.</h2>
              <p className="lead mt-4 max-w-3xl">Every protected request is checked before it runs, for internal and external agents alike. Unknown agents are not assumed malicious; they just do not get protected access without proof. These results come from the same deterministic engine the workspace API uses.</p>
            </Reveal>
            <div className="mt-10"><HandshakeDemo scenarios={scenarios} /></div>
          </div>
        </section>

        <Section id="lifecycle" eyebrow="The lifecycle" title="Register once. Recheck for every assignment and every consequential action."
          lead="Continuous oversight wraps the loop: live activity, reporting freshness, as-of history, decision evidence, and traceability from agent to assignment to action.">
          <Steps gates={[2, 5]} steps={[
            ["Verify agent identity", "Check deployment and version"], ["Scope the assignment", "Set purpose, tools, and limits"],
            ["Authorize the assignment", "Check eligibility before dispatch"], ["Propose the exact action", "Pin the target and the change"],
            ["Confirm consent and approval", "Get each required decision"], ["Check and execute", "Recheck authority at the tool"],
            ["Verify the outcome", "Confirm or reconcile before any retry"], ["Close and review", "Record evidence and findings"],
          ]} />
        </Section>

        <Section id="approvals" eyebrow="Human authorization" title="The right people approve the exact action, not a vague intent.">
          <Cards items={[
            { title: "Tied to the request", body: "An approval covers one exact action, sealed by a hash of its target, amount and destination. Change any of them and the approval is void." },
            { title: "Independent reviewers", body: "Single, dual, or multi-person thresholds. The same person cannot fill two slots, and an agent never approves itself." },
            { title: "MFA that is fresh", body: "Sensitive decisions need a multifactor check from the last ten minutes, and the approver's authority is verified at the moment of deciding." },
            { title: "Expiry and escalation", body: "Approvals expire. Emergency exceptions are time-limited, narrow, logged, and still bound by restrictions that cannot be overridden." },
          ]} />
        </Section>

        <Section id="evidence" eyebrow="Evidence and honest coverage" title="We show what each connection can see, and what it cannot."
          lead="A system that only watches is never counted as protection. Every connection is labeled by what it can discover, verify, enforce, and confirm, so gaps are visible before they matter.">
          <Reveal>
            <div role="region" aria-label="Illustrative connection coverage" tabIndex={0} className="glass overflow-x-auto p-2">
              <table className="w-full min-w-[640px] text-left text-[0.95rem]">
                <thead><tr className="font-mono text-[0.72rem] uppercase tracking-wider text-ink-faint">
                  {["Connection (illustrative)", "Discover", "Verify", "Enforce", "Confirm outcome", "Coverage"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-line">
                  {COVERAGE.map(([n, ...rest]) => (
                    <tr key={n}><td className="px-4 py-3.5 font-medium">{n}</td>
                      {rest.slice(0, 4).map((v, i) => <td key={i} className={`px-4 py-3.5 ${v ? "text-ink" : "text-ink-faint"}`}>{v ? "Yes" : "No"}</td>)}
                      <td className="px-4 py-3.5"><StatusChip label={rest[4] as string} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
          <div className="mt-4"><Cards cols={3} items={[
            { title: "Verified", body: "Confirmed by a protected route or an approval record." },
            { title: "Reported", body: "Asserted by a provider or the agent. Labeled by source, never promoted to fact." },
            { title: "Unknown", body: "No authoritative receipt. Shown as a visibility gap, not as success." },
          ]} /></div>
        </Section>

        <Section id="containment" eyebrow="Incident response" title="When something looks wrong, stop it and account for what is in flight."
          lead="Four things are tracked separately: the local block, the connector's acknowledgment, the provider's revocation, and the reconciled outcome. A local stop is never presented as provider confirmation.">
          <Steps steps={[["Contain scope", "Block new work and invalidate grants"], ["Reconcile in-flight work", "Confirm downstream effects"], ["Verify recovery", "Check credentials and control state"], ["Resume after review", "Issue fresh grants for cleared scope only"]]} />
        </Section>

        <Section id="audit" eyebrow="Audit and assurance" title="An audit package built from evidence, with its limits stated.">
          <Cards cols={3} items={[
            { title: "What it contains", body: "Agent inventory, ownership, identity and authorization findings, approval effectiveness, incident history, policy changes, and visibility gaps." },
            { title: "How it is shared", body: "Redacted, time-limited, revocable sharing for auditors and partners, with machine-readable export. Evidence is hash-chained so tampering shows." },
            { title: "What it does not claim", body: "Mapping to NIST CSF, NIST AI RMF, or OWASP guidance supports your review. It is not certification, and it does not decide legal liability." },
          ]} />
          <div className="mt-6"><ButtonLink href="/w/demo/evidence">See the evidence screen <ArrowRight className="h-4 w-4" /></ButtonLink></div>
        </Section>

        <Section id="use-cases" eyebrow="Who it is for" title="Built for businesses without a security team."
          lead="Roles in the workspace: owner, security operator, analyst, approver, integration admin, auditor, and an external case contact who sees only what you explicitly share.">
          <Cards cols={3} items={[
            { title: "E-commerce and retail", body: <><b className="text-ink">External agent handshake.</b> Decide which outside agents may touch orders, customers, and refunds.</> },
            { title: "Accounting and professional services", body: <><b className="text-ink">Internal agent defense.</b> Stop unauthorized transactions, excess permissions, and compromised agents.</> },
            { title: "Healthcare, finance, legal, logistics", body: <><b className="text-ink">Audit package.</b> Show clients and insurers what your agents can do and what they did.</> },
          ]} />
        </Section>

        <Section id="roles" eyebrow="Choose your role" title="The workspace takes on the color of the person using it."
          lead="Each role has its own accent and its own short list of relevant screens. Pick yours to start there, or use “View as” in the header. The choice is remembered on this device.">
          <p id="persona-note" className="-mt-4 mb-6 max-w-3xl text-sm text-ink-faint">Appearance only. Choosing a role never grants access: permissions are enforced by the server. Status colors (allowed, blocked, review required, unknown) stay the same for every role.</p>
          <RoleCards />
        </Section>

        <Section id="interop" eyebrow="Interoperability" title="A trust layer, not another registry to join."
          lead="Cybergents is designed to work alongside your identity providers, agent platforms, API gateways, and agent protocols. Outside agents do not have to register first; open verification checks the credentials they present. Protocol metadata and self-declared names are treated as clues, never as proof.">
          <p className="text-sm text-ink-faint"><b className="text-ink-muted">Status:</b> integrations are in design. None has been verified live yet, and this page will say so until they are.</p>
        </Section>

        <Section id="status" eyebrow="Straight talk" title="What this site is, and is not.">
          <Cards cols={3} items={[
            { title: "It is", body: "A working prototype: a real decision engine and schema, shown with illustrative records and simulated actions so you can judge the experience." },
            { title: "It is not", body: "A shipping product, a security certification, a guarantee against attacks, or a legal opinion on responsibility." },
            { title: "Our rule", body: "We will not describe a capability as working until it has been tested, and we will say what remains untested." },
          ]} />
        </Section>

        <Section id="faq" eyebrow="Questions" title="Frequently asked">
          <div className="max-w-3xl divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{q}<span className="text-accent transition group-open:rotate-45" aria-hidden="true">+</span></summary>
                <p className="mt-3 text-ink-muted">{a}</p>
              </details>
            ))}
          </div>
        </Section>

        <section id="early" className="relative overflow-hidden border-t border-line py-20 md:py-28">
          <div className="pointer-events-none absolute bottom-[-30%] left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(var(--accent-rgb)/0.14),transparent)]" aria-hidden="true" />
          <div className="container relative grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal>
              <Eyebrow>Early access</Eyebrow>
              <h2 className="text-3xl font-semibold md:text-[2.6rem]">Help shape the first release.</h2>
              <p className="lead mt-4">Tell us where your agents work today. Your answers are used only to contact you about early access.</p>
            </Reveal>
            <Reveal delay={0.1}><EarlyAccessForm contactEmail={env.NEXT_PUBLIC_CONTACT_EMAIL} previewRestricted={deployment.restricted} /></Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface/50 py-12 text-sm text-ink-muted">
        <div className="container flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div><Logo /><p className="mt-3 max-w-xl">All data and actions on this site are illustrative. Cybergents does not claim security certification or formal compliance, and it does not determine legal liability. Evidence it produces can support investigations, disputes, and reviews.</p></div>
          <nav aria-label="Footer" className="flex gap-5"><Link className="link" href="/w/demo/overview">Workspace</Link><Link className="link" href="/login">Sign in</Link><a className="link" href="#faq">FAQ</a></nav>
        </div>
      </footer>
    </>
  );
}
