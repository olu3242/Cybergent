import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { DEMO_SLUG } from "@/lib/nav";
import { supabaseServer } from "@/lib/supabase/server";
import { createSampleRepo } from "./sample";
import { createSupabaseRepo } from "./supabase-repo";
import type { WorkspaceRepo } from "./repo";
import { deploymentMode } from "@/lib/hosting/deployment-mode";

/** Resolve the repo for a workspace slug. "demo" is always sample data; anything else is live and RLS-scoped. */
export const getRepo = cache(async (slug: string): Promise<WorkspaceRepo> => {
  if (slug === DEMO_SLUG) return createSampleRepo();
  if (deploymentMode().restricted) redirect(`/login?state=preview-backend-disabled&next=/w/${encodeURIComponent(slug)}`);
  const db = await supabaseServer();
  if (!db) notFound();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/login?next=/w/${encodeURIComponent(slug)}`);
  const { data: ws } = await db.from("workspaces").select("id, slug, name").eq("slug", slug).maybeSingle();
  if (!ws) notFound(); // not a member: RLS hides it, so it is indistinguishable from not existing
  return createSupabaseRepo(db, { id: ws.id, slug: ws.slug, name: ws.name, mode: "live" });
});

/** Roles the signed-in user holds in a workspace (empty in demo mode). */
export const getMyRoles = cache(async (workspaceId: string) => {
  if (workspaceId === DEMO_SLUG) return [];
  const db = await supabaseServer();
  const { data: { user } = { user: null } } = (await db?.auth.getUser()) ?? {};
  if (!db || !user) return [];
  const { data } = await db.from("memberships").select("role").eq("workspace_id", workspaceId).eq("user_id", user.id);
  return (data ?? []).map((r) => r.role as string);
});
