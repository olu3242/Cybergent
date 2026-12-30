import { OnboardingChange } from "@/lib/onboarding/schema";
import { readOnboardingState } from "@/lib/onboarding/read";
import { boundedJson, safeOperationalMetadata } from "@/lib/security/metadata";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

type Parameters = { params: Promise<{ slug: string }> };
async function context(parameters: Parameters) {
  const db = await supabaseServer();
  if (!db) return { ok: false, response: problem(503, "Setup service unavailable") } as const;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, response: problem(401, "Sign in required") } as const;
  const { slug } = await parameters.params;
  const workspace = await db.from("workspaces").select("id").eq("slug", slug).maybeSingle();
  if (workspace.error) return { ok: false, response: problem(503, "Setup evidence unavailable") } as const;
  if (!workspace.data) return { ok: false, response: problem(404, "Workspace not found") } as const;
  return { ok: true, db, user, workspace: workspace.data } as const;
}

export async function GET(_request: Request, parameters: Parameters) {
  const c = await context(parameters); if (!c.ok) return c.response;
  const result = await readOnboardingState(c.db, c.workspace.id);
  if (result.error) return fromPg(result.error);
  return json(result.data);
}

export async function POST(request: Request, parameters: Parameters) {
  if (!sameOrigin(request)) return problem(403, "Cross-origin request refused");
  const c = await context(parameters); if (!c.ok) return c.response;
  const limited = await protectRateLimit("admin", c.user.id); if (limited) return limited;
  const input = await boundedJson(request);
  if (input === null || !safeOperationalMetadata(input)) return problem(422, "Use bounded setup references; reusable credentials do not belong in setup data");
  const parsed = OnboardingChange.safeParse(input);
  if (!parsed.success) return problem(422, "Invalid setup operation");
  const b = parsed.data;
  let name: string, args: Record<string, unknown> = { p_workspace: c.workspace.id };
  if (b.operation === "save_profile") { name = "save_onboarding_profile"; args = { ...args, p_revision: b.revision, p_profile: b.profile }; }
  else if (b.operation === "issue_domain_challenge") name = "issue_onboarding_domain_challenge";
  else if (b.operation === "revoke_domain_authorization") name = "revoke_onboarding_domain_authorization";
  else if (b.operation === "refresh") name = "request_onboarding_evaluation";
  else if (b.operation === "invite_administrator") { name = "invite_onboarding_administrator"; args = { ...args, p_email: b.email, p_role: b.role }; }
  else if (b.operation === "revoke_invitation") { name = "revoke_onboarding_invitation"; args.p_invitation = b.invitationId; }
  else if (b.operation === "propose_activation") { name = "propose_onboarding_activation"; args.p_target = b.target; }
  else if (b.operation === "approve_activation") { name = "approve_onboarding_activation"; args = { ...args, p_proposal: b.proposalId, p_binding: b.bindingHash, p_slot: b.slot }; }
  else { name = "complete_onboarding_activation"; args = { ...args, p_proposal: b.proposalId, p_binding: b.bindingHash }; }
  const result = await c.db.rpc(name, args);
  return result.error ? fromPg(result.error) : json(result.data);
}
