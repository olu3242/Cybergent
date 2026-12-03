"use client";
import { motion } from "framer-motion";

/** Agent action → enforcement boundary → system of record. Unconfirmed outcomes are shown as unknown. */
export function HeroVisual() {
  return (
    <div className="ring-gradient glass-strong relative overflow-hidden rounded-3xl p-5 md:p-7" role="img"
      aria-label="Diagram: an agent action crosses an enforcement boundary where authority is checked; the outcome counts only when the system of record confirms it.">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgb(var(--accent-rgb)/0.14),transparent_60%)]" aria-hidden="true" />
      <svg viewBox="0 0 460 300" className="relative w-full" aria-hidden="true">
        <defs>
          <linearGradient id="beam" x1="0" x2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity="0.1" /><stop offset="1" stopColor="var(--accent)" /></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {/* agent */}
        <motion.rect x="34" y="118" width="38" height="38" rx="6" fill="var(--accent)" filter="url(#glow)"
          animate={{ opacity: [0.75, 1, 0.75] }} transition={{ duration: 2.4, repeat: Infinity }} />
        <line x1="78" y1="137" x2="222" y2="137" stroke="url(#beam)" strokeWidth="2.5" />
        <motion.circle r="4" cy="137" fill="var(--accent)" filter="url(#glow)" initial={{ cx: 80 }} animate={{ cx: [80, 222] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeIn", repeatDelay: 0.6 }} />
        {/* boundary */}
        <rect x="226" y="24" width="8" height="236" rx="4" fill="#F0B46A" opacity="0.12" />
        <line x1="230" y1="24" x2="230" y2="260" stroke="#F0B46A" strokeWidth="3" strokeDasharray="6 6" className="animate-dash" />
        <line x1="238" y1="137" x2="382" y2="137" stroke="#3b5878" strokeWidth="2" strokeDasharray="3 6" />
        <rect x="390" y="120" width="34" height="34" rx="6" fill="none" stroke="var(--accent)" strokeWidth="3" />
        <g fill="#E7EFF7" fontFamily="var(--font-sans, ui-sans-serif)" fontSize="13">
          <text x="18" y="186">Agent requests</text><text x="18" y="204" fill="#9AAEC2" fontSize="12">an exact action</text>
          <text x="244" y="46" fill="#F0B46A" fontWeight="600">Authority checked here</text>
          <text x="244" y="64" fill="#9AAEC2" fontSize="12">identity · scope · approval · policy</text>
          <text x="300" y="186">Outcome confirmed</text><text x="300" y="204" fill="#9AAEC2" fontSize="12">by the system of record</text>
          <text x="18" y="286" fill="#9AAEC2" fontSize="12">No confirmation? It is shown as unknown, never as success.</text>
        </g>
      </svg>
    </div>
  );
}
