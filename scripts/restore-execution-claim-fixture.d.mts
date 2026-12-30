import type {createDb,HarnessDatabase} from './db-harness.mjs';

export interface RestoreExecutionFixture {
 workspaceId:string;
 pendingId:string;
 noAttemptId:string;
 committedId:string;
 before:{
  pending_request:Record<string,unknown>&{status:string;assignment_run_id:string};
  pending_attempt:Record<string,unknown>&{confirmed:boolean|null;protocol_version:number;valid_until:string};
  committed_request:Record<string,unknown>;
  committed_attempt:Record<string,unknown>;
 };
 budget:Record<string,unknown>[];
 otherClaims:Record<string,unknown>[];
}
export function seedRestoreExecutionClaims(h:Awaited<ReturnType<typeof createDb>>,binding:{workspaceId:string;ownerId:string;connectionId:string;agentId:string}):Promise<RestoreExecutionFixture>;
export function assertRestoreExecutionAmbiguity(db:Pick<HarnessDatabase,'query'>,fixture:RestoreExecutionFixture):Promise<{
 allocatedClaimBefore:{requestStatus:string;confirmed:boolean|null;protocol:number;validUntil:string};
 afterStatus:'outcome_unknown';unconfirmedAttemptBytesPreserved:true;unclaimedRequest:'voided';existingReportedOutcomeBytesPreserved:true;
 budgetRowsRetained:number;reservedBudgetAfter:'unknown; never released';externalBusinessMutation:'NOT ASSERTED';
}>;
