import {withTransportDeadline} from "@/lib/security/transport-deadline";
import type {RpcClient} from "./runtime";

const unavailable = () => ({data:null,error:{message:"Runtime dependency unavailable"}});

/** A timed-out RPC may have committed remotely. Never retry it or infer rollback here. */
export function boundedRpcClient(client:RpcClient,{budgetMs=45_000,maxRpcMs=8_000}:{budgetMs?:number;maxRpcMs?:number}={}) {
  if(!Number.isSafeInteger(budgetMs)||budgetMs<1||budgetMs>55_000||!Number.isSafeInteger(maxRpcMs)||maxRpcMs<1||maxRpcMs>8_000)throw new Error("Invalid runtime RPC deadline");
  const deadline=performance.now()+budgetMs;
  const invocation=new AbortController();
  let closed=false;
  const db:RpcClient={rpc:async(name,args)=>{
    const remaining=Math.floor(deadline-performance.now());
    if(closed||remaining<=0){closed=true;return unavailable();}
    try{
      const result=await withTransportDeadline(Math.min(maxRpcMs,remaining),async signal=>{
        const query=client.rpc(name,args);
        const abortable=query as typeof query & {abortSignal?:(signal:AbortSignal)=>PromiseLike<Awaited<typeof query>>};
        return await (typeof abortable.abortSignal==="function"?abortable.abortSignal(AbortSignal.any([signal,invocation.signal])):query);
      });
      if(closed)return unavailable();
      return result;
    }catch{
      // Stop new work on this invocation; the original lease and durable domain
      // receipts govern later recovery, including a lost completion response.
      closed=true;invocation.abort();return unavailable();
    }
  }};
  return {db,close:()=>{closed=true;invocation.abort();}};
}
