# Security invariants

## December 17 application of existing controls

Local service offboarding and a connector/provider stop are separate facts. A local-revoked label cannot establish acknowledged downstream containment, invalidate an unknown external result or release reserved budgets. Current authenticated downstream enforcement/readback and separately reviewed recovery remain mandatory for any integration requiring them; T32 remains unaccepted until its complete criteria are satisfied. Existing committed outcomes/evidence survive offboarding and restoration, and unknown effects reconcile without duplicate execution. Pending invitations and finite local grants cannot revive cancelled service through ordinary admin or billing assertions. These are applications of existing R04/R08/R16–R18/R25 and P04/P07/P08/P10/P11, not approval of residual downstream exposure.

A transport or worker deadline is not evidence that remote SQL or a provider action rolled back. An unavailable completion receipt stays unrecorded/unknown; it cannot be counted as acknowledged completion, safely retried blindly or refunded. Persisted scheduled-versus-exhausted state determines retry classification. Evidence citations, reviewed adapter identity and tenant/credential scope remain bound across awaits; a model recommendation, source observation or appearance choice cannot grant execution authority. Actual hosted, human, live-model/provider and independent acceptance remain separate from controlled local fixtures.

## B51–B75 application of existing controls

Optional provider permission observations remain candidates, separate from agent identity, consent, approval and business-execution authority. Current owner/installation/lease expiry fences observations; revocation and restoration cannot revive an earlier optional grant. A Google token absence observation applies only to its exact authenticated customer/user/client readback. It does not prove every credential rotated, a workload stopped or local containment cleared. Lost write responses retain one durable intent and inspect-only reconciliation; unknown effects and reserved budgets survive restore quarantine.

Model reservation replies carry finite existing lease/control/advisory authority. Missing, delayed or expired authority cannot initiate a call or refund an unknown reservation. Whole-response deadlines include streamed bodies and reject monotonic late results even if timer callbacks are delayed. Model outputs and usage remain attributed reports with no security authority. An ordered provider dispatch is not proof of immediate external revocation or a downstream model fence.

Protected application preview availability is separate from backend, identity, scheduler and enforcement readiness. Its private/public restriction flags and empty backend overrides are explicit configuration. Unavailable mandatory verification fails closed; a liveness200, successful build or deployment never certifies a backend or accepts T28/T32. The original normative wording and scenario decisions below remain unchanged.

## Permanent containment and reinstatement application

Requesting containment is distinct from proving containment. A local stop cannot establish downstream or provider containment. After release dispatch, an earlier hold acknowledgment is historical. Missing or partial release acknowledgment means pending recovery with local admission closed. Reinstatement requires exact independent current authority, fresh material-bound evidence, a monotonic epoch, the complete inspected receiver-generation set and authenticated readback. Restoration cannot resurrect old claims, reviews, optional grants or release commands. Committed operations retain immutable receipts and reconcile without duplication. See [reviewed recovery](../security/REVIEWED_RECOVERY.md). Original IDs and normative wording below are preserved. This application does not accept T32 or authorize release.

