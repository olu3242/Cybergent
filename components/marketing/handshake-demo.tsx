"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { StatusChip } from "@/components/ui/status-chip";
import { OUTCOME_LABEL, OUTCOME_TONE } from "@/lib/engine/status";
import type { Decision } from "@/lib/engine/types";
import { cn } from "@/lib/cn";

export interface Scenario { title: string; subtitle: string; agent: string; decision: Decision; }

const EXPLAIN: Record<Decision["outcome"], string> = {
  allowed: "The action runs. The decision, policy version and the system receipt are recorded.",
  review_required: "Independent reviewers must approve this exact request. Approval expires, and any change to the request voids it. Nothing runs meanwhile.",
  blocked: "Access is refused, the attempt is preserved as evidence, and an incident opens per policy. The caller is not assumed malicious; it simply has no protected access.",
};

export function HandshakeDemo({ scenarios }: { scenarios: Scenario[] }) {
  const [i, setI] = useState(1);
  const s = scenarios[i]!, d = s.decision;
  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <div className="grid content-start gap-3" role="group" aria-label="Choose a sample request">
        {scenarios.map((x, k) => (
          <button key={x.title} type="button" aria-pressed={k === i} onClick={() => setI(k)}
            className={cn("glass group p-4 text-left transition hover:border-accent/40", k === i && "border-accent/60 shadow-glow")}>
            <span className="flex items-center justify-between gap-3 font-semibold">{x.title}<StatusChip label={OUTCOME_LABEL[x.decision.outcome]} tone={OUTCOME_TONE[x.decision.outcome]} className="scale-90" /></span>
            <small className="mt-1 block text-sm text-ink-muted">{x.subtitle}</small>
          </button>
        ))}
      </div>
      <div className="glass-strong ring-gradient p-5 md:p-7" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xl font-semibold">{s.subtitle}</h3>
              <span className="font-mono text-xs text-ink-faint">policy v{d.policyVersion} · deterministic engine</span>
            </div>
            <ul className="mt-4 divide-y divide-line">
              {d.checks.map((c, k) => (
                <motion.li key={c.key} className="flex items-start justify-between gap-4 py-3"
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.06 * k }}>
                  <span><span className="font-medium">{c.label}</span><small className="block text-sm text-ink-muted">{c.detail}</small></span>
                  <StatusChip label={c.result} tone={c.tone} />
                </motion.li>
              ))}
            </ul>
            <div className={cn("mt-4 rounded-xl border p-4", { allowed: "border-ok/40 bg-ok/5", review_required: "border-warn/40 bg-warn/5", blocked: "border-bad/40 bg-bad/5" }[d.outcome])}>
              <StatusChip label={d.outcome === "review_required" ? `Review required: ${d.requiredApprovals} approvals` : OUTCOME_LABEL[d.outcome]} tone={OUTCOME_TONE[d.outcome]} />
              <p className="mt-2 text-ink-muted">{EXPLAIN[d.outcome]}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
