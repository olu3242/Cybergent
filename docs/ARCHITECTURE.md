# Cybergents architecture

Current operational contract (2026-12-14): [W01–W10 control/threat/engine contracts](W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md) and the [unified implementation register](B01-B20_IMPLEMENTATION_REGISTER.md) govern the new revision. Historical hosted rollout statements below describe earlier commits only; they have not been promoted to verification of the new migrations. Every API decision now requires a fresh one-use execution claim. Gateway receipt submissions are source-reported until independently reconciled.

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
| Binding hash | `lib/engine/binding.ts` | SHA-256 of canonical {agent, action, resource, sensitivity, destination, amount, records, params}. Any change voids approvals. |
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
- Configuration tables (`connections`, `agents`, `agent_credentials`, `delegations`, `policies`, `policy_rules`, `api_keys`) accept **no direct writes** from `authenticated`. Every change goes through a `security definer` `admin_*` function that calls `app.require_role`, validates input, runs in one transaction and writes an audit event (and, for security-relevant changes, a hash-chained evidence row) without secrets. `api_keys.key_hash` is not selectable by `authenticated`.
- Admin role map (enforced in `lib/admin/schemas.ts` *and* in each function): connections and gateway keys → owner, integration_admin; agents, credentials, delegations and policies → owner, security_admin.
- Composite FKs `(workspace_id, id)` keep agent ↔ connection, delegation/credential ↔ agent and rule ↔ policy references inside one workspace; a trigger checks the same for gateway requests.

## 4. Invariants (all covered by `npm run test:db` or `npm test`)
1. Unknown identity or stale credential on a protected target → blocked. No delegation → blocked.
2. Protected actions require a covering active delegation. Human reviews never expand originating authority. Applicable review rules require distinct current reviewers and exact scoped consent before a fresh claim.
3. Votes require `aal2` with an MFA `amr` entry under 10 minutes old, **read from the JWT**, never from a parameter.
4. A vote must carry the request's binding hash. Executing a different payload voids the request.
5. An unconfirmed outcome is `unknown`, never success. A monitor-only connection marks the decision as advisory.
6. Evidence rows are hash-chained per workspace (advisory lock serializes writers). Evidence, events and votes are append-only.
7. Active policy rules are immutable. Changes create a new draft version, so every decision cites the exact policy version.
8. Decision recording is idempotent on `(workspace, Idempotency-Key)`. Reusing a key for a different payload → 409.
9. A non-active agent (suspended, retired) is blocked. Retiring revokes its delegations and credentials; retired is terminal.
10. Delegations name explicit actions and resources (no wildcards) and always expire (≤ 366 days). Expired or revoked → outside delegation.
11. A disabled connection accepts no new decisions (409 `CONNECTION_DISABLED`, nothing recorded); history is kept.
12. Rotation revokes the old key and inserts the new one in one transaction; a revoked key never authorizes.
13. One draft and one active policy per workspace. Draft saves carry a revision (stale → 409). Publish locks the workspace, checks the expected active version (stale → 409) and stores a rules digest.
14. Workflows never authorize. Escalation changes who is notified, never who may vote: `cast_vote` (slot role, binding hash, fresh MFA, distinct approvers) is unchanged, and a held request keeps its original deadline.
15. One workflow run per (workspace, definition, subject). Each step is lease-claimed; a stale lease can neither do work nor record a result. Retries back off 30 s·2ⁿ⁻¹ (≤ 15 min) and fail at 5 attempts. A failed step never cancels the deadline step.
16. Reminder and escalation notices are per user, deduplicated per step and user, and are dropped at expansion and again before dispatch once the request resolves or the recipient has voted.

