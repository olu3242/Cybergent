import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="cg-access-shell grid min-h-screen place-items-center px-5 text-center">
      <div className="cg-access-card glass-strong max-w-xl p-8"><div className="mb-6 flex justify-center"><Logo /></div>
        <p className="eyebrow">404</p>
        <h1 className="mt-2 text-3xl font-semibold">Nothing here, or nothing you can see.</h1>
        <p className="mt-3 text-ink-muted">Workspaces you are not a member of are indistinguishable from ones that do not exist.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3"><ButtonLink href="/" variant="primary">Home</ButtonLink><ButtonLink href="/w/demo/overview">Sample workspace</ButtonLink></div>
      </div>
    </main>
  );
}
