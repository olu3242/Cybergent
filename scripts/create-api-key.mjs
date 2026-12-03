// Issue a gateway API key for a workspace. Prints the key ONCE; only its prefix and peppered HMAC are stored.
// Usage: NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… CG_HASH_PEPPER=… node scripts/create-api-key.mjs <workspace-slug> "<name>"
import { createClient } from "@supabase/supabase-js";
import { createHmac, randomBytes } from "node:crypto";

const [slug, name = "Gateway"] = process.argv.slice(2);
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, CG_HASH_PEPPER: pepper } = process.env;
if (!slug || !url || !key || !pepper) { console.error("usage: node scripts/create-api-key.mjs <slug> [name]  (needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CG_HASH_PEPPER)"); process.exit(1); }

const alnum = (n) => { const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"; return [...randomBytes(n)].map((b) => a[b % a.length]).join(""); };
const prefix = alnum(8).toLowerCase().replace(/[^a-z0-9]/g, "0"), secret = alnum(32);
const apiKey = `cg_live_${prefix}_${secret}`;
const db = createClient(url, key, { auth: { persistSession: false } });
const { data: ws, error: e1 } = await db.from("workspaces").select("id").eq("slug", slug).single();
if (e1) { console.error("workspace not found:", e1.message); process.exit(1); }
const { error } = await db.from("api_keys").insert({ workspace_id: ws.id, name, prefix, key_hash: createHmac("sha256", pepper).update(apiKey).digest("hex") });
if (error) { console.error(error.message); process.exit(1); }
console.log(`API key for ${slug} (store it now; it cannot be shown again):\n${apiKey}`);
