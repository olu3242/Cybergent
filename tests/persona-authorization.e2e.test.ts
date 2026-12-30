import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {createDb} from "../scripts/db-harness.mjs";
import {PERSONAS} from "@/lib/personas";

let h:Awaited<ReturnType<typeof createDb>>,workspace:string,connection:string,otherWorkspace:string,otherConnection:string;
const identities=new Map(PERSONAS.map(persona=>[persona.key,randomUUID()])),otherOwner=randomUUID();
const user=(key:string)=>identities.get(key)!;
const change=(key:string,ws:string,id:string,status:string)=>h.as(user(key),()=>h.one("select public.admin_set_connection_status($1,$2,$3) result",[ws,id,status]),{aal2:true});
beforeAll(async()=>{
  h=await createDb();for(const id of [...identities.values(),otherOwner])await h.db.query("insert into auth.users(id) values($1)",[id]);
  workspace=(await h.as(user("owner"),()=>h.one("select public.create_workspace('persona-auth','Synthetic persona authority') id"))).id;
  otherWorkspace=(await h.as(otherOwner,()=>h.one("select public.create_workspace('persona-isolated','Unrelated tenant') id"))).id;
  for(const persona of PERSONAS)if(persona.role&&persona.role!=="owner")await h.db.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,$3)",[workspace,user(persona.key),persona.role]);
  await h.db.query("insert into public.platform_admins(user_id) values($1)",[user("platform-admin")]);
  for(const [ws,owner] of [[workspace,user("owner")],[otherWorkspace,otherOwner]] as const){
    const row=await h.as(owner,()=>h.one("select public.admin_save_connection($1,null,$2::jsonb) result",[ws,JSON.stringify({name:"Synthetic persona boundary",kind:"api_gateway",can_discover:true,can_enforce:false,can_confirm:false})]),{aal2:true});
    if(ws===workspace)connection=row.result.id;else otherConnection=row.result.id;
  }
},60_000);
afterAll(async()=>{await h?.db.close();});

describe("eight persona identities retain actual server role and tenant boundaries",()=>{
  for(const persona of PERSONAS)it(`${persona.key}: connection administration obeys membership and never crosses tenants`,async()=>{
    // The existing connection-administration policy allows owner/integration_admin.
    // Appearance and platform-admin status confer no additional tenant role.
    const mayManage=persona.role==="owner"||persona.role==="integration_admin";
    if(mayManage){
      expect((await change(persona.key,workspace,connection,"disabled")).result.status).toBe("disabled");
      expect((await change(persona.key,workspace,connection,"active")).result.status).toBe("active");
    }else{
      await expect(change(persona.key,workspace,connection,"disabled")).rejects.toThrow();
      expect((await h.one("select status from public.connections where id=$1",[connection])).status).toBe("active");
    }
    await expect(change(persona.key,otherWorkspace,otherConnection,"disabled")).rejects.toThrow();
    expect((await h.one("select status from public.connections where id=$1",[otherConnection])).status).toBe("active");
  });
});
