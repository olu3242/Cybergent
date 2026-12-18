import type {createDb} from "../scripts/db-harness.mjs";
type SqlHarness=Awaited<ReturnType<typeof createDb>>;
const queues=new WeakMap<SqlHarness,Promise<unknown>>();

/** SQL-backed transport for real product readers. Serialize SET ROLE/claims on
 * the single-connection harness, including concurrent audit source collection. */
export function createScopedSupabaseFixture(h:SqlHarness,actor:string,claims?:{aal2?:boolean;mfaAgeSeconds?:number}){
  const scoped=<T,>(work:()=>Promise<T>)=>{
    const result=(queues.get(h)??Promise.resolve()).then(()=>h.as(actor,work,claims));
    queues.set(h,result.then(()=>undefined,()=>undefined));return result;
  };
  return {auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async(fn:string,args:Record<string,unknown>={})=>{
    if(!/^[a-z_]+$/.test(fn)||Object.keys(args).some(key=>!/^p(?:_[a-z_]+)?$/.test(key)))throw new Error("Unexpected fixture RPC");
    const names=Object.keys(args),values=Object.values(args).map(value=>value!==null&&typeof value==="object"?JSON.stringify(value):value);
    try{return {data:await scoped(async()=>(await h.one(`select public.${fn}(${names.map((name,i)=>`${name} => $${i+1}`).join(",")}) r`,values)).r),error:null};}
    catch(error){const e=error as Error&{code?:string};return {data:null,error:{message:e.message,code:e.code}};}
  },from:(table:string)=>{
    if(!/^[a-z_]+$/.test(table))throw new Error("Unexpected fixture table");
    let columns="*",limit:number|undefined,order:string|undefined,ascending=true,wantCount=false;const filters:[string,unknown][]=[];
    const read=async()=>{
      try{return await scoped(async()=>{
        const where=filters.length?` where ${filters.map(([column],i)=>`${column}=$${i+1}`).join(" and ")}`:"";
        const values=filters.map(([,value])=>value),count=wantCount?(await h.one(`select count(*)::int n from public.${table}${where}`,values)).n:undefined;
        const rows=(await h.db.query(`select ${columns} from public.${table}${where}${order?` order by ${order} ${ascending?"asc":"desc"}`:""}${limit===undefined?"":` limit ${limit}`}`,values)).rows;
        return {data:JSON.parse(JSON.stringify(rows)),count,error:null};
      });}catch(error){const e=error as Error&{code?:string};return {data:null,count:null,error:{message:e.message,code:e.code}};}
    };
    const builder={select:(selected:string,options?:{count?:string})=>{
      if(table==="agents"&&selected==="*, connections(name), agent_credentials(expires_at, revoked_at)"){
        // Match the real reader's bounded PostgREST relation projection using actual RLS SQL.
        columns="agents.*, (select json_build_object('name',c.name) from public.connections c where c.id=agents.connection_id and c.workspace_id=agents.workspace_id) connections, (select coalesce(json_agg(json_build_object('expires_at',cr.expires_at,'revoked_at',cr.revoked_at)),'[]') from public.agent_credentials cr where cr.agent_id=agents.id and cr.workspace_id=agents.workspace_id) agent_credentials";
      }else{if(selected!=="*"&&!/^[a-z_, ]+$/.test(selected))throw new Error("Unsupported fixture select");columns=selected;}
      wantCount=options?.count==="exact";return builder;},
      eq:(column:string,value:unknown)=>{if(!/^[a-z_]+$/.test(column))throw new Error("Unexpected fixture column");filters.push([column,value]);return builder;},
      order:(column:string,options?:{ascending?:boolean})=>{if(!/^[a-z_]+$/.test(column))throw new Error("Unexpected fixture order");order=column;ascending=options?.ascending!==false;return builder;},
      limit:(value:number)=>{if(!Number.isInteger(value)||value<1||value>1000)throw new Error("Unexpected fixture limit");limit=value;return builder;},
      maybeSingle:async()=>{const result=await read();return {...result,data:result.data?.[0]??null};},
      then:(fulfilled:(value:unknown)=>unknown,rejected:(reason:unknown)=>unknown)=>read().then(fulfilled,rejected)};
    return builder;
  }};
}
