import { confirmsInboxChange, InboxChange } from "@/lib/data/notification-inbox";
import { boundedJson } from "@/lib/security/metadata";
import { fromPg, json, problem, sameOrigin } from "@/lib/server/http";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(request)) return problem(403, "Cross-origin request refused");
  const db = await supabaseServer();
  if (!db) return problem(503, "Notification inbox unavailable");
  const { data: { user } } = await db.auth.getUser();
  if (!user) return problem(401, "Sign in required");
  const limited = await protectRateLimit("admin", user.id);
  if (limited) return limited;
  const change = InboxChange.safeParse(await boundedJson(request));
  if (!change.success) return problem(422, "Invalid inbox action");
  const workspace = await db.from("workspaces").select("id").eq("slug", (await params).slug).maybeSingle();
  if (workspace.error) return fromPg(workspace.error);
  if (!workspace.data) return problem(404, "Workspace not found");
  const action = change.data;
  const result = await db.rpc("update_notification_inbox", { p_workspace: workspace.data.id,
    ...(action.operation === "acknowledge" ? { p_notification: action.notificationId } : { p_view: action.view }),
  });
  if (result.error) return fromPg(result.error);
  if (!confirmsInboxChange(action, result.data)) return problem(503, "Inbox update could not be confirmed");
  return json(result.data);
}
