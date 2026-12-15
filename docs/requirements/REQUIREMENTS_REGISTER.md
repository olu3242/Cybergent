# Requirements register

Date: 2026-12-14. This is a requirements/source reconciliation, not a second implementation-status register. [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns actual local, CI, hosted and UAT dispositions and ending commit evidence. [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv) remains the single detailed requirement-to-code traceability table. Production remains NO-GO until functional release gates, independent external review, UAT and explicit owner approval are satisfied. Historical count discrepancies do not stop independently executable engineering.

Owner documentation decision, 2026-12-14: **24 active requirement IDs** — original R01–R19 plus adopted R20, R21, R23, R24 and R25. R22 is an inactive consolidation cross-reference; its W02 criteria are normative under R01/R16 with R05/R06 links. See [session approval and governance](../rc1/RC03_OWNER_DECISIONS.md). This documentation approval does not close original T/BV/GS acceptance, hosted validation or UAT.

## Source authority and counts

There are **19 original authoritative baseline requirement IDs (R01–R19)** and **24 active IDs after the owner-approved RC1 governance decision**. R01–R18 come from [the product specification](../../kit/Product_Specification.md); R19 comes from [the PRD](../PRD.md). Their wording and IDs remain unchanged. **37 original test/scenario IDs (T01–T37)** remain in [the original test matrix](../../kit/Test_Matrix.csv). This is not a unit-test count.

The separately reported historical total of 26 and complete CYB-REQ mapping remain historically unverified. The owner explicitly adopted R20/R21/R23/R24/R25 and consolidated R22 on 2026-12-14. These are current approved documentation additions, not recovered historical wording. R22 remains a stable inactive cross-reference, and no existing ID is renumbered.

Semantic coverage and actual implementation are independent. R01/R02/R06/R08 are implemented and controlled local verification is recorded in the canonical register; original T acceptance, hosted validation and UAT remain open. Supporting engineering tests do not close original acceptance cases.

## Cross-cutting execution contract 3

The [owner-approved fencing decision](../rc1/RC02_CLAIM_ADMISSION_DECISION.md) retains the original wording/IDs of R05, R10 and R16–R18. A supported protected operation now requires `/api/v1/requests/:ref/resume` to reserve an attempt, followed by `/api/v1/requests/:ref/admit` for one fresh final admission under the current monotonic binding epoch. The connector atomically consumes that admission with its business effect/receipt and checks its local epoch/hold. A hold that wins the connector transaction fences the prior admission; an effect that already won is separately in flight and must reconcile.

Containment requires an authenticated connector fence acknowledgment/readback. Local platform suspension alone does not establish connector or provider containment. Authorized manual suspension uses the same durable fencing workflow and keeps acknowledgment pending on failure; provider revocation remains a separate fact. See [the additive protocol migration](../../supabase/migrations/20261215013319_rc1_coordinated_execution_fencing.sql), [admission route](../../app/api/v1/requests/[ref]/admit/route.ts), [protocol/ACK validation](../../lib/integrations/fencing-protocol.ts) and the [single detailed API table](../REQUIREMENTS_TRACEABILITY.csv). **T32 remains UNACCEPTED per owner**; contract documentation or local proof does not accept its original clauses, hosted behavior, human UAT or release.

## R01

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Stable agent ID with lifecycle, owner, immutable version references, authenticated deployment bindings, and suspension. Wrong identity or environment is denied.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W01 W02 W04.
- Normative acceptance addition: Owner-approved W02 identity criteria (R22 consolidated): tenant owner/security-admin administration of trusted issuers; exact issuer/audience and restricted algorithms; signature/key/time validation; applicable proof of possession/DPoP; bounded DNS-pinned HTTPS JWKS retrieval with unsafe destinations, unexpected ports, redirects, compression and oversized responses refused; atomic issuer-scoped identity/proof replay refusal; tenant/source isolation; signed constrained delegation only. Cryptographic identity alone grants no execution authority (R05/R06).
- Requirement mapping: R01. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass.
- Control/source files: lib/engine/identity.ts; lib/identity/handshake.ts; app/api/v1/handshake/route.ts.
- Schema/migrations: public.agents; public.agent_credentials; public.external_identity_bindings; public.governed_deployments; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/handshake;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.add;/api/v1/workspaces/:slug/assignments.
- UI: Agents; Verification.
- Workflow: discovery → registry → identity verification → reassessment.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [handshake](../../tests/handshake.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [passport-discovery](../../tests/passport-discovery.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open.
- Remaining gaps: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R02

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Versioned assignments with scope, deadlines, cost and volume limits, and recorded applicant authority. A changed assignment invalidates authority derived from its prior revision.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04.
- Requirement mapping: R02. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Changed assignment; stale approvals.
- Control/source files: lib/engine/binding.ts; lib/gateway/assemble.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql.
- Schema/migrations: public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/assignments;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Approvals; Policies.
- Workflow: assignment revision → applicant authorization → run → immutable proposal/revision binding → material-change invalidation → fresh approval/claim (controlled local verification recorded in canonical register; original case acceptance remains open).
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [engine](../../tests/engine.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [layered-authorization.e2e](../../tests/layered-authorization.e2e.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open.
- Remaining gaps: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R03

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Purpose-bound consent where required. Decline, expiry, and withdrawal block affected future actions and leave a decision trail.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04.
- Requirement mapping: R03. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Consent mismatch/withdrawal.
- Control/source files: app/api/v1/workspaces/[slug]/consent/route.ts; supabase/migrations.
- Schema/migrations: public.consent_applicability_policies; public.consent_subjects; public.scoped_consent_records; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/consent;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Policies; Approval detail.
- Workflow: applicability → subject/representative proof → purpose/recipient consent → fresh scoped execution.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [scoped-consent.e2e](../../tests/scoped-consent.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Controlled applicability and scoped-consent checks exist; legal applicability and actual subject/representative proof remain human-owned.
- Remaining gaps: Explicit owner-reviewed applicability; legal determination/subject proof remains human-owned. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R04

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Role- and proposal-bound approval with sequential or parallel reviews, rejection, timeout, delegation, and separation of duties. Partial approval never satisfies a full requirement.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04.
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
- Local implementation/verification: Controlled direct/delegated/named/sequential/quorum/MFA controls have local evidence; actual hosted human authentication and UAT remain unverified.
- Remaining gaps: Controlled human JWT/MFA fixtures; hosted TOTP/UAT unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R05

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Execution-time enforcement at integrated tools. Expired, mismatched, or unavailable authority fails closed for consequential operations.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04.
- Requirement mapping: R05. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution.
- Control/source files: lib/integrations; app/api/v1/requests/[ref]/resume/route.ts.
- Schema/migrations: app.execution_attempts; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/decisions;/api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome.
- UI: Approvals; Activity.
- Workflow: decision → fresh one-use claim → authoritative business mutation → receipt.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Actual local I-WAY and independent-ledger mutations/refusals are captured; customer route coverage is not inferred.
- Remaining gaps: Actual local protected mutation and fail-closed cases; hosted unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R06

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Delegation creates a child assignment, inherits applicable restrictions, and respects aggregate budget, depth, and revocation.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W02 W04.
- Requirement mapping: R06. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Delegation expansion/revocation.
- Control/source files: lib/identity/handshake.ts; lib/engine/decide.ts; app/api/v1/workspaces/[slug]/assignments/route.ts; supabase/migrations/20261214225620_governed_assignments.sql.
- Schema/migrations: public.governed_deployments; public.governance_assignments; public.assignment_revisions; public.assignment_authorizations; public.assignment_runs; public.assignment_budget_ledger; public.delegations; public.external_identity_bindings; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/assignments;/api/v1/workspaces/:slug/admin/delegation.create;/api/v1/workspaces/:slug/admin/delegation.revoke;/api/v1/handshake;/api/v1/requests/:ref/resume.
- UI: Agents; Approvals.
- Workflow: parent assignment → inherited child scope/depth/aggregate budget → current authorization/run → parent revocation propagation (controlled local verification recorded in canonical register; original case acceptance remains open).
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [engine](../../tests/engine.test.ts), [transaction-aggregation.e2e](../../tests/transaction-aggregation.e2e.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open.
- Remaining gaps: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R07

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Retry and concurrency controls. An ambiguous downstream result enters reconciliation. An operation is retried only after the connector can establish that another attempt is safe.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04 W09.
- Requirement mapping: R07. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Duplicate/ambiguous execution.
- Control/source files: lib/gateway/resume-client.ts; lib/integrations; ../iway-integration/server/operations-cybergents.mjs; app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts; app/api/v1/reconciliation/no-effect/route.ts; supabase/migrations/20261214232218_independent_finality_attestations.sql.
- Schema/migrations: app.execution_attempts; I-WAY SQLite cybergents_grants; I-WAY SQLite cybergents_receipts; I-WAY SQLite cybergents_outcomes; public.independent_outcome_verifiers; public.independent_no_effect_attestations; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;/api/v1/requests/:ref/outcome; /api/v1/workspaces/:slug/outcome-verifiers; /api/v1/reconciliation/no-effect.
- UI: Activity; Approvals.
- Workflow: unknown outcome → durable reconciliation → authenticated independent attempt-bound terminal no-effect proof when releasing a reservation → no blind re-execution.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [workflow.e2e](../../tests/workflow.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts), [governed-assignments.e2e](../../tests/governed-assignments.e2e.test.ts), [governance-ingress](../../tests/governance-ingress.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Controlled replay/concurrency and lost-outcome reconciliation evidence exists; provider-specific and hosted recovery remain unverified.
- Remaining gaps: Controlled local verification includes independently reviewed, authenticated, request/attempt/binding-bound terminal no-effect attestations; missing receipt or expired grant alone cannot release a reservation. Live provider finality contracts, original T acceptance, hosted validation and UAT remain open. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R08

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Live activity and alerts display business state, freshness, coverage, and time. Delayed events preserve both historical views.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W01 W03 W09.
- Requirement mapping: R08. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/conflicting observations.
- Control/source files: app/api/v1/discovery/events/route.ts; app/api/v1/workspaces/[slug]/activity/route.ts; lib/data; supabase/migrations/20261214230130_temporal_activity_views.sql.
- Schema/migrations: public.discovery_events; public.events; public.security_assessments; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/discovery/events;/api/v1/workspaces/:slug/activity;/api/v1/workspaces/:slug/security.
- UI: Agents; Activity; Overview.
- Workflow: authenticated source observation → distinct occurrence/knowledge time → bounded as-of timeline → explicit legacy unknown-time limitation.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [temporal-activity.e2e](../../tests/temporal-activity.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open. Legacy observations with unknown knowledge time remain explicitly limited.
- Remaining gaps: Implemented and controlled local verification recorded in the canonical register; original T acceptance, hosted validation and UAT remain open. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R09

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Attributable audit trail and independent verification where required. Conflicting records remain visible and trigger reconciliation.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04 W06.
- Requirement mapping: R09. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Fabricated/tampered evidence.
- Control/source files: lib/audit; lib/identity/passport.ts; scripts/verify-audit.mjs.
- Schema/migrations: public.evidence; public.audit_reports; public.evidence_access_log; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/evidence;/api/v1/workspaces/:slug/audit;/api/v1/audit-shares/:token.
- UI: Evidence.
- Workflow: operational evidence → signed manifest → authorized reconstruction/export → independent integrity check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [audit-package](../../tests/audit-package.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: A signed actual local integrated package exists; independent privileged pre-export anchoring is not configured.
- Remaining gaps: Signed actual local workflow package; external pre-export anchoring not configured. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R10

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Suspension or revocation blocks fresh governed work. Track actions in flight and communicate connector acknowledgment precisely.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W03 W04 W05.
- Requirement mapping: R10. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Revoked authority reused.
- Control/source files: lib/engine/decide.ts; lib/workflows/security-operations.ts.
- Schema/migrations: public.agents; public.agent_credentials; public.incidents; app.execution_attempts; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/admin/agent.save;/api/v1/workspaces/:slug/admin/credential.revoke;/api/v1/workspaces/:slug/security;/api/v1/requests/:ref/resume.
- UI: Incidents; Agents; Activity.
- Workflow: suspend/revoke → deny new admissions → reconcile already in-flight work.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Actual local suspension and revoked-credential refusal are exercised; provider stop acknowledgment remains separate.
- Remaining gaps: Actual local suspension/revocation; provider acknowledgment separate and unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R11

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Workspace, role, and data scope across API, UI, exports, and assistant. Sensitive fields are minimized, expiry is applied, and reviewer access is auditable.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W01 W02 W06 W08.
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
- Local implementation/verification: Controlled PostgreSQL tenant/role/export checks exist; hosted Auth, external recipient UAT and full data-retention acceptance remain separate.
- Remaining gaps: Actual SQL tenancy checks; hosted Auth/UAT unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R12

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Integration capability inventory with conformance tests. Required enforcement must cover every enabled route to the action.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04 W08.
- Requirement mapping: R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Alternate route bypass; false coverage.
- Control/source files: lib/integrations/installation.ts; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.connections; I-WAY SQLite cybergents_bindings; I-WAY SQLite cybergents_tenants; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/connections/:id/check;/api/v1/workspaces/:slug/installation;/api/v1/workspaces/:slug/admin/connection.save.
- UI: Setup; Integrations.
- Workflow: operation inventory → alternate-route conformance → controlled enforcement review.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [integration-adapter](../../tests/integration-adapter.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Two local reference applications and I-WAY alternate paths are exercised; every customer/provider route still requires explicit conformance.
- Remaining gaps: Two local reference applications; all customer/provider route conformance pending. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R13

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Durable collection, idempotent event receipt, recoverable projections, and visible connector failures.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W01 W05 W09.
- Requirement mapping: R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Replay/queue loss/starvation.
- Control/source files: lib/workflows/runtime.ts; app/api/internal/reliability/route.ts; supabase/migrations.
- Schema/migrations: public.workflow_runs; public.workflow_steps; public.discovery_events; public.notifications; normalized additive migrations in `supabase/migrations/`.
- API: /api/internal/reliability;/api/v1/discovery/events;durable Workflow OS RPCs (no public workflow mutation HTTP endpoint).
- UI: Automations; Notifications.
- Workflow: durable receipt → leased workflow → bounded retry/dead letter → recovery.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workflow-fairness.e2e](../../tests/workflow-fairness.e2e.test.ts), [reliability](../../tests/reliability.test.ts), [escalation.e2e](../../tests/escalation.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Existing workflow lease/retry/recovery/fairness and bounded queues have local checks; external inbox delivery is not asserted.
- Remaining gaps: Durable leases/retries/fencing; external notification inbox delivery unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R14

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Ask Cybergents can summarize evidence and abstain where it has insufficient accessible records. It cannot authorize an action.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W07.
- Requirement mapping: R14. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: AI authority expansion.
- Control/source files: lib/workforce; lib/workflows/security-operations.ts.
- Schema/migrations: public.security_specialists; public.specialist_analyses; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/specialists (six governed specialists; no delivered Ask Cybergents endpoint).
- UI: Automations.
- Workflow: bounded accessible evidence → read-only explanation/recommendation → abstention/fallback.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Optional Ask Cybergents product is not claimed delivered. Six governed read-only specialists and deterministic fallback have separate local coverage.
- Remaining gaps: Optional Ask Cybergents product not claimed delivered; six read-only scoped specialists/fallback implemented. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R15

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Validate the workflow through synthetic fixtures, a shadow comparison, and a controlled sandbox run before approving any live scope.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W10.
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
- Local implementation/verification: Controlled local engineering evidence exists; original formal shadow/sandbox business sign-off and customer release acceptance remain incomplete.
- Remaining gaps: Hosted shadow/sandbox business acceptance, human UAT and actual customer WTP remain unverified. All 12 BV and GS-19–30 wordings are now recovered; GS-01–18 remain historically unverified, not an engineering stop. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R16

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Bind connector credentials to the correct resource, identity, environment and permitted operation. Rotation or credential compromise can be scoped and tracked without recording secrets.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W02 W04 W08.
- Normative acceptance addition: Owner-approved W02 credential criteria (R22 consolidated): immutable tenant/connection/issuer scope, explicit broad-compatibility labeling, key/credential rotation and revocation, no stale key-cache trust, replay-resistant possession proofs, fresh current issuer/credential state at acceptance and derived-authority invalidation on material trust changes. Preserve every issuer/JWKS/PoP/replay control in R01 and every current-authorization/delegation restriction in R05/R06; never accept unsigned or expanding delegated authority.
- Requirement mapping: R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Credential target mismatch/leak.
- Control/source files: lib/server/gateway.ts; lib/integrations; supabase/migrations.
- Schema/migrations: public.api_keys; public.agent_credentials; public.connections; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/admin/key.issue;/api/v1/workspaces/:slug/admin/key.rotate;/api/v1/workspaces/:slug/admin/key.revoke;/api/v1/connections/:id/check;/api/v1/handshake.
- UI: Keys; Integrations.
- Workflow: scoped key issuance → immutable binding → rotation/revocation → fresh target check.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Immutable connection-bound credentials, rotation and target refusal are locally exercised; external provider credential lifecycle remains separately unverified.
- Remaining gaps: Scoped key/rotation controls; external provider credential revocation unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R17

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Containment independently fences outstanding grants. Distinguish the local stop, connector acknowledgment, provider credential status, and downstream effects.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W05 W09.
- Requirement mapping: R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Containment bypass/false provider stop.
- Control/source files: lib/workflows/security-operations.ts; supabase/migrations.
- Schema/migrations: public.incidents; public.agents; public.agent_credentials; public.workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/security;/api/v1/workspaces/:slug/findings;/api/v1/workspaces/:slug/admin/agent.save;/api/v1/requests/:ref/resume.
- UI: Incidents; Automations.
- Workflow: detect → authorize Category B containment → suspend/revoke → verify local block → notify.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Actual local admission state changes, credential revocation and notifications/outbox are exercised; external provider revocation remains unknown.
- Remaining gaps: Actual local enforcement changed; provider revocation remains separately unknown. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R18

- Classification/source: historical authoritative baseline; kit/Product_Specification.md.
- Requirement (preserved): Resume only after trusted recovery checks, current authorization state and human review. Restoring older records cannot clear containment or reactivate old grants.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04 W05 W09.
- Requirement mapping: R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Unsafe resume/rollback resurrection.
- Control/source files: scripts/verify-backup-recovery.mjs; lib/gateway/resume-client.ts.
- Schema/migrations: app.execution_attempts; public.api_keys; public.connections; public.agents; public.incidents (isolated fenced restore); normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/requests/:ref/resume;isolated operator-run scripts/verify-backup-recovery.mjs (no public restore endpoint).
- UI: Incidents; Approvals; Automations.
- Workflow: isolated restore → integrity/tenant checks → fence old authority → reviewed reauthorization.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workflow.e2e](../../tests/workflow.e2e.test.ts), [reliability](../../tests/reliability.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: An actual isolated restore is fenced before review; production/geographic recovery and human restart UAT remain unverified.
- Remaining gaps: Actual isolated restore fenced before review; production/geographic recovery and human restart UAT pending. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R19

- Classification/source: historical authoritative baseline; docs/PRD.md.
- Requirement (preserved): Untrusted task inputs and tool outputs cannot extend authority. Scope derives only from the registered assignment and policy.
- Semantic coverage: this original requirement remains the authority; capability overlaps and wording gaps are analyzed in [reconciliation](REQUIREMENTS_RECONCILIATION.md#thirty-owner-supplied-capability-areas).
- Approved implementation scope: W04 W07.
- Requirement mapping: R19. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Prompt/task input expands authority.
- Control/source files: lib/workforce; lib/engine; ../iway-integration/domain/operations.mjs.
- Schema/migrations: public.security_specialists; public.specialist_analyses; public.workflow_steps; public.action_requests; normalized additive migrations in `supabase/migrations/`.
- API: /api/v1/workspaces/:slug/specialists;/api/v1/decisions;/api/v1/requests/:ref/resume.
- UI: Automations; Approvals.
- Workflow: untrusted task/evidence → fixed tool allowlist/scope → deterministic refusal/auditing.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts), [metadata-security](../../tests/metadata-security.test.ts), [iway-enforcement.e2e](../../tests/iway-enforcement.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: Controlled prompt/tool/authority-expansion evaluations and fallback exist; live AI evaluation is not asserted.
- Remaining gaps: Controlled injection evaluations; live AI unverified. Latest disposition resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); this prose does not supersede it.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## Owner-adopted current extensions

The following current extensions are owner-adopted for already approved W01–W10 scope. R22 is retained below only as an inactive consolidation cross-reference. Fresh MFA, bounded emergency review and autonomous containment remain acceptance detail under existing requirements; no extra feature scope or historical count is manufactured.

## R20

- Classification/source: **OWNER-ADOPTED ACTIVE REQUIREMENT, 2026-12-14**; already approved W scope. [Approval provenance](../rc1/RC03_OWNER_DECISIONS.md).
- Owner-adopted requirement: Continuously ingest authenticated, deduplicated, source-attributed agent observations; identify unmanaged/shadow and dormant privileged agents, permission/tool exposure and credential hygiene; show confidence, freshness and coverage limitations. Discovery never grants identity assurance or authority.
- Genuine wording gap: R01 defines registry identity/lifecycle; R08 covers activity and R12 connector capabilities. None explicitly requires authenticated agent discovery, shadow-AI detection or reconciled agent inventory.
- Existing semantic overlap (not renumbered): R01, R08, R12.
- Requirement mapping: R01, R08, R12. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/conflicting observations; Alternate route bypass; false coverage.
- Control/source files: lib/integrations/installation.ts; discovery route; source ordering/freshness migrations.
- Schema/migrations: discovery_events; agents.observed_*; security_findings; normalized additive migrations in `supabase/migrations/`.
- API: POST /api/v1/discovery/events; workspace findings/security APIs.
- UI: Agent registry and agent profile.
- Workflow: W01/W05/W09 operational lifecycle using existing engines.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts), [security-operations.e2e](../../tests/security-operations.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: approved W-scope implementation exists to the extent recorded in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); owner adoption is documentation governance, not original case acceptance or historical recovery.
- Remaining gaps: Actual local source telemetry exists; comprehensive customer-source discovery, hosted coverage and operator UAT remain unverified.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R21

- Classification/source: **OWNER-ADOPTED ACTIVE REQUIREMENT, 2026-12-14**; already approved W scope. [Approval provenance](../rc1/RC03_OWNER_DECISIONS.md).
- Owner-adopted requirement: Maintain agent passport history with independently verifiable asymmetric signatures, public verification keys, expiration and rotation. Attribute identity, ownership, represented principal, delegated scope and limitations to reviewed evidence. Preserve OV-0–OV-3; OV-3 is unavailable until an approved independent process exists.
- Genuine wording gap: R01 ownership and R09 evidence do not require a portable signed passport, independently reviewed organizational claims or assurance classifications. Passport and organizational evidence form one claims-verification workflow, not two invented count fillers.
- Existing semantic overlap (not renumbered): R01, R09, R11.
- Requirement mapping: R01, R09, R11. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Fabricated/tampered evidence; Cross-tenant disclosure.
- Control/source files: lib/identity/passport.ts; organizations/passport APIs; W01 review and assurance controls.
- Schema/migrations: organizations; organization_evidence; passport history/export records; normalized additive migrations in `supabase/migrations/`.
- API: Workspace organizations/passports APIs; public verification keys.
- UI: Agent passports; organizational evidence/review screens.
- Workflow: W01/W06 operational lifecycle using existing engines.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [passport-discovery](../../tests/passport-discovery.test.ts), [handshake](../../tests/handshake.test.ts), [audit-package](../../tests/audit-package.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: approved W-scope implementation exists to the extent recorded in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); owner adoption is documentation governance, not original case acceptance or historical recovery.
- Remaining gaps: Controlled signatures/review exist; real domain/representative assurance and independent OV-3 review are not asserted.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R22

- Classification/source: **CONSOLIDATED / INACTIVE IDENTIFIER, owner-approved 2026-12-14**. Not one of the 24 active requirements. Its complete W02 criteria now belong to [R01](#r01) and [R16](#r16), with [R05](#r05)/[R06](#r06) cross-references. [Approval provenance](../rc1/RC03_OWNER_DECISIONS.md).
- Retained consolidated contract: Administer tenant-isolated trusted external issuers and verify signed identity through bounded, pinned key retrieval, issuer/audience/algorithm/expiry restrictions and applicable proof of possession. Atomically reject replay, preserve revocation/rotation, and accept delegated authority only from constrained signed claims.
- Genuine wording gap: R01 authenticated deployments and R16 credential binding do not explicitly define external issuer administration, open key discovery, DPoP or signed external trust establishment.
- Existing semantic overlap (not renumbered): R01, R05, R06, R16.
- Requirement mapping: R01, R05, R06, R16. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Identity impersonation; lifecycle bypass; Stale/forged execution; Delegation expansion/revocation; Credential target mismatch/leak.
- Control/source files: lib/identity/handshake.ts; handshake and issuer routes; immutable key bindings.
- Schema/migrations: trusted_identity_issuers; external_handshakes; external_identity_bindings; handshake_proof_replays; normalized additive migrations in `supabase/migrations/`.
- API: POST /api/v1/handshake; workspace issuer administration.
- UI: Existing external verification/issuer history screen.
- Workflow: W02 operational lifecycle using existing engines.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [handshake](../../tests/handshake.test.ts), [handshake-fetch](../../tests/handshake-fetch.test.ts), [handshake-db.e2e](../../tests/handshake-db.e2e.test.ts), [handshake-route.e2e](../../tests/handshake-route.e2e.test.ts), [postgres-concurrency](../../tests/postgres-concurrency.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: approved W-scope implementation exists to the extent recorded in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); the stable R22 anchor is retained for historical cross-reference only; all controls and tests remain mandatory under R01/R16.
- Remaining gaps: Actual cryptography and database replay have controlled local evidence; commercial issuers, hosted trust and real organizational claims remain separate.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R23

- Classification/source: **OWNER-ADOPTED ACTIVE REQUIREMENT, 2026-12-14**; already approved W scope. [Approval provenance](../rc1/RC03_OWNER_DECISIONS.md).
- Owner-adopted requirement: Maintain separate identity assurance, authorization, cybersecurity posture and evidence confidence. Version assessments using current authenticated source, credential, delegation, permission, behavior, incident, provider and dependency evidence; expire/invalidate assessments and enforce policy restrictions on material changes. Missing evidence is not verified safety.
- Genuine wording gap: R05 checks execution authority and R08 displays activity; neither explicitly requires cybersecurity posture, threat intelligence, source-attributed provider risk or SBOM/advisory assessment.
- Existing semantic overlap (not renumbered): R05, R08, R10, R13, R17.
- Requirement mapping: R05, R08, R10, R13, R17. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Stale/forged execution; Stale/conflicting observations; Revoked authority reused; Replay/queue loss/starvation; Containment bypass/false provider stop.
- Control/source files: Existing wf_security_assess; lib/security/supply-chain.ts; deterministic decide/claim freshness controls.
- Schema/migrations: security_assessments; security_findings; dependency inventories; vulnerability/provider evidence; workflow jobs; normalized additive migrations in `supabase/migrations/`.
- API: Workspace security, supply-chain and findings APIs; protected resume.
- UI: Agent posture/history, source intelligence and incident views.
- Workflow: W03/W05/W09 operational lifecycle using existing engines.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [security-operations.e2e](../../tests/security-operations.e2e.test.ts), [supply-chain](../../tests/supply-chain.test.ts), [supply-chain.e2e](../../tests/supply-chain.e2e.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: approved W-scope implementation exists to the extent recorded in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); owner adoption is documentation governance, not original case acceptance or historical recovery.
- Remaining gaps: Controlled manual advisory evidence and actual local restrictions exist; automatic external intelligence feed and independent reputation are not claimed.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R24

- Classification/source: **OWNER-ADOPTED ACTIVE REQUIREMENT, 2026-12-14**; already approved W scope. [Approval provenance](../rc1/RC03_OWNER_DECISIONS.md).
- Owner-adopted requirement: Operate SENTINEL, VERITAS, GUARDIAN, TRACE, AUDITOR and ORACLE as persistent tenant-isolated identities with fixed responsibilities, approved tools, structured evidence-linked outputs, execution limits, oversight and durable recovery. AI cannot verify identity, grant authority, approve itself, revoke credentials, enforce policy or perform protected execution.
- Genuine wording gap: R14 is an optional read-only user assistant and R19 prevents input-based authority expansion. Neither specifies the six persistent governed security specialists, their lifecycle or durable operation.
- Existing semantic overlap (not renumbered): R14, R19, R11, R13.
- Requirement mapping: R14, R19, R11, R13. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: AI authority expansion; Prompt/task input expands authority; Cross-tenant disclosure; Replay/queue loss/starvation.
- Control/source files: lib/workforce; specialist workflow and fixed tool/authority boundary.
- Schema/migrations: specialist identities, runs and evidence; existing workflow_steps; normalized additive migrations in `supabase/migrations/`.
- API: Workspace specialists API.
- UI: Existing automations workforce panel.
- Workflow: W07 operational lifecycle using existing engines.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [workforce](../../tests/workforce.test.ts), [workforce.e2e](../../tests/workforce.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: approved W-scope implementation exists to the extent recorded in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); owner adoption is documentation governance, not original case acceptance or historical recovery.
- Remaining gaps: Deterministic fallback and controlled security evaluations exist; live AI evaluation, provider credentials and human specialist UAT remain unverified.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.

## R25

- Classification/source: **OWNER-ADOPTED ACTIVE REQUIREMENT, 2026-12-14**; already approved W scope. [Approval provenance](../rc1/RC03_OWNER_DECISIONS.md).
- Owner-adopted requirement: Support guided customer installation and service transitions with server-side plans, trial/usage/entitlement controls, scoped credentials, explicitly authorized billing and tenant-limited managed-provider access. Expiration/cancellation never silently disables mandatory protection; rollback/offboarding preserves evidence and fails protected operations safely.
- Genuine wording gap: R11/R12/R16 cover access and connector controls, but not customer service plans, billing authorization, trials, metering, renewal/cancellation, managed service entitlements or protection-preserving subscription transitions.
- Existing semantic overlap (not renumbered): R11, R12, R16, R18.
- Requirement mapping: R11, R12, R16, R18. Detailed mappings: [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).
- Threat: Cross-tenant disclosure; Alternate route bypass; false coverage; Credential target mismatch/leak; Unsafe resume/rollback resurrection.
- Control/source files: lib/commercial/billing.ts; installation/service APIs; database entitlements and safe suspension.
- Schema/migrations: tenant_subscriptions; service_plans; service_usage; billing_events; customer_support_cases; connection-bound api_keys; normalized additive migrations in `supabase/migrations/`.
- API: Workspace installation/service; signed inbound billing events; key administration.
- UI: Existing setup, integrations and keys screens.
- Workflow: W08/W09 operational lifecycle using existing engines.
- Integration: Controlled local I-WAY and/or independent ledger as applicable; commercial providers and customer systems are not implied.
- Supporting tests: [commercial.e2e](../../tests/commercial.e2e.test.ts), [installation-billing](../../tests/installation-billing.test.ts), [connection-scope.e2e](../../tests/connection-scope.e2e.test.ts).
- Actual evidence: [controlled local evidence index](../W01-W10_RELEASE_EVIDENCE.md#actual-local-business-evidence); original case IDs remain NOT RUN until case-level receipts are recorded in `kit/Evidence_Log.csv`.
- Local implementation/verification: approved W-scope implementation exists to the extent recorded in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md); owner adoption is documentation governance, not original case acceptance or historical recovery.
- Remaining gaps: Local installation/service controls exist; paid provider processing, acceptable SMB effort, real customer WTP and staffed support delivery remain externally unverified.
- CI / hosted / UAT: CI: scenario-specific ending-revision verification is not asserted here; consult [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md). Hosted: NOT VERIFIED for the ending revision. UAT: NOT SIGNED OFF. Component/CI success never automatically closes the original scenario.
