import {afterEach,describe,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const state=vi.hoisted(()=>({admin:vi.fn()}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:state.admin}));
import {POST} from "@/app/api/internal/reliability/route";
import {WORKFLOWS} from "@/lib/workflows";
const tick="41000000-0000-4000-8000-000000000099";
const request=()=>new Request("https://example.test/api/internal/reliability",{method:"POST",headers:{authorization:"Bearer synthetic-scheduler-secret"}});
function setup(){vi.useFakeTimers();vi.stubEnv("CG_DEPLOYMENT_MODE","normal");vi.stubEnv("NEXT_PUBLIC_CG_DEPLOYMENT_MODE","normal");vi.stubEnv("CG_RELIABILITY_SECRET","synthetic-scheduler-secret");vi.stubEnv("RESEND_API_KEY","");vi.stubEnv("CG_NOTIFICATION_FROM","");}
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});
describe("scheduler dependency outages",()=>{
  it("refuses an invocation with no journal acknowledgment within eight seconds",async()=>{
    setup();const rpc=vi.fn(()=>new Promise<never>(()=>{}));state.admin.mockReturnValue({rpc});
    const pending=POST(request());await vi.advanceTimersByTimeAsync(8_000);const response=await pending;
    expect(response.status).toBe(503);expect(rpc).toHaveBeenCalledTimes(1);expect((await response.json()).error).toBe("Runtime tick journal is unavailable");
  });
  it("records failed expiry once through a separate finalization attempt and dispatches no work",async()=>{
    setup();const rpc=vi.fn(async(name:string,args?:Record<string,unknown>)=>{
      if(name==="begin_reliability_tick")return{data:{tick_id:tick},error:null};
      if(name==="expire_requests")return new Promise<never>(()=>{});
      if(name==="finish_reliability_tick")return{data:{recorded:true,tick_id:tick,status:(args!.p_summary as {status:string}).status},error:null};
      throw new Error("Unexpected dispatch");
    });state.admin.mockReturnValue({rpc});
    const pending=POST(request());await vi.advanceTimersByTimeAsync(8_000);const response=await pending,body=await response.json();
    expect(response.status).toBe(503);expect(body.tick.status).toBe("failed");expect(body.workflows).toBe("unavailable");
    expect(rpc.mock.calls.map(([name])=>name)).toEqual(["begin_reliability_tick","expire_requests","finish_reliability_tick"]);
  });
  it("never reports success when final receipt transport hangs after acknowledged work",async()=>{
    setup();const rpc=vi.fn(async(name:string)=>{
      if(name==="finish_reliability_tick")return new Promise<never>(()=>{});
      return{data:name==="begin_reliability_tick"?{tick_id:tick}:name==="claim_workflow_steps"?[]:0,error:null};
    });state.admin.mockReturnValue({rpc});
    const pending=POST(request());await vi.advanceTimersByTimeAsync(8_000);const response=await pending,body=await response.json();
    expect(response.status).toBe(503);expect(body.tick).toEqual({tick_id:tick,status:"unrecorded"});
    expect(rpc.mock.calls.filter(([name])=>name==="finish_reliability_tick")).toHaveLength(1);
  });
  it("bounds a hung handler at the invocation deadline and fences its later database calls",async()=>{
    setup();let lateWrite:(()=>PromiseLike<unknown>)|undefined;
    WORKFLOWS["deadline_probe.hang"]=async(db)=>{lateWrite=()=>db.rpc("late_sensitive_write");return new Promise<never>(()=>{});};
    const step="41000000-0000-4000-8000-000000000001",lease="41000000-0000-4000-8000-000000000002",run="41000000-0000-4000-8000-000000000003",workspace="41000000-0000-4000-8000-000000000004";
    const rpc=vi.fn(async(name:string,args?:Record<string,unknown>)=>({data:name==="begin_reliability_tick"?{tick_id:tick}:name==="claim_workflow_steps"?[{step_id:step,lease_token:lease,run_id:run,workspace_id:workspace,definition_key:"deadline_probe",step_key:"hang",attempt:1}]:name==="record_workflow_claims"?{recorded:true,claims:1,tick_id:tick,worker_id:(args as Record<string,unknown>)?.p_worker}:name==="finish_reliability_tick"?{recorded:true,tick_id:tick,status:(args!.p_summary as {status:string}).status}:0,error:null}));
    // Claim attribution returns the exact server-generated worker ID from begin.
    let worker:unknown;const invoke=rpc.getMockImplementation()!;rpc.mockImplementation(async(name,args)=>{
      if(name==="begin_reliability_tick")worker=args?.p_worker;
      if(name==="record_workflow_claims")return{data:{recorded:true,claims:1,tick_id:tick,worker_id:worker},error:null};
      return invoke(name,args);
    });state.admin.mockReturnValue({rpc});
    try{
      const pending=POST(request());await vi.advanceTimersByTimeAsync(45_000);const response=await pending,body=await response.json();
      expect(response.status).toBe(503);expect(body.tick.status).toBe("degraded");expect(body.workflows).toBe("unavailable");
      expect(lateWrite).toBeDefined();expect(await lateWrite!()).toMatchObject({data:null,error:expect.anything()});
      expect(rpc.mock.calls.some(([name])=>name==="late_sensitive_write")).toBe(false);
      expect(rpc.mock.calls.filter(([name])=>name==="finish_reliability_tick")).toHaveLength(1);
    }finally{delete WORKFLOWS["deadline_probe.hang"];}
  });
});
