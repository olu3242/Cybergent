import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env, serviceConfigured } from "@/lib/env";
import { deploymentMode } from "@/lib/hosting/deployment-mode";

/** Service-role client. Bypasses RLS: only for gateway-authenticated API routes and lead capture. Never import in client code. */
export function supabaseAdmin() {
  if (deploymentMode().restricted || !serviceConfigured) return null;
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
