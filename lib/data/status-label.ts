import type {RequestStatus} from "./types";

/** Execution status is a source report. Independent outcome assurance is a separate field. */
export const REQUEST_STATUS_LABEL:Record<RequestStatus,string>={
 decided:"Decided",on_hold:"On hold",approved:"Approved",rejected:"Rejected",expired:"Expired",
 voided:"Voided",executed:"Reported execution",outcome_unknown:"Unknown",
};
export function recordedOutcomeLabel(value:string):string {
 return (REQUEST_STATUS_LABEL as Record<string,string>)[value]
  ??({allowed:"Allowed",blocked:"Blocked",review_required:"Review required",open:"Pending"} as Record<string,string>)[value]
  ??value;
}
