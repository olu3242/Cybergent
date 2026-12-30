import {afterEach,describe,expect,it,vi} from "vitest";
import {boundedRpcClient} from "@/lib/workflows/rpc-deadline";
import type {RpcClient} from "@/lib/workflows/runtime";

afterEach(()=>vi.useRealTimers());
describe("bounded scheduler database transport",()=>{
  it("keeps a current acknowledged result and never adds authority fields",async()=>{
    const rpc=vi.fn(async()=>({data:{recorded:true},error:null}));
    const {db}=boundedRpcClient({rpc});
    expect(await db.rpc("safe_probe",{p_step:"synthetic"})).toEqual({data:{recorded:true},error:null});
    expect(rpc).toHaveBeenCalledExactlyOnceWith("safe_probe",{p_step:"synthetic"});
  });
  it("bounds an ignored-abort request and prevents later dispatch without retrying",async()=>{
    vi.useFakeTimers();const rpc=vi.fn(()=>new Promise<never>(()=>{}));
    const {db}=boundedRpcClient({rpc},{maxRpcMs:20,budgetMs:100});
    const pending=db.rpc("claim_workflow_steps");await vi.advanceTimersByTimeAsync(20);
    expect(await pending).toMatchObject({data:null,error:{message:"Runtime dependency unavailable"}});
    expect(await db.rpc("complete_workflow_step_receipt")).toMatchObject({data:null,error:expect.anything()});
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("passes cancellation to a supported PostgREST builder",async()=>{
    vi.useFakeTimers();let signal:AbortSignal|undefined;
    const query=Object.assign(new Promise<never>(()=>{}),{abortSignal:(input:AbortSignal)=>{signal=input;return query;}});
    const {db}=boundedRpcClient({rpc:()=>query},{maxRpcMs:20});
    const pending=db.rpc("claim_workflow_steps");await vi.advanceTimersByTimeAsync(20);await pending;
    expect(signal?.aborted).toBe(true);
  });
  it("shares a cumulative deadline across otherwise individually bounded calls",async()=>{
    vi.useFakeTimers();const rpc=vi.fn(()=>new Promise<{data:number;error:null}>(resolve=>setTimeout(()=>resolve({data:1,error:null}),15)));
    const {db}=boundedRpcClient({rpc},{budgetMs:25,maxRpcMs:20});
    const first=db.rpc("first");await vi.advanceTimersByTimeAsync(15);expect(await first).toEqual({data:1,error:null});
    const second=db.rpc("second");await vi.advanceTimersByTimeAsync(10);expect(await second).toMatchObject({data:null,error:expect.anything()});
    await vi.advanceTimersByTimeAsync(20);expect(await db.rpc("third")).toMatchObject({error:expect.anything()});expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("retains ambiguity when a timed-out request actually committed remotely",async()=>{
    vi.useFakeTimers();let committed=0;
    const rpc=vi.fn(()=>{committed++;return new Promise<{data:boolean;error:null}>(resolve=>setTimeout(()=>resolve({data:true,error:null}),50));});
    const {db}=boundedRpcClient({rpc},{budgetMs:100,maxRpcMs:20});
    const pending=db.rpc("commit_probe");await vi.advanceTimersByTimeAsync(20);expect(await pending).toMatchObject({data:null,error:expect.anything()});
    await vi.advanceTimersByTimeAsync(50);
    expect(await db.rpc("commit_probe")).toMatchObject({data:null,error:expect.anything()});expect(committed).toBe(1);
  });
  it("redacts thrown credentials and refuses all calls after explicit close",async()=>{
    const rpc=vi.fn(()=>{throw new Error("Bearer synthetic-private-token");});
    const {db,close}=boundedRpcClient({rpc} as RpcClient);
    expect(JSON.stringify(await db.rpc("private_probe"))).not.toContain("synthetic-private-token");
    close();await db.rpc("another_probe");expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("rejects invalid timing configuration before calling the dependency",()=>{
    const rpc=vi.fn();for(const config of [{budgetMs:0},{budgetMs:55_001},{maxRpcMs:8_001},{budgetMs:NaN},{maxRpcMs:0.5}])expect(()=>boundedRpcClient({rpc},config)).toThrow(/Invalid/);
    expect(rpc).not.toHaveBeenCalled();
  });
});
