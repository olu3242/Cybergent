"use server";

import { redirect } from "next/navigation";
import { formRegistrationKey, registerWorkspace } from "@/lib/onboarding/registration";
import { RegistrationDetails } from "@/lib/onboarding/schema";
import { safeOperationalMetadata } from "@/lib/security/metadata";
import { protectRateLimit } from "@/lib/server/protected-rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

function registrationError(message: string): never {
  redirect(`/onboarding?error=${encodeURIComponent(message)}`);
}

export async function createWorkspace(form: FormData) {
  const db = await supabaseServer();
  if (!db) redirect("/login?state=backend-unavailable&next=/onboarding");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/onboarding");
  const limit = await protectRateLimit("admin", user.id);
  if (limit) registrationError("Registration is temporarily unavailable. Please try again later.");

  const slug = form.get("slug");
  const fields = RegistrationDetails.safeParse({
    name: form.get("name"), slug: typeof slug === "string" ? slug.trim().toLowerCase() : slug,
  });
  if (!fields.success || !safeOperationalMetadata(fields.data)) registrationError("Enter a valid business name and workspace address.");
  const input = { ...fields.data, registrationKey: formRegistrationKey(user.id, fields.data.slug) };
  const result = await registerWorkspace(db, input).catch(() => null);
  if (result?.ok) redirect(`/w/${result.data.slug}/setup`);
  switch (result?.error?.code) {
    case "23505": registrationError("That address is taken.");
    case "28000": registrationError("Confirm your email address before creating a workspace.");
    case "42501": registrationError("This account cannot resume that registration.");
    case "P0001": registrationError("Use the original business name to resume registration for that address.");
    default: registrationError("Registration could not be confirmed. Retry with the same business name and address.");
  }
}
