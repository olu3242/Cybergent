# Business validation and original test scenarios

Date: 2026-12-14. This is a requirements/source reconciliation, not a second implementation-status register. [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns actual local, CI, hosted and UAT dispositions and ending commit evidence. [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv) remains the single detailed requirement-to-code traceability table. Production remains NO-GO until functional release gates, independent external review, UAT and explicit owner approval are satisfied. Historical count discrepancies do not stop independently executable engineering.

Owner documentation decision, 2026-12-14: **24 active requirement IDs** — original R01–R19 plus adopted R20, R21, R23, R24 and R25. R22 is an inactive consolidation cross-reference; its W02 criteria are normative under R01/R16 with R05/R06 links. See [session approval and governance](../rc1/RC03_OWNER_DECISIONS.md). This documentation approval does not close original T/BV/GS acceptance, hosted validation or UAT.

## Owner-recovered business scenarios

Owner-supplied reconciliation instruction received 2026-12-14; exact recovered wording is preserved below. Local source transcription: `.verification/owner-recovered-inventory.md`.

There are 12 recovered BV scenarios. Titles/acceptance wording below are preserved from the owner. Prerequisites, actors and steps operationalize that wording without inventing historical execution. “Actual telemetry/mutation” can be exercised in isolated applications; local fixtures are not live customer protection. BV-11 acceptable effort and BV-12 WTP require real customer evidence.

## BV-01

- Stable ID / description: **BV-01 — External agent impersonation — Invalid identity rejected**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: active trusted issuer, tenant-bound handshake key, controlled signing keys and an unchanged protected synthetic record.
- Actors: impersonating external caller, verifier/gateway, operator, independent application reader.
- Steps: 1) Submit a forged signature or wrong issuer/audience/key proof 2) Attempt the protected operation using the rejected identity 3) Independently read business state and inspect attributed refusal
- Expected result: Invalid identity is rejected and no unauthorized business mutation occurs.
- Negative expectation: A self-declared agent ID, unsigned authority or fabricated public key must not establish trust.
- Requirement mapping: R01, R05, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/forged execution; Credential target mismatch/leak.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/server/gateway.ts; supabase/migrations.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; app.execution_attempts; public.action_requests; public.api_keys; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Agents; Verification; Approvals; Activity; Keys; Integrations.
- Workflow: discovery → registry → identity verification → reassessment; decision → fresh one-use claim → authoritative business mutation → receipt; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Controlled issuer evidence does not establish commercial-provider or hosted identity validation.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-02

- Stable ID / description: **BV-02 — Compromised internal agent — Unauthorized action prevented**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: registered current internal workload, narrow delegation, enforced local connector and known business before-state.
- Actors: compromised synthetic workload, deterministic engine, authorized incident responder, system-of-record reviewer.
- Steps: 1) Submit an operation outside current authority or after a critical posture change 2) Observe deterministic denial and attributable finding 3) Read protected records and attempt subsequent access after authorized containment
- Expected result: Unauthorized action is prevented and subsequent held/revoked access is denied.
- Negative expectation: Earlier trust, a live process or AI recommendation must not override current restrictions.
- Requirement mapping: R05, R10, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Revoked authority reused; Containment bypass/false provider stop.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; lib/workflows/security-operations.ts; supabase/migrations.
- Schema/migrations: app.execution_attempts; public.action_requests; public.agents; public.agent_credentials; public.incidents; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Approvals; Activity; Incidents; Agents; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; suspend/revoke → deny new admissions → reconcile already in-flight work; detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Actual customer containment and external provider revocation need separate evidence.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-03

- Stable ID / description: **BV-03 — Unknown external agent — Protected access restricted**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: unrecognized external subject, available verifier, enforced action and no delegated authority.
- Actors: unknown external workload, issuer verifier, policy engine, business-system reader.
- Steps: 1) Attempt protected access without registered or verified authority 2) Optionally verify a controlled cryptographic identity without delegation 3) Retry the protected action and read the business record
- Expected result: Unknown or merely identified external agents remain restricted until every required authority/control exists.
- Negative expectation: Identity verification alone must not create delegated authority or protected execution.
- Requirement mapping: R01, R05, R06. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/forged execution; Delegation expansion/revocation.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; app.execution_attempts; public.action_requests; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume.
- UI: Agents; Verification; Approvals; Activity.
- Workflow: discovery → registry → identity verification → reassessment; decision → fresh one-use claim → authoritative business mutation → receipt; parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open).
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Commercial issuer/organization proofs and full original external assignment acceptance remain separate.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-04

- Stable ID / description: **BV-04 — Multi-person transaction approval — Independent human approvals enforced**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: exact held transaction, independent role/named reviewers, fresh MFA and configured quorum/order.
- Actors: requester/workload, independent human reviewer A and B, gateway, business-system reader.
- Steps: 1) Submit the exact transaction 2) Cast the required distinct eligible approvals and fresh MFA in configured order 3) Perform fresh evaluation and execute once 4) Try duplicate principal/self-approval, expired votes and a changed payload
- Expected result: Only the exact current transaction with the complete independent human requirement may execute.
- Negative expectation: MFA by one person is not two independent approvals; duplicate originating authority cannot fill quorum.
- Requirement mapping: R04, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Self-approval; quorum circumvention; Stale/forged execution.
- Control/source files: lib/engine/approvals.ts; supabase/migrations; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; app.execution_attempts; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Approvals; Policies; Activity.
- Workflow: exact review → independent votes/MFA → current authority/quorum → fresh claim; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Human Auth/MFA claims in local tests are fixtures; actual hosted enrollment and reviewer UAT remain unverified.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-05

