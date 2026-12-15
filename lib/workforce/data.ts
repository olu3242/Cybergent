import type { SupabaseClient } from "@supabase/supabase-js";

export interface WorkforceTask {
  id: string; run_id: string; responsibility: string; parent_task_id: string | null; depth: number;
  origin: string; state: string; workflow_status: string; created_at: string; finished_at: string | null;
  evidence_ids: number[]; correlation_id: string; depends_on_run_id: string | null; requested_by?: string | null;
}
export interface WorkforceControls {
  revision: number; automatic_handoffs: boolean; quarantine_invalid: boolean; provider_enabled: boolean;
  provider_id: string; model_id: string; max_tokens_per_call: number; max_cost_micros_per_call: number;
  daily_token_budget: number; daily_cost_budget_micros: number; timeout_ms: number; enabled_until: string; effective: boolean;
}
export interface WorkforceState {
  responsibilities: { code: string; purpose: string; specialist_id: string; specialist_code: string; agent_id: string; status: string }[];
  tasks: WorkforceTask[];
  proposals: { id: string; analysis_id: string; source_policy_version: number | null; proposal: { recommendations: { recommendation: string }[] }; proposal_digest: string; status: string; created_at: string }[];
  feedback: { id: string; analysis_id: string; version: number; assessment: string; comment: string; recorded_at: string }[];
  health: { specialist_id: string; consecutive_invalid: number; quarantined: boolean; last_failure: string | null; revision: number }[];
  controls: WorkforceControls | null;
  provider_budget: { calls: number; unresolved: number; held_tokens: number; held_cost_micros: number; reported_input_tokens: number; reported_output_tokens: number; reported_cost_micros: number; assurance: string };
  provider_circuit: { consecutive_failures: number; open_until: string | null; probe_pending: boolean } | null;
  provider_calls: { id: string; run_id: string; status: string; provider_id: string; model_id: string; transport: string; recorded_at: string }[];
  handoffs: { pending: number; blocked: number; queued: number };
  analysis_digests: { id: string; digest: string }[];
  configured_mode: string; live_provider: string; security_authority: string;
}
export interface WorkforceData {
  specialists: { id: string; agent_id: string; code: string; responsibilities: string; status: "active" | "paused" | "retired"; allowed_tools: string[] }[];
  analyses: { id: string; specialist_id: string; mode: string; recorded_at: string; output: { analysis: { summary: string; findings: { observation: string; evidenceIds: number[] }[] } } }[];
  availableEvidence: { id: number; subject: string }[];
  workforce: WorkforceState;
  permissions: { manage: boolean; review: boolean };
  viewerId: string;
  configuredMode: "deterministic_fallback";
  limitation: string;
}

/** Reusable server read for the existing API or an authorized workspace page.
 * Every table and RPC retains the caller's user-scoped Supabase session/RLS. */
export async function readWorkforceData(db: SupabaseClient, workspaceId: string, viewerId: string) {
  const [specialists, analyses, evidence, state, memberships] = await Promise.all([
    db.from("security_specialists").select("id,agent_id,code,responsibilities,status,allowed_tools,revision").eq("workspace_id", workspaceId).order("code"),
    db.from("specialist_analyses").select("id,specialist_id,mode,output,evidence_ids,recorded_at").eq("workspace_id", workspaceId).order("recorded_at", { ascending: false }).limit(20),
    db.from("evidence").select("id,subject").eq("workspace_id", workspaceId).order("id", { ascending: false }).limit(10),
    db.rpc("workforce_state", { p_workspace: workspaceId }),
    db.from("memberships").select("role").eq("workspace_id", workspaceId).eq("user_id", viewerId),
  ]);
  const error = specialists.error ?? analyses.error ?? evidence.error ?? state.error ?? memberships.error;
  if (error) return { data: null, error };
  if (!specialists.data || !analyses.data || !evidence.data || !state.data || !memberships.data)
    return { data: null, error: { code: "58000", message: "Workforce observations unavailable" } };
  const roles = memberships.data.map(item => item.role);
  const data: WorkforceData = { specialists: specialists.data, analyses: analyses.data, availableEvidence: evidence.data,
    workforce: state.data as WorkforceState, viewerId,
    permissions: { manage: roles.some(role => ["owner", "security_admin"].includes(role)), review: roles.some(role => ["owner", "security_admin", "analyst", "auditor"].includes(role)) },
    configuredMode: "deterministic_fallback",
    limitation: "The default worker uses deterministic fallback. Live provider transport, billing and recommendation efficacy are unverified. Tasks, recommendations and feedback never grant security authority." };
  return { data, error: null };
}
