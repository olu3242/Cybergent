import { z } from "zod";
import { WorkspaceRegistration } from "@/lib/onboarding/schema";
import { registerWorkspace } from "@/lib/onboarding/registration";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Change = z.union([WorkspaceRegistration, z.object({ operation: z.literal("accept_invitation"), token: z.string().regex(/^[a-f0-9]{64}$/) }).strict()]);
export async function POST(request: Request) {
  if (!sameOrigin(request)) return problem(403, "Cross-origin request refused");
  const db = await supabaseServer(); if (!db) return problem(503, "Registration unavailable");
  const { data: { user } } = await db.auth.getUser(); if (!user) return problem(401, "Sign in required");
  const limited = await protectRateLimit("admin", user.id); if (limited) return limited;
  const body = await boundedJson(request);
  const parsed = body !== null && safeOperationalMetadata(body) ? Change.safeParse(body) : null;
  if (!parsed?.success) return problem(422, "Invalid organization registration");
  const b = parsed.data;
  if ("operation" in b) {
    const accepted = await db.rpc("accept_onboarding_invitation", { p_token: b.token });
    return accepted.error ? fromPg(accepted.error) : json(accepted.data);
  }
  const result = await registerWorkspace(db, b);
  if (!result.ok) return result.error ? fromPg(result.error) : problem(503, "Registration receipt unavailable");
  return json(result.data, result.data.replay ? 200 : 201);
}
