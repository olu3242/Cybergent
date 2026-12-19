import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Button, ButtonLink } from "@/components/ui/button";
import { supabaseServer } from "@/lib/supabase/server";
import { deployment } from "@/lib/env";
import { createWorkspace } from "./actions";

export const metadata: Metadata = { title: "Create a workspace", robots: { index: false } };

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const db = await supabaseServer();
  if (!db) return (
    <main id="main" className="cg-access-shell grid min-h-screen place-items-center px-5 py-12">
      <section className="cg-access-card glass-strong w-full max-w-lg space-y-4 p-8 md:p-10">
        <Logo /><h1 className="text-2xl font-semibold">Workspace registration is unavailable</h1>
        <p className="text-ink-muted">{deployment.restricted ? "This protected preview keeps backend operations disabled while isolated staging is configured." : "This deployment has no configured workspace backend."} Registration has not been submitted.</p>
        <ButtonLink href="/w/demo/overview" variant="primary">Explore the sample workspace</ButtonLink>
        <p className="text-sm text-ink-muted">Demonstration records do not establish hosted protection or acceptance.</p>
      </section>
    </main>
  );
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/onboarding");
  const { error } = await searchParams;
  const field = "min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-ink focus:border-accent focus:outline-none";
  return (
    <main id="main" className="cg-access-shell grid min-h-screen place-items-center px-5">
      <form action={createWorkspace} className="cg-access-card glass-strong w-full max-w-lg space-y-4 p-8 md:p-10">
        <Logo />
        <h1 className="pt-4 text-2xl font-semibold">Create your workspace</h1>
        <p className="text-ink-muted">Use your confirmed account to become the workspace owner. Setup resumes from saved checkpoints; domain control, administrator MFA and independent activation review are checked separately.</p>
        <div><label htmlFor="name" className="mb-1.5 block text-sm font-semibold">Business name</label><input id="name" name="name" required maxLength={120} className={field} /></div>
        <div><label htmlFor="slug" className="mb-1.5 block text-sm font-semibold">Workspace address</label><input id="slug" name="slug" required pattern="[a-z0-9][a-z0-9-]{1,40}" placeholder="acme" className={field} /><small className="text-ink-faint">Lowercase letters, numbers and dashes.</small></div>
        {error && <div className="space-y-2"><p role="alert" className="text-bad">{error}</p><ButtonLink href="/w">View your workspaces</ButtonLink></div>}
        <Button variant="primary" className="w-full" type="submit">Create workspace</Button>
      </form>
    </main>
  );
}
