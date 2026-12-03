import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { PersonaSelect } from "@/components/persona";
import { Sidebar } from "@/components/workspace/sidebar";
import { getRepo } from "@/lib/data";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function WorkspaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const repo = await getRepo(workspace);
  const o = await repo.overview();
  return (
    <div className="min-h-screen bg-void">
      <header className="sticky top-0 z-40 border-b border-line bg-void/80 backdrop-blur-xl">
        <div className="flex min-h-16 items-center justify-between gap-4 px-5">
          <div className="flex min-w-0 items-center gap-4">
            <Logo />
            <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
            <span className="hidden truncate text-sm text-ink-muted sm:block">{repo.workspace.name}</span>
            {repo.workspace.mode === "sample" && <span className="whitespace-nowrap rounded-full border border-warn/40 bg-warn/10 px-2.5 py-0.5 text-xs font-semibold text-warn">Sample data</span>}
          </div>
          <div className="flex items-center gap-3">
            <PersonaSelect id="persona-ws" className="hidden md:flex" />
            {repo.workspace.mode === "sample"
              ? <Link href="/login" className="text-sm font-medium text-ink-muted hover:text-ink">Sign in</Link>
              : <form action="/auth/signout" method="post"><button className="text-sm font-medium text-ink-muted hover:text-ink">Sign out</button></form>}
          </div>
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[272px_1fr]">
        <Sidebar slug={repo.workspace.slug} badges={{ approvals: o.awaitingReview, incidents: o.openIncidents }} />
        <main id="main" className="relative min-w-0 px-5 py-8 md:px-10 md:py-10">
          <div className="pointer-events-none absolute right-0 top-0 h-80 w-[50%] bg-[radial-gradient(closest-side,rgb(var(--accent-rgb)/0.08),transparent)]" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
