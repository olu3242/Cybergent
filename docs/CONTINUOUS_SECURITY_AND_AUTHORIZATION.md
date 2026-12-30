# Continuous security, governed specialists and human authorization

Status date: 2026-12-14. Synthetic local verification; production remains NO-GO. This specification extends the existing policy engine and Workflow OS.

## W03 continuous posture

`20261214162000_continuous_posture.sql` records append-only, versioned assessments with separate identity assurance, delegated authorization, security posture and evidence confidence. Classifications are low observed risk, moderate risk, high risk, critical risk and insufficient evidence. The current evaluator produces low/high/critical/insufficient classifications; moderate is reserved for supported moderate evidence and is not inferred from arbitrary scores.

Assessments consume source-attributed telemetry freshness, connection coverage, credential/delegation state, open findings, repeated denials, active incidents and organizational expiration/revocation. Migration `20261214165400_supply_chain_intelligence.sql` adds attributed dependency and intelligence evidence to the same evaluator. A low observed risk result describes available observations; it is not verified safety, provider reputation or certification.

Material identity, lifecycle, ownership-assurance, permission, credential, delegation, policy and connection changes invalidate the assessment revision immediately and queue reassessment. Routine authenticated request timestamps do not recursively invalidate their own authorization. The existing reliability scheduler queues expired assessments and executes leased SQL steps. Protected operations require a current matching assessment revision and policy version. Grant expiry is bounded by assessment expiry.

The agent profile exposes assessment history, actionable findings and visibility limitations through `/api/v1/workspaces/:slug/security`. Reviewer requests for reassessment are tenant- and role-checked in PostgreSQL. No model supplies a security score or authorizes an action.

## W05 response authority and actual containment

The existing Workflow OS runs assessment and incident-containment steps with its original durable leases, bounded retries, fencing, recovery and terminal failure records. Findings automatically create or escalate incidents. Duplicate ticks do not duplicate a completed local-containment effect.

Category A includes evidence assessment and review requests. Category B local quarantine requires an owner/security administrator's explicit response policy, fresh MFA, a severity threshold and an expiry within 30 days. A containment transaction suspends the actual registered agent, revokes its local credentials, reads back the resulting admission state, writes attributable evidence and queues notifications. Policy absence/expiry or insufficient severity produces human escalation. Category C sensitive actions remain subject to independent human authority; the autonomous worker has no unrestricted remediation tool.

Local admission, connector acknowledgement, provider credential revocation and downstream reconciliation remain separate facts. Local quarantine does not claim provider-side revocation. Incident closure requires linked verified remediation and recovery evidence. Automatic reactivation is unavailable.

## W07 governed specialists

SENTINEL, VERITAS, GUARDIAN, TRACE, AUDITOR and ORACLE receive unique persistent agent identities per workspace. Responsibilities and tool scopes are explicit. Their advisory tools are limited to evidence/assessment reads. They receive no protected execution credentials, approval identity, revocation capability, authority-expansion tool or forensic deletion permission.

An authorized reviewer selects 1–50 evidence records from the same tenant. Execution is bounded to ten active jobs and 100 requested jobs per tenant per rolling day. The existing Workflow OS executes the analysis. Context is rechecked before result persistence, including requester membership, specialist lifecycle, scope revision and the current execution lease. Paused/retired identities cannot complete queued work; retirement cannot be undone under the same identity.

`lib/workforce/governance.ts` validates bounded structured observations/recommendations and rejects unavailable evidence references or extra tool fields. Untrusted evidence is data and cannot grant tools. Provider failure or invalid output selects the functional deterministic fallback. Persisted outputs record their specialist identity, human requester, mode and evidence IDs. The UI labels fallback output separately from AI analysis.

Live AI interpretation is **not configured or evaluated**. The injectable analyzer tests are controlled fixtures, including prompt injection, fabricated references and simulated provider failure. They are not live provider evaluation evidence. Core enforcement works independently of these specialists.

## W04 layered human authorization

Policy rules support one to eight independent reviewer slots. Existing amount, record-count and operation predicates support financial and nonfinancial thresholds. A request's owner/security administrator may strengthen its requirements before voting: retain every mandatory policy role, increase quorum, restrict eligibility to named workspace members, and select parallel or sequential approval order. Configuration requires fresh MFA and cannot waive existing policy requirements.

The existing `cast_vote` remains authoritative. Each vote binds to the exact canonical transaction, current request window and a direct or explicitly delegated role. Named and sequential constraints are checked in PostgreSQL. Duplicate physical reviewers and duplicate originating approval authorities cannot fill multiple independent slots. MFA validates the person; it does not satisfy independent quorum.

Approval delegation is limited to a directly held role, an exact action, optionally one exact request, a different member of the same workspace and a maximum 24-hour lifetime. Subdelegation cannot derive from delegated approval authority. Revocation or expiry prevents subsequent execution. The final execution claim rechecks current reviewer membership, delegation status, expiry, binding and withdrawals.

Withdrawal preserves the original immutable votes and adds a separate withdrawal record. It invalidates undispatched authorization. An already-issued execution attempt becomes outcome-unknown and remains available for downstream reconciliation; withdrawal does not claim to reverse a committed business effect.

The existing request-detail and policy screens expose these controls. The authorization endpoint is `/api/v1/workspaces/:slug/requests/:ref/authorization`.

## Emergency authorization SOP

Emergency review only strengthens an existing enforced request awaiting policy-mandated review. It cannot convert a blocked decision to allowed, create delegation, alter the exact transaction, extend the original deadline, waive posture or bypass non-overridable controls.

