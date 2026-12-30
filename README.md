# Cybergents

AI agent security and accountability layer for small and midsize businesses: verify agents, limit their authority, require the right human approvals, contain incidents, and keep evidence you can trust.

This repository contains the marketing site, multi-tenant workspace, deterministic decision engine, gateway API, connector SDK and Supabase schema. It runs on **sample data with no backend**. Current production/live enforcement is **NO-GO**. Local synthetic integration evidence does not establish hosted protection, independent security assurance or customer acceptance.

- [Current implementation and release decisions](docs/B01-B20_IMPLEMENTATION_REGISTER.md) · [B81–B90 readiness work](docs/B81-B90_IMPLEMENTATION_REGISTER.md) · [B71–B80 verification evidence](docs/B71-B80_EVIDENCE_INDEX.md) · [Owner actions](docs/rc1/EXTERNAL_BLOCKERS.md)
- Authoritative requirements and recovered scenarios: [requirements register](docs/requirements/REQUIREMENTS_REGISTER.md)

- Architecture, invariants, API contract and rollout: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Original static prototype (reference only): [`prototype/`](prototype/). Its old URLs redirect to the new routes.

## Stack
Next.js 15 (App Router) · TypeScript · Tailwind · Framer Motion · Supabase (Postgres, RLS, Auth) · Zod · Vitest · PGlite (DB tests)

## Run
```bash
npm install
npm run dev            # http://localhost:3000, landing + /w/demo (sample workspace)
npm run verify         # original baseline checks, SDK, typecheck, tests, migrations, build
```

| Script | What it checks |
|---|---|
| `npm test` | Engine decisions, approvals, binding hash, glob matcher, sample world, persona contrast (WCAG AA) |
| `npm run test:db` | Applies migrations to in-process Postgres and checks tenancy isolation, decision → approval → outcome, MFA freshness, separation of duties, idempotency, voiding, hash chain, append-only, admin-only writes |
| `npm run test:pg` | Requires an explicitly isolated loopback `CG_TEST_DATABASE_URL`; runs migrations and the full suite on real PostgreSQL, including independent concurrent sessions |
| `npm run verify:release` | Compares the checkout to the recorded protected Preview, verifies requirement and scenario IDs and checks the original evidence files. A successful comparison can still report NO-GO. |
| `node scripts/pilot-rehearsal.mjs` | Evaluates the [synthetic pilot worksheet](docs/rc1/b51-b75/PILOT_REHEARSAL.example.json) offline. It cannot authorize a pilot or contact a customer. |
| `tests/workflow.e2e.test.ts` (in `npm test`) | Invoice-export workflow on real migrations: console setup → gateway decision citing the policy version → two MFA reviewers → outcome → evidence, plus cross-tenant, role, monitor-only, delegation, key rotation, binding and publish-conflict negatives |

## Routes
| Path | |
|---|---|
| `/` | Landing page, with a live handshake demo driven by the real engine |
| `/w/demo/{overview,setup,agents,verification,policies,approvals,automations,activity,incidents,notifications,evidence,integrations,keys,people}` | Sample workspace (admin controls are read-only here) |
| `/w/:slug/...` | Live workspace (RLS-scoped; non-members get a 404) |
| `/login`, `/onboarding`, `/w` | Magic-link sign-in, workspace creation, switcher |
| `/w/:slug/integrations` | Connections: create, edit, disable; configured coverage vs verified readiness. Owner, integration admin |
| `/w/:slug/agents`, `/w/:slug/agents/:id` | Agent registry, lifecycle, credentials, narrow delegations with scope preview. Owner, security admin |
| `/w/:slug/automations` | Workflow catalogue and recent runs (approval escalation). Staff read-only |
| `/w/:slug/keys` | Gateway keys: issue (shown once), rotate, revoke. Owner, integration admin |
| `/w/:slug/policies` | Policy drafts: edit, preview through the engine, publish. Owner, security admin |
| `POST /api/v1/decisions` | Gateway decision (API key + Idempotency-Key) |
| `POST /api/v1/requests/:ref/resume` | Fresh one-use execution claim; initial decisions never authorize a mutation |
| `POST /api/v1/requests/:ref/outcome` | Gateway outcome assertion (scope `outcomes:write`); remains reported until independently reconciled |
| `POST /api/v1/connections/:id/check` | Authenticated connection readiness check; does not establish independent hosted mutation conformance |
| `POST /api/v1/workspaces/:slug/assignments` | Reviewed deployment, immutable scope/revision, accountable-owner authorization, runs and lifecycle |
| `POST /api/v1/reconciliation/no-effect` | Separately authenticated, reviewed terminal-operation source; no production provider is configured by local tests |
| `POST /api/v1/workspaces/:slug/admin/:op` | Admin mutations (same-origin JSON; role checked in the app and in the database function) |
| `POST /api/v1/workspaces/:slug/requests/:ref/votes` | Human approval vote (409 `EXPIRED` once the window closes) |
| `POST /api/internal/reliability` | Scheduled job: expiry, rate-bucket pruning, workflow steps, notification delivery (bearer `CG_RELIABILITY_SECRET`) |
| `GET /api/v1/workspaces/:slug/evidence[?ref=REQ-n]` | Evidence package (JSON, includes the hash chain); `ref` narrows to one request with its votes |
| `POST /api/early-access` | Lead capture (falls back to mailto without a backend) |
| `GET /api/health` | Mode and configuration status |

## Staging configuration prerequisites

These steps describe configuration, not release approval. Use a dedicated staging target and synthetic data; complete the register's separate hosted, UAT and external review gates before requesting production authorization.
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

4. Sign in, create a workspace at `/onboarding`, then issue a gateway key at `/w/:slug/keys` (or `node scripts/create-api-key.mjs <slug> "Gateway"`). Key issuance needs `CG_HASH_PEPPER` on the server.
5. Configure an authorized staging preview and the remaining server-only settings in `.env.example`, including signing keys and the reliability secret. Verify matching migrations, actual MFA and connector conformance. Production deployment remains NO-GO. Security headers are set in `next.config.ts`.

## Honesty rules (kept from the prototype)
Sample data is labeled on every page. The site claims no certification, compliance, complete agent discovery or legal finding, and it says that integrations are designed but not live-verified. Status is always shown as text plus a glyph, never by color alone. Persona colors change appearance only and never access.
