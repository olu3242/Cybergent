import type { DecisionBody } from "./assemble";
import {executionEpoch,executionId,type ExecutionAuthorization} from "@/lib/integrations/cybergents-adapter";

export type Receipt = { receipt_id: string } & Record<string, unknown>;

type ResumeJob = {
  baseUrl: string;
  decisionsKey: string;
  outcomesKey: string;
  ref: string;
  bindingHash: string;
  proposal: DecisionBody;
};

type Adapter = {
  /** Submit promptly using attemptId as the durable downstream idempotency key. */
  execute: (attemptId: string, proposal: DecisionBody, validUntil: string, authorization:ExecutionAuthorization) => Promise<Receipt | null>;
  /** Read an existing receipt from the system of record. Must never execute the action. */
  lookupReceipt: (attemptId: string) => Promise<Receipt | null>;
};

type TickResult = { state: string; retryAfter?: number };

/** One tick for a gateway's durable job runner. The original proposal is persisted by the caller. */
export async function resumeHeldAction(job: ResumeJob, adapter: Adapter, transport = fetch): Promise<TickResult> {
  const proposal=JSON.parse(JSON.stringify(job.proposal)) as DecisionBody;
  const freeze=(value:unknown)=>{if(value&&typeof value==="object"){for(const child of Object.values(value))freeze(child);Object.freeze(value);}};
  freeze(proposal);
  const prefix = "/api/v1/requests/" + encodeURIComponent(job.ref);
  async function post(path: string, key: string, body: unknown) {
    return transport(new URL(path, job.baseUrl), {
      method: "POST", redirect: "error",
      headers: { authorization: `Bearer ${key}`, "cg-adapter":"cybergents-adapter/3","cg-contract":"3","content-type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8_000),
    });
  }

  let response: Response;
  try {
    response = await post(prefix + "/resume", job.decisionsKey, proposal);
  } catch {
    return { state: "retry", retryAfter: 5 };
  }
  const retryAfter = Math.max(1, Number(response.headers.get("retry-after")) || 5);
  if (response.status === 429 || response.status >= 500) return { state: "retry", retryAfter };
  if (!response.ok) return { state: "refused" };
  const claim = await response.json().catch(() => null);
  if (!claim || typeof claim.status !== "string") return { state: "retry", retryAfter };
  if (["on_hold", "ready_retry", "dispatch_claimed"].includes(claim.status)) return { state: claim.status, retryAfter };
  if (claim.status !== "dispatch_granted" && claim.status !== "reconciliation_required") return { state: claim.status };
  if (!executionId(claim.attemptId)) return { state: "refused" };

  let receipt: Receipt | null = null;
  try {
    if (claim.status === "dispatch_granted" && claim.proceed === true && Date.parse(claim.validUntil) > Date.now()) {
      if(!executionEpoch(claim.epoch)||Date.parse(claim.validUntil)>Date.now()+31_000)return{state:"refused"};
      const response=await post(prefix+"/admit",job.decisionsKey,{proposal,attemptId:claim.attemptId,epoch:claim.epoch});
      const admission=await response.json().catch(()=>null);
      if(response.ok&&admission?.status==="admission_granted"&&admission.proceed===true
        &&admission.attemptId===claim.attemptId&&admission.epoch===claim.epoch&&executionId(admission.admissionId)
        &&Date.parse(admission.validUntil)>Date.now()&&Date.parse(admission.validUntil)<=Date.parse(claim.validUntil)){
        // Invoke the local atomic boundary immediately after the final permit, without an intervening await.
        receipt=await adapter.execute(claim.attemptId,proposal,admission.validUntil,
          {ref:job.ref,bindingHash:job.bindingHash,epoch:admission.epoch,admissionId:admission.admissionId});
      }
    } else {
      receipt = await adapter.lookupReceipt(claim.attemptId);
    }
  } catch {
    // No second execution after an uncertain result.
  }

  try {
    const reported = await post(prefix + "/outcome", job.outcomesKey, {
      bindingHash: job.bindingHash, attemptId: claim.attemptId, confirmed: receipt !== null, receipt: receipt ?? {},
    });
    const acknowledgement=await reported.json().catch(()=>null);
    if (reported.ok && receipt && acknowledgement?.status==="executed") return { state: "executed" };
  } catch {
    // A later tick reads the existing receipt and can safely report it again.
  }
  return { state: "reconciliation_required", retryAfter };
}
