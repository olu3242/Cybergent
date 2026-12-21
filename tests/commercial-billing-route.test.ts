import {beforeEach,describe,expect,it,vi} from "vitest";
import {createHmac} from "node:crypto";
vi.mock("server-only",()=>({}));
const fixture=vi.hoisted(()=>({secret:"controlled-fixture-webhook-secret-at-least32",rpc:vi.fn(),configured:true}));
vi.mock("@/lib/env",()=>({env:{get CG_BILLING_WEBHOOK_SECRET(){return fixture.secret;}}}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>fixture.configured?{rpc:fixture.rpc}:null}));
import {POST} from "@/app/api/v1/billing/events/route";
import {OrderedBillingEvent,billingPayloadDigest} from "@/lib/commercial/billing";
const workspaceId="98540000-0000-4000-8000-000000000001";
const payload=()=>({version:2,eventId:"fixture-ordered-event",workspaceId,sequence:1,occurredAt:new Date().toISOString(),type:"activated",plan:"standard",planVersion:2,subscriptionRef:"fixture-subscription",periodEnd:new Date(Date.now()+86400000).toISOString(),invoice:null});
function request(body:string,timestamp=String(Math.floor(Date.now()/1000)),signature?:string){return new Request("https://cybergents.invalid/api/v1/billing/events",{method:"POST",headers:{"content-type":"application/json","cg-billing-timestamp":timestamp,"cg-billing-signature":signature??"v1="+createHmac("sha256",fixture.secret).update(`${timestamp}.${body}`).digest("hex")},body});}
const confirmed={sequence:1,replay:false,charge_created:false,protection_preserved:true,assurance:"authenticated_provider_assertion"};
beforeEach(()=>{fixture.secret="controlled-fixture-webhook-secret-at-least32";fixture.configured=true;fixture.rpc.mockReset();fixture.rpc.mockResolvedValue({data:confirmed,error:null});});
describe("ordered billing HTTP adapter; authenticated controlled fixtures only",()=>{
 it("remains unavailable without explicit webhook configuration and never selects a paid provider",async()=>{
  fixture.secret="";expect((await POST(request(JSON.stringify(payload())))).status).toBe(503);expect(fixture.rpc).not.toHaveBeenCalled();
 });
 it("rejects tampering and stale signatures before opening persistence",async()=>{
  expect((await POST(request(JSON.stringify(payload()),undefined,"v1="+"0".repeat(64)))).status).toBe(401);
  expect((await POST(request(JSON.stringify(payload()),String(Math.floor(Date.now()/1000)-301)))).status).toBe(401);expect(fixture.rpc).not.toHaveBeenCalled();
 });
 it("refuses streamed excess bytes and malformed JSON before any mutation",async()=>{
  expect((await POST(request("x".repeat(65537)))).status).toBe(413);expect((await POST(request("{"))).status).toBe(422);expect(fixture.rpc).not.toHaveBeenCalled();
 });
 it("requires version2, exact fields and bounded opaque references without payment credentials",async()=>{
  for(const value of [{...payload(),version:1},{...payload(),sequence:0},{...payload(),invoice:{ref:"invoice-1",status:"issued",amount_minor:1,currency:"USD",payment_card:"controlled-forbidden-field"}},{...payload(),subscriptionRef:"Bearer controlled-secret"}]){
   expect(OrderedBillingEvent.safeParse(value).success).toBe(false);expect((await POST(request(JSON.stringify(value)))).status).toBe(422);
  }
  expect(fixture.rpc).not.toHaveBeenCalled();
 });
 it("passes exact authenticated order/version and raw-byte digest to the scoped atomic RPC without persisting raw payload",async()=>{
  const value=payload(),body=JSON.stringify(value);expect((await POST(request(body))).status).toBe(200);
  expect(fixture.rpc).toHaveBeenCalledExactlyOnceWith("apply_ordered_billing_event",{p_workspace:workspaceId,p_event:value.eventId,p_type:"activated",p_plan:"standard",p_plan_version:2,p_subscription:"fixture-subscription",p_period_end:value.periodEnd,p_digest:billingPayloadDigest(body),p_sequence:1,p_occurred_at:value.occurredAt,p_invoice:null});
  expect(JSON.stringify(fixture.rpc.mock.calls)).not.toContain("cg-billing-signature");
 });
 it("returns the atomic replay acknowledgement and does not initiate a second operation",async()=>{
  fixture.rpc.mockResolvedValue({data:{replay:true,sequence:1,protection_preserved:true},error:null});const response=await POST(request(JSON.stringify(payload())));expect(await response.json()).toMatchObject({replay:true,sequence:1});expect(fixture.rpc).toHaveBeenCalledTimes(1);
 });
 it("does not report success without an atomic persistence acknowledgement",async()=>{
  fixture.rpc.mockResolvedValue({data:null,error:null});expect((await POST(request(JSON.stringify(payload())))).status).toBe(503);
  fixture.rpc.mockResolvedValue({data:null,error:{code:"P0001",message:"billing event out of order"}});expect((await POST(request(JSON.stringify(payload())))).status).toBe(409);
 });
 it("rejects incomplete plan and inconsistent invoice assertions before persistence",async()=>{
  for(const change of [{plan:null},{planVersion:null},{type:"renewed",periodEnd:null},{type:"invoice_paid"},
    {type:"invoice_void",invoice:{ref:"synthetic-1",status:"paid",amount_minor:100,currency:"USD"}}]){
   expect((await POST(request(JSON.stringify({...payload(),...change})))).status).toBe(422);
  }
  expect(fixture.rpc).not.toHaveBeenCalled();
 });
 it("requires a matching order and explicit protection signal on first delivery and retry",async()=>{
  for(const data of [{},{...confirmed,sequence:2},{...confirmed,charge_created:true},{...confirmed,assurance:undefined},
    {...confirmed,protection_preserved:false},{replay:true,sequence:1},{...confirmed,replay:true,charge_created:true}]){
   fixture.rpc.mockResolvedValueOnce({data,error:null});
   expect((await POST(request(JSON.stringify(payload())))).status).toBe(503);
  }
 });
});
