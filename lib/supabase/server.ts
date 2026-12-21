import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env, supabaseConfigured } from "@/lib/env";
import { deploymentMode } from "@/lib/hosting/deployment-mode";

/** Request-scoped client acting as the signed-in user. Every query is filtered by RLS. */
export async function supabaseServer() {
  if (deploymentMode().restricted || !supabaseConfigured) return null;
  const store = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* called from a Server Component: middleware refreshes */ }
      },
    },
  });
}
