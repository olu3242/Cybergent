import type { Cell } from "./data-panel";
import type { RequestRow } from "@/lib/data/types";
import { ROLE_LABEL } from "@/lib/format";

export const STATUS_LABEL: Record<RequestRow["status"], string> = {
  decided: "Decided", on_hold: "On hold", approved: "Approved", rejected: "Rejected", expired: "Expired",
  voided: "Voided", executed: "Verified", outcome_unknown: "Unknown",
};

/** The decision cell a reviewer sees: outcome, but monitor-only and holds are called out explicitly. */
export function decisionCell(r: RequestRow): Cell {
  if (r.enforcement === "monitor_only") return { chip: "Monitor only" };
  if (r.status === "on_hold") return { chip: "Review required" };
  if (r.status === "decided") return { chip: { allowed: "Allowed", blocked: "Blocked", review_required: "Review required" }[r.outcome] };
  if (r.status === "voided") return { chip: "Voided", tone: "bad" };
  return { chip: STATUS_LABEL[r.status] };
}

export const reviewers = (r: RequestRow) =>
  r.requiredApprovals === 0 ? "Standing policy" : r.approverRoles.map((x) => ROLE_LABEL[x] ?? x).join(" + ");