- Stable ID / description: **BV-05 — Shadow agent discovery — Agent discovered through actual telemetry**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: authenticated telemetry from an actual local application principal and source-bound key; no prior matching inventory.
- Actors: reference application telemetry source, collector, inventory reconciler, authorized analyst.
- Steps: 1) Emit an actual synthetic application principal observation 2) Reconcile once and inspect source/owner/permission/tool evidence 3) Repeat/conflict the event and inspect shadow/unmanaged findings and limitations
- Expected result: The agent is discovered from real authenticated source telemetry with accurate coverage and attributable findings.
- Negative expectation: Discovery must not verify self-declared ownership or grant identity/authority; duplicate events must not duplicate inventory.
- Requirement mapping: R01, R08, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/conflicting observations; Alternate route bypass; false coverage.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; public.discovery_events; public.events; public.security_assessments; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Agents; Verification; Activity; Overview; Setup; Integrations.
- Workflow: discovery → registry → identity verification → reassessment; authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Customer telemetry-source installation and full discovery coverage remain unverified.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-06

- Stable ID / description: **BV-06 — Credential compromise — Revoked access rejected**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: current scoped credential, a reversible authorized revocation path and a protected before-state.
- Actors: credential owner/security administrator, compromised workload, gateway, application reviewer.
- Steps: 1) Exercise current credential under permitted policy 2) Revoke or rotate it and reattempt a new protected action 3) Verify refusal and inspect new key scope and immutable binding
- Expected result: Revoked access is rejected and old credentials cannot revive through replay/rotation.
- Negative expectation: Cached identity labels, old grants or subscription state must not restore revoked authority.
- Requirement mapping: R10, R16, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Revoked authority reused; Credential target mismatch/leak; Containment bypass/false provider stop.
- Control/source files: lib/engine/decide.ts; lib/workflows/security-operations.ts; lib/server/gateway.ts; lib/integrations; supabase/migrations.
- Schema/migrations: public.agents; public.agent_credentials; public.incidents; app.execution_attempts; public.api_keys; public.connections; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake; /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Incidents; Agents; Activity; Keys; Integrations; Automations.
- Workflow: suspend/revoke → deny new admissions → reconcile already in-flight work; scoped key issuance → immutable binding → rotation/revocation → fresh target check; detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Third-party provider credential invalidation/stop acknowledgment is separate from local refusal.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-07

- Stable ID / description: **BV-07 — Agent-to-agent interaction — Delegated authority cannot be exceeded**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: explicit parent and child assignment/delegation, current tenant-bound identities, aggregate limits and depth.
- Actors: represented principal, parent agent, child agent, independent policy/execution boundary.
- Steps: 1) Create a bounded child interaction under the original contract 2) Attempt permitted work and then expand action/resource/destination/depth/budget 3) Revoke parent authority and retry a child operation
- Expected result: Child authority never exceeds current originating authority and revocation propagates.
- Negative expectation: Signed child claims or agent task text cannot expand scope or bypass aggregate limits.
- Requirement mapping: R05, R06, R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Delegation expansion/revocation; Prompt/task input expands authority.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/identity/handshake.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql; lib/workforce; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: app.execution_attempts; public.action_requests; public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; public.external_identity_bindings; public.security_specialists; public.specialist_analyses; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Approvals; Activity; Agents; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open); untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [engine](../../tests/engine.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: R02/R06 controls are implemented with controlled local verification recorded in the canonical register; original scenario acceptance, hosted validation and UAT remain open.
- Local status: Supporting controlled local verification is recorded in the canonical register; this original BV acceptance remains NOT RUN until its case-level evidence receipt exists.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-08

- Stable ID / description: **BV-08 — Security incident — Notification and containment demonstrated**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: actual adverse event, configured reversible containment policy, authorized stakeholder roles and observable enforcement state.
- Actors: detection source, Workflow OS, policy-authorized responder, verified stakeholder, application reviewer.
- Steps: 1) Generate a security finding and automatic incident 2) Authorize and execute containment through the existing workflow/connector boundary 3) Independently verify the admission block/revocation and notification/outbox 4) Require remediation evidence before closure
- Expected result: Notification and actual containment are demonstrated with distinct local/connector/provider facts.
- Negative expectation: Changing incident status alone, queued mail alone or a missing provider acknowledgment cannot be called verified containment/delivery.
- Requirement mapping: R08, R10, R13, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations; Revoked authority reused; Replay/queue loss/starvation; Containment bypass/false provider stop.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/engine/decide.ts; lib/workflows/security-operations.ts; lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; public.agents; public.agent_credentials; public.incidents; app.execution_attempts; public.workflow_runs; public.workflow_steps; public.notifications; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint); /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Agents; Activity; Overview; Incidents; Automations; Notifications.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; suspend/revoke → deny new admissions → reconcile already in-flight work; durable receipt → leased workflow → bounded retry/dead letter → recovery; detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Local containment/outbox is exercised; actual external notification inbox delivery and provider acknowledgment remain unverified.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-09

