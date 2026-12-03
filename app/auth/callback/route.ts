import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url), code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/w";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/w"; // no open redirects
  const db = await supabaseServer();
  if (db && code) await db.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(safeNext, url.origin));
}
