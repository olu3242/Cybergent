import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group flex items-center gap-2.5 font-head text-lg font-bold tracking-tight text-ink" aria-label="Cybergents home">
      <svg viewBox="0 0 34 20" className="h-5 w-[34px] text-accent transition group-hover:drop-shadow-[0_0_8px_rgb(var(--accent-rgb)/0.8)]" aria-hidden="true">
        <rect x="3" y="6" width="8" height="8" fill="currentColor" />
        <line x1="15" y1="1" x2="15" y2="19" stroke="#F0B46A" strokeWidth="2.5" />
        <rect x="20" y="6" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      Cybergents
    </Link>
  );
}