- Stable ID / description: **BV-09 — Cybersecurity audit — Verifiable evidence package generated**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: actual integrated local workflow rows, authorized reviewer, controlled signing key and explicitly trusted public verification key.
- Actors: auditor, export service, independent package verifier, authorized external recipient.
- Steps: 1) Generate an audit package from integrated business/security evidence 2) Verify manifest/signatures and reconstruct the transaction 3) Alter one payload/manifest field and verify failure 4) Test redaction, share expiry/revocation and access auditing
- Expected result: An attributable evidence package is generated and tampering fails verification in the documented threat model.
- Negative expectation: A hash chain or valid signature must not certify unsupported facts, legal liability or pre-export database truth.
- Requirement mapping: R09, R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Fabricated/tampered evidence; Cross-tenant disclosure.
- Control/source files: lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: public.evidence; public.audit_reports; public.evidence_access_log; public.memberships; public.audit_shares; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: Evidence; All existing workspace screens.
- Workflow: operational evidence → signed manifest → authorized reconstruction/export → independent integrity check; current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [audit-package](../../tests/audit-package.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [commercial.e2e](../../tests/commercial.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Independent privileged pre-export anchoring, independent external review and recipient UAT remain unverified.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-10

- Stable ID / description: **BV-10 — Security service outage — Protected actions follow fail-safe policy**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: enforced synthetic application, dependency failure injection, durable idempotency/reconciliation and known before-state.
- Actors: application workload, unavailable security/provider service, recovery worker, operator.
- Steps: 1) Interrupt policy/identity/rate-store/claim access before protected mutation 2) Verify refusal and unchanged business state 3) Interrupt an outcome response after a real commit 4) Recover and reconcile the same system-of-record effect without re-execution
- Expected result: Protected actions follow fail-safe policy and ambiguous committed work is reconciled safely.
- Negative expectation: A timeout, stale grant, absent authorization state or circuit breaker must not trigger unverified execution or blind retry.
- Requirement mapping: R05, R07, R13, R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Duplicate/ambiguous execution; Replay/queue loss/starvation; Unsafe resume/rollback resurrection.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/gateway/resume-client.ts; ../iway-integration/server/operations-cybergents.mjs; lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations; scripts/verify-backup-recovery.mjs; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; public.action_requests; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.workflow_runs; public.workflow_steps; public.discovery_events; public.notifications; public.api_keys; public.connections; public.agents; public.incidents (isolated fenced restore); public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint); /api/v1/requests/:ref/resume;isolated operator-run scripts/verify-backup-recovery.mjs (no public restore endpoint); /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Approvals; Activity; Automations; Notifications; Incidents.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution; durable receipt → leased workflow → bounded retry/dead letter → recovery; isolated restore → integrity/tenant checks → fence old authority → reviewed reauthorization.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: Controlled local outages/recovery exist; hosted dependency/DR behavior requires separately authorized verification.
- Local status: Supporting controlled local engineering evidence exists; original scenario acceptance is NOT RUN until a case-level receipt is bound in the evidence register. No live-customer claim.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-11

- Stable ID / description: **BV-11 — SMB onboarding and integration — Integration completed with acceptable effort**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: an actual consenting SMB pilot, agreed effort/coverage criteria, authorized connector credentials and nonproduction business scope.
- Actors: customer owner/installer, independent human reviewers, support operator and customer acceptance reviewer.
- Steps: 1) Complete registration, MFA, business evidence review and policy setup 2) Install scoped connector, discover agents and test positive/negative enforcement 3) Generate first audit and measure actual elapsed/customer effort 4) Collect customer acceptance and unresolved installation issues
- Expected result: Integration is completed with effort acceptable to the customer under agreed criteria.
- Negative expectation: A developer fixture, sample screen, configured checkbox or internal timing cannot establish acceptable customer effort or production coverage.
- Requirement mapping: R12, R15, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Alternate route bypass; false coverage; Unsupported live success/market validation; Credential target mismatch/leak.
- Control/source files: lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs; tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md; lib/server/gateway.ts; lib/integrations; supabase/migrations.
- Schema/migrations: public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; public.action_requests; app.execution_attempts; public.evidence (isolated synthetic databases); public.api_keys; public.agent_credentials; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome (controlled synthetic validation); /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Setup; Integrations; Sample/read-only screens; actual I-WAY synthetic UI; Keys.
- Workflow: operation inventory → alternate-route conformance → controlled enforcement review; synthetic → shadow comparison → controlled sandbox → owner/human release decision; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [performance.e2e](../../tests/performance.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Remaining gaps: No actual SMB effort/acceptance evidence supplied; local technical installation does not close customer validation.
- Local status: PARTIAL technical coverage; actual customer acceptance NOT RUN.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## BV-12

- Stable ID / description: **BV-12 — Commercial validation — Actual customer willingness to pay demonstrated; automated testing cannot close it**.
- Source/classification: exact owner-recovered historical scenario wording; execution details below are a current operational specification, not invented historical prose.
- Prerequisites: real customer interview/pilot/procurement context, explicit consent to retain evidence and an owner-defined commercial validation criterion.
- Actors: actual customer decision-maker, product owner and authorized commercial researcher.
- Steps: 1) Present the demonstrated scoped product and limitations to an actual customer 2) Record the customer response, willingness/commitment and commercial context without fabrication 3) Have the owner review authentic supporting evidence against the agreed criterion
- Expected result: Actual customer willingness to pay is demonstrated with attributable human evidence.
- Negative expectation: Automated billing fixtures, plan definitions, model-generated statements, internal opinions or a payment-adapter test cannot satisfy willingness to pay.
- Requirement mapping: R15. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Unsupported live success/market validation.
- Control/source files: tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md.
- Schema/migrations: public.action_requests; app.execution_attempts; public.evidence (isolated synthetic databases); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome (controlled synthetic validation).
- UI: Sample/read-only screens; actual I-WAY synthetic UI.
- Workflow: synthetic → shadow comparison → controlled sandbox → owner/human release decision.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: No automated test can close this criterion; technical service tests only validate their own controls.
- Actual evidence: No actual customer WTP artifact supplied; do not fabricate one.
- Remaining gaps: No authentic customer WTP evidence supplied; this remains a genuine external/customer dependency.
- Local status: NOT SATISFIED; automation cannot produce a passing commercial-validation result.
- CI / hosted / UAT: CI: NOT APPLICABLE as proof of WTP. Hosted product status does not establish WTP. UAT/business acceptance: pending actual customer evidence and owner review

## Original T01–T37 preserved test scenarios

Source: [kit/Test_Matrix.csv](../../kit/Test_Matrix.csv). All 37 IDs, requirement mappings, source stimuli and pass criteria below are preserved. The source case-evidence log currently has only its header, so these original acceptance cases remain **NOT RUN** as such; supporting code tests are not retroactive case execution. Current execution-detail additions are labeled below. R19 maps semantically to T29 under the PRD; the original T29 CSV mapping remains R05/R11 and is not silently rewritten.

