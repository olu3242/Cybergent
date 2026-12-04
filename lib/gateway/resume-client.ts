import type { DecisionBody } from "./assemble";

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
  execute: (attemptId: string, proposal: DecisionBody, validUntil: string) => Promise<Receipt | null>;
  /** Read an existing receipt from the system of record. Must never execute the action. */
  lookupReceipt: (attemptId: string) => Promise<Receipt | null>;
};

type TickResult = { state: string; retryAfter?: number };

/** One tick for a gateway's durable job runner. The original proposal is persisted by the caller. */
export async function resumeHeldAction(job: ResumeJob, adapter: Adapter, transport = fetch): Promise<TickResult> {
  const prefix = "/api/v1/requests/" + encodeURIComponent(job.ref);
  async function post(path: string, key: string, body: unknown) {
    return transport(new URL(path, job.baseUrl), {
      method: "POST", redirect: "error",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8_000),
    });
  }

  let response: Response;
  try {
    response = await post(prefix + "/resume", job.decisionsKey, job.proposal);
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
  if (typeof claim.attemptId !== "string") return { state: "retry", retryAfter };

  let receipt: Receipt | null = null;
  try {
    if (claim.status === "dispatch_granted" && claim.proceed === true && Date.parse(claim.validUntil) > Date.now()) {
      receipt = await adapter.execute(claim.attemptId, job.proposal, claim.validUntil);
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
    if (reported.ok && receipt) return { state: "executed" };
  } catch {
    // A later tick reads the existing receipt and can safely report it again.
  }
  return { state: "reconciliation_required", retryAfter };
}
