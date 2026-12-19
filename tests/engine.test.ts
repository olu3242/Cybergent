import { describe, expect, it } from "vitest";
import { bindingHash, canonical, decide, evaluateApprovals, refuseVote, type ApprovalVote } from "@/lib/engine";
import { handshakeScenarios, createSampleRepo, SAMPLE_RULES } from "@/lib/data/sample";

const now = new Date("2026-12-03T10:45:00Z");
const fresh = { scope: ["invoice.read", "invoice.export", "payment.send"], expiresAt: "2026-12-03T11:30:00Z", revokedAt: null };
const verified = { id: "a1", name: "A", origin: "internal" as const, identity: "verified" as const, operatorVerified: true, posture: "normal" as const, credential: fresh };
const base = { delegations: [{ id: "d", actions: ["invoice.read"], resources: ["invoices"] }], rules: SAMPLE_RULES, enforceable: true, policyVersion: 1, now };

describe("decide", () => {
  it("allows an in-scope action from a verified agent", () => {
    const d = decide({ ...base, agent: verified, proposal: { action: "invoice.read", resource: "invoices", sensitivity: "internal" } });
    expect(d.outcome).toBe("allowed");
    expect(d.enforcement).toBe("enforced");
  });

  it("requires two distinct-role reviewers for a delegated sensitive export", () => {
    const d = decide({ ...base, delegations: [{ id: "export", actions: ["invoice.export"], resources: ["invoices"] }], agent: verified, proposal: { action: "invoice.export", resource: "invoices", sensitivity: "sensitive", recordCount: 37 } });
    expect(d.outcome).toBe("review_required");
    expect(d.requiredApprovals).toBe(2);
    expect(d.approverRoles).toEqual(["approver", "security_admin"]);
  });

  it("blocks an unverified caller on a protected target (fail closed)", () => {
    const d = decide({ ...base, delegations: [], agent: { ...verified, identity: "unverified", operatorVerified: null, credential: null }, proposal: { action: "customer.read", resource: "customers", sensitivity: "protected" } });
    expect(d.outcome).toBe("blocked");
    expect(d.checks.find((c) => c.key === "credential")?.result).toBe("Not accepted");
  });

  it("blocks when the credential is expired or revoked, even with a valid delegation", () => {
    for (const credential of [{ ...fresh, expiresAt: "2026-12-03T10:00:00Z" }, { ...fresh, revokedAt: "2026-12-03T10:00:00Z" }]) {
      const d = decide({ ...base, agent: { ...verified, credential }, proposal: { action: "invoice.read", resource: "invoices", sensitivity: "protected" } });
      expect(d.outcome).toBe("blocked");
    }
  });

  it("blocks delegation restrictions for amount, destination and sensitivity", () => {
    const restricted = {
      id: "d-restricted",
      actions: ["invoice.export"],
      resources: ["invoices"],
      financialLimit: 5000,
      destinationRestrictions: ["approved-*"],
      sensitivityRestrictions: ["protected" as const],
    };
    expect(decide({
      ...base, delegations: [restricted], agent: verified,
      proposal: { action: "invoice.export", resource: "invoices", sensitivity: "sensitive", amount: 6000, destination: "approved-storage" },
    }).outcome).toBe("blocked");
  });

  it("never treats identity as authorization: verified agent with no delegation is blocked on protected data", () => {
    const d = decide({ ...base, delegations: [], agent: verified, proposal: { action: "invoice.read", resource: "invoices", sensitivity: "protected" } });
    expect(d.outcome).toBe("blocked");
  });

  it("lets unknown agents reach public resources", () => {
    const d = decide({ ...base, delegations: [], agent: { ...verified, identity: "unverified", credential: null, operatorVerified: null }, proposal: { action: "catalog.read", resource: "catalog", sensitivity: "public" } });
    expect(d.outcome).toBe("allowed");
  });

  it("marks monitor-only connections as advisory", () => {
    const d = decide({ ...base, enforceable: false, agent: verified, proposal: { action: "invoice.read", resource: "invoices", sensitivity: "internal" } });
    expect(d.enforcement).toBe("monitor_only");
    expect(d.reasons.join(" ")).toMatch(/advisory/);
  });

  it("is deterministic", () => {
    const input = { ...base, delegations: [{ id: "pay", actions: ["payment.send"], resources: ["payments"] }], agent: verified, proposal: { action: "payment.send", resource: "payments", sensitivity: "sensitive" as const, amount: 9000 } };
    expect(decide(input)).toEqual(decide(input));
    expect(decide(input).approverRoles).toEqual(["approver", "owner"]);
  });

  it("does not read insufficient evidence as a normal posture", () => {
    const d = decide({ ...base, agent: { ...verified, posture: "insufficient_evidence" }, proposal: { action: "invoice.read", resource: "invoices", sensitivity: "internal" } });
    expect(d.checks.find((c) => c.key === "posture")?.tone).toBe("mute");
  });
});

