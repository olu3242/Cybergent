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

const instant = z.string().datetime({ offset: true });
const version = z.number().int().positive();
const plan = z.looseObject({
  plan_id: z.string(), version, name: z.string(), integration_limit: version,
  managed_service: z.boolean(), trial_days: version,
});
export type ServicePlanVersion = z.infer<typeof plan>;

// Keep the existing RPC fields for API callers. Check all console inputs before
// rendering any entitlement, operator control, date or empty history.
const ServiceReport = z.looseObject({
  effective_status: z.enum(["trial","active","transition","suspended","cancelled"]),
  can_manage_service: z.boolean(), can_publish_plans: z.boolean(), can_install: z.boolean(),
  assurance: z.string(), mandatory_protection: z.literal(true),
  subscription: z.looseObject({
    workspace_id: z.string().uuid(), plan_id: z.string(), plan_version: version, billing_sequence: z.number().int().nonnegative(),
    requested_plan: z.string().nullable(), requested_plan_version: version.nullable(), owner_authorized_at: instant.nullable(),
    trial_expires_at: instant, current_period_end: instant.nullable(), cancel_at_period_end: z.boolean(),
  }),
  pinned_plan: plan, available_plans: z.array(plan), usage: z.record(z.string(), z.number().int().nonnegative()),
  invoices: z.array(z.looseObject({
    id: z.string().uuid(), invoice_ref: z.string(), status: z.string(),
    amount_minor: z.number().int().nonnegative(), currency: z.string(), sequence: version,
  })),
  billing_receipts: z.array(z.looseObject({
    provider_event_id: z.string(), sequence: version, event_type: z.string(), occurred_at: instant,
  })),
  support_cases: z.array(z.looseObject({
    id: z.string().uuid(), category: z.string(), summary: z.string(), status: z.string(), revision: version,
    assigned_role: z.string(), assignee_id: z.string().uuid().nullable(), escalated_at: instant.nullable(),
    response_due_at: instant, first_response_at: instant.nullable(), can_review: z.boolean(), claim_available: z.boolean(),
    history_page: SupportHistoryPage,
  }).refine(item => item.history_page.entries.every(row => row.case_id === item.id))),
  messages: z.array(z.looseObject({ id: z.string().uuid(), kind: z.string(), summary: z.string(), recorded_at: instant })),
  monitoring: z.looseObject({
    status: z.string(), next_check_at: instant.nullable(),
    last_observation: z.looseObject({ checked_at: instant.optional() }).nullable(),
  }).nullable(),
  monitoring_controls: z.looseObject({enabled: z.boolean(), effective: z.boolean(), enabled_until: instant}).nullable(),
}).refine(({ subscription, pinned_plan }) =>
  subscription.plan_id === pinned_plan.plan_id && subscription.plan_version === pinned_plan.version);

export type CommercialState = z.infer<typeof ServiceReport> & { support_history: SupportHistory["entries"] };

/** Current caller's authenticated database/RLS context; no privileged client. */
export async function readCommercialData(db: SupabaseClient, workspaceId: string) {
  const { data, error } = await db.rpc("customer_service_report", { p_workspace:workspaceId });
  if (error) return {data:null,error};
  const result = ServiceReport.safeParse(data);
  if (!result.success || result.data.subscription.workspace_id !== workspaceId) {
    return { data:null, error:{ code:"58000", message:"Service observations unavailable" } };
  }
  const report = result.data;
  const scoped = [...report.invoices, ...report.billing_receipts, ...report.support_cases, ...report.messages,
    report.monitoring, report.monitoring_controls];
  if (scoped.some(row => row && "workspace_id" in row && row.workspace_id !== workspaceId)) {
    return { data:null, error:{ code:"58000", message:"Service observations unavailable" } };
  }
  const recent = report.support_cases.flatMap(item => item.history_page.entries)
    .sort((left,right) => Date.parse(right.recorded_at) - Date.parse(left.recorded_at));
  return { data:{...report,support_history:recent}, error:null };
}
