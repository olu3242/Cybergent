import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WorkspaceRegistration } from "./schema";

// The form can be reloaded on another device after an interrupted submission.
// The database scopes this identifier to the actor and checks the original name
// and address again before returning an owner-authorized replay.
export function formRegistrationKey(actorId: string, slug: string) {
  const bytes = createHash("sha256").update(JSON.stringify(["workspace-form-v1", actorId, slug])).digest();
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x80, 6); // UUID version 8
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8); // RFC 9562 variant
  const hex = bytes.toString("hex", 0, 16);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

const Receipt = z.object({ workspace_id: z.string().uuid(), slug: z.string(), replay: z.boolean() });

export async function registerWorkspace(db: SupabaseClient, input: z.infer<typeof WorkspaceRegistration>) {
  const { data, error } = await db.rpc("register_organization_workspace", {
    p_registration_key: input.registrationKey, p_slug: input.slug, p_name: input.name,
  });
  if (error) return { ok: false, error } as const;
  const receipt = Receipt.safeParse(data);
  if (!receipt.success || receipt.data.slug !== input.slug) return { ok: false, error: null } as const;
  return { ok: true, data: receipt.data } as const;
}
