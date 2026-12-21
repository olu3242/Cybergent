import {beforeEach,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const mock=vi.hoisted(()=>({rpc:vi.fn(),gateway:vi.fn(),server:vi.fn()}));
vi.mock("@/lib/server/gateway",()=>({authenticateGateway:mock.gateway}));
vi.mock("@/lib/supabase/server",()=>({supabaseServer:mock.server}));
vi.mock("@/lib/server/protected-rate-limit",()=>({protectRateLimit:async()=>null}));
import {POST as assignment} from "@/app/api/v1/workspaces/[slug]/assignments/route";
import {POST as noEffect} from "@/app/api/v1/reconciliation/no-effect/route";
const id="78000000-0000-4000-8000-000000000001",other="78000000-0000-4000-8000-000000000002";
const make=(body:unknown,headers:Record<string,string>={})=>new Request("https://local.invalid/api",{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
beforeEach(()=>{vi.clearAllMocks();mock.rpc.mockResolvedValue({data:{replay:false},error:null});mock.gateway.mockResolvedValue({ok:true,keyId:id,workspaceId:other,connectionId:other,admin:{rpc:mock.rpc}});
 const query={select:()=>query,eq:()=>query,maybeSingle:async()=>({data:{id:other},error:null})};mock.server.mockResolvedValue({auth:{getUser:async()=>({data:{user:{id}}})},from:()=>query,rpc:mock.rpc});});
it("uses only server-authenticated outcome key and tenant identity",async()=>{
 const body={verifierId:other,requestId:id,attemptId:other,bindingHash:"a".repeat(64),providerOperationId:id,terminalState:"terminal_no_effect",durableReference:"provider:terminal-tombstone:1",observedAt:new Date().toISOString(),finalizedAt:new Date().toISOString()};
 expect((await noEffect(make(body,{"idempotency-key":"finality-event-1"}))).status).toBe(201);
 expect(mock.gateway).toHaveBeenCalledWith(expect.any(Request),"outcomes:write");
 expect(mock.rpc).toHaveBeenCalledWith("record_independent_no_effect",expect.objectContaining({p_authenticated_key:id,p_workspace:other}));
 mock.rpc.mockClear();expect((await noEffect(make({...body,keyId:other},{"idempotency-key":"finality-event-2"}))).status).toBe(422);expect(mock.rpc).not.toHaveBeenCalled();
});
it("rejects malformed or oversized streamed assignment metadata before mutation",async()=>{
 const oversized=make({operation:"status",assignmentId:id,status:"suspended",reason:"x".repeat(200000)},{"content-length":"1"});
 expect((await assignment(oversized,{params:Promise.resolve({slug:"fixture"})}))?.status).toBe(422);
 expect((await assignment(make({operation:"status",assignmentId:id,status:"suspended",reason:"Bearer reusable-credential"}),{params:Promise.resolve({slug:"fixture"})}))?.status).toBe(422);
 expect(mock.rpc).not.toHaveBeenCalled();
 expect((await assignment(make({operation:"status",assignmentId:id,status:"suspended",reason:"Opaque incident reference E-123"}),{params:Promise.resolve({slug:"fixture"})}))?.status).toBe(200);
});
it("rejects known credentials and absence assertions at finality ingress",async()=>{
 const body={verifierId:other,requestId:id,attemptId:other,bindingHash:"a".repeat(64),providerOperationId:id,terminalState:"terminal_no_effect",durableReference:"Bearer reusable-credential",observedAt:new Date().toISOString(),finalizedAt:new Date().toISOString()};
 expect((await noEffect(make(body,{"idempotency-key":"finality-event-3"}))).status).toBe(422);
 expect((await noEffect(make({...body,terminalState:"absent",durableReference:"provider:absence"},{"idempotency-key":"finality-event-4"}))).status).toBe(422);expect(mock.rpc).not.toHaveBeenCalled();
});
