import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const SupportHistoryPage = z.object({
  entries: z.array(z.object({
    case_id: z.string().uuid(), revision: z.number().int().positive(), status: z.string(), actor_id: z.string().uuid().nullable(),
    reason: z.string(), recorded_at: z.string().datetime({ offset: true }),
  })).max(20),
  next_before: z.number().int().positive().nullable(),
});
export type SupportHistory = z.infer<typeof SupportHistoryPage>;

export interface ServicePlanVersion {plan_id:string;version:number;name:string;integration_limit:number;managed_service:boolean;trial_days:number}
export interface CommercialState {
 effective_status:string;can_manage_service:boolean;can_publish_plans:boolean;assurance:string;mandatory_protection:boolean;
 subscription:{plan_id:string;plan_version:number;billing_sequence:number;requested_plan:string|null;requested_plan_version:number|null};
 pinned_plan:ServicePlanVersion;available_plans:ServicePlanVersion[];usage:Record<string,number>;
 invoices:{id:string;invoice_ref:string;status:string;amount_minor:number;currency:string;sequence:number}[];
 billing_receipts:{provider_event_id:string;sequence:number;event_type:string;occurred_at:string}[];
 support_cases:{id:string;category:string;summary:string;status:string;revision:number;assigned_role:string;assignee_id:string|null;escalated_at:string|null;response_due_at:string;first_response_at:string|null;can_review?:boolean;claim_available:boolean;history_page:SupportHistory}[];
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
 if (report.support_cases.some(item => !SupportHistoryPage.safeParse(item.history_page).success))
   return {data:null,error:{code:"58000",message:"Support history observations unavailable"}};
 const recent = report.support_cases.flatMap(item => item.history_page.entries)
   .sort((left,right) => Date.parse(right.recorded_at) - Date.parse(left.recorded_at));
 return {data:{...report,support_history:recent},error:null};
}
