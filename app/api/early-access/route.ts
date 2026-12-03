import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { pepperedHash } from "@/lib/server/hash";
import { json, problem } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

const Body = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  biz: z.string().trim().min(1).max(300),
  use: z.enum(["Internal agent defense", "External agent handshake", "Audit package", "Not sure yet"]),
  notes: z.string().max(4000).optional().default(""),
  website: z.string().max(0).optional(), // honeypot must be empty
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit("lead:" + ip, 5, 0.02)) return problem(429, "Too many requests. Please try again later.");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, "Please check the form fields.");
  const admin = supabaseAdmin();
  if (!admin) return problem(503, "Lead capture is not configured; use email instead.", { fallback: "mailto" });
  const b = parsed.data;
  const { error } = await admin.from("early_access_leads").insert({ name: b.name, email: b.email.toLowerCase(), business: b.biz, use_case: b.use, notes: b.notes || null, ip_hash: await pepperedHash(ip) });
  if (error) return problem(500, "Could not save your request. Please try again.");
  return json({ ok: true }, 201);
}
