import { serviceConfigured, supabaseConfigured } from "@/lib/env";
import { json } from "@/lib/server/http";
import { deploymentMode } from "@/lib/hosting/deployment-mode";

export const dynamic = "force-dynamic";
export function GET() {
  const deployment = deploymentMode();
  const revision = process.env.VERCEL_GIT_COMMIT_SHA;
  return json({ ok: true, application: "available", mode: deployment.restricted ? deployment.mode : supabaseConfigured ? "backend-configured" : "sample-only",
    gatewayApi: !deployment.restricted && serviceConfigured,
    backend: { status: deployment.restricted ? "disabled" : supabaseConfigured ? "configured_unverified" : "not_configured", verified: false },
    hostedCertification: "UNVERIFIED", releaseDecision: "NO-GO",
    sourceRevision: revision && /^[a-f0-9]{40}$/.test(revision) ? revision : null, time: new Date().toISOString() });
}