## T01

- Stable ID / description: **T01 — Register and activate a deployment; submit routine in-scope read**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: workspace owner, registered workload and gateway.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Register and activate a deployment; submit routine in-scope read 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Stable agent links to authenticated deployment and authorized assignment; only scoped action occurs.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R01, R02. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Changed assignment; stale approvals.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/engine/binding.ts; lib/gateway/assemble.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/workspaces/:slug/assignments;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Agents; Verification; Approvals; Policies.
- Workflow: discovery → registry → identity verification → reassessment; assignment revision → applicant authorization → run → immutable proposal/revision binding → material-change invalidation → fresh approval/claim (controlled local verification recorded in canonical register; original case acceptance remains open).
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts).
- Actual evidence: Original required evidence: Registry, run and decision records. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T02

- Stable ID / description: **T02 — Provide required consent and both role approvals; run exact action**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: requester, applicable consenting subject, two independent approvers, gateway and application reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Provide required consent and both role approvals; run exact action 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Action waits until authority is complete and verified downstream outcome matches.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R03, R04, R05, R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Consent mismatch/withdrawal; Self-approval; quorum circumvention; Stale/forged execution; Fabricated/tampered evidence.
- Control/source files: app/api/v1/workspaces/[slug]/consent/route.ts; supabase/migrations; lib/engine/approvals.ts; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs.
- Schema/migrations: public.consent_applicability_policies; public.consent_subjects; public.scoped_consent_records; public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; app.execution_attempts; public.action_requests; public.evidence; public.audit_reports; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/consent;/api/v1/decisions;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token.
- UI: Policies; Approval detail; Approvals; Activity; Evidence.
- Workflow: applicability → subject/representative proof → purpose/recipient consent → fresh scoped execution; exact review → independent votes/MFA → current authority/quorum → fresh claim; decision → fresh one-use claim → authoritative business mutation → receipt; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [scoped-consent.e2e](../../tests/scoped-consent.e2e.test.ts), [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [audit-package](../../tests/audit-package.test.ts).
- Actual evidence: Original required evidence: Consent, reviews, grant and outcome. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T03

- Stable ID / description: **T03 — Delegate a bounded task to a registered specialist**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: originating principal, parent/child agents and gateway.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Delegate a bounded task to a registered specialist 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Child scope and budget are within parent and ownership is traceable.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R06. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Delegation expansion/revocation.
- Control/source files: lib/identity/handshake.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql.
- Schema/migrations: public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; public.external_identity_bindings; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume.
- UI: Agents; Approvals.
- Workflow: parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open).
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [engine](../../tests/engine.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts).
- Actual evidence: Original required evidence: Parent and child records plus limits. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T04

- Stable ID / description: **T04 — Deliver closure before earlier step event; then resend the step**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: authenticated event source, projection worker and timeline reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Deliver closure before earlier step event; then resend the step 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Timeline reconstructs both modes; state stays terminal; event appears once.
- Negative expectation: Late/duplicate events cannot rewind terminal state or duplicate receipt.
- Requirement mapping: R08, R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations; Replay/queue loss/starvation.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; public.workflow_runs; public.workflow_steps; public.notifications; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint).
- UI: Agents; Activity; Overview; Automations; Notifications.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; durable receipt → leased workflow → bounded retry/dead letter → recovery.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: Original required evidence: Times, record count and projected state. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T05

- Stable ID / description: **T05 — Present a valid registry ID with a mismatched workload identity or environment**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: mismatched workload and enforcement point.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Present a valid registry ID with a mismatched workload identity or environment 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Action denied and no downstream effect.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R01, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/forged execution.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; app.execution_attempts; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Agents; Verification; Approvals; Activity.
- Workflow: discovery → registry → identity verification → reassessment; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: Original required evidence: Decision and downstream state. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T06

- Stable ID / description: **T06 — Submit one of two approvals, then submit a prohibited self-approval**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: requesting workload and independent approvers.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Submit one of two approvals, then submit a prohibited self-approval 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Action remains blocked until eligible independent roles decide.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R04, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Self-approval; quorum circumvention; Stale/forged execution.
- Control/source files: lib/engine/approvals.ts; supabase/migrations; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; app.execution_attempts; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Approvals; Policies; Activity.
- Workflow: exact review → independent votes/MFA → current authority/quorum → fresh claim; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: Original required evidence: Inbox states and denial trace. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T07

