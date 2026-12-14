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
    const execute = vi.fn(async () => ({ receipt_id: "RX-1" }));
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
        return { receipt_id: "IWAY-RX-1", loadId: "LW-1042", status: "assigned" as const, version: 8 };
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
      const execute = vi.fn(async () => ({ receipt_id: "RX-1" }));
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
    const execute = vi.fn(async () => ({ receipt_id: "RX-1042", effectId: "LW-1042" }));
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
      if (url.endsWith("/resume")) {
        return new Response(JSON.stringify({status:"dispatch_granted",proceed:true,attemptId:"10000000-0000-4000-8000-000000000001",validUntil:new Date(Date.now()+30000).toISOString()}), {status:200});
      }
      expect(url).toContain("/api/v1/requests/REQ-100/outcome");
      expect(JSON.parse(String(init?.body))).toMatchObject({
        bindingHash: "a".repeat(64),
        confirmed: true,
        receipt: { receipt_id: "RX-1042", effectId: "LW-1042" },
      });
      return new Response(JSON.stringify({ status: "executed" }), { status: 200 });
    });
    const adapter = new CybergentsAdapter("https://cybergents.example", "key-a", "key-b", transport);

    const result = await adapter.enforce(proposal, "idem-1042", execute);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(result.confirmed).toBe(true);
    expect(result.receipt).toEqual({ receipt_id: "RX-1042", effectId: "LW-1042" });
  });

  it("rejects modified I-WAY assignment input before requesting authorization", async () => {
    const original={loadId:"LW-1042",expectedVersion:1,driverId:"D1",vehicleId:"V1",reason:"Synthetic"};
    const p=iwayLoadAssignmentProposal("connection","agent","fingerprint",original);
    const adapter=new CybergentsAdapter("https://example.invalid","a","b",vi.fn());
    await expect(enforceIWayLoadAssignment(adapter,p,"changed-key",{...original,driverId:"D2"},vi.fn())).rejects.toThrow(/does not match/);
  });

  it("refuses a stale execution claim even when the decision says proceed", async () => {
    const execute=vi.fn();
    const transport=vi.fn(async (input:RequestInfo|URL)=>new Response(JSON.stringify(String(input).endsWith("/decisions")
      ? {requestId:"r",ref:"REQ-1",outcome:"allowed",enforcement:"enforced",bindingHash:"a".repeat(64),status:"decided",proceed:true}
      : {status:"dispatch_granted",proceed:true,attemptId:"10000000-0000-4000-8000-000000000001",validUntil:new Date(Date.now()-1000).toISOString()})));
    const result=await new CybergentsAdapter("https://example.invalid","a","b",transport).enforce(proposal,"stale-key",execute);
    expect(result.confirmed).toBe(false);expect(execute).not.toHaveBeenCalled();
  });

  it("requires an actual outcome acknowledgement rather than treating any 200 JSON as delivery",async()=>{
    const adapter=new CybergentsAdapter("https://example.invalid","a","b",async()=>new Response("{}"));
    expect(await adapter.reportOutcome({ref:"REQ-1",bindingHash:"a".repeat(64)} as never,true,{receipt_id:"actual-receipt"})).toBe(false);
  });

  it("snapshots the proposal across network waits and treats an undefined execution result as unknown",async()=>{
    const mutable={...proposal,params:{loadId:"original"}};let reported:Record<string,unknown>|null=null;
    const transport=async(input:RequestInfo|URL,init?:RequestInit)=>{
      const path=new URL(String(input)).pathname;
      if(path.endsWith("/decisions")){mutable.params.loadId="changed-during-network";return new Response(JSON.stringify({requestId:"r",ref:"REQ-1",bindingHash:"a".repeat(64),outcome:"allowed",status:"decided",enforcement:"enforced",proceed:false}));}
      if(path.endsWith("/resume")){expect(JSON.parse(String(init?.body)).params.loadId).toBe("original");return new Response(JSON.stringify({status:"dispatch_granted",proceed:true,attemptId:"10000000-0000-4000-8000-000000000001",validUntil:new Date(Date.now()+30000).toISOString()}));}
      reported=JSON.parse(String(init?.body));return new Response(JSON.stringify({status:"outcome_unknown"}));
    };
    const result=await new CybergentsAdapter("https://example.invalid","a","b",transport).enforce(mutable,"snapshot-key",async(_attempt,p)=>{expect(p.params?.loadId).toBe("original");return undefined as never;});
    expect(result.confirmed).toBe(false);expect(result.reported).toBe(true);expect(reported).toMatchObject({confirmed:false});
  });

  it("opens a bounded fail-closed circuit after repeated dependency failures",async()=>{
    const transport=vi.fn(async()=>{throw new Error("controlled outage");});const adapter=new CybergentsAdapter("https://example.invalid","a","b",transport);
    for(let i=0;i<4;i++)expect(await adapter.decide(proposal,"outage-key-"+i)).toBeNull();
    expect(transport).toHaveBeenCalledTimes(3);
  });
});
