import "server-only";
import {supabaseServer} from "@/lib/supabase/server";
export type ProviderActionRow={id:string;connection_id:string;external_id:string;state:string;scope:Record<string,unknown>;scope_hash:string;created_at:string;expires_at:string;write_intent_at:string|null;last_result:{assurance?:string}|null};
export type ProviderReviewRow={action_id:string;user_id:string;slot:string;created_at:string};
export type ProviderActionState={available:boolean;actions:ProviderActionRow[];reviews:ProviderReviewRow[]};
export async function readProviderActions(workspaceId:string):Promise<ProviderActionState>{
 const unavailable={available:false,actions:[],reviews:[]};const db=await supabaseServer();if(!db)return unavailable;
 const [actions,reviews]=await Promise.all([
  db.from('connector_provider_actions').select('*').eq('workspace_id',workspaceId).order('created_at',{ascending:false}).limit(50),
  db.from('connector_provider_action_votes').select('action_id,user_id,slot,created_at').eq('workspace_id',workspaceId).order('created_at',{ascending:false}).limit(100),
 ]);
 if(actions.error||reviews.error)return unavailable;
 return{available:true,actions:(actions.data??[]) as ProviderActionRow[],reviews:(reviews.data??[]) as ProviderReviewRow[]};
}
