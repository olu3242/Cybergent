import Link from "next/link";

export function Logo({ href = "/", onDark = false }: { href?: string; onDark?: boolean }) {
  return (
    <Link href={href} className={`group flex shrink-0 items-center gap-2.5 font-head text-lg font-bold tracking-tight ${onDark ? "text-white" : "text-ink"}`} aria-label="Cybergents home">
      <svg viewBox="0 0 34 20" className={`h-5 w-[34px] text-mint ${onDark ? "" : "rounded bg-navy"}`} aria-hidden="true">
        <rect x="3" y="6" width="8" height="8" fill="currentColor" />
        <line x1="15" y1="1" x2="15" y2="19" stroke="#F0B46A" strokeWidth="2.5" />
        <rect x="20" y="6" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      Cybergents
    </Link>
  );
}
