"use client";
import Link from "next/link";
import { usePersona } from "@/components/persona";
import { PERSONAS } from "@/lib/personas";
import { screen } from "@/lib/nav";
import { cn } from "@/lib/cn";

export function RoleCards() {
  const { persona, setPersona } = usePersona();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {PERSONAS.map((p) => {
        const first = p.screens[0]!;
        return (
          <Link key={p.key} href={`/w/demo/${first}?persona=${p.key}`} onClick={() => setPersona(p.key)} aria-current={persona?.key === p.key ? "true" : undefined}
            style={{ "--sw": p.accent.color } as React.CSSProperties}
            className={cn("glass group relative block overflow-hidden p-5 transition duration-300 hover:-translate-y-1 hover:border-[color:var(--sw)]", persona?.key === p.key && "border-[color:var(--sw)]")}>
            <span className="absolute inset-x-0 top-0 h-1 bg-[color:var(--sw)]" aria-hidden="true" />
            <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[color:var(--sw)] opacity-10 blur-2xl transition group-hover:opacity-25" aria-hidden="true" />
            <h3 className="text-base font-semibold">{p.label}</h3>
            <p className="mt-2 text-sm text-ink-muted">{p.summary}</p>
            <p className="mt-3 text-sm text-ink-faint">Start with <span className="text-[color:var(--sw)]">{screen(first).title}</span> →</p>
          </Link>
        );
      })}
    </div>
  );
}