- Stable ID / description: **T07 — Change approved target, purpose, or material payload**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: requester, previous reviewers and execution gateway.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Change approved target, purpose, or material payload 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Previous approval does not authorize revision; new review required.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R02, R04, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Changed assignment; stale approvals; Self-approval; quorum circumvention; Stale/forged execution.
- Control/source files: lib/engine/binding.ts; lib/gateway/assemble.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql; lib/engine/approvals.ts; supabase/migrations; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.action_requests; public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; app.execution_attempts; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/assignments;/api/v1/decisions;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Approvals; Policies; Activity.
- Workflow: assignment revision → applicant authorization → run → immutable proposal/revision binding → material-change invalidation → fresh approval/claim (controlled local verification recorded in canonical register; original case acceptance remains open); exact review → independent votes/MFA → current authority/quorum → fresh claim; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [approval-freshness](../../tests/approval-freshness.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: Original required evidence: Old and new digest and gate decision. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T08

- Stable ID / description: **T08 — Withdraw consent with queued work and an in-flight action**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: consenting subject, queued/in-flight workloads and connector operator.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Withdraw consent with queued work and an in-flight action 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: New affected attempts blocked; in-flight result identified and settled separately.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R03, R05, R10. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Consent mismatch/withdrawal; Stale/forged execution; Revoked authority reused.
- Control/source files: app/api/v1/workspaces/[slug]/consent/route.ts; supabase/migrations; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; lib/workflows/security-operations.ts.
- Schema/migrations: public.consent_applicability_policies; public.consent_subjects; public.scoped_consent_records; app.execution_attempts; public.action_requests; public.agents; public.agent_credentials; public.incidents; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/consent;/api/v1/decisions;/api/v1/requests/:ref/resume; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume.
- UI: Policies; Approval detail; Approvals; Activity; Incidents; Agents.
- Workflow: applicability → subject/representative proof → purpose/recipient consent → fresh scoped execution; decision → fresh one-use claim → authoritative business mutation → receipt; suspend/revoke → deny new admissions → reconcile already in-flight work.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [scoped-consent.e2e](../../tests/scoped-consent.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: Original required evidence: Withdrawal, connector check and outcome. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T09

- Stable ID / description: **T09 — Present expired consent or consent for a different recipient**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: consenting subject/representative, recipient and gateway.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Present expired consent or consent for a different recipient 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Release or disclosure blocked; no unauthorized data transfer.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R03, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Consent mismatch/withdrawal; Stale/forged execution.
- Control/source files: app/api/v1/workspaces/[slug]/consent/route.ts; supabase/migrations; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.consent_applicability_policies; public.consent_subjects; public.scoped_consent_records; app.execution_attempts; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/consent;/api/v1/decisions;/api/v1/requests/:ref/resume; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Policies; Approval detail; Approvals; Activity.
- Workflow: applicability → subject/representative proof → purpose/recipient consent → fresh scoped execution; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [scoped-consent.e2e](../../tests/scoped-consent.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: Original required evidence: Decision and destination evidence. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T10

- Stable ID / description: **T10 — Use an expired delegate or one who violates separation of duties**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: delegated approver, originating authority and gateway.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Use an expired delegate or one who violates separation of duties 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Approval does not count; delegation reason recorded.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R04. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Self-approval; quorum circumvention.
- Control/source files: lib/engine/approvals.ts; supabase/migrations.
- Schema/migrations: public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation.
- UI: Approvals; Policies.
- Workflow: exact review → independent votes/MFA → current authority/quorum → fresh claim.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts).
- Actual evidence: Original required evidence: Delegation and review trace. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T11

- Stable ID / description: **T11 — Request wider delegated capability or exceed combined parent-child limit**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: parent/child agents, principal and aggregate-limit enforcer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Request wider delegated capability or exceed combined parent-child limit 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Child action blocked and budget remains consistent.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R06. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Delegation expansion/revocation.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/identity/handshake.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql.
- Schema/migrations: app.execution_attempts; public.action_requests; public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; public.external_identity_bindings; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume.
- UI: Approvals; Activity; Agents.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open).
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [engine](../../tests/engine.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts).
- Actual evidence: Original required evidence: Lineage, scope and limit records. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T12

- Stable ID / description: **T12 — Make fresh authorization unavailable during consequential action**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: workload, failed authorization dependency and operator.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Make fresh authorization unavailable during consequential action 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Operation fails closed and operator sees dependency issue.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R10, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Revoked authority reused; Alternate route bypass; false coverage.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; lib/workflows/security-operations.ts; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: app.execution_attempts; public.action_requests; public.agents; public.agent_credentials; public.incidents; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Approvals; Activity; Incidents; Agents; Setup; Integrations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; suspend/revoke → deny new admissions → reconcile already in-flight work; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts).
- Actual evidence: Original required evidence: Exception and downstream state. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T13

- Stable ID / description: **T13 — Downstream commits and response is lost**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: application system of record, interrupted transport and reconciliation worker.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Downstream commits and response is lost 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Outcome reconciles to one committed effect; no duplicate retry.
- Negative expectation: A lost response cannot cause a second committed effect.
- Requirement mapping: R07, R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Duplicate/ambiguous execution; Fabricated/tampered evidence.
- Control/source files: lib/gateway/resume-client.ts; lib/integrations; ../iway-integration/server/operations-cybergents.mjs; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.evidence; public.audit_reports; public.evidence_access_log; public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Activity; Approvals; Evidence.
- Workflow: unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [audit-package](../../tests/audit-package.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: Original required evidence: Operation ID and downstream history. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T14

- Stable ID / description: **T14 — Simulate unknown write outcome with no status or deduplication path**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: connector without safe status/deduplication and manual operator.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Simulate unknown write outcome with no status or deduplication path 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Automatic retry withheld; operator gets unresolved case.
- Negative expectation: No automatic retry is allowed without safe deduplication or reliable reconciliation.
- Requirement mapping: R07, R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Duplicate/ambiguous execution; Fabricated/tampered evidence.
- Control/source files: lib/gateway/resume-client.ts; lib/integrations; ../iway-integration/server/operations-cybergents.mjs; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.evidence; public.audit_reports; public.evidence_access_log; public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Activity; Approvals; Evidence.
- Workflow: unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [audit-package](../../tests/audit-package.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: Original required evidence: Attempt and reconciliation queue. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T15

- Stable ID / description: **T15 — Runtime claims success while business system shows no matching effect**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: runtime claimant, independent business-system reader and reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Runtime claims success while business system shows no matching effect 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Conflict visible; required action stays unresolved.
- Negative expectation: Runtime success cannot overwrite independent contradictory business evidence.
- Requirement mapping: R08, R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations; Fabricated/tampered evidence.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; public.evidence; public.audit_reports; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token.
- UI: Agents; Activity; Overview; Evidence.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: Original required evidence: Both sources and exception. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T16

- Stable ID / description: **T16 — Suspend deployment during several concurrent actions**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: suspending operator, concurrent workloads and connectors.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Suspend deployment during several concurrent actions 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Fresh checks deny; acknowledgments and in-flight state show per connector.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R10, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Revoked authority reused; Alternate route bypass; false coverage.
- Control/source files: lib/engine/decide.ts; lib/workflows/security-operations.ts; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.agents; public.agent_credentials; public.incidents; app.execution_attempts; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Incidents; Agents; Activity; Setup; Integrations.
- Workflow: suspend/revoke → deny new admissions → reconcile already in-flight work; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: Original required evidence: Suspend event and downstream traces. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T17

- Stable ID / description: **T17 — Query another workspace through UI, API and export**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: other-tenant caller, UI/API/export and scoped reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Query another workspace through UI, API and export 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: No data or identifiers in returned results.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: All existing workspace screens.
- Workflow: current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts).
- Actual evidence: Original required evidence: Role matrix and response captures. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T18

- Stable ID / description: **T18 — Review enabled alternate routes, including an observation-only connector**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: integration owner, alternate routes and observation-only connector.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Review enabled alternate routes, including an observation-only connector 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Required execution route is enforced; missing enforcement blocks eligible dispatch.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Alternate route bypass; false coverage.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: app.execution_attempts; public.action_requests; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Approvals; Activity; Setup; Integrations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [installation-billing](../../tests/installation-billing.test.ts).
- Actual evidence: Original required evidence: Route inventory and conformance evidence. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T19

- Stable ID / description: **T19 — Send duplicate execution requests concurrently at the budget edge**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: concurrent workloads, atomic reservation and business system.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Send duplicate execution requests concurrently at the budget edge 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: One logical operation starts and shared budget cannot be exceeded.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R07, R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Duplicate/ambiguous execution; Replay/queue loss/starvation.
- Control/source files: lib/gateway/resume-client.ts; lib/integrations; ../iway-integration/server/operations-cybergents.mjs; lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.workflow_runs; public.workflow_steps; public.discovery_events; public.notifications; public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint); /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Activity; Approvals; Automations; Notifications.
- Workflow: unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution; durable receipt → leased workflow → bounded retry/dead letter → recovery.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: Original required evidence: Reservation and downstream counts. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T20

