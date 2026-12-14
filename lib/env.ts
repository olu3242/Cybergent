import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  CG_HASH_PEPPER: z.string().optional(),
  CG_PASSPORT_SIGNING_KEYS: z.string().optional(),
  CG_BILLING_WEBHOOK_SECRET: z.string().optional(),
  NEXT_PUBLIC_CONTACT_EMAIL: z.string().email().default("early-access@cybergents.example"),
});

export const env = schema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  CG_HASH_PEPPER: process.env.CG_HASH_PEPPER,
  CG_PASSPORT_SIGNING_KEYS: process.env.CG_PASSPORT_SIGNING_KEYS,
  CG_BILLING_WEBHOOK_SECRET: process.env.CG_BILLING_WEBHOOK_SECRET,
  NEXT_PUBLIC_CONTACT_EMAIL: process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
});

/** Live mode needs a Supabase project. Without it the site runs entirely on sample data. */
export const supabaseConfigured = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export const serviceConfigured = supabaseConfigured && Boolean(env.SUPABASE_SERVICE_ROLE_KEY && env.CG_HASH_PEPPER);