Date: 2026-12-14. This is a requirements/source reconciliation, not a second implementation-status register. [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns actual local, CI, hosted and UAT dispositions and ending commit evidence. [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv) remains the single detailed requirement-to-code traceability table. Production remains NO-GO until functional release gates, independent external review, UAT and explicit owner approval are satisfied. Historical count discrepancies do not stop independently executable engineering.

Owner documentation decision, 2026-12-14: **24 active requirement IDs** — original R01–R19 plus adopted R20, R21, R23, R24 and R25. R22 is an inactive consolidation cross-reference; its W02 criteria are normative under R01/R16 with R05/R06 links. See [session approval and governance](../rc1/RC03_OWNER_DECISIONS.md). This documentation approval does not close original T/BV/GS acceptance, hosted validation or UAT.

## Canonical mandate wording

The following 24 statements preserve the exact wording and numbering of the consolidated W01–W10 mandate §5. Any actual violation is release-blocking. Historical count reconciliation neither weakens these controls nor fabricates external assurance.

1. No cross-tenant access.
2. No unauthorized protected execution.
3. No trust based solely on self-declared identity.
4. No authorization granted through discovery alone.
5. No agent self-approval.
6. No duplicate independent approvers.
7. No reuse of expired approvals.
8. No execution of materially changed approved actions.
9. No unauthorized privilege expansion.
10. No stale execution grants.
11. No bypass of mandatory enforcement.
12. No AI-controlled security authorization.
13. No unrestricted AI remediation.
14. No raw secrets in logs or evidence.
15. No silent security failures.
16. No fabricated execution receipts.
17. No unauthorized evidence modification.
18. No misleading discovery or enforcement coverage.
19. No unauthorized cross-organization trust.
20. No unauthorized intelligence sharing.
21. No unsupported provider reputation claims.
22. No unrestricted platform administrator access to tenant evidence.
23. No subscription-driven security bypass.
24. No unapproved production deployment.

## Control and evidence joins

[existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix) remains the authoritative control-location/threat mapping; the numbered records below join it to stable requirements and supporting evidence. This file does not declare an invariant universally proven from a passing unit test.

## Invariant 01

- Canonical wording: **No cross-tenant access.**
- Classification/source: existing mandatory invariant 1; consolidated mandate §5.
- Requirement mapping: R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: All existing workspace screens.
- Workflow: current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 1.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 02

- Canonical wording: **No unauthorized protected execution.**
- Classification/source: existing mandatory invariant 2; consolidated mandate §5.
- Requirement mapping: R05, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Alternate route bypass; false coverage.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: app.execution_attempts; public.action_requests; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Approvals; Activity; Setup; Integrations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [installation-billing](../../tests/installation-billing.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 2.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 03

- Canonical wording: **No trust based solely on self-declared identity.**
- Classification/source: existing mandatory invariant 3; consolidated mandate §5.
- Requirement mapping: R01, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Credential target mismatch/leak.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/server/gateway.ts; lib/integrations; supabase/migrations.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; public.api_keys; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Agents; Verification; Keys; Integrations.
- Workflow: discovery → registry → identity verification → reassessment; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 3.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 04

- Canonical wording: **No authorization granted through discovery alone.**
- Classification/source: existing mandatory invariant 4; consolidated mandate §5.
- Requirement mapping: R01, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/forged execution.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; app.execution_attempts; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Agents; Verification; Approvals; Activity.
- Workflow: discovery → registry → identity verification → reassessment; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 4.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 05

- Canonical wording: **No agent self-approval.**
- Classification/source: existing mandatory invariant 5; consolidated mandate §5.
- Requirement mapping: R04, R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Self-approval; quorum circumvention; Prompt/task input expands authority.
- Control/source files: lib/engine/approvals.ts; supabase/migrations; lib/workforce; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; public.security_specialists; public.specialist_analyses; public.workflow_steps; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation; /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Approvals; Policies; Automations.
- Workflow: exact review → independent votes/MFA → current authority/quorum → fresh claim; untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 5.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 06

- Canonical wording: **No duplicate independent approvers.**
- Classification/source: existing mandatory invariant 6; consolidated mandate §5.
- Requirement mapping: R04. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Self-approval; quorum circumvention.
- Control/source files: lib/engine/approvals.ts; supabase/migrations.
- Schema/migrations: public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation.
- UI: Approvals; Policies.
- Workflow: exact review → independent votes/MFA → current authority/quorum → fresh claim.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [approval-freshness](../../tests/approval-freshness.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 6.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 07

- Canonical wording: **No reuse of expired approvals.**
- Classification/source: existing mandatory invariant 7; consolidated mandate §5.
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
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 7.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 08

- Canonical wording: **No execution of materially changed approved actions.**
- Classification/source: existing mandatory invariant 8; consolidated mandate §5.
- Requirement mapping: R02, R04, R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Changed assignment; stale approvals; Self-approval; quorum circumvention; Stale/forged execution.
- Control/source files: lib/engine/binding.ts; lib/gateway/assemble.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql; lib/engine/approvals.ts; supabase/migrations; lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.action_requests; public.approval_votes; public.approval_authority_delegations; public.approval_withdrawals; public.emergency_authorizations; app.execution_attempts; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/assignments;/api/v1/decisions;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/requests/:ref/votes;/api/v1/workspaces/:slug/requests/:ref/authorization;/api/v1/workspaces/:slug/aggregation; /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Approvals; Policies; Activity.
- Workflow: assignment revision → applicant authorization → run → immutable proposal/revision binding → material-change invalidation → fresh approval/claim (controlled local verification recorded in canonical register; original case acceptance remains open); exact review → independent votes/MFA → current authority/quorum → fresh claim; decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [approval-freshness](../../tests/approval-freshness.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 8.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 09

- Canonical wording: **No unauthorized privilege expansion.**
- Classification/source: existing mandatory invariant 9; consolidated mandate §5.
- Requirement mapping: R06, R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Delegation expansion/revocation; Prompt/task input expands authority.
- Control/source files: lib/identity/handshake.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql; lib/workforce; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; public.external_identity_bindings; public.action_requests; public.security_specialists; public.specialist_analyses; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Agents; Approvals; Automations.
- Workflow: parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open); untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [engine](../../tests/engine.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 9.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 10

- Canonical wording: **No stale execution grants.**
- Classification/source: existing mandatory invariant 10; consolidated mandate §5.
- Requirement mapping: R05, R10, R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Revoked authority reused; Unsafe resume/rollback resurrection.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; lib/workflows/security-operations.ts; scripts/verify-backup-recovery.mjs; lib/gateway/resume-client.ts.
- Schema/migrations: app.execution_attempts; public.action_requests; public.agents; public.agent_credentials; public.incidents; public.api_keys; public.connections; public.incidents (isolated fenced restore); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/v1/requests/:ref/resume;isolated operator-run scripts/verify-backup-recovery.mjs (no public restore endpoint).
- UI: Approvals; Activity; Incidents; Agents; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; suspend/revoke → deny new admissions → reconcile already in-flight work; isolated restore → integrity/tenant checks → fence old authority → reviewed reauthorization.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [reliability](../../tests/reliability.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 10.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 11

- Canonical wording: **No bypass of mandatory enforcement.**
- Classification/source: existing mandatory invariant 11; consolidated mandate §5.
- Requirement mapping: R05, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Alternate route bypass; false coverage.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: app.execution_attempts; public.action_requests; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Approvals; Activity; Setup; Integrations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [installation-billing](../../tests/installation-billing.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 11.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 12

- Canonical wording: **No AI-controlled security authorization.**
- Classification/source: existing mandatory invariant 12; consolidated mandate §5.
- Requirement mapping: R05, R14, R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; AI authority expansion; Prompt/task input expands authority.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/workforce; lib/workflows/security-operations.ts; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: app.execution_attempts; public.action_requests; public.security_specialists; public.specialist_analyses; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/specialists (six governed specialists; no delivered Ask Cybergents endpoint); /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Approvals; Activity; Automations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; bounded accessible evidence → read-only explanation/recommendation → abstention/fallback; untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 12.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 13

- Canonical wording: **No unrestricted AI remediation.**
- Classification/source: existing mandatory invariant 13; consolidated mandate §5.
- Requirement mapping: R14, R17, R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: AI authority expansion; Containment bypass/false provider stop; Prompt/task input expands authority.
- Control/source files: lib/workforce; lib/workflows/security-operations.ts; supabase/migrations; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.security_specialists; public.specialist_analyses; public.workflow_steps; public.incidents; public.agents; public.agent_credentials; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/specialists (six governed specialists; no delivered Ask Cybergents endpoint); /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Automations; Incidents; Approvals.
- Workflow: bounded accessible evidence → read-only explanation/recommendation → abstention/fallback; detect → authorize Category B containment → suspend/revoke → verify local block → notify; untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 13.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 14

- Canonical wording: **No raw secrets in logs or evidence.**
- Classification/source: existing mandatory invariant 14; consolidated mandate §5.
- Requirement mapping: R09, R11, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Fabricated/tampered evidence; Cross-tenant disclosure; Credential target mismatch/leak.
- Control/source files: lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts; lib/server/gateway.ts; lib/integrations.
- Schema/migrations: public.evidence; public.audit_reports; public.evidence_access_log; public.memberships; public.audit_shares; public.api_keys; public.agent_credentials; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Evidence; All existing workspace screens; Keys; Integrations.
- Workflow: operational evidence → signed manifest → authorized reconstruction/export → independent integrity check; current membership/role → tenant RLS → minimized export → access audit; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [audit-package](../../tests/audit-package.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [commercial.e2e](../../tests/commercial.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 14.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 15

- Canonical wording: **No silent security failures.**
- Classification/source: existing mandatory invariant 15; consolidated mandate §5.
- Requirement mapping: R08, R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations; Replay/queue loss/starvation.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; public.workflow_runs; public.workflow_steps; public.notifications; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint).
- UI: Agents; Activity; Overview; Automations; Notifications.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; durable receipt → leased workflow → bounded retry/dead letter → recovery.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 15.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 16

- Canonical wording: **No fabricated execution receipts.**
- Classification/source: existing mandatory invariant 16; consolidated mandate §5.
- Requirement mapping: R07, R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Duplicate/ambiguous execution; Fabricated/tampered evidence.
- Control/source files: lib/gateway/resume-client.ts; lib/integrations; ../iway-integration/server/operations-cybergents.mjs; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.evidence; public.audit_reports; public.evidence_access_log; public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token; /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Activity; Approvals; Evidence.
- Workflow: unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [audit-package](../../tests/audit-package.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 16.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 17

- Canonical wording: **No unauthorized evidence modification.**
- Classification/source: existing mandatory invariant 17; consolidated mandate §5.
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
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 17.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 18

- Canonical wording: **No misleading discovery or enforcement coverage.**
- Classification/source: existing mandatory invariant 18; consolidated mandate §5.
- Requirement mapping: R08, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations; Alternate route bypass; false coverage.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Agents; Activity; Overview; Setup; Integrations.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 18.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 19

- Canonical wording: **No unauthorized cross-organization trust.**
- Classification/source: existing mandatory invariant 19; consolidated mandate §5.
- Requirement mapping: R01, R06, R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Delegation expansion/revocation; Cross-tenant disclosure.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql; supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; public.action_requests; public.memberships; public.audit_shares; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments; /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: Agents; Verification; Approvals; All existing workspace screens.
- Workflow: discovery → registry → identity verification → reassessment; parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open); current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 19.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 20

- Canonical wording: **No unauthorized intelligence sharing.**
- Classification/source: existing mandatory invariant 20; consolidated mandate §5.
- Requirement mapping: R11, R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure; Prompt/task input expands authority.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts; lib/workforce; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; public.security_specialists; public.specialist_analyses; public.workflow_steps; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service; /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: All existing workspace screens; Automations; Approvals.
- Workflow: current membership/role → tenant RLS → minimized export → access audit; untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 20.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 21

- Canonical wording: **No unsupported provider reputation claims.**
- Classification/source: existing mandatory invariant 21; consolidated mandate §5.
- Requirement mapping: R08, R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations; Fabricated/tampered evidence.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql; lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; public.evidence; public.audit_reports; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security; /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token.
- UI: Agents; Activity; Overview; Evidence.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation; operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 21.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 22

- Canonical wording: **No unrestricted platform administrator access to tenant evidence.**
- Classification/source: existing mandatory invariant 22; consolidated mandate §5.
- Requirement mapping: R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure.
- Control/source files: supabase/migrations; app/api/v1/workspaces; lib/audit/package.ts.
- Schema/migrations: public.memberships; public.audit_shares; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/audit;/api/v1/workspaces/:slug/evidence;/api/v1/audit-shares/:token;/api/v1/workspaces/:slug/service.
- UI: All existing workspace screens.
- Workflow: current membership/role → tenant RLS → minimized export → access audit.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [audit-package](../../tests/audit-package.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 22.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 23

- Canonical wording: **No subscription-driven security bypass.**
- Classification/source: existing mandatory invariant 23; consolidated mandate §5.
- Requirement mapping: R05, R10, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Revoked authority reused; Credential target mismatch/leak.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts; lib/engine/decide.ts; lib/workflows/security-operations.ts; lib/server/gateway.ts; supabase/migrations.
- Schema/migrations: app.execution_attempts; public.action_requests; public.agents; public.agent_credentials; public.incidents; public.api_keys; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume; /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Approvals; Activity; Incidents; Agents; Keys; Integrations.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt; suspend/revoke → deny new admissions → reconcile already in-flight work; scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 23.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Invariant 25 — Acknowledged downstream fencing

- Canonical wording: **Requesting containment is distinct from proving containment.** This invariant applies to every supported consequential integration.
- Source: owner's December 14, 2026 [approved Option 1 decision](../rc1/RC02_CLAIM_ADMISSION_DECISION.md); R05/R10/R16–R18 and unchanged T26/T32 acceptance predicates. This is an explicit security clarification, not a recovered historical requirement.
- Suspension prevents new claims immediately. Contract 3 claims reserve an attempt and require a fresh, one-use final admission. A downstream atomic transaction checks its binding epoch and sticky hold while consuming that admission.
- A trusted containment worker advances a durable authorization epoch, suspends local admission and revokes local credentials, then requests a scoped authenticated downstream hold. Pending/lost/invalid acknowledgment remains pending; mandatory verification fails closed. The incident becomes contained only after a signed readback proves the intended installed binding is held. This does not prove provider credential revocation.
- Downstream mutation and hold transactions have deterministic, auditable ordering. If mutation committed first, preserve its original receipt and reconcile it without repeating execution. A hold never represents reversal of an already committed operation.
- Replays cannot lower epochs or clear holds. Restoration quarantines archived bindings and burns old admissions; a restored archive's historical counter is not knowledge of the current external counter. Resumption requires a separate reviewed coordinated procedure; this package provides no automatic unhold.
- Authentication, scope, consent, independent current approvals, policy, budget reservations, posture and tenant isolation remain mandatory at final admission. Legacy claims cannot bypass the contract upgrade. Unresolved legacy attempts retain their reservations and force an upgrade hold until reconciliation.
- Implementation: `lib/integrations/fencing-protocol.ts`, `fencing-dispatch.ts`, `lib/workflows/security-operations.ts`, final `/admit` route, additive coordinated-fencing migration, I-WAY control/store/atomic mutation boundary, and `examples/reference-ledger.ts`.
- Local evidence: shared protocol, SQL, I-WAY independent-store and actual HTTP cross-application regression reporters in the RC1 evidence package. Passing component tests do not accept T32. T32 remains an RC1 release blocker pending complete coordinated proof and acceptance; hosted, live enforcement and production remain NO-GO.

## Invariant 24

- Canonical wording: **No unapproved production deployment.**
- Classification/source: existing mandatory invariant 24; consolidated mandate §5.
- Requirement mapping: R15. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Unsupported live success/market validation.
- Control/source files: tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md.
- Schema/migrations: public.action_requests; app.execution_attempts; public.evidence (isolated synthetic databases); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome (controlled synthetic validation).
- UI: Sample/read-only screens; actual I-WAY synthetic UI.
- Workflow: synthetic → shadow comparison → controlled sandbox → owner/human release decision.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [performance.e2e](../../tests/performance.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Existing control-matrix row: [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix), invariant 24.
- Local status/gaps: controlled supporting evidence only; application/customer route coverage, privileged-service assumptions and applicable provider/hosted verification remain scoped in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). This invariant is not weakened by an implementation gap.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## RC1 temporal and observation-freshness application

The approved original R08/R13 and adopted R20/R23 controls require source-reported lifecycle to remain separate from governed authority. Authenticated external events have a durable source identity, occurrence time (possibly unknown), platform knowledge time and deterministic acceptance order. Late or replayed events cannot reopen a terminal current projection, duplicate projection or authorize protected work. Historical cutoffs reconstruct their recorded observations and explicitly disclose missing clocks/coverage.

Mandatory freshness derives only from authenticated telemetry for the current tenant, connection and stable agent. Unrelated decisions, generic activity, rejected input, older events and replay cannot refresh it. Expiry/recovery changes observation state independently of business runs and human approvals. Production claim and final admission re-evaluate freshness under existing authorization locks; dashboard freshness never grants authority. Missing required evidence fails closed. Future tolerated observations remain unusable until eligible and have durable activation/expiry jobs in the existing Workflow OS; expired worker leases roll back projection/history changes.

Implementation: `20261215031506_rc1_external_lifecycle_projection.sql`, `20261215031551_rc1_independent_observation_freshness.sql`, typed lifecycle ingress, existing Workflow OS registry and actual Agents/Activity readers. Verification: `tests/external-lifecycle.e2e.test.ts` and `tests/observation-freshness.e2e.test.ts`; exact-pair receipts and remaining external gates belong to the [single authoritative register](../B01-B20_IMPLEMENTATION_REGISTER.md). Controlled observation-clock fault injection is private to isolated test databases; no public clock setter is delivered. Earlier failed receipts remain immutable.
