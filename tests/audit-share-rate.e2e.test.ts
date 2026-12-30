// Real shared SQL limiter; unknown synthetic shares exercise lookup without any
// fabricated successful report. The flagship separately verifies valid sharing.
import {afterAll,beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
const state=vi.hoisted(()=>({client:null as unknown,unavailable:false,shareReads:0}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin",()=>({supabaseAdmin:()=>state.client}));
import {GET} from "@/app/api/v1/audit-shares/[token]/route";
let h:Awaited<ReturnType<typeof createDb>>;
const read=(token:string)=>GET(new Request("https://share.invalid/audit"),{params:Promise.resolve({token})});
beforeAll(async()=>{
 h=await createDb();
 state.client={rpc:async(name:string,args:Record<string,unknown>)=>{
  if(name==="read_audit_share")state.shareReads++;
  if(name==="consume_rate_limit"&&state.unavailable)return {data:null,error:{message:"controlled limiter outage"}};
  try{return {data:(await h.service(()=>h.one(`select public.${name}(${Object.keys(args).map((key,i)=>`${key}=>$${i+1}`).join(",")}) r`,Object.values(args)))).r,error:null};}
  catch(error){return {data:null,error:{message:(error as Error).message}};}
 }};
},60_000);
beforeEach(()=>{state.unavailable=false;state.shareReads=0;});
afterAll(async()=>{await h?.db.close();});
describe("audit share lookup uses the real UUID-principal limiter",()=>{
 it("reaches lookup with stable separated buckets, keeping share bearers out of principal keys",async()=>{
  expect((await read("A".repeat(43))).status).toBe(404);
  const first=await h.one("select principal,tokens from app.rate_buckets where operation='admin'");
  expect(first.principal).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect((await read("A".repeat(43))).status).toBe(404);
  expect((await h.one("select count(*)::int n from app.rate_buckets where operation='admin'")).n).toBe(1);
  expect((await h.one("select tokens from app.rate_buckets where principal=$1",[first.principal])).tokens).toBeLessThanOrEqual(29);
  expect((await read("B".repeat(43))).status).toBe(404);
  const buckets=(await h.db.query("select principal from app.rate_buckets where operation='admin'")).rows;
  expect(new Set(buckets.map(row=>row.principal)).size).toBe(2);expect(state.shareReads).toBe(3);
  expect(JSON.stringify(buckets)).not.toContain("A".repeat(43));
 });
 it("refuses exhausted shared buckets before reading a report",async()=>{
  const token="C".repeat(43);expect((await read(token)).status).toBe(404);
  // A private synthetic refill barrier keeps this quota assertion deterministic
  // on slow test hosts; it changes no product clock or configured limit.
  await h.db.exec("update app.rate_buckets set tokens=0,checked_at=clock_timestamp()+interval '5 seconds' where operation='admin'");
  state.shareReads=0;const response=await read(token);
  expect(response.status).toBe(429);expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);expect(state.shareReads).toBe(0);
 });
 it("fails closed when the limiter dependency is unavailable",async()=>{
  state.unavailable=true;const response=await read("D".repeat(43));
  expect(response.status).toBe(503);expect(state.shareReads).toBe(0);
  expect(JSON.stringify(await response.json())).not.toContain("controlled limiter outage");
 });
});
