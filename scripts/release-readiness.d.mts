type Row = Record<string,string>;
type KitSummary = { activeRequirements:string[]; originalCases:number; historicalReceiptReferences:number; statuses:Record<string,string[]> };
export function currentKit():KitSummary;
export function reconcileKit(requirements:Row[], cases:Row[], log:Row[], receipt?:(path:string)=>Buffer):KitSummary;
export function comparePreview(preview:unknown, prior:unknown, candidate:string, localVersions:string[]):{
  source:string; candidateMatchesObservedPreview:boolean; observedAt:string; previewPages:number; releaseDecision:"NO-GO";
  historicalDatabase:{sameCountAndLastVersion:boolean;workerTicks:number;dueSteps:number};
};
export function readDeploymentReceipt(file:string):{file:string;bytes:number;sha256:string;value:unknown};
export function parseReadinessArgs(args:string[]):{help:true}|{help:false;deploymentReceipt:string|null;candidate:string|null;maxReceiptAgeMs:number};
export function compareDeployment(receipt:unknown,candidate:string,options?:{now?:number;maxReceiptAgeMs?:number}):{
  source:string;candidateMatchesObservedPreview:boolean;observedAt:string;currentEvidence:boolean;
  freshness:{state:"FUTURE"|"STALE"|"RECENT";ageMs:number;maxReceiptAgeMs:number;evaluatedAt:string};
  application:"available";backend:{status:"disabled"|"configured_unverified";verified:false};gatewayApi:boolean;
  browser:{verified:false;status:string};database:{verified:false;status:string};worker:{verified:false;status:string};
  hostedCertification:"UNVERIFIED";releaseDecision:"NO-GO";
};
