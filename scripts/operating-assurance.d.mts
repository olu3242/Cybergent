export interface Statistics { n:number;min:number|null;median:number|null;p95:number|null;max:number|null;mean:number|null }
export interface EconomicsResult {
 version:number;currency:string;classification:string;completeInputs:boolean;missingInputs:string[];
 fixedMonthlyCostMicros:number|null;variableMonthlyCostPerTenantMicros:number|null;contributionPerTenantMicros:number|null;
 contributionMarginPercent:number|null;allocatedMonthlyCostPerTenantMicros:number|null;breakEvenTenants:number|null;
 breakEvenUnavailableReason:string|null;monthlyOperatingProfitMicros:number|null;effects:string;
 variableCosts:{category:string;monthlyCostMicros:number|null}[];
}
export function evaluateEconomics(input:unknown):EconomicsResult;
export function sampleStats(values:unknown[]):Statistics;
export interface OperationalSummary {
 sourceRevision:string|null;iwayRevision:string|null;backend:string|null;recordedAt:string|null;
 metrics:null|{
  scheduler:{httpRequests:number;authenticatedReceipts:number;knownCompletionReceipts:number;acknowledgedRuntimeCompletions:number;observationWindowMs:number|null;observedRuntimeCompletionsPerSecond:number|null;httpLatencyMs:Statistics&{recorded:boolean}};
  decisionHttpMs:Statistics&{recorded:boolean};queueLagMs:Statistics&{recorded:boolean};
  lifecycleElapsedMs:{recordedJourney:number|null;onboardingToMonitoring:number|null;onboardingToReviewedProtection:number|null;onboardingToSignedAudit:number|null};
  finalQueue:Record<string,number|null>|null;providerChargedCost:null;customerEffortMinutes:null;
  tenantFootprint:null|{completeTables:boolean;totalLogicalJsonBytes:number|null;tables:{table:string;rows:number;logicalJsonBytes:number}[]};
 };
 restore:null|{sourceRevision:string;archiveBytes:number;restoreToFencedReviewMs:number};
}
export function summarizeOperationalEvidence(golden?:unknown,restore?:unknown,options?:{restoreSource?:string}):OperationalSummary;
