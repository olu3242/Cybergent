"use client";
import { createBrowserClient } from "@supabase/ssr";

export function supabaseBrowser() {
  const mode = process.env.NEXT_PUBLIC_CG_DEPLOYMENT_MODE?.trim();
  if (mode && mode !== "normal") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createBrowserClient(url, key) : null;
}
