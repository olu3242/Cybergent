"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Activity, AlertOctagon, Bell, BookCheck, Boxes, ChevronDown, Fingerprint, Gauge, Inbox, KeyRound, Plug, Settings2, ShieldCheck, Users, Workflow, BadgeCheck, HeartPulse, Bot, CreditCard, LifeBuoy, SlidersHorizontal } from "lucide-react";
import { usePersona } from "@/components/persona";
import { GROUPS, SCREENS, type ScreenKey } from "@/lib/nav";
import { cn } from "@/lib/cn";

const ICON: Record<ScreenKey, typeof Gauge> = {
  overview: Gauge, setup: Settings2, agents: Boxes, verification: Fingerprint, policies: ShieldCheck, approvals: Inbox, automations: Workflow,
  activity: Activity, incidents: AlertOctagon, notifications: Bell, evidence: BookCheck, integrations: Plug, keys: KeyRound, people: Users,
  passports: BadgeCheck, posture: HeartPulse, workforce: Bot, billing: CreditCard, support: LifeBuoy, settings: SlidersHorizontal,
};

export function Sidebar({ slug, badges }: { slug: string; badges: Partial<Record<ScreenKey, number>> }) {
  const path = usePathname(), { persona } = usePersona();
  const [open, setOpen] = useState(false);
  return (
    <aside className="border-b border-line bg-surface/60 backdrop-blur-xl lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <button className="flex w-full items-center justify-between px-5 py-3 text-sm font-semibold lg:hidden" aria-expanded={open} aria-controls="ws-nav" onClick={() => setOpen(!open)}>
        Screens <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
      </button>
      <nav id="ws-nav" aria-label="Workspace screens" className={cn("px-3 pb-6 lg:block lg:pt-4", !open && "hidden")}>
        {GROUPS.map((g) => (
          <div key={g} className="mb-2">
            <h2 className="px-3 pb-1.5 pt-4 font-mono text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">{g}</h2>
            {SCREENS.filter((s) => s.group === g).map((s) => {
              const href = `/w/${slug}/${s.key}`, active = path === href || path.startsWith(href + "/");
              const rel = persona?.screens.includes(s.key), Icon = ICON[s.key], n = badges[s.key];
              return (
                <Link key={s.key} href={href} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}
                  className={cn("group relative flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-[0.92rem] text-ink-muted transition hover:bg-white/[0.04] hover:text-ink",
                    active && "bg-accent/10 font-semibold text-ink shadow-[inset_2px_0_0_var(--accent)]")}>
                  <Icon className={cn("h-4 w-4 shrink-0", active ? "text-accent" : "text-ink-faint group-hover:text-ink-muted")} aria-hidden="true" />
                  <span className="flex-1">{s.title}</span>
                  {!!n && <span className="rounded-full bg-warn/15 px-2 font-mono text-[0.72rem] font-bold text-warn">{n}<span className="sr-only"> awaiting</span></span>}
                  {rel && <span className="h-2 w-2 rounded-sm bg-accent" aria-hidden="true" />}
                  {rel && <span className="sr-only">(relevant to your role)</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}

export function PersonaBanner() {
  const { persona } = usePersona();
  if (!persona) return null;
  return (
    <div className="mb-6 rounded-xl border border-accent/40 bg-accent/[0.06] px-4 py-3 text-sm text-ink-muted">
      Viewing as <b className="text-accent">{persona.label}</b>. {persona.summary} Colors and highlighted screens only: access is always enforced by the server, never by this selector.
    </div>
  );
}
