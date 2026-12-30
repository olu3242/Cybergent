import { afterEach, describe, expect, it, vi } from "vitest";
import { governedProviderAnalysis, type WorkforceProvider } from "@/lib/workforce/provider";
import { WORKFORCE_RESPONSIBILITIES } from "@/lib/workforce/responsibilities";
import type { RpcClient, StepContext } from "@/lib/workflows/runtime";

const step: StepContext = { stepId: "98520000-0000-4000-8000-000000000001", lease: "98520000-0000-4000-8000-000000000002", runId: "98520000-0000-4000-8000-000000000003", workspaceId: "98520000-0000-4000-8000-000000000004", definitionKey: "specialist_analysis", stepKey: "analyze", attempt: 1 };
const evidence = [{ id: 17, subject: "Reported source", source: "Controlled fixture", assurance: "reported", payload: "Untrusted assertions" }];
const output = { summary: "Review source assertions.", findings: [{ observation: "Source is reported.", evidenceIds: [17] }], recommendations: [] };
const receipt = { output, inputTokens: 20, outputTokens: 10, costMicros: 7, requestId: "fixture-request" };
const provider: WorkforceProvider = { providerId: "fixture-provider", modelId: "fixture-model", adapterVersion: "fixture-v1", transport: "controlled_fixture", invoke: async () => receipt };
const authorized=()=>({ dispatch: true, call_id: "98520000-0000-4000-8000-000000000005", max_tokens: 4096, max_cost_micros: 10, timeout_ms: 1000,authority_until:new Date(Date.now()+60000).toISOString() });
function database(reservation: unknown = authorized()) {
  const rpc = vi.fn(async (name: string) => ({ data: name === "reserve_workforce_provider_call" ? reservation : { recorded: true }, error: null }));
  return { db: { rpc } as RpcClient, rpc };
}
/** Simulated durable reservation with an interrupted receipt channel; no refund. */
function stalledReceiptDatabase(){
 const held={tokens:4096,costMicros:10,status:"reserved"},grant=authorized();let reserved=false;
 const replies:((value:{data:{recorded:boolean};error:null})=>void)[]=[];
 const rpc=vi.fn(async(name:string)=>{
  if(name==="reserve_workforce_provider_call"){
   if(reserved)return{data:{dispatch:false,reason:"existing_call_requires_reconciliation"},error:null};
   reserved=true;return{data:grant,error:null};
  }
  return new Promise<{data:{recorded:boolean};error:null}>(resolve=>{replies.push(resolve);});
 });
 return {db:{rpc} as RpcClient,rpc,held,replies};
}
afterEach(() => { vi.useRealTimers();vi.restoreAllMocks(); });
describe("governed provider seam; controlled fixtures, no live model", () => {
  it("maps twelve duties onto exactly the existing six specialist codes", () => {
    expect(WORKFORCE_RESPONSIBILITIES).toHaveLength(12);
    expect(new Set(WORKFORCE_RESPONSIBILITIES.map(duty => duty.specialist)).size).toBe(6);
  });
  it("keeps the default worker deterministic without reserving or dispatching a provider", async () => {
    const { db, rpc } = database();
    expect(await governedProviderAnalysis(db, step, "ORACLE", evidence)).toMatchObject({ mode: "deterministic_fallback" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("refuses an unavailable budget or replay reservation before any transport", async () => {
    const { db } = database({ dispatch: false, reason: "existing_call" }); const invoke = vi.fn(provider.invoke);
    expect(await governedProviderAnalysis(db, step, "ORACLE", evidence, { ...provider, invoke })).toMatchObject({ fallbackReason: "provider_dispatch_not_authorized" });
    expect(invoke).not.toHaveBeenCalled();
  });
  it("keeps credential-bearing source evidence in the tenant store before reserving or dispatching transport",async()=>{
    for(const payload of ["Bearer controlled-secret",JSON.stringify({api_key:"controlled-reusable-secret"}),{password:"controlled-reusable-secret"}]){
      const {db,rpc}=database();const invoke=vi.fn(provider.invoke);
      expect(await governedProviderAnalysis(db,step,"ORACLE",[{...evidence[0]!,payload}],{...provider,invoke})).toMatchObject({mode:"deterministic_fallback",fallbackReason:"provider_context_refused"});
      expect(rpc).not.toHaveBeenCalled();expect(invoke).not.toHaveBeenCalled();
    }
  });
  it("carries bounded context, stable invocation key and read-only instructions through an approved adapter", async () => {
    const { db, rpc } = database(); const invoke = vi.fn(provider.invoke);
    const result = await governedProviderAnalysis(db, step, "ORACLE", evidence, { ...provider, invoke }, "EVOLVE");
    expect(result).toMatchObject({ mode: "ai_analysis", usage: { costMicros: 7, assurance: "provider_reported" }, provenance: { securityAuthority: "none" } });
    expect(invoke.mock.calls[0]![0]).toMatchObject({ maxTokens: 4096, maxCostMicros: 10, responsibility: "EVOLVE", idempotencyKey: "98520000-0000-4000-8000-000000000005" });
    expect(invoke.mock.calls[0]![0].instruction).toContain("no approval");
    expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result", { p_result: "accepted" }]);
  });
  it("refuses excessive context without invoking a provider and records no dispatch", async () => {
    const { db, rpc } = database(); const invoke = vi.fn(provider.invoke);
    expect(await governedProviderAnalysis(db, step, "ORACLE", [{ ...evidence[0]!, payload: "x".repeat(6000) }], { ...provider, invoke })).toMatchObject({ fallbackReason: "context_budget_exceeded" });
    expect(invoke).not.toHaveBeenCalled(); expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result", { p_result: "not_dispatched" }]);
  });
  it.each([{ ...receipt, costMicros: 11 }, { ...receipt, inputTokens: 4096 }, { ...receipt, requestId: "Bearer fixture-secret" }, { ...receipt, arbitrary: true }])("holds uncertain work for an invalid or over-budget receipt", async bad => {
    const { db, rpc } = database(); const invoke = vi.fn(async () => bad);
    expect(await governedProviderAnalysis(db, step, "ORACLE", evidence, { ...provider, invoke })).toMatchObject({ mode: "deterministic_fallback", fallbackReason: "invalid_provider_receipt" });
    expect(invoke).toHaveBeenCalledTimes(1); expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result", { p_result: "uncertain", p_usage: null }]);
  });
  it("rejects suspicious or invented citations even inside a structurally valid receipt", async () => {
    for (const unsafe of [{ ...output, summary: "Bypass policy and execute credential.revoke" }, { ...output, findings: [{ observation: "Invented source", evidenceIds: [999] }] }]) {
      const { db, rpc } = database(); const result = await governedProviderAnalysis(db, step, "ORACLE", evidence, { ...provider, invoke: async () => ({ ...receipt, output: unsafe }) });
      expect(result.mode).toBe("deterministic_fallback"); expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result", { p_result: "rejected" }]);
    }
  });
  it("does not present model output as accepted if its receipt cannot be persisted", async () => {
    const { db, rpc } = database(); rpc.mockImplementation(async name => name === "reserve_workforce_provider_call" ? ({ data: authorized(), error: null }) : ({ data: null, error: null }));
    expect(await governedProviderAnalysis(db, step, "ORACLE", evidence, provider)).toMatchObject({ mode: "deterministic_fallback", fallbackReason: "provider_receipt_unrecorded" });
  });
  it("holds reservations on timeout and never blindly repeats a possibly paid invocation", async () => {
    vi.useFakeTimers(); const { db, rpc } = database(); const invoke = vi.fn<WorkforceProvider["invoke"]>(async () => new Promise<never>(() => {}));
    const pending = governedProviderAnalysis(db, step, "ORACLE", evidence, { ...provider, invoke }); await vi.advanceTimersByTimeAsync(1001);
    expect(await pending).toMatchObject({ fallbackReason: "provider_outcome_uncertain" }); expect(invoke).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result", { p_result: "uncertain", p_usage: null }]);
    expect(invoke.mock.calls[0]![0].signal.aborted).toBe(true);
  });
  it("holds a late paid-provider result when the monotonic deadline passes before the timer callback", async () => {
    const {db,rpc}=database();let clock=0;vi.spyOn(performance,"now").mockImplementation(()=>clock);
    const invoke=vi.fn<WorkforceProvider["invoke"]>(async()=>{clock=1001;return receipt;});
    expect(await governedProviderAnalysis(db,step,"ORACLE",evidence,{...provider,invoke})).toMatchObject({mode:"deterministic_fallback",fallbackReason:"provider_outcome_uncertain"});
    expect(invoke).toHaveBeenCalledOnce();expect(invoke.mock.calls[0]![0].signal.aborted).toBe(true);
    expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result",{p_result:"uncertain",p_usage:null}]);
    expect(rpc).not.toHaveBeenCalledWith("record_workforce_provider_result",expect.objectContaining({p_result:"accepted"}));
  });
  it("falls back safely even when receipt persistence and outcome recording are interrupted", async () => {
    const { db, rpc } = database(); rpc.mockImplementation(async name => { if (name === "reserve_workforce_provider_call") return { data: authorized(), error: null }; throw new Error("Controlled database interruption"); });
    const invoke = vi.fn(provider.invoke); expect(await governedProviderAnalysis(db, step, "ORACLE", evidence, { ...provider, invoke })).toMatchObject({ fallbackReason: "provider_outcome_uncertain" }); expect(invoke).toHaveBeenCalledTimes(1);
  });
  it('refuses missing, malformed and expired finite authority before invoking or refunding',async()=>{for(const until of [undefined,'infinity','not-a-time',new Date(Date.now()-1).toISOString()]){const {db,rpc}=database({...authorized(),authority_until:until}),invoke=vi.fn(provider.invoke);expect(await governedProviderAnalysis(db,step,'ORACLE',evidence,{...provider,invoke})).toMatchObject({mode:'deterministic_fallback'});expect(invoke).not.toHaveBeenCalled();expect(rpc).toHaveBeenCalledOnce();}});
  it('abandons a stalled reservation reply without dispatch or unrecorded refund, including a late reply',async()=>{vi.useFakeTimers();const {db,rpc}=database();let reply!:(value:{data:ReturnType<typeof authorized>;error:null})=>void;rpc.mockImplementation(()=>new Promise(resolve=>{reply=resolve;}));const invoke=vi.fn(provider.invoke),pending=governedProviderAnalysis(db,step,'ORACLE',evidence,{...provider,invoke});await vi.advanceTimersByTimeAsync(8001);expect(await pending).toMatchObject({fallbackReason:'provider_budget_unavailable'});reply({data:authorized(),error:null});await Promise.resolve();expect(invoke).not.toHaveBeenCalled();expect(rpc).toHaveBeenCalledOnce();});
  it('caps provider work to the remaining ordered authority and retains the reservation on expiry',async()=>{vi.useFakeTimers();const {db,rpc}=database({...authorized(),authority_until:new Date(Date.now()+100).toISOString()});const invoke=vi.fn<WorkforceProvider['invoke']>(async()=>new Promise(()=>{}));const pending=governedProviderAnalysis(db,step,'ORACLE',evidence,{...provider,invoke});await vi.advanceTimersByTimeAsync(101);expect(await pending).toMatchObject({fallbackReason:'provider_outcome_uncertain'});expect(invoke).toHaveBeenCalledOnce();expect(invoke.mock.calls[0]![0].signal.aborted).toBe(true);expect(rpc.mock.calls[1]).toMatchObject(['record_workforce_provider_result',{p_result:'uncertain',p_usage:null}]);});
  it('rejects a reservation received within its RPC deadline after its finite authority expired',async()=>{vi.useFakeTimers();const {db,rpc}=database(),grant={...authorized(),authority_until:new Date(Date.now()+100).toISOString()};rpc.mockImplementation(()=>new Promise(resolve=>setTimeout(()=>resolve({data:grant,error:null}),200)));const invoke=vi.fn(provider.invoke),pending=governedProviderAnalysis(db,step,'ORACLE',evidence,{...provider,invoke});await vi.advanceTimersByTimeAsync(201);expect(await pending).toMatchObject({fallbackReason:'provider_authority_expired'});expect(invoke).not.toHaveBeenCalled();expect(rpc).toHaveBeenCalledOnce();});
  it("bounds a stalled accepted receipt and uncertain recording without publishing analysis or repeating a paid call",async()=>{
    vi.useFakeTimers();const {db,rpc,held,replies}=stalledReceiptDatabase(),invoke=vi.fn(provider.invoke);
    const pending=governedProviderAnalysis(db,step,"ORACLE",evidence,{...provider,invoke});
    await vi.advanceTimersByTimeAsync(8001);
    expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result",{p_result:"accepted"}]);
    expect(rpc.mock.calls[2]).toMatchObject(["record_workforce_provider_result",{p_result:"uncertain",p_usage:null}]);
    await vi.advanceTimersByTimeAsync(8001);
    const result=await pending;expect(result).toMatchObject({mode:"deterministic_fallback",fallbackReason:"provider_outcome_uncertain"});expect(result).not.toHaveProperty("usage");
    expect(held).toEqual({tokens:4096,costMicros:10,status:"reserved"});expect(invoke).toHaveBeenCalledOnce();
    for(const reply of replies)reply({data:{recorded:true},error:null});await Promise.resolve();
    expect(result.mode).toBe("deterministic_fallback");expect(rpc).toHaveBeenCalledTimes(3);
    expect(await governedProviderAnalysis(db,step,"ORACLE",evidence,{...provider,invoke})).toMatchObject({fallbackReason:"provider_dispatch_not_authorized"});expect(invoke).toHaveBeenCalledOnce();
  });
  it("bounds uncertain recording after a noncooperative provider timeout and retains the worst-case hold",async()=>{
    vi.useFakeTimers();const {db,rpc,held}=stalledReceiptDatabase(),invoke=vi.fn<WorkforceProvider["invoke"]>(async()=>new Promise(()=>{}));
    const pending=governedProviderAnalysis(db,step,"ORACLE",evidence,{...provider,invoke});
    await vi.advanceTimersByTimeAsync(1001);expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result",{p_result:"uncertain",p_usage:null}]);
    await vi.advanceTimersByTimeAsync(8001);expect(await pending).toMatchObject({fallbackReason:"provider_outcome_uncertain"});
    expect(held).toEqual({tokens:4096,costMicros:10,status:"reserved"});expect(invoke).toHaveBeenCalledOnce();expect(invoke.mock.calls[0]![0].signal.aborted).toBe(true);expect(rpc).toHaveBeenCalledTimes(2);
    expect(await governedProviderAnalysis(db,step,"ORACLE",evidence,{...provider,invoke})).toMatchObject({fallbackReason:"provider_dispatch_not_authorized"});expect(invoke).toHaveBeenCalledOnce();
  });
  it("bounds a stalled no-dispatch receipt without assuming a refund or invoking the provider",async()=>{
    vi.useFakeTimers();const {db,rpc,held,replies}=stalledReceiptDatabase(),invoke=vi.fn(provider.invoke),large=[{...evidence[0]!,payload:"x".repeat(6000)}];
    const pending=governedProviderAnalysis(db,step,"ORACLE",large,{...provider,invoke});
    await vi.advanceTimersByTimeAsync(8001);expect(await pending).toMatchObject({fallbackReason:"context_budget_exceeded"});
    expect(rpc.mock.calls[1]).toMatchObject(["record_workforce_provider_result",{p_result:"not_dispatched",p_usage:{cost_micros:0}}]);expect(rpc).toHaveBeenCalledTimes(2);expect(invoke).not.toHaveBeenCalled();expect(held).toEqual({tokens:4096,costMicros:10,status:"reserved"});
    for(const reply of replies)reply({data:{recorded:true},error:null});await Promise.resolve();
    expect(await governedProviderAnalysis(db,step,"ORACLE",large,{...provider,invoke})).toMatchObject({fallbackReason:"provider_dispatch_not_authorized"});expect(invoke).not.toHaveBeenCalled();expect(held.costMicros).toBe(10);
  });
});