## 5. Gateway API (v1)
`POST /api/v1/decisions`, with headers `Authorization: Bearer cg_live_<prefix>_<secret>` and `Idempotency-Key`:
```json
{ "agent": { "id": "AGT-211" }, "credential": { "fingerprint": "sha256:…" },
  "connectionId": "<uuid>", "action": "invoice.export", "resource": "invoices",
  "sensitivity": "sensitive", "destination": "partner-storage", "recordCount": 37 }
```
→ `201 { ref, outcome, enforcement, status, bindingHash, policyVersion, requiredApprovals, approverRoles, expiresAt, checks, reasons, proceed }`. Keys carry scopes (`decisions:write`, `outcomes:write`); a missing scope → 403. A disabled connection → 409. The gateway executes **only** when `proceed === true` (or, for held requests, after the status becomes `approved`).

`POST /api/v1/requests/:ref/outcome` `{ bindingHash, confirmed, receipt }`. The gateway reports what happened downstream.

`POST /api/v1/connections/:id/check`: scoped readiness check. Proves the gateway holds a valid key and reaches the connection; sets `verified_at`. The console shows configured coverage and verified readiness separately, and an edit to the enforcement configuration clears verification.

Human routes (session cookie): `POST /api/v1/workspaces/:slug/requests/:ref/votes`, `GET /api/v1/workspaces/:slug/evidence[?ref=]`, `POST /api/v1/workspaces/:slug/admin/:op` (`connection.save|status`, `agent.save`, `credential.add|revoke`, `delegation.create|revoke`, `key.issue|rotate|revoke`, `policy.draft|save|discard|publish|preview`). Preview is read-only: it runs the production engine on the draft and active rules and writes nothing.

**Identity labels** derive from the gateway trust model: a registered, unexpired credential presented by the gateway plus a runtime binding → verified; credential only → partial; otherwise unverified. Identity, authorization (delegation) and posture stay separate labels.

**Trust assumption (MVP):** the enforcement point verifies the agent's credential (mTLS, JWT, workload identity) and passes its fingerprint. Cybergents matches it to a registered, unexpired, unrevoked credential. Direct verification of partner-issued credentials (JWKS, SPIFFE, OIDC) comes in Phase 3.

## 6. Rollout
| Phase | Scope | Status |
|---|---|---|
| 0 | Engine, schema, RLS, sample workspace, landing, API contract | Done |
| 1 | Supabase project (applied: `core`, `hardening`, `admin_console`, `admin_fk_indexes`), MFA enrolment/challenge UI (TOTP), admin console (connections, agents/delegations, gateway keys, policy drafts + publish) | **Built; hosted two-reviewer MFA scenario pending** (staging gate) |
| 2 | Bounded approval expiry, notification worker with retry and provider idempotency, shared Postgres HTTP rate limits (applied: `operational_reliability`, `rate_bucket_pruning`) | Implemented and migrated to the hosted project. Staging scheduler, provider and deployment validation pending. |
| 2b | Workflow OS (Postgres-native: versioned definitions, runs, lease-claimed steps, TS handler registry on the scheduler tick) and scenario 1, approval escalation (applied: `workflow_os`) | Implemented, applied to the hosted project and verified locally. Staging run pending the scheduler URL and deployment secrets. Next scenarios (credential and key hygiene, then incident containment) start after escalation passes in staging; moving protected-action review onto the engine is deferred. |
| 3 | Partner credential verification (JWKS/OIDC/SPIFFE), connector SDK for gateways, outcome reconciliation jobs | Later |
| 4 | Audit share links (redacted, time-boxed, `audit_shares`), PDF package, AI summarization layer (advisory only, never authorizes) | Later |
| 5 | Billing (Stripe, seat + protected-route metering), platform admin console, SSO/SCIM | Later |

