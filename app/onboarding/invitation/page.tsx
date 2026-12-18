import { Logo } from "@/components/logo";
import { InvitationAcceptance } from "@/components/workspace/invitation-acceptance";

export default function InvitationPage() {
  return <main id="main" className="cg-access-shell grid min-h-screen place-items-center px-5 py-12"><section className="cg-access-card glass-strong w-full max-w-xl p-8 md:p-10"><Logo /><h1 className="mt-7 font-head text-3xl font-semibold">Accept your workspace invitation</h1><p className="mt-3 text-sm text-ink-muted">Sign in with the confirmed email named in the invitation. The link grants only the named workspace role.</p><InvitationAcceptance /></section></main>;
}