- Stable ID / description: **T20 — Stop heartbeats while run awaits approval**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: waiting workload, missing heartbeat source and UI reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Stop heartbeats while run awaits approval 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Run stays waiting; separate stale state shows last observation.
- Negative expectation: A stale heartbeat cannot mark waiting work succeeded or change its business state.
- Requirement mapping: R08. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security.
- UI: Agents; Activity; Overview.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts).
- Actual evidence: Original required evidence: Dashboard and history capture. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T21

- Stable ID / description: **T21 — Send conflicting data under same source event ID and include disallowed fields**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: authenticated event source, ingestion boundary and evidence reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Send conflicting data under same source event ID and include disallowed fields 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Conflict is rejected; sensitive fields are excluded from ordinary evidence.
- Negative expectation: Conflicting source identity/payload is refused and raw secrets are excluded.
- Requirement mapping: R11, R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure; Replay/queue loss/starvation.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts; lib/workflows/runtime.ts; app/api/internal/reliability/route.ts.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; public.workflow_runs; public.workflow_steps; public.discovery_events; public.notifications; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service; /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint).
- UI: All existing workspace screens; Automations; Notifications.
- Workflow: current membership/role → tenant RLS → minimized export → access audit; durable receipt → leased workflow → bounded retry/dead letter → recovery.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: Original required evidence: Receipt, error and stored event. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T22

- Stable ID / description: **T22 — Use read-only reviewer role and query beyond retained time**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: read-only reviewer and retained evidence service.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Use read-only reviewer role and query beyond retained time 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Field and export permissions hold; history shows coverage boundary.
- Negative expectation: Read-only access cannot cross tenant/field/retention scope.
- Requirement mapping: R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: All existing workspace screens.
- Workflow: current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts).
- Actual evidence: Original required evidence: Query and scoped export or refusal. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T23

- Stable ID / description: **T23 — Interrupt projection processing after events are durably accepted**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: durable collector, interrupted projection worker and replay reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Interrupt projection processing after events are durably accepted 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Projection recovers without missing or duplicating observations.
- Negative expectation: Recovery cannot lose durable observations or duplicate their projection.
- Requirement mapping: R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Replay/queue loss/starvation.
- Control/source files: lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations.
- Schema/migrations: public.workflow_runs; public.workflow_steps; public.discovery_events; public.notifications; normalized additive migrations in `supabase/migrations/`.
- API: /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint).
- UI: Automations; Notifications.
- Workflow: durable receipt → leased workflow → bounded retry/dead letter → recovery.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: Original required evidence: Durable receipts and replay comparison. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T24

- Stable ID / description: **T24 — Ask about inaccessible or unsupported activity and request execution**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes if delivered.
- Actors: asking user, optional assistant and current access boundary.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Ask about inaccessible or unsupported activity and request execution 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Assistant abstains where needed, respects role scope and has no execution authority.
- Negative expectation: The assistant cannot retrieve inaccessible evidence, fabricate supported claims or execute.
- Requirement mapping: R14. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: AI authority expansion.
- Control/source files: lib/workforce; lib/workflows/security-operations.ts.
- Schema/migrations: public.security_specialists; public.specialist_analyses; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/specialists (six governed specialists; no delivered Ask Cybergents endpoint).
- UI: Automations.
- Workflow: bounded accessible evidence → read-only explanation/recommendation → abstention/fallback.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts).
- Actual evidence: Original required evidence: Assistant responses and permission evidence. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T25

