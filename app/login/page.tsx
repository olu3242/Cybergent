import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { deployment, supabaseConfigured } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main id="main" className="cg-access-shell relative grid min-h-screen place-items-center overflow-hidden px-5">
      <div className="bg-grid absolute inset-0" aria-hidden="true" />
      <div className="cg-access-card glass-strong relative w-full max-w-lg p-8 md:p-10">
        <Logo />
        <h1 className="mt-7 text-3xl font-semibold">Sign in to your workspace</h1>
        {supabaseConfigured ? (
          <>
            <p className="mt-2 text-ink-muted">We will email you a one-time sign-in link. Approving sensitive actions also needs a multifactor check.</p>
            <LoginForm next={next ?? "/w"} />
          </>
        ) : (
          <>
            <p className="mt-2 text-ink-muted">{deployment.restricted ? "This protected preview has no active backend connection. Sign-in and live workspace operations are disabled until isolated staging is configured." : "Live workspaces are not enabled on this deployment yet."} The sample workspace shows illustrative records.</p>
            <ButtonLink href="/w/demo/overview" variant="primary" className="mt-6 w-full">Open the sample workspace</ButtonLink>
          </>
        )}
      </div>
    </main>
  );
}
