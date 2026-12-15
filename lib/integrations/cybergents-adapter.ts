export type CybergentsDecision = {
  requestId: string; ref: string; outcome: "allowed" | "review_required" | "blocked";
  enforcement: "enforced" | "monitor_only"; status: string; bindingHash: string;
  proceed: boolean; expiresAt?: string | null; requiredApprovals?: number; approverRoles?: string[];
  checks?: unknown[]; reasons?: string[]; resumeRequired?: boolean;
};
export type CybergentsProposal = {
  agent: { id: string | null; label?: string }; credential?: { fingerprint: string } | null;
  connectionId: string; action: string; resource: string;
  sensitivity: "public" | "internal" | "protected" | "sensitive";
  destination?: string | null; amount?: number | null; recordCount?: number | null;
  params?: Record<string, unknown>;
};
type Transport = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
function snapshot<T>(value:T):T {
  const copy=JSON.parse(JSON.stringify(value)) as T;
  const freeze=(item:unknown)=>{if(item&&typeof item==="object"){for(const child of Object.values(item))freeze(child);Object.freeze(item);}};
  freeze(copy);return copy;
}
export type ExecutionAuthorization = {ref:string;bindingHash:string;epoch:string;admissionId:string};
export const executionId = (value:unknown):value is string => typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const executionEpoch = (value:unknown):value is string => typeof value==="string"&&/^[1-9][0-9]{0,18}$/.test(value)&&BigInt(value)<=9223372036854775807n;
export type ProtectedExecution<T> = (attemptId: string, proposal: CybergentsProposal, validUntil: string, authorization: ExecutionAuthorization) => Promise<T | null> | T | null;
export class CybergentsAdapter {
  private failures=0;
  private openUntil=0;
  constructor(private readonly baseUrl: string, private readonly decisionsKey: string,
    private readonly outcomesKey: string, private readonly transport: Transport = fetch) {
    const target=new URL(baseUrl);
    if(target.username||target.password||(target.protocol!=="https:"&&!(target.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(target.hostname))))throw new Error("Security service must use HTTPS or an explicit loopback development address");
    this.baseUrl=target.href;
  }
  private failed(){if(++this.failures>=3)this.openUntil=Date.now()+30000;}
  private async post(path: string, key: string, body: unknown, idempotencyKey?: string) {
    if(this.openUntil>Date.now())return null;
    try {
      const response = await this.transport(new URL(path, this.baseUrl), {
        method: "POST", redirect: "error", headers: { authorization: `Bearer ${key}`,
          "cg-adapter": "cybergents-adapter/3", "cg-contract": "3", "content-type": "application/json",
          ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}) },
        body: JSON.stringify(body), signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {if(response.status>=500||response.status===429)this.failed();return null;}
      const data=await response.json();this.failures=0;this.openUntil=0;return data;
    } catch { this.failed();return null; }
  }
  async decide(proposal: CybergentsProposal, idempotencyKey: string): Promise<CybergentsDecision | null> {
    const data = await this.post("/api/v1/decisions", this.decisionsKey, { ...proposal, autoResume: true }, idempotencyKey);
    if (!data || typeof data !== "object" || typeof data.requestId !== "string" || !data.requestId
      || typeof data.ref !== "string" || !data.ref || !/^[a-f0-9]{64}$/.test(data.bindingHash ?? "")
      || !["allowed", "review_required", "blocked"].includes(data.outcome)
      || !["enforced", "monitor_only"].includes(data.enforcement) || typeof data.proceed !== "boolean") return null;
    return data as CybergentsDecision;
  }
  async enforce<T>(proposal: CybergentsProposal, idempotencyKey: string, execute: ProtectedExecution<T>) {
    proposal=snapshot(proposal);
    const decision = await this.decide(proposal, idempotencyKey);
    const denied = { decision, receipt: null as T | null, confirmed: false, reported: false };
    if (!decision || decision.outcome === "blocked" || decision.enforcement !== "enforced") return denied;
    const claim = await this.post(`/api/v1/requests/${encodeURIComponent(decision.ref)}/resume`, this.decisionsKey, proposal);
    // A dispatch claim reserves this attempt; final online admission is required before a local mutation.
    if (claim?.status !== "dispatch_granted" || claim.proceed !== true
      || !executionId(claim.attemptId) || !executionEpoch(claim.epoch)
      || !Number.isFinite(Date.parse(claim.validUntil)) || Date.parse(claim.validUntil) <= Date.now()
      || Date.parse(claim.validUntil) > Date.now() + 31_000) return denied;
    const admission = await this.post(`/api/v1/requests/${encodeURIComponent(decision.ref)}/admit`, this.decisionsKey,
      {proposal,attemptId:claim.attemptId,epoch:claim.epoch});
    if (admission?.status !== "admission_granted" || admission.proceed !== true
      || admission.attemptId !== claim.attemptId || admission.epoch !== claim.epoch || !executionId(admission.admissionId)
      || !Number.isFinite(Date.parse(admission.validUntil)) || Date.parse(admission.validUntil) <= Date.now()
      || Date.parse(admission.validUntil) > Date.parse(claim.validUntil)) {
      // Admission might have committed while its response was lost. Never request a second permit or repeat an effect.
      const reported=await this.reportOutcome(decision,false,null,claim.attemptId);
      return {...denied,reported};
    }
    let receipt: T | null = null;
    try {
      // No asynchronous work may intervene between validating final admission and invoking the local atomic boundary.
      receipt = (await execute(claim.attemptId, proposal, admission.validUntil,
        {ref:decision.ref,bindingHash:decision.bindingHash,epoch:admission.epoch,admissionId:admission.admissionId})) ?? null;
      const receiptId=receipt&&typeof receipt==="object"?(receipt as Record<string,unknown>).receipt_id:null;
      if(typeof receiptId!=="string"||!receiptId.trim())receipt=null;
    } catch { /* Reconcile; never re-execute an uncertain attempt. */ }
    const reported = await this.reportOutcome(decision, receipt !== null, receipt, claim.attemptId);
    return { decision, receipt, confirmed: receipt !== null, reported };
  }
  async reportOutcome(decision: CybergentsDecision, confirmed: boolean, receipt: unknown, attemptId?: string): Promise<boolean> {
    const response=await this.post(`/api/v1/requests/${encodeURIComponent(decision.ref)}/outcome`, this.outcomesKey,
      { bindingHash: decision.bindingHash, attemptId, confirmed, receipt: receipt ?? {} });
    return response?.status===(confirmed?"executed":"outcome_unknown");
  }
}
