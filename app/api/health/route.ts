import { serviceConfigured, supabaseConfigured } from "@/lib/env";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export function GET() {
  return json({ ok: true, mode: supabaseConfigured ? "live" : "sample-only", gatewayApi: serviceConfigured, time: new Date().toISOString() });
}
