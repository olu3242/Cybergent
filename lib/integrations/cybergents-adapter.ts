export type CybergentsDecision = {
  requestId: string;
  ref: string;
  outcome: "allowed" | "review_required" | "blocked";
  enforcement: "enforced" | "monitor_only";
  status: string;
  bindingHash: string;
  proceed: boolean;
  expiresAt?: string | null;
  requiredApprovals?: number;
  approverRoles?: string[];
  checks?: unknown[];
  reasons?: string[];
};

export type CybergentsProposal = {
  agent: { id: string | null; label?: string };
  credential?: { fingerprint: string } | null;
  connectionId: string;
  action: string;
  resource: string;
  sensitivity: "public" | "internal" | "protected" | "sensitive";
  destination?: string | null;
  amount?: number | null;
  recordCount?: number | null;
  params?: Record<string, unknown>;
};

type Transport = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export type ProtectedExecution<T> = (attemptId: string, proposal: CybergentsProposal) => Promise<T | null>;

export class CybergentsAdapter {
  constructor(
    private readonly baseUrl: string,
    private readonly decisionsKey: string,
    private readonly outcomesKey: string,
    private readonly transport: Transport = fetch,
  ) {}

  async decide(proposal: CybergentsProposal, idempotencyKey: string): Promise<CybergentsDecision | null> {
    const url = new URL("/api/v1/decisions", this.baseUrl);
    let response: Response;
    try {
      response = await this.transport(url, {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: `Bearer ${this.decisionsKey}`,
          "cg-adapter": "cybergents-adapter/1",
          "cg-contract": "1",
          "content-type": "application/json",
          "idempotency-key": idempotencyKey,
        },
        body: JSON.stringify(proposal),
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      return null;
    }
    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== "object") return null;
    const decision = data as Partial<CybergentsDecision>;
    if (
      typeof decision.ref !== "string"
      || typeof decision.bindingHash !== "string"
      || !["allowed", "review_required", "blocked"].includes(decision.outcome ?? "")
      || !["enforced", "monitor_only"].includes(decision.enforcement ?? "")
      || typeof decision.proceed !== "boolean"
    ) return null;
    return decision as CybergentsDecision;
  }

  async enforce<T>(
    proposal: CybergentsProposal,
    idempotencyKey: string,
    execute: ProtectedExecution<T>,
  ): Promise<{ decision: CybergentsDecision | null; receipt: T | null; confirmed: boolean }> {
    const decision = await this.decide(proposal, idempotencyKey);
    if (!decision?.proceed || decision.enforcement !== "enforced") {
      return { decision, receipt: null, confirmed: false };
    }

    let receipt: T | null = null;
    try {
      receipt = await execute(decision.requestId, proposal);
    } catch {
      receipt = null;
    }

    await this.reportOutcome(decision, receipt !== null, receipt);
    return { decision, receipt, confirmed: receipt !== null };
  }

  async reportOutcome(decision: CybergentsDecision, confirmed: boolean, receipt: unknown): Promise<boolean> {
    const url = new URL(`/api/v1/requests/${encodeURIComponent(decision.ref)}/outcome`, this.baseUrl);
    try {
      const response = await this.transport(url, {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: `Bearer ${this.outcomesKey}`,
          "cg-adapter": "cybergents-adapter/1",
          "cg-contract": "1",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          bindingHash: decision.bindingHash,
          confirmed,
          receipt: receipt === null ? {} : receipt,
        }),
        signal: AbortSignal.timeout(8_000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