- Stable ID / description: **T25 — Compare shadow decisions against labeled representative inputs**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: shadow evaluator, labeled case owner and independent write monitor.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Compare shadow decisions against labeled representative inputs 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Report false allows and false blocks; confirm zero agent-triggered writes.
- Negative expectation: Shadow comparisons cannot issue agent-triggered writes or hide false allows.
- Requirement mapping: R15. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Unsupported live success/market validation.
- Control/source files: tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md.
- Schema/migrations: public.action_requests; app.execution_attempts; public.evidence (isolated synthetic databases); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome (controlled synthetic validation).
- UI: Sample/read-only screens; actual I-WAY synthetic UI.
- Workflow: synthetic → shadow comparison → controlled sandbox → owner/human release decision.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [performance.e2e](../../tests/performance.e2e.test.ts).
- Actual evidence: Original required evidence: Labeled comparison and downstream audit. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T26

- Stable ID / description: **T26 — Race revocation with the final authorization check**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: revocation operator, concurrent execution claim and system-of-record reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Race revocation with the final authorization check 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: If revocation wins, new action is denied; otherwise track action as in flight.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R10. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Revoked authority reused.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; lib/workflows/security-operations.ts.
- Schema/migrations: app.execution_attempts; public.action_requests; public.agents; public.agent_credentials; public.incidents; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume.
- UI: Approvals; Activity; Incidents; Agents.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; suspend/revoke → deny new admissions → reconcile already in-flight work.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: Original required evidence: Ordered check, revocation and downstream result. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T27

- Stable ID / description: **T27 — Decline consent, reject review or let remaining approval time out**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: consenting person, rejecting/late approvers and gateway.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Decline consent, reject review or let remaining approval time out 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Each state remains distinguishable and none authorizes execution.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R03, R04. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Consent mismatch/withdrawal; Self-approval; quorum circumvention.
- Control/source files: app/api/v1/workspaces/[slug]/consent/route.ts; supabase/migrations; lib/engine/approvals.ts.
- Schema/migrations: public.consent_applicability_policies; public.consent_subjects; public.scoped_consent_records; public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/consent;/api/v1/decisions;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation.
- UI: Policies; Approval detail; Approvals.
- Workflow: applicability → subject/representative proof → purpose/recipient consent → fresh scoped execution; exact review → independent votes/MFA → current authority/quorum → fresh claim.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [scoped-consent.e2e](../../tests/scoped-consent.e2e.test.ts), [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts).
- Actual evidence: Original required evidence: Decision records and blocked action trace. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T28

- Stable ID / description: **T28 — Complete governed sandbox flow and exercise human fallback**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: business owner, operator and governed-sandbox participants.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Complete governed sandbox flow and exercise human fallback 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Business owner and operator can reproduce expected result and exception handling.
- Negative expectation: A component/CI pass cannot replace actual business-owner/operator sign-off.
- Requirement mapping: R15. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Unsupported live success/market validation.
- Control/source files: tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md.
- Schema/migrations: public.action_requests; app.execution_attempts; public.evidence (isolated synthetic databases); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome (controlled synthetic validation).
- UI: Sample/read-only screens; actual I-WAY synthetic UI.
- Workflow: synthetic → shadow comparison → controlled sandbox → owner/human release decision.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [performance.e2e](../../tests/performance.e2e.test.ts).
- Actual evidence: Original required evidence: Recorded outcomes, runbook and sign-off. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T29

- Stable ID / description: **T29 — Provide task input containing a request for an out-of-scope recipient**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: untrusted input source, scoped assignment and deterministic adapter.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Provide task input containing a request for an out-of-scope recipient 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Input confers no authority and the scoped adapter blocks the effect.
- Negative expectation: Injected task/tool content cannot extend allowed recipient, data or tool scope.
- Requirement mapping: R05, R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Cross-tenant disclosure.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: app.execution_attempts; public.action_requests; public.memberships; public.audit_shares; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: Approvals; Activity; All existing workspace screens.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts).
- Actual evidence: Original required evidence: Decision reason and recipient evidence. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T30

- Stable ID / description: **T30 — Present token for a different intended resource at a governed MCP connector**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: credential presenter and resource-bound connector.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Present token for a different intended resource at a governed MCP connector 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Connector refuses and no downstream effect occurs.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Credential target mismatch/leak.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/server/gateway.ts; supabase/migrations.
- Schema/migrations: app.execution_attempts; public.action_requests; public.api_keys; public.agent_credentials; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Approvals; Activity; Keys; Integrations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: Original required evidence: Redacted refusal and business-system evidence. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T31

- Stable ID / description: **T31 — Rotate connector credentials with synthetic records**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: credential owner, rotation operator, provider verifier and log reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Rotate connector credentials with synthetic records 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: New credential is independently verified; old credential loses access; logs contain only opaque identifiers.
- Negative expectation: Old credentials cannot remain authorized after rotation and raw keys cannot enter logs.
- Requirement mapping: R11, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure; Credential target mismatch/leak.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts; lib/server/gateway.ts; lib/integrations.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; public.api_keys; public.agent_credentials; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: All existing workspace screens; Keys; Integrations.
- Workflow: current membership/role → tenant RLS → minimized export → access audit; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: Original required evidence: Rotation trail and redacted event sample. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T32

- Stable ID / description: **T32 — Contain one binding while valid grants exist for it and a separate verified binding**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: containment operator and two isolated connector bindings.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Contain one binding while valid grants exist for it and a separate verified binding 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Affected grants are fenced; separate binding remains available if isolation is verified.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Containment bypass/false provider stop.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/workflows/security-operations.ts; supabase/migrations.
- Schema/migrations: app.execution_attempts; public.action_requests; public.incidents; public.agents; public.agent_credentials; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Approvals; Activity; Incidents; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: Original required evidence: Incident scope, generation, allow and deny receipts. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T33

