import {beforeAll,afterAll,it,expect} from "vitest";
import {createDb} from "../scripts/db-harness.mjs";
const OWNER="98000000-0000-4000-8000-000000000001",OTHER="98000000-0000-4000-8000-000000000002";
let h:Awaited<ReturnType<typeof createDb>>,ws:string,conn:string,key:string,cutoff:string;
const user=async(id:string,sql:string,args:unknown[]=[])=>h.as(id,()=>h.one(sql,args));
const event=(id:string,at:string,tool:string)=>JSON.stringify({idempotency_key:id,stable_id:"TEMPORAL-AGENT",name:"Synthetic temporal source",origin:"internal",owner:"Reported synthetic owner",permissions:[tool],tools:[tool],confidence:"high",observed_at:at,payload:{synthetic:true}});
const now=Date.now(),newer=event("temporal-new-1",new Date(now-3600000).toISOString(),"new-tool"),older=event("temporal-old-1",new Date(now-7200000).toISOString(),"old-tool");
beforeAll(async()=>{
 h=await createDb();await h.db.query("insert into auth.users(id) values($1),($2)",[OWNER,OTHER]);
 ws=(await user(OWNER,"select public.create_workspace('temporal-source','Synthetic temporal source') r")).r;
 await user(OTHER,"select public.create_workspace('temporal-other','Synthetic other tenant')");
 conn=(await user(OWNER,"select public.admin_save_connection($1,null,$2::jsonb) r",[ws,JSON.stringify({name:"Temporal source",kind:"activity_feed",can_discover:true})])).r.id;
 key=(await user(OWNER,"select public.admin_issue_api_key($1,'Synthetic temporal key','temporal',$2,$3,null,$4) r",[ws,"a".repeat(64),["discovery:write"],conn])).r.id;
 await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,conn,key,newer]));
 await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,conn,key,older]));
 await h.service(()=>h.one("select public.ingest_discovery_event($1,$2,$3,$4::jsonb)",[ws,conn,key,older]));
 cutoff=(await h.one("select (min(created_at)+(max(created_at)-min(created_at))/2)::text t from public.discovery_events where workspace_id=$1",[ws])).t;
 await h.db.query("insert into public.events(workspace_id,occurred_at,received_at,type,actor_type,summary) values($1,$2,null,'historical.fixture','system','Synthetic legacy event with genuinely unknown receipt time')",[ws,new Date(now-10800000).toISOString()]);
},60000);
afterAll(async()=>{await h?.db.close();});
it("shows occurrence and knowledge views without allowing late duplicate observations to overwrite current security state",async()=>{
 const occurred=(await user(OWNER,"select public.activity_as_of($1,$2,null,100) r",[ws,new Date(now-5400000).toISOString()])).r;
 expect(occurred.records.filter((r:{source_kind:string})=>r.source_kind==="discovery_observation")).toHaveLength(1);
 const known=(await user(OWNER,"select public.activity_as_of($1,null,$2,100) r",[ws,cutoff])).r;
 const observations=known.records.filter((r:{source_kind:string})=>r.source_kind==="discovery_observation");expect(observations).toHaveLength(1);
 expect(new Date(observations[0].occurred_at).getTime()).toBe(now-3600000);
 expect((await h.one("select observed_tools from public.agents where workspace_id=$1 and stable_id='TEMPORAL-AGENT'",[ws])).observed_tools).toEqual(["new-tool"]);
 expect((await h.one("select count(*)::int n from public.discovery_events where workspace_id=$1",[ws])).n).toBe(2);
});
it("discloses unknown historical knowledge time and excludes it from knowledge-cutoff queries",async()=>{
 const current=(await user(OWNER,"select public.activity_as_of($1,null,null,100) r",[ws])).r;
 expect(current.records.some((r:{type:string;known_at:string|null})=>r.type==="historical.fixture"&&r.known_at===null)).toBe(true);
 const known=(await user(OWNER,"select public.activity_as_of($1,null,clock_timestamp(),100) r",[ws])).r;
 expect(known.legacyUnknownKnowledgeRecords).toBe(1);expect(known.unknownKnowledgeExcluded).toBe(true);
 expect(known.records.some((r:{type:string})=>r.type==="historical.fixture")).toBe(false);
});
it("refuses another tenant, anonymous callers and unbounded queries",async()=>{
 await expect(user(OTHER,"select public.activity_as_of($1)",[ws])).rejects.toThrow(/staff access/);
 await expect(h.as(null,()=>h.one("select public.activity_as_of($1)",[ws]))).rejects.toThrow(/permission denied/);
 await expect(user(OWNER,"select public.activity_as_of($1,null,null,1000)",[ws])).rejects.toThrow(/limit/);
});
