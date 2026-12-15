// Shared PGlite harness: in-process Postgres with a stubbed Supabase auth schema and every migration applied.
// Used by scripts/verify-migrations.mjs and tests/*.e2e.test.ts.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const dir = join(import.meta.dirname, "..", "supabase", "migrations");
export function migrationFiles(){
  const files=readdirSync(dir).filter(f=>f.endsWith('.sql')).sort(),versions=new Set();
  for(const file of files){
    const version=/^(\d{14})_[a-z0-9_]+\.sql$/.exec(file)?.[1];
    if(!version||versions.has(version))throw new Error('Invalid or duplicate migration version: '+file);
    const iso=`${version.slice(0,4)}-${version.slice(4,6)}-${version.slice(6,8)}T${version.slice(8,10)}:${version.slice(10,12)}:${version.slice(12,14)}.000Z`;
    const date=new Date(iso);if(!Number.isFinite(date.getTime())||date.toISOString()!==iso)throw new Error('Invalid migration timestamp: '+file);
    versions.add(version);
  }
  return files;
}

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

export async function createDb({ log = () => {}, beforeMigration } = {}) {
  let db;
  if (process.env.CG_TEST_DATABASE_URL) {
    const { Client, Pool } = await import("pg");
    const admin = new Client({ connectionString: process.env.CG_TEST_DATABASE_URL });
    await admin.connect();
    // Every harness gets a fresh database; no migration test can destroy another database's contents.
    const name = "cg_test_" + randomUUID().replaceAll("-", "");
    await admin.query("select pg_advisory_lock(74219001)");
    try {
      await admin.query("do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if; end $$");
      await admin.query(`create database "${name}"`);
    } finally { await admin.query("select pg_advisory_unlock(74219001)"); await admin.end(); }
    const url = new URL(process.env.CG_TEST_DATABASE_URL); url.pathname = "/" + name;
    // One connection preserves SET ROLE/claims across callback queries. Idle pools allow a normal test-runner exit.
    const pool = new Pool({ connectionString: url.toString(), max: 1, allowExitOnIdle: true });
    db = { query: (sql, params) => pool.query(sql, params), exec: sql => pool.query(sql), close: () => pool.end() };
    await db.exec(AUTH_STUB.replace("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;", ""));
    log("backend PostgreSQL; isolated database " + name);
  } else {
    db = new PGlite();
    await db.exec(AUTH_STUB);
  }
  for (const f of migrationFiles()) {
    if (beforeMigration) await beforeMigration({ db, file: f });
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
