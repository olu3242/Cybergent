# Cybergents architecture

## 1. What the system does
Cybergents sits between AI agents and a business's protected systems. For each protected action it answers four questions separately: **identity assurance**, **authorization**, **security posture**, and **evidence confidence**. It enforces deterministic rules, gets the required human approvals, and keeps tamper-evident evidence.

```
Agent ──request──▶ Enforcement point (customer API gateway / agent runtime)
                     │ POST /api/v1/decisions  (API key, Idempotency-Key)
                     ▼
               Decision engine (lib/engine, pure TS, deterministic)
                     │ record_decision()  one Postgres transaction
                     ▼
   action_requests ─ events (append-only) ─ evidence (hash chain) ─ notifications (outbox) ─ incidents
                     │
   on_hold ──▶ people vote in the workspace (cast_vote: role, binding hash, distinct person, fresh MFA from JWT)
                     │ approved
                     ▼
   gateway executes once ──▶ POST /api/v1/requests/:ref/outcome  (verified only if the system of record confirms)
```

## 2. Layers
| Layer | Location | Notes |
|---|---|---|
| Decision engine | `lib/engine/` | Pure, no I/O, fails closed. The landing demo, sample workspace and live API all use it. |
| Approvals logic | `lib/engine/approvals.ts` + `public.cast_vote` | TypeScript mirror for UI/tests; the database function is the authority. |
| Binding hash | `lib/engine/binding.ts` | SHA-256 of canonical {agent, action, resource, destination, amount, records, params}. Any change voids approvals. |
| Data access | `lib/data/repo.ts` | One read model per screen. `sample.ts` (demo) and `supabase-repo.ts` (live, RLS). |
| Schema | `supabase/migrations/` | RLS on every table, append-only evidence/events/votes, immutable active policies. |
| API | `app/api/**` | Gateway routes use the service role after API-key auth; human routes use the user's JWT (RLS). |
| UI | `app/(marketing)`, `app/w/[workspace]/*`, `components/` | `/w/demo` is always sample data. |

## 3. Tenancy and access
- Tenant = `workspaces`. Membership = `memberships(workspace_id, user_id, role)`, one row per role.
- Roles: `owner, security_admin, analyst, approver, integration_admin, auditor, external_contact`. Platform admins live in `platform_admins` and get **no** tenant evidence access.
- `app.has_role()` / `app.is_staff()` (security definer) back every RLS policy. External contacts see only incidents with `shared_with_external` and notifications addressed to their role.
- `anon` has no table grants and cannot execute any `public` function; default privileges strip anon from future objects too. Leads are service-role only (RLS on, no policies, by design).
- Write policies are split per action (insert/update/delete) so each (role, action) has a single permissive policy; `auth.uid()` in policies is wrapped in `(select …)`.
- Writes that carry invariants go only through functions: `record_decision`, `cast_vote`, `report_outcome`, `create_workspace`, `expire_requests`.

## 4. Invariants (all covered by `npm run test:db` or `npm test`)
1. Unknown identity or stale credential on a protected target → blocked. No delegation → blocked.
2. Outside delegation, or a review rule → on hold until the required roles are filled by **distinct** people.
3. Votes require `aal2` with an MFA `amr` entry under 10 minutes old, **read from the JWT**, never from a parameter.
4. A vote must carry the request's binding hash. Executing a different payload voids the request.
5. An unconfirmed outcome is `unknown`, never success. A monitor-only connection marks the decision as advisory.
6. Evidence rows are hash-chained per workspace (advisory lock serializes writers). Evidence, events and votes are append-only.
7. Active policy rules are immutable. Changes create a new draft version, so every decision cites the exact policy version.
8. Decision recording is idempotent on `(workspace, Idempotency-Key)`. Reusing a key for a different payload → 409.

## 5. Gateway API (v1)
`POST /api/v1/decisions`, with headers `Authorization: Bearer cg_live_<prefix>_<secret>` and `Idempotency-Key`:
```json
{ "agent": { "id": "AGT-211" }, "credential": { "fingerprint": "sha256:…" },
  "connectionId": "<uuid>", "action": "invoice.export", "resource": "invoices",
  "sensitivity": "sensitive", "destination": "partner-storage", "recordCount": 37 }
```
→ `201 { ref, outcome, enforcement, status, bindingHash, requiredApprovals, approverRoles, expiresAt, checks, reasons, proceed }`. The gateway executes **only** when `proceed === true` (or, for held requests, after the status becomes `approved`).

`POST /api/v1/requests/:ref/outcome` `{ bindingHash, confirmed, receipt }`. The gateway reports what happened downstream.

Human routes (session cookie): `POST /api/v1/workspaces/:slug/requests/:ref/votes`, `GET /api/v1/workspaces/:slug/evidence`.

**Trust assumption (MVP):** the enforcement point verifies the agent's credential (mTLS, JWT, workload identity) and passes its fingerprint. Cybergents matches it to a registered, unexpired, unrevoked credential. Direct verification of partner-issued credentials (JWKS, SPIFFE, OIDC) comes in Phase 3.

## 6. Rollout
| Phase | Scope | Status |
|---|---|---|
| 0 | Engine, schema, RLS, sample workspace, landing, API contract | **This PR** |
| 1 | ~~Supabase project~~ (applied: `core`, `hardening`) + env, MFA enrolment/challenge UI (TOTP), API key UI, agent/connection/delegation CRUD, policy draft editor + publish | Next |
| 2 | Notification worker (Edge Function + `pg_cron`: claims `queued` rows with `for update skip locked`, exponential backoff, `failed` after N), `expire_requests` cron, email provider | Next |
| 3 | Partner credential verification (JWKS/OIDC/SPIFFE), connector SDK for gateways, outcome reconciliation jobs | Later |
| 4 | Audit share links (redacted, time-boxed, `audit_shares`), PDF package, AI summarization layer (advisory only, never authorizes) | Later |
| 5 | Billing (Stripe, seat + protected-route metering), platform admin console, SSO/SCIM | Later |

## 7. Known debt and risks
- **Rate limiting is in-memory** (per instance). Move to Postgres or Upstash before multi-instance production.
- **No MFA challenge UI yet**: live votes fail with 403 until a user completes a TOTP challenge (Supabase `auth.mfa`). The enforcement is in place; the UX is Phase 1.
- `request_ref_seq` / `incident_ref_seq` are global, so refs are unique but not contiguous per tenant. That is acceptable.
- Evidence chain verification is exported (prev/content hashes) but there is no verifier UI yet.
- Landing is dynamically rendered because the persona cookie is read in the root layout. If TTFB matters, move persona to a client-only attribute and make `/` static.
- Integrations are designed but **not live-verified**; the copy says so.
