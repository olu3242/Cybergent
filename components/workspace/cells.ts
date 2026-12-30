import type { Cell } from "./data-panel";
import type { RequestRow } from "@/lib/data/types";
import { ROLE_LABEL } from "@/lib/format";
import { REQUEST_STATUS_LABEL as STATUS_LABEL } from "@/lib/data/status-label";

export { STATUS_LABEL };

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
