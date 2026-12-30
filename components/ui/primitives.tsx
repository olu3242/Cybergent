import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Glass({ className, children, as: As = "div", ...p }: { className?: string; children: ReactNode; as?: "div" | "section" | "article" | "li" } & Record<string, unknown>) {
  return <As className={cn("glass p-5 md:p-6", className)} {...p}>{children}</As>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("eyebrow mb-3 flex items-center gap-2", className)}><span className="h-px w-6 bg-accent/70" aria-hidden="true" />{children}</div>;
}

export function Stat({ label, value, hint, className, ...p }: { label: string; value: ReactNode; hint?: string; className?: string } & Record<string, unknown>) {
  return (
    <div className={cn("glass cg-stat relative overflow-hidden p-5", className)} {...p}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-accent/[0.035] blur-2xl" aria-hidden="true" />
      <div className="text-sm text-ink-muted">{label}</div>
      <div className="mt-1 font-head text-3xl font-semibold tracking-tight" data-value>{value}</div>
      {hint && <div className="mt-1 text-sm text-ink-faint">{hint}</div>}
    </div>
  );
}

export function SampleTag({ children = "Sample data · Prototype" }: { children?: ReactNode }) {
  return <span className="inline-flex items-center gap-2 rounded-md border border-dashed border-ink-faint/50 px-2 py-0.5 font-mono text-[0.72rem] font-semibold text-ink-faint">{children}</span>;
}
