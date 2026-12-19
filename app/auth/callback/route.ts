import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url), code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/w";
  // URL parsing normalizes backslashes and strips tabs/newlines. Check the
  // resolved origin rather than trusting the destination's leading characters.
  let safeNext = new URL("/w", url.origin);
  try {
    const destination = new URL(next.startsWith("/") ? next : "/w", url.origin);
    if (destination.origin === url.origin) safeNext = destination;
  } catch { /* Invalid destinations use the local default. */ }
  const db = await supabaseServer();
  if (db && code) await db.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(safeNext);
}
