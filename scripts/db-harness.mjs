// Shared PGlite harness: in-process Postgres with a stubbed Supabase auth schema and every migration applied.
// Used by scripts/verify-migrations.mjs and tests/*.e2e.test.ts.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dirname, "..", "supabase", "migrations");

const AUTH_STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users, status text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
`;

export async function createDb({ log = () => {} } = {}) {
  const db = new PGlite();
  await db.exec(AUTH_STUB);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
    log("applied " + f);
  }

  /** Run fn as a signed-in user (or anon when user is null). aal2 adds a TOTP amr entry mfaAgeSeconds old. */
  async function as(user, fn, { aal2 = false, mfaAgeSeconds = 30 } = {}) {
    const now = Math.floor(Date.now() / 1000);
    const claims = user ? { sub: user, role: "authenticated", aal: aal2 ? "aal2" : "aal1", amr: aal2 ? [{ method: "totp", timestamp: now - mfaAgeSeconds }] : [{ method: "otp", timestamp: now }] } : {};
    await db.exec(`set role ${user ? "authenticated" : "anon"}; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false);`);
    try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`); }
  }
  /** Run fn as the service role (gateway API routes). */
  async function service(fn) {
    await db.exec("set role service_role");
    try { return await fn(); } finally { await db.exec("reset role"); }
  }
  const one = async (sql, params) => (await db.query(sql, params)).rows[0];
  return { db, as, service, one };
}
