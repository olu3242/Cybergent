import { InvitationAcceptance } from "@/components/workspace/invitation-acceptance";

export default function InvitationPage() {
  return <main id="main" className="mx-auto max-w-xl px-6 py-16"><h1 className="font-head text-3xl font-semibold">Accept your workspace invitation</h1><p className="mt-3 text-sm text-ink-muted">Sign in with the confirmed email named in the invitation. The link grants only the named workspace role.</p><InvitationAcceptance /></main>;
}
