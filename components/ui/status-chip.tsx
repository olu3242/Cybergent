import { GLYPH, toneOf } from "@/lib/engine/status";
import type { Tone } from "@/lib/engine/types";
import { cn } from "@/lib/cn";

const STYLE: Record<Tone, string> = {
  ok: "text-ok border-ok/40 bg-ok/10",
  bad: "text-bad border-bad/40 bg-bad/10",
  warn: "text-warn border-warn/40 bg-warn/10",
  unk: "text-unk border-unk/40 bg-unk/10",
  mute: "text-mute border-mute/30 bg-mute/10",
};

/** Status is never color alone: glyph + text + color. Persona accents never change these. */
export function StatusChip({ label, tone, className }: { label: string; tone?: Tone | null; className?: string }) {
  const t = tone ?? toneOf(label);
  if (!t) return <span className={className}>{label}</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[0.8rem] font-semibold", STYLE[t], className)}>
      <span aria-hidden="true" className="text-[0.7rem]">{GLYPH[t]}</span>
      {label}
    </span>
  );
}