1. An owner/security administrator with fresh MFA records necessity and documented attempts/exhaustion of normal authorization procedures.
2. The requester selects at least two distinct named authorized reviewers other than themselves. Existing mandatory role multiplicities remain required.
3. The exact request expires within 15 minutes and never later than its original deadline. The UI requests at most ten minutes.
4. Independent reviewers use fresh MFA and record explicit attestation of necessity and normal-procedure exhaustion. The requester cannot approve their own emergency request. Delegated approval authority does not satisfy the emergency reviewer requirement.
5. The original execution claim rechecks identity, credentials, delegated execution authority, security posture, current policy, exact binding, expiry and one-use admission. Emergency review never replaces these checks.
6. Attributable records and immediate notification-outbox entries record the emergency review. Actual email delivery depends on the configured delivery provider and its verification status.
7. Independent post-incident review is mandatory within 24 hours. Completion requires authorized reviewer MFA and linked verified evidence covering necessity, normal procedures and the actual outcome. The originating requester cannot complete their own review. The existing Workflow OS records/escalates overdue reviews.

Necessity/exhaustion narratives and reviewer attestations are attributable human assertions. Their factual accuracy and any broader liability or regulatory conclusion are not automatically established by this software.

## Cumulative transaction and anti-splitting controls

Migration `20261214170000_transaction_aggregation.sql` extends existing request admission. An explicit owner/security-administrator policy defines an exact action/resource, optional destination filter, rolling 1-minute–24-hour window, positive amount/record/action-count thresholds and mandatory reviewer slots. Configuration requires fresh MFA and is audited. No arbitrary risk score substitutes for these policy thresholds.

Related requests aggregate by tenant, originating represented delegated principal, action, resource and actual destination. Different agents representing the same principal share exposure. Independent principals/destinations remain separate scopes. Delegation ancestry determines the originating principal; an unresolved principal uses a conservative shared scope rather than receiving a fresh budget per caller.

Existing `action_requests` are durable reservations. Active pending requests, recent dispatches, possible committed effects and unresolved outcomes count. Duplicated idempotency keys count once. Expired unexecuted reservations are released. Unresolved dispatches remain reserved beyond the normal rolling window until reconciliation; a lost response does not restore capacity.

Decision recording and the final one-use execution claim acquire the same tenant admission advisory lock **before** request, agent and evidence locks. Evaluation and reservation occur in one PostgreSQL transaction. A split that crosses a cumulative threshold requires the union of mandatory reviewer roles. A previously weaker request is strengthened or refused before a claim; new policies cannot leave an incompatible authorization executable. Missing canonical amount/record measurements fail closed when that dimension is required. Combined mandatory quorum above the supported eight-person limit is refused for policy review.

The existing policy screen exposes configuration and actual recent reservation records. `/api/v1/workspaces/:slug/aggregation` reads/writes tenant-scoped policy data. Request reservation state is not a fabricated system-of-record receipt.

## Verification and remaining release conditions

Focused verification artifacts:

| Requirement | Implemented control | Executed local evidence |
|---|---|---|
| W03 | Independent classifications, material invalidation, history, expiring posture | `tests/security-operations.e2e.test.ts` |
| W05 | Explicit policy authorization, actual suspension/revocation, notification queue, closure evidence, interrupted-lease recovery | `tests/security-operations.e2e.test.ts` |
| W07 | Tenant-isolated identities, bounded scopes, durable output attribution, lifecycle fencing | `tests/workforce.e2e.test.ts` |
| W07 | Controlled prompt-injection/output-boundary evaluations and fallback | `tests/workforce.test.ts` — fixture evaluations, not live AI |
| W04 | Multi-person, named/sequential, delegation, expiry/revocation, withdrawal, emergency/no-bypass | `tests/layered-authorization.e2e.test.ts` |
| W04 | Financial/nonfinancial cumulative thresholds, principal/destination scope, replay, changed policy | `tests/transaction-aggregation.e2e.test.ts` |
| W04 | Eight independent local PostgreSQL sessions: three below-threshold reservations and five review-required reservations at an action threshold of four | `tests/transaction-aggregation.e2e.test.ts`, real PostgreSQL mode |
| R02/R06 | Immutable assignment revisions, named accountable authorization, scoped parent lineage, exact run/deployment binding, atomic cumulative ancestor hard budgets | `tests/governed-assignments.e2e.test.ts` |
| R02/R06/A07 | Authenticated attempt-bound terminal no-effect reconciliation, live-grant/absence rejection, ancestor source generations/deadline caps, bounded known-secret metadata guards | `tests/governed-assignments.e2e.test.ts`, `tests/governance-ingress.test.ts` |

The combined original-engine/workflow plus new authorization/posture/workforce subset passed 82 tests before cumulative-control additions. Cumulative/layered focused tests passed 14 in PGlite mode, with the PostgreSQL-only case explicitly skipped there. Real local PostgreSQL cumulative verification passed nine tests including eight-session concurrent reservation admission. The authoritative execution register owns subsequent full-regression, CI and hosted counts.

No hosted production enforcement, actual customer protection, live AI evaluation, external provider credential revocation, customer willingness-to-pay evidence, independent cybersecurity certification or legal/regulatory conclusion is established by these local tests. Independent review, required human UAT, hosted end-to-end validation and explicit product-owner production approval remain release gates.

The later original-baseline assignment and independent-finality controls are specified in [R02/R06 governed assignments](R02_R06_GOVERNED_ASSIGNMENTS.md). A configured verifier registry and local protocol fixtures do not establish a production provider terminal-operation contract; without an implemented independently authenticated provider, unresolved hard budgets remain charged.
