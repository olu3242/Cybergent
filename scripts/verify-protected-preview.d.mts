export type ProtectionObservation = {
 anonymousHttpStatus:number;
 barrierObserved:boolean;
 barrierKind:"unrecognized"|"http_denial"|"vercel_sso_redirect";
 redirectOrigin?:string;
 redirectPath?:string;
 targetOrigin?:string;
};
export function recognizeVercelProtection(status:number,location:string|null|undefined,expectedOrigin:string):ProtectionObservation;
export function reviewVerifierDelta(paths:readonly string[]):{
 applicationRuntimeByteIdentical:true;
 reviewedHarnessDelta:{path:string;kind:"documentation"|"verifier_harness"}[];
};
