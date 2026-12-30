import { env } from "@/lib/env";
import { passportKeys, passportPublicKeys } from "@/lib/identity/passport";
import { json, problem } from "@/lib/server/http";

export async function GET() {
  try {
    if (!env.CG_PASSPORT_SIGNING_KEYS) return problem(503, "Passport verification keys are not configured");
    return json(passportPublicKeys(passportKeys(env.CG_PASSPORT_SIGNING_KEYS)));
  } catch { return problem(503, "Passport verification keys are unavailable"); }
}