## 7. Known debt and risks
- **Rate limits:** authenticated decision, outcome, connection-check, admin and vote HTTP endpoints share Postgres token buckets by principal and operation. Exhaustion returns 429 with Retry-After. Store failures return retryable 503 before the protected operation. The scheduled job prunes buckets idle for over a day (all buckets refill within a minute, so no state is lost). The anonymous early-access form uses a local limiter. The vote function also limits valid vote writes across both HTTP and direct authenticated Supabase RPC callers. Direct admin RPC calls keep their existing database role checks.
- **Hosted staging gate pending**: the two-reviewer MFA invoice-export scenario has run locally (PGlite + engine) only. It needs a deployment with `SUPABASE_SERVICE_ROLE_KEY` and `CG_HASH_PEPPER`, Supabase Auth redirect URLs for that host, TOTP enabled, and two reviewer accounts.
- **Operational configuration:** apply the reliability migration before deploying its API changes. Register the scheduled staging worker and configure a test sender before verifying hosted delivery. Vote-time expiry continues to apply when jobs are delayed. See the setup below.
- **Direct external-agent credential verification** (JWKS/OIDC/SPIFFE) is out of scope; the console registers internal agents only (Phase 3).
- Admin preview assumes an enforcing connection; it doesn't model monitor-only advisory output.
- `request_ref_seq` / `incident_ref_seq` are global, so refs are unique but not contiguous per tenant. That is acceptable.
- Evidence chain verification is exported (prev/content hashes) but there is no verifier UI yet.
- Landing is dynamically rendered because the persona cookie is read in the root layout. If TTFB matters, move persona to a client-only attribute and make `/` static.
- Integrations are designed but **not live-verified**; the copy says so.


## 8. Staging scheduler and notifications

1. Apply the reliability migrations to the staging Supabase project before deploying the matching app revision (done for `fnihmhirznwmvdvbmkbe`: `20261204013434_operational_reliability`, `20261204013443_rate_bucket_pruning`).
2. Run [`supabase/staging/scheduler.sql`](../supabase/staging/scheduler.sql) on the staging project (**done for `fnihmhirznwmvdvbmkbe`**). It enables pg_cron and pg_net and generates the scheduler bearer inside Vault as `cybergents_staging_scheduler_secret`, so the bearer never passes through a client. It registers two jobs:
   - `cybergents-staging-expiry` runs every minute in the database: `expire_requests()` and `prune_rate_buckets()`. It needs no network and no secret, and works whether or not the app is deployed.
   - `cybergents-staging-reliability` POSTs to `/api/internal/reliability` every minute for notification delivery. It stays idle until `cybergents_staging_scheduler_url` exists in Vault.
3. Once a staging deployment exists, copy the Vault value of `cybergents_staging_scheduler_secret` (Dashboard → Vault) into `CG_RELIABILITY_SECRET` on that deployment. Then store its URL: `select vault.create_secret('https://<staging-host>/api/internal/reliability', 'cybergents_staging_scheduler_url');`.
4. First verify expiry with email disabled. Then set both `RESEND_API_KEY` and `CG_NOTIFICATION_FROM` and set `NEXT_PUBLIC_SITE_URL` to the HTTPS staging origin. Use confirmed test staff addresses only. Verify scheduler invocations and app HTTP responses separately because a successful enqueue in pg_net does not prove the endpoint returned HTTP success. Keep scheduler and mail credentials out of job source.
5. To stop future runs, use `select cron.unschedule('cybergents-staging-reliability');`. To disable mail while keeping expiry, remove both mail settings and redeploy.

One invocation expires up to 200 overdue holds and claims up to 10 email deliveries. The expiry transition appends an audit event, evidence record, and owner notification whether the transition was caused by a late vote or scheduled cleanup. A late vote gets HTTP 409 `EXPIRED`; it is never reported as success, and no vote row is written. For approval mail, the worker skips resolved or expired requests. It checks confirmed staff membership and email again before dispatch. Each email contains a generic sign-in link and no event or customer details.

Workflow steps run in the same invocation, after pruning and before delivery, so a reminder queued by a step is sent in the same tick. A workflow failure is reported in the response (`workflows`) and never blocks expiry or delivery. The database-only expiry job still expires holds when the app is unreachable, so the escalation `settle` step is a second path to the same once-only expiry, not the only one.

