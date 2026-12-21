export function previewReadiness(health: unknown, expectedSource: string, expectedBackend?: "disabled"|"configured_unverified"): {
  status: number; application: "available"; mode: "protected_preview"|"backend-configured";
  backend: {status: "disabled"|"configured_unverified"; verified: false};
  gatewayApi: boolean; hostedCertification: "UNVERIFIED"; releaseDecision: "NO-GO"; sourceRevision: string;
};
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
