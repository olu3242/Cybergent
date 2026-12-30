import {expect,it} from "vitest";
import {decisionCell,STATUS_LABEL} from "@/components/workspace/cells";
import {recordedOutcomeLabel} from "@/lib/data/status-label";
import type {RequestRow} from "@/lib/data/types";

it("never upgrades a runtime execution status to independently verified in request cells",()=>{
 const row={status:"executed",outcome:"allowed",enforcement:"enforced"} as RequestRow;
 expect(STATUS_LABEL.executed).toBe("Reported execution");
 expect(decisionCell(row)).toEqual({chip:"Reported execution"});
 expect(Object.values(STATUS_LABEL)).not.toContain("Verified");
});
it("uses the same truthful source-report label in recorded activity without merging other judgments",()=>{
 expect(recordedOutcomeLabel("executed")).toBe("Reported execution");
 expect(recordedOutcomeLabel("outcome_unknown")).toBe("Unknown");
 expect(recordedOutcomeLabel("approved")).toBe("Approved");
 expect(recordedOutcomeLabel("review_required")).toBe("Review required");
});
