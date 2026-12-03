import type { Tone } from "./types";

// One vocabulary for every screen. Status color is never the only signal: each tone has a glyph and text.
const TONES: Record<Tone, string[]> = {
  ok: ["Allowed", "Complete", "Verified", "Enrolled", "Enforced", "Delivered", "Active", "Normal", "In scope", "Fresh", "Authorized", "Approved", "Ready"],
  bad: ["Blocked", "Revoked", "Refuted", "Unverified access", "Not accepted", "Expired", "Rejected", "None", "Failed"],
  warn: ["Review required", "Required", "Pending", "Two approvals", "Scheduled", "On hold", "Restricted", "Elevated", "Partial", "Out of scope", "Protected"],
  unk: ["Unknown", "Unverified"],
  mute: ["Monitor only", "Reported", "Dormant", "Insufficient evidence", "Default", "Draft"],
};

export const GLYPH: Record<Tone, string> = { ok: "✓", bad: "✕", warn: "▲", unk: "?", mute: "◇" };

export function toneOf(label: string): Tone | null {
  for (const t of Object.keys(TONES) as Tone[]) if (TONES[t].includes(label)) return t;
  return null;
}

export const OUTCOME_LABEL = { allowed: "Allowed", review_required: "Review required", blocked: "Blocked" } as const;
export const OUTCOME_TONE = { allowed: "ok", review_required: "warn", blocked: "bad" } as const;
