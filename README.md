# Cybergents

AI agent security and accountability layer for small and midsize businesses: verify agents, limit their authority, require the right human approvals, contain incidents, and keep evidence you can trust.

This repository contains the marketing site, a 12-screen multi-tenant workspace, a deterministic decision engine, the gateway API, and the Supabase schema. It runs fully on **sample data with no backend**. Connect Supabase to turn on live workspaces.

- Architecture, invariants, API contract and rollout: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Original static prototype (reference only): [`prototype/`](prototype/). Its old URLs redirect to the new routes.

## Stack
Next.js 15 (App Router) · TypeScript · Tailwind · Framer Motion · Supabase (Postgres, RLS, Auth) · Zod · Vitest · PGlite (DB tests)

## Run
```bash
npm install
npm run dev            # http://localhost:3000, landing + /w/demo (sample workspace)
npm run verify         # typecheck, unit tests, DB migration tests, production build
```

| Script | What it checks |
|---|---|
| `npm test` | Engine decisions, approvals, binding hash, glob matcher, sample world, persona contrast (WCAG AA) |
| `npm run test:db` | Applies migrations to in-process Postgres and checks tenancy isolation, decision → approval → outcome, MFA freshness, separation of duties, idempotency, voiding, hash chain, append-only |

## Routes
| Path | |
|---|---|
| `/` | Landing page, with a live handshake demo driven by the real engine |
| `/w/demo/{overview,setup,agents,verification,policies,approvals,activity,incidents,notifications,evidence,integrations,people}` | Sample workspace |
| `/w/:slug/...` | Live workspace (RLS-scoped; non-members get a 404) |
| `/login`, `/onboarding`, `/w` | Magic-link sign-in, workspace creation, switcher |
| `POST /api/v1/decisions` | Gateway decision (API key + Idempotency-Key) |
| `POST /api/v1/requests/:ref/outcome` | Gateway outcome report |
| `POST /api/v1/workspaces/:slug/requests/:ref/votes` | Human approval vote |
| `GET /api/v1/workspaces/:slug/evidence` | Evidence package (JSON, includes the hash chain) |
| `POST /api/early-access` | Lead capture (falls back to mailto without a backend) |
| `GET /api/health` | Mode and configuration status |

## Going live
1. Create a Supabase project and apply the migrations: `supabase link && supabase db push`.
2. Turn on MFA (TOTP) in Supabase Auth. Votes require `aal2`.
3. Set the environment variables (see `.env.example`):

| Var | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | public | Canonical URL, auth redirects |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Enables live workspaces and sign-in |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Gateway API and lead capture |
| `CG_HASH_PEPPER` | **server only** | HMAC pepper for API keys and lead IPs (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | public | Early-access fallback address (default is a placeholder) |

4. Sign in, create a workspace at `/onboarding`, then issue a gateway key with `node scripts/create-api-key.mjs <slug> "Gateway"`.
5. Deploy to Vercel. Security headers (HSTS, frame deny, nosniff) are set in `next.config.ts`.

## Honesty rules (kept from the prototype)
Sample data is labeled on every page. The site claims no certification, compliance, complete agent discovery or legal finding, and it says that integrations are designed but not live-verified. Status is always shown as text plus a glyph, never by color alone. Persona colors change appearance only and never access.
