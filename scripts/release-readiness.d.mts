type Row = Record<string,string>;
type KitSummary = { activeRequirements:string[]; originalCases:number; historicalReceiptReferences:number; statuses:Record<string,string[]> };
export function currentKit():KitSummary;
export function reconcileKit(requirements:Row[], cases:Row[], log:Row[], receipt?:(path:string)=>Buffer):KitSummary;
export function comparePreview(preview:unknown, prior:unknown, candidate:string, localVersions:string[]):{
  source:string; candidateMatchesObservedPreview:boolean; observedAt:string; previewPages:number; releaseDecision:"NO-GO";
  historicalDatabase:{sameCountAndLastVersion:boolean;workerTicks:number;dueSteps:number};
};
