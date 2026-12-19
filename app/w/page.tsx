import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Workspace switcher. Without Supabase, everything routes to the sample workspace. */
export default async function Workspaces() {
  const db = await supabaseServer();
  if (!db) redirect("/w/demo/overview");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/w");
  const { data } = await db.from("workspaces").select("slug, name").order("name");
  if (!data?.length) redirect("/onboarding");
  if (data.length === 1) redirect(`/w/${data[0]!.slug}/overview`);
  return (
    <main id="main" className="cg-access-shell grid min-h-screen place-items-center px-5 py-12"><section className="cg-access-card glass-strong w-full max-w-xl p-8">
      <Logo />
      <h1 className="mt-8 text-2xl font-semibold">Choose a workspace</h1>
      <ul className="mt-6 space-y-3">{data.map((w) => <li key={w.slug}><Link className="glass block p-5 hover:border-accent/40" href={`/w/${w.slug}/overview`}>{w.name}<span className="block font-mono text-xs text-ink-faint">/{w.slug}</span></Link></li>)}</ul>
    </section></main>
  );
}