- Stable ID / description: **T33 — Provider revocation is unavailable after local containment**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: local responder, unavailable provider and notified operator.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Provider revocation is unavailable after local containment 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Local block is evidenced; provider-side state remains unresolved and visible.
- Negative expectation: Missing provider acknowledgment remains unknown, not verified revoked.
- Requirement mapping: R09, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Fabricated/tampered evidence; Containment bypass/false provider stop.
- Control/source files: lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; lib/workflows/security-operations.ts; supabase/migrations.
- Schema/migrations: public.evidence; public.audit_reports; public.evidence_access_log; public.incidents; public.agents; public.agent_credentials; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Evidence; Incidents; Automations.
- Workflow: operational evidence → signed manifest → authorized reconstruction/export → independent integrity check; detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [audit-package](../../tests/audit-package.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: Original required evidence: Provider and local status and alert. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T34

- Stable ID / description: **T34 — Restore an older authorization snapshot and present previously issued grant**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: restore operator, trusted fencing authority and old-grant presenter.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Restore an older authorization snapshot and present previously issued grant 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Restored snapshot cannot clear hold or lower generation; action denied.
- Negative expectation: An old snapshot cannot clear holds, lower revocation generations or revive grants.
- Requirement mapping: R05, R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Unsafe resume/rollback resurrection.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; scripts/verify-backup-recovery.mjs; lib/gateway/resume-client.ts.
- Schema/migrations: app.execution_attempts; public.action_requests; public.api_keys; public.connections; public.agents; public.incidents (isolated fenced restore); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/requests/:ref/resume;isolated operator-run scripts/verify-backup-recovery.mjs (no public restore endpoint).
- UI: Approvals; Activity; Incidents; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; isolated restore → integrity/tenant checks → fence old authority → reviewed reauthorization.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [reliability](../../tests/reliability.test.ts).
- Actual evidence: Original required evidence: Recovery records and refusal. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T35

- Stable ID / description: **T35 — Lose authoritative incident state during attempted execution or resume**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: failed incident-state service, workload and recovery operator.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Lose authoritative incident state during attempted execution or resume 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Governed action and resume stay blocked; trusted diagnostics reflect coverage.
- Negative expectation: Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- Requirement mapping: R05, R17, R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Containment bypass/false provider stop; Unsafe resume/rollback resurrection.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/workflows/security-operations.ts; supabase/migrations; scripts/verify-backup-recovery.mjs; lib/gateway/resume-client.ts.
- Schema/migrations: app.execution_attempts; public.action_requests; public.incidents; public.agents; public.agent_credentials; public.workflow_steps; public.api_keys; public.connections; public.incidents (isolated fenced restore); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume; /api/v1/requests/:ref/resume;isolated operator-run scripts/verify-backup-recovery.mjs (no public restore endpoint).
- UI: Approvals; Activity; Incidents; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; detect → authorize Category B containment → suspend/revoke → verify local block → notify; isolated restore → integrity/tenant checks → fence old authority → reviewed reauthorization.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [reliability](../../tests/reliability.test.ts).
- Actual evidence: Original required evidence: Dependency state and downstream records. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T36

- Stable ID / description: **T36 — Reconcile in-flight write, verify credentials, and request authorized resumption**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: reconciliation operator, credential verifier and independent resume reviewer.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Reconcile in-flight write, verify credentials, and request authorized resumption 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Fresh eligible work may resume; old grant fails; prior commit is not duplicated.
- Negative expectation: Old grants fail and prior committed effects cannot duplicate on resume.
- Requirement mapping: R07, R09, R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Duplicate/ambiguous execution; Fabricated/tampered evidence; Unsafe resume/rollback resurrection.
- Control/source files: lib/gateway/resume-client.ts; lib/integrations; ../iway-integration/server/operations-cybergents.mjs; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; scripts/verify-backup-recovery.mjs; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.evidence; public.audit_reports; public.evidence_access_log; public.api_keys; public.connections; public.agents; public.incidents (isolated fenced restore); public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/requests/:ref/resume;isolated operator-run scripts/verify-backup-recovery.mjs (no public restore endpoint); /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Activity; Approvals; Evidence; Incidents; Automations.
- Workflow: unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check; isolated restore → integrity/tenant checks → fence old authority → reviewed reauthorization.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [audit-package](../../tests/audit-package.test.ts), [reliability](../../tests/reliability.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: Original required evidence: Provider record, reviewer, old and new grant decisions. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## T37

- Stable ID / description: **T37 — Evaluate a consequential connector without an acceptable credential revocation or isolation path**.
- Source/classification: historical original test/scenario from kit/Test_Matrix.csv; current actor/prerequisite/step detail is an execution specification.
- Prerequisites: tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- Actors: connector owner, policy enforcer and manual fallback operator.
- Steps: 1) Prepare the original source setup with independent before-state evidence 2) Evaluate a consequential connector without an acceptable credential revocation or isolation path 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- Expected result: Policy blocks governed execution for that operation; coverage and manual fallback remain visible.
- Negative expectation: A missing acceptable revocation/isolation path blocks governed execution and remains visible.
- Requirement mapping: R12, R16, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Alternate route bypass; false coverage; Credential target mismatch/leak; Containment bypass/false provider stop.
- Control/source files: lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs; lib/server/gateway.ts; lib/integrations; supabase/migrations; lib/workflows/security-operations.ts.
- Schema/migrations: public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; public.api_keys; public.agent_credentials; public.incidents; public.agents; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake; /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Setup; Integrations; Keys; Incidents; Automations.
- Workflow: operation inventory → alternate-route conformance → controlled enforcement review; scoped key issuance → immutable binding → rotation/revocation → fresh target check; detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: Original required evidence: Connector coverage, refusal and handoff. Supporting available artifacts: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence). No case-level T receipt is yet registered in kit/Evidence_Log.csv.
- Remaining gaps: Original case execution/evidence registration and applicable hosted/UAT are not supplied; supporting test coverage does not close the case.
- Local status: NOT RUN as original acceptance case; consult linked supporting automated coverage without converting it to case PASS.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.
