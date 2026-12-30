export interface Statistics { n:number;min:number|null;median:number|null;p95:number|null;max:number|null;mean:number|null }
export interface Observation extends Statistics {recorded:boolean;inputRecorded:boolean;inputRows:number;eligible:number;excludedMissing:number;excludedRescheduled:number;exclusionReasons:Record<string,number>}
export interface EconomicsResult {
 version:number;currency:string;classification:string;completeInputs:boolean;missingInputs:string[];
 fixedMonthlyCostMicros:number|null;variableMonthlyCostPerTenantMicros:number|null;contributionPerTenantMicros:number|null;
 contributionMarginPercent:number|null;allocatedMonthlyCostPerTenantMicros:number|null;breakEvenTenants:number|null;
 breakEvenUnavailableReason:string|null;monthlyOperatingProfitMicros:number|null;effects:string;
 variableCosts:{category:string;monthlyCostMicros:number|null;monthlyQuantity:string|null;
  projection:null|{counter:string;measured:number;assumedSamplesPerMonth:number;monthlyQuantity:string}}[];
}
export function evaluateEconomics(input:unknown,observations?:OperationalSummary):EconomicsResult;
export function sampleStats(values:unknown[]):Statistics;
export interface OperationalSummary {
 sourceRevision:string|null;sourceDirty:boolean|null;iwayRevision:string|null;backend:string|null;recordedAt:string|null;
 metrics:null|{
  scheduler:{httpRequests:number;authenticatedReceipts:number;knownCompletionReceipts:number;acknowledgedRuntimeCompletions:number;terminalStepAcknowledgments:number|null;rescheduledStepAcknowledgments:number|null;observationWindowMs:number|null;observedRuntimeCompletionsPerSecond:number|null;httpLatencyMs:Observation};
  decisionHttpMs:Observation;queueLagMs:Observation;claimExecutionMs:Observation;containmentAckMs:Observation;notificationQueueToFixtureAcceptanceMs:Observation;
  lifecycleElapsedMs:{recordedJourney:number|null;onboardingToMonitoring:number|null;onboardingToReviewedProtection:number|null;onboardingToSignedAudit:number|null};
  finalQueue:Record<string,number|null>|null;providerChargedCost:null;customerEffortMinutes:null;
  tenantFootprint:null|{completeTables:boolean;totalLogicalJsonBytes:number|null;tables:{table:string;rows:number;logicalJsonBytes:number}[]};
  tenantUsage:null|{workspaceId:string;createdAt:string;observedAt:string;logicalJsonBytes:number|null;scope:string;
   decisions:number;protectedActions:number;configuredConnections:number;connectorSyncReceipts:number;stepClaims:number;
   ticksWithClaims:number;acceptedNotices:number;supportCases:number;fixtureCallRecords:number;providerCallRecords:number;
   unsettledCalls:number;heldCostMicros:number;reportedTokens:number;reportedCostMicros:number};
 };
 restore:null|{sourceRevision:string;archiveBytes:number;restoreToFencedReviewMs:number};
}
export function summarizeOperationalEvidence(golden?:unknown,restore?:unknown,options?:{restoreSource?:string}):OperationalSummary;
