import { z } from "zod";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const Registration = z.object({ registrationKey: z.string().uuid(), name: z.string().trim().min(1).max(120), slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/) }).strict();
const Change = z.union([Registration, z.object({ operation: z.literal("accept_invitation"), token: z.string().regex(/^[a-f0-9]{64}$/) }).strict()]);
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
  const result = await db.rpc("register_organization_workspace", { p_registration_key: b.registrationKey, p_slug: b.slug, p_name: b.name });
  return result.error ? fromPg(result.error) : json(result.data, result.data?.replay ? 200 : 201);
}
