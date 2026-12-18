import type { SupabaseClient } from "@supabase/supabase-js";

export interface ServicePlanVersion {plan_id:string;version:number;name:string;integration_limit:number;managed_service:boolean;trial_days:number}
export interface CommercialState {
 effective_status:string;can_manage_service:boolean;can_publish_plans:boolean;assurance:string;mandatory_protection:boolean;
 subscription:{plan_id:string;plan_version:number;billing_sequence:number;requested_plan:string|null;requested_plan_version:number|null};
 pinned_plan:ServicePlanVersion;available_plans:ServicePlanVersion[];usage:Record<string,number>;
 invoices:{id:string;invoice_ref:string;status:string;amount_minor:number;currency:string;sequence:number}[];
 billing_receipts:{provider_event_id:string;sequence:number;event_type:string;occurred_at:string}[];
 support_cases:{id:string;category:string;summary:string;status:string;revision:number;assigned_role:string;assignee_id:string|null;escalated_at:string|null;response_due_at:string;first_response_at:string|null;can_review?:boolean;claim_available:boolean}[];
 support_history:{case_id:string;revision:number;status:string;reason:string;recorded_at:string}[];
 messages:{id:string;kind:string;summary:string;recorded_at:string}[];
 monitoring:{status:string;next_check_at:string;last_observation:{checked_at?:string}}|null;
 monitoring_controls:{enabled:boolean;effective:boolean}|null;
}

/** Current caller's authenticated database/RLS context; no privileged client. */
export async function readCommercialData(db:SupabaseClient,workspaceId:string){
 const {data,error}=await db.rpc("customer_service_report",{p_workspace:workspaceId});
 if(error)return {data:null,error};
 if(!data||typeof data!=="object"||Array.isArray(data))return {data:null,error:{code:"58000",message:"Service observations unavailable"}};
 const report = data as CommercialState;
 if (!Array.isArray(report.support_cases)) return {data:null,error:{code:"58000",message:"Support case observations unavailable"}};
 const caseIds = report.support_cases.map(item => item.id);
 if (!caseIds.length) return {data:{...report,support_history:[]},error:null};
 const history = await db.from("customer_support_history")
   .select("case_id,revision,status,reason,recorded_at").eq("workspace_id",workspaceId)
   .in("case_id",caseIds).order("recorded_at",{ascending:false}).order("id").limit(100);
 if (history.error) return {data:null,error:history.error};
 return {data:{...report,support_history:history.data},error:null};
}