A delivery lease lasts two minutes, with exponential retry delays and at most five attempts. Interrupted workers are recovered after lease expiry. The request uses a stable provider idempotency key. Deliveries older than 12 hours are closed without further sends so retries remain within the provider's documented window. Keep the sender and link configuration stable while pending deliveries retry. A provider acceptance ID records acceptance, not inbox delivery. Notification summaries can show failure if some recipients were ineligible or a send could not be confirmed.

## 9. Workflow OS

Durable orchestration lives in Postgres; the runtime is a stateless loop.

- **Definitions** (`workflow_definitions`, keyed by key + version) are seeded by migration: `approval_escalation` v1 is active; `credential_hygiene` and `incident_containment` are planned.
- **Runs** (`workflow_runs`) are started by database triggers on the subject (here: a request entering `on_hold` under a review rule with escalation). The request copies that rule's `escalation` from the exact policy version that governed it.
- **Steps** (`workflow_steps`) are scheduled with a due time. `claim_workflow_steps` recovers expired leases, then leases due steps (`for update skip locked`). A handler either does its work and finishes the step in one SQL transaction (`wf_approval_*`, fenced by step id and lease) or returns a result that `complete_workflow_step` records with the same fence.
- **Runtime** (`lib/workflows`): a registry keyed `definition.step`. Unknown handler → failed (`no_handler`); a thrown error → retry with backoff. Called from `POST /api/internal/reliability` every minute.
- **Visibility**: `workflow.started|completed|failed`, `approval.reminder`, `approval.escalated` events; escalation evidence records `vote_authority: unchanged`. Staff read runs and steps (RLS); only the service role can claim, complete or run steps.

Approval escalation, per held request: `remind` at deadline − `remindBeforeMinutes` (unfilled-slot holders who have not voted), `escalate` at deadline − `escalateBeforeMinutes` (holders of `backupRole` who have not voted; told whether their existing role can fill an open slot), `settle` at the deadline (expire if still waiting). A step due within a minute of the hold starting is recorded as skipped. Resolving the hold cancels the scheduled steps.


## Gateway resume after human approval

The enforcement gateway opts in by sending `autoResume: true` with its original
decision. When the decision returns `resumeRequired: true`, persist the request
reference, binding hash, and exact original proposal as a durable gateway job.
Continue that job with `resumeHeldAction` in `lib/gateway/resume-client.ts`.
The client performs one tick. Schedule later ticks when it returns a retry delay.
Use a decisions key for the claim and an outcomes key for receipt reporting.

- `POST /api/v1/requests/:ref/resume` accepts the original decision body, scoped
  to the same workspace and originating gateway key. It returns a waiting or
  terminal state until an executable approval exists. Material changes to the
  request or published policy require a new approval.
- On approval, the server reevaluates identity, credential scope, delegation,
  policy and connection enforcement. A locked database transaction issues one
  attempt, valid for at most 30 seconds and bounded by the original deadline
  and credential and delegation expiries. Only a fresh `proceed: true` grants
  dispatch. A repeated poll returns status and can return the original attempt
  reference for reconciliation, with `proceed: false`.
- Dispatch through a downstream adapter that durably deduplicates by
  `attemptId` and enforces `validUntil` at acceptance. On timeout or an
  ambiguous result, look up the existing receipt with a read-only call.
  A lost grant response can require reconciliation even if no action ran.
  Only submit a fresh decision after establishing that the earlier action did
  not execute and the business still wants it.
- Report through the existing outcome endpoint with `attemptId`. Confirmed
  outcomes require a system-of-record `receipt.receipt_id`. A matching repeat
  report replays safely. An uncertain outcome can be reconciled by a later
  confirmed receipt for the same attempt. Legacy decision requests retain
  their existing outcome protocol.

Apply the resume migration before enabling opt-in for a real gateway. The
hosted acceptance run requires a configured staging gateway, two reviewer
sessions, and a synthetic downstream adapter with durable idempotency and a
read-only receipt lookup. Record the hold, both reviews, dispatch and receipt
under one request reference, and verify that a second request expires
without dispatch. The local suite uses synthetic receipts and mocked
gateway authentication with real database migrations.
