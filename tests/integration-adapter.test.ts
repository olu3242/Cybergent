import { describe, expect, it, vi } from "vitest";
import { CybergentsAdapter } from "@/lib/integrations/cybergents-adapter";
import { enforceIWayLoadAssignment, iwayLoadAssignmentProposal } from "@/lib/integrations/iway-load-assignment";

const proposal = {
  agent: { id: "AGT-IWAY-1", label: "I-WAY operations agent" },
  credential: { fingerprint: "fingerprint-123" },
  connectionId: "11111111-1111-1111-1111-111111111111",
  action: "load.assign",
  resource: "loads",
  sensitivity: "protected" as const,
  destination: "carrier-b",
  params: { loadId: "LW-1042", driverId: "DRV-1", vehicleId: "TRK-1" },
};

describe("Cybergents provider-neutral adapter", () => {
  it("fails closed when the Cybergents decision service is unavailable", async () => {
    const execute = vi.fn(async () => ({ receiptId: "RX-1" }));
    const transport = vi.fn(async () => { throw new Error("offline"); });
    const adapter = new CybergentsAdapter("https://cybergents.example", "key-a", "key-b", transport);

    const result = await adapter.enforce(proposal, "idem-1", execute);

    expect(result.decision).toBeNull();
    expect(result.confirmed).toBe(false);
    expect(execute).not.toHaveBeenCalled();
  });

  describe("I-WAY load:assign protected operation", () => {
    const assignment = {
      loadId: "LW-1042",
      expectedVersion: 7,
      driverId: "DRV-1",
      vehicleId: "TRK-1",
      reason: "Synthetic protected reassignment",
    };
    const proposal = iwayLoadAssignmentProposal(
      "11111111-1111-1111-1111-111111111111",
      "AGT-IWAY-GUARDIAN",
      "iway-runtime-fingerprint",
      assignment,
    );

    it("creates no I-WAY mutation for a denied decision", async () => {
      let mutated = false;
      const executeCommand = vi.fn(async () => {
        mutated = true;
        return { receiptId: "IWAY-RX-1", loadId: "LW-1042", status: "assigned" as const, version: 8 };
      });
      const transport = vi.fn(async () =>
        new Response(JSON.stringify({
          requestId: "request-denied",
          ref: "REQ-DENIED",
          outcome: "blocked",
          enforcement: "enforced",
          status: "decided",
          bindingHash: "b".repeat(64),
          proceed: false,
        }), { status: 200, headers: { "content-type": "application/json" } }));
      const adapter = new CybergentsAdapter("https://cybergents.example", "key-a", "key-b", transport);

      const result = await enforceIWayLoadAssignment(adapter, proposal, "idem-iway-deny", assignment, executeCommand);

      expect(result.confirmed).toBe(false);
      expect(mutated).toBe(false);
      expect(executeCommand).not.toHaveBeenCalled();
    });

    it("changed load or driver payloads change the canonical binding", async () => {
      const changed = iwayLoadAssignmentProposal(
        "11111111-1111-1111-1111-111111111111",
        "AGT-IWAY-GUARDIAN",
        "iway-runtime-fingerprint",
        { ...assignment, driverId: "DRV-2" },
      );

      expect(changed.action).toBe("load.assign");
      expect(changed.resource).toBe("loads");
      expect(changed.params?.loadId).toBe("LW-1042");
      expect(changed.params?.driverId).toBe("DRV-2");
    });
  });

  it("does not execute a blocked or review-required action", async () => {
    for (const outcome of ["blocked", "review_required"] as const) {
      const execute = vi.fn(async () => ({ receiptId: "RX-1" }));
      const transport = vi.fn(async () =>
        new Response(JSON.stringify({
          requestId: "request-1",
          ref: "REQ-100",
          outcome,
          enforcement: "enforced",
          status: outcome === "blocked" ? "decided" : "on_hold",
          bindingHash: "a".repeat(64),
          proceed: false,
        }), { status: 200, headers: { "content-type": "application/json" } }));
      const adapter = new CybergentsAdapter("https://cybergents.example", "key-a", "key-b", transport);

      const result = await adapter.enforce(proposal, "idem-1", execute);

      expect(result.confirmed).toBe(false);
      expect(execute).not.toHaveBeenCalled();
    }
  });

  it("executes once and reports the system-of-record receipt only after an allowed decision", async () => {
    const execute = vi.fn(async () => ({ receiptId: "RX-1042", effectId: "LW-1042" }));
    const transport = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/v1/decisions")) {
        return new Response(JSON.stringify({
          requestId: "request-1",
          ref: "REQ-100",
          outcome: "allowed",
          enforcement: "enforced",
          status: "decided",
          bindingHash: "a".repeat(64),
          proceed: true,
        }), { status: 201, headers: { "content-type": "application/json" } });
      }
      expect(url).toContain("/api/v1/requests/REQ-100/outcome");
      expect(JSON.parse(String(init?.body))).toMatchObject({
        bindingHash: "a".repeat(64),
        confirmed: true,
        receipt: { receiptId: "RX-1042", effectId: "LW-1042" },
      });
      return new Response(JSON.stringify({ status: "executed" }), { status: 200 });
    });
    const adapter = new CybergentsAdapter("https://cybergents.example", "key-a", "key-b", transport);

    const result = await adapter.enforce(proposal, "idem-1042", execute);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(result.confirmed).toBe(true);
    expect(result.receipt).toEqual({ receiptId: "RX-1042", effectId: "LW-1042" });
  });
});
