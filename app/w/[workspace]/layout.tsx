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
      <header className="cg-workspace-header sticky top-0 z-40 border-b">
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 md:px-5">
          <div className="flex min-w-0 items-center gap-4">
            <Logo onDark />
            <span className="hidden cg-header-separator h-5 w-px sm:block" aria-hidden="true" />
            <span className="cg-header-text hidden truncate text-sm sm:block">{repo.workspace.name}</span>
            {repo.workspace.mode === "sample" && <span className="cg-header-sample whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold">Sample data</span>}
          </div>
          <div className="flex items-center gap-3">
            <PersonaSelect id="persona-ws" className="hidden md:flex" />
            {repo.workspace.mode === "sample"
              ? <Link href="/login" className="cg-header-text whitespace-nowrap text-sm font-medium">Sign in</Link>
              : <form action="/auth/signout" method="post"><button className="cg-header-text whitespace-nowrap text-sm font-medium">Sign out</button></form>}
          </div>
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[264px_1fr]">
        <Sidebar slug={repo.workspace.slug} badges={{ approvals: o.awaitingReview, incidents: o.openIncidents }} />
        <main id="main" className="relative min-w-0 px-5 py-8 md:px-10 md:py-10">
          <div className="pointer-events-none absolute right-0 top-0 h-80 w-[50%] bg-[radial-gradient(closest-side,rgb(var(--accent-rgb)/0.035),transparent)]" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