describe("matcher", () => {
  it("supports leading, trailing and full wildcards without regex injection", async () => {
    const { matches } = await import("@/lib/engine/match");
    expect(matches("*.export", "invoice.export")).toBe(true);
    expect(matches("invoice.*", "invoice.read")).toBe(true);
    expect(matches("invoice.*", "invoices.read")).toBe(false);
    expect(matches("*", "anything")).toBe(true);
    expect(matches("a.b", "aXb")).toBe(false);
  });
  it("cites the matching rule for a sensitive export", () => {
    const d = decide({ ...base, agent: verified, proposal: { action: "invoice.export", resource: "invoices", sensitivity: "sensitive" } });
    expect(d.matchedRuleIds).toContain("r-export");
    expect(d.checks.find((c) => c.key === "policy")?.detail).toMatch(/Sensitive export/);
  });
});

describe("binding hash", () => {
  it("is order-independent and changes with any field", async () => {
    expect(canonical({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
    const p = { action: "invoice.export", resource: "invoices", sensitivity: "sensitive" as const, recordCount: 37 };
    const h1 = await bindingHash("a1", p);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(await bindingHash("a1", { ...p })).toBe(h1);
    expect(await bindingHash("a1", { ...p, recordCount: 38 })).not.toBe(h1);
    expect(await bindingHash("a1", { ...p, destination: "elsewhere" })).not.toBe(h1);
  });
});

describe("approvals", () => {
  const req = { agentId: "a1", bindingHash: "h", requiredApprovals: 2, approverRoles: ["approver", "security_admin"] as const, expiresAt: "2026-12-03T11:15:00Z" };
  const r = { ...req, approverRoles: [...req.approverRoles] };
  const vote = (o: Partial<ApprovalVote>): ApprovalVote => ({ approverId: "u1", slotRole: "approver", approverRoles: ["approver"], decision: "approve", bindingHash: "h", mfaVerifiedAt: "2026-12-03T10:40:00Z", decidedAt: "2026-12-03T10:45:00Z", ...o });

  it("needs two independent people in the required roles", () => {
    const one = evaluateApprovals(r, [vote({})], now);
    expect(one.state).toBe("pending");
    expect(one.missingRoles).toEqual(["security_admin"]);
    const two = evaluateApprovals(r, [vote({}), vote({ approverId: "u2", slotRole: "security_admin", approverRoles: ["security_admin"], decidedAt: "2026-12-03T10:45:00Z" })], now);
    expect(two.state).toBe("approved");
  });

  it("refuses the same person twice, stale MFA, changed proposals, self-approval and expired requests", () => {
    const first = vote({ approverRoles: ["approver", "security_admin"] });
    expect(refuseVote(r, vote({ slotRole: "security_admin", approverRoles: ["approver", "security_admin"] }), [first], now)).toMatch(/same person/);
    expect(refuseVote(r, vote({ mfaVerifiedAt: "2026-12-03T10:00:00Z" }), [], now)).toMatch(/multifactor/);
    expect(refuseVote(r, vote({ bindingHash: "other" }), [], now)).toMatch(/exact request/);
    expect(refuseVote(r, vote({ approverId: "a1" }), [], now)).toMatch(/own request/);
    expect(refuseVote(r, vote({}), [], new Date("2026-12-03T11:20:00Z"))).toMatch(/expired/);
  });

  it("voids every approval when the proposal changes, and any rejection rejects", () => {
    const votes = [vote({}), vote({ approverId: "u2", slotRole: "security_admin", approverRoles: ["security_admin"] })];
    expect(evaluateApprovals(r, votes, now, "changed").state).toBe("voided");
    expect(evaluateApprovals(r, [vote({ decision: "reject" })], now).state).toBe("rejected");
  });
});

describe("sample world", () => {
  it("landing scenarios produce allowed / review / blocked from the real engine", () => {
    expect(handshakeScenarios(now).map((s) => s.decision.outcome)).toEqual(["allowed", "review_required", "blocked"]);
  });
  it("every screen resolves", async () => {
    const repo = createSampleRepo(now);
    const o = await repo.overview();
    expect(o.awaitingReview).toBeGreaterThan(0);
    expect((await repo.request("REQ-104"))?.status).toBe("on_hold");
    expect((await repo.request("REQ-102"))?.outcome).toBe("blocked");
    expect((await repo.request("REQ-101"))?.enforcement).toBe("monitor_only");
    expect(await repo.agent("AGT-104")).not.toBeNull();
    for (const k of ["setup", "agents", "activity", "incidents", "notifications", "evidence", "connections", "people"] as const) expect((await repo[k]()).length).toBeGreaterThan(0);
  });
});
