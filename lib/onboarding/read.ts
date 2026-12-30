import type { SupabaseClient } from "@supabase/supabase-js";
import type { OnboardingProfile } from "./schema";

export type OnboardingState = {
  profile: { revision: number; profile: Partial<OnboardingProfile> };
  current: { state: string; domain_control: string; monitoring_ready: boolean; protection_ready: boolean; base_blockers: string[]; protection_blockers: string[]; recommendations: string[] };
  proposals: { id: string; target: string; binding_hash: string; expires_at: string; votes: { slot: string; user_id: string }[] }[];
  initial_audit: { status: string; report_id: string | null } | null;
  connections: { id: string; name: string; status: string; can_discover: boolean }[];
  invitations: { id: string; email: string; role: string; expires_at: string; accepted_at: string | null; revoked_at: string | null }[];
};

/** Caller-scoped session and RLS for both the workspace page and its refresh API. */
export async function readOnboardingState(db: SupabaseClient, workspaceId: string) {
  const [state, connections] = await Promise.all([
    db.rpc("onboarding_state", { p_workspace: workspaceId }),
    db.from("connections").select("id,name,status,can_discover,can_enforce").eq("workspace_id", workspaceId),
  ]);
  const error = state.error ?? connections.error;
  return { data: error ? null : { ...state.data, connections: connections.data ?? [] } as OnboardingState, error };
}
