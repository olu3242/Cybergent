import type { SupabaseClient } from "@supabase/supabase-js";

export interface ServicePlanVersion {plan_id:string;version:number;name:string;integration_limit:number;managed_service:boolean;trial_days:number}
export interface CommercialState {
 effective_status:string;can_manage_service:boolean;can_publish_plans:boolean;assurance:string;mandatory_protection:boolean;
 subscription:{plan_id:string;plan_version:number;billing_sequence:number;requested_plan:string|null;requested_plan_version:number|null};
 pinned_plan:ServicePlanVersion;available_plans:ServicePlanVersion[];usage:Record<string,number>;
 invoices:{id:string;invoice_ref:string;status:string;amount_minor:number;currency:string;sequence:number}[];
 billing_receipts:{provider_event_id:string;sequence:number;event_type:string;occurred_at:string}[];
 support_cases:{id:string;category:string;summary:string;status:string;revision:number;assigned_role:string;response_due_at:string;first_response_at:string|null;can_review?:boolean}[];
 messages:{id:string;kind:string;summary:string;recorded_at:string}[];
 monitoring:{status:string;next_check_at:string;last_observation:{checked_at?:string}}|null;
 monitoring_controls:{enabled:boolean;effective:boolean}|null;
}

/** Current caller's authenticated database/RLS context; no privileged client. */
export async function readCommercialData(db:SupabaseClient,workspaceId:string){
 const {data,error}=await db.rpc("customer_service_report",{p_workspace:workspaceId});
 if(error)return {data:null,error};
 if(!data||typeof data!=="object"||Array.isArray(data))return {data:null,error:{code:"58000",message:"Service observations unavailable"}};
 return {data:data as CommercialState,error:null};
}
