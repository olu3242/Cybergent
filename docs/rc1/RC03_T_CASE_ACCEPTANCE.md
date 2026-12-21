> Final assurance handoff: corrected candidate `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` fixes clean Windows SQL checkout line endings; no SQL/control code or original criteria changed. Original e30 receipts below remain at their actual source and are never relabeled. New clean29-case checks,42 migrations/42 database checks on both backends and corrected-source CI are recorded in the [final assurance report](final-handoff/RC1_FINAL_LOCAL_ASSURANCE.md) and [manifest](RC04_RELEASE_MANIFEST.json). T32 remains PARTIAL/UNACCEPTED; actual T28/independent/hosted acceptance stays open.

# RC03 original T01–T37 case-level acceptance register

The original wording below comes verbatim from [kit/Test_Matrix.csv](../../kit/Test_Matrix.csv). All 37 IDs, original requirement mappings, stimuli, criteria and evidence obligations are preserved. Current local statuses come only from the actual case receipts referenced in [Evidence_Log.csv](../../kit/Evidence_Log.csv). **LOCAL_PASS means controlled local predicates only; hosted, actual human UAT and external acceptance remain NOT RUN/PENDING.** A partial or unmet predicate is not accepted because its characterization test passed.

Original R01–R19 remain unchanged. The owner adopted R20/R21/R23/R24/R25 and consolidated R22 under R01/R16 ([decision receipt](evidence/OWNER_DECISIONS.json)); that documentation approval does not accept any scenario. Read actual release status only in [the canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md).

## Evidence provenance and interpretation

- Preparation source head: Cybergents `08d0c4f2b54e0f7f7d3c7d977d6f6b6704ed83cd`; tested implementation `8382cdd99580c3654844780b60a0a58433426859`; I-WAY `9ed3a76bc3ee2226bd87c07657a22734f08cba00`. Final RC1 remediation/case receipts must bind the new [RC04 manifest](RC04_RELEASE_MANIFEST.json); old evidence is not promoted to a new revision.
- Exact retained supporting reporter: [real local PostgreSQL assertions](evidence/accepted-baseline-postgresql-8382.json), SHA-256 `c3e5a41a993c93a6a3c5843795df71747afb92ff639a1bcbdc82a57041f04c94`. Each cited JSON pointer identifies one actual passed assertion and its original suite window. Full source and inputs must be inspected at the pinned source pair; a title/status alone does not establish a complete original case.
- Actual SQL/HTTP/SQLite environment where stated; Supabase transport and human Auth/MFA are controlled fixtures. I-WAY local login/business persistence are real synthetic records. [Integrated capture](../evidence/integrated-capture-postgresql.json), [business state](../evidence/local-2026-12-14/iway-business-mutation.json), [receipt/UI provenance](../evidence/local-2026-12-14/iway-governed-browser.json), [backup report](../evidence/backup-recovery-report.json) and [browser limitations](../W10_BROWSER_ACCESSIBILITY_EVIDENCE.md) preserve the relevant scope.
- Planned steps below are an operational execution specification, not a claim that a human performed them. Actor descriptions are roles/fixtures, not fabricated tester identities. Actual original-case tester/observer identity, source pair, timestamps and evidence are PENDING unless a future receipt explicitly supplies them.
- A defect must resolve through [RC01 findings](RC01_FINDINGS_REGISTER.csv); an acceptance gap is not silently declared a new security vulnerability. Current final-admission/fencing proof is scoped to the captured pair; T32 remains owner-unaccepted regardless of a local result. External/provider/human dependencies remain in [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md).

## Case inventory

| Original ID | Evidence class / remaining work | Original acceptance |
|---|---|---|
|[T01](#t01)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T02](#t02)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T03](#t03)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T04](#t04)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T05](#t05)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T06](#t06)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T07](#t07)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T08](#t08)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T09](#t09)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T10](#t10)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T11](#t11)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T12](#t12)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T13](#t13)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T14](#t14)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T15](#t15)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T16](#t16)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T17](#t17)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T18](#t18)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T19](#t19)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T20](#t20)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T21](#t21)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T22](#t22)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T23](#t23)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T24](#t24)|OWNER_APPROVED_SCOPE_DEFERRAL|NOT RUN; hosted/human acceptance NOT RUN|
|[T25](#t25)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T26](#t26)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T27](#t27)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T28](#t28)|BLOCKED_HUMANS|NOT RUN; hosted/human acceptance NOT RUN|
|[T29](#t29)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T30](#t30)|OWNER_APPROVED_SCOPE_DEFERRAL|NOT RUN; hosted/human acceptance NOT RUN|
|[T31](#t31)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T32](#t32)|CONTROLLED LOCAL PARTIAL|PARTIAL; UNACCEPTED per owner; hosted/human acceptance NOT RUN|
|[T33](#t33)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T34](#t34)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T35](#t35)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T36](#t36)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|
|[T37](#t37)|CONTROLLED LOCAL LOCAL_PASS|LOCAL_PASS; hosted/human acceptance NOT RUN|

## Remaining-work disposition audit

This register covers **37 original IDs**, not a unit-test count. At the explicit captured pair Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`, controlled local receipt dispositions are **33 LOCAL_PASS, 1 PARTIAL, 0 UNMET and 3 NOT RUN**. 34 original IDs have retained receipts referenced in Evidence_Log. LOCAL_PASS describes captured local predicates only; no hosted, actual human UAT, independent external acceptance or release approval is inferred.

T24 and T30 have owner-approved RC1 scope deferrals; both remain NOT RUN with original requirements preserved and no N/A or scenario acceptance. T28 requires actual human reproduction/sign-off. See [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md). T32 remains **UNACCEPTED per owner**, even if local fencing proof passes. UNMET/PARTIAL cases keep their captured limitations and local findings; missing local work is not relabeled a credentials blocker. See [canonical status](../B01-B20_IMPLEMENTATION_REGISTER.md) and the [single external blocker register](EXTERNAL_BLOCKERS.md).

## T01

- **Stable ID / original requirement IDs / applicability:** T01; R01;R02; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Register and activate a deployment; submit routine in-scope read
- **Expected result (verbatim):** Stable agent links to authenticated deployment and authorized assignment; only scoped action occurs
- **Required original evidence (verbatim):** Registry, run and decision records
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** workspace owner, registered workload and gateway. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:06.340Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Register and activate a deployment; submit routine in-scope read 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T01 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T01.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets requires the named accountable owner's fresh authorization and isolates assignment data”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/0`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “1 · owner configures the workflow through the console registers an internal agent, its credential and a narrow, expiring delegation”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/1`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [engine.test.ts](../../tests/engine.test.ts) — **passed**: “decide allows an in-scope action from a verified agent”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/5/assertionResults/0`; suite window 2026-12-14T23:43:30.509Z–2026-12-14T23:43:30.580Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T01 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T01.json); Evidence ID `RC1-T01-5456fe46286fb169`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T01_START -->
- **Current exact receipt:** [T01 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T01.json); SHA-256 `5456fe46286fb1699f93759bd0beb378240307a9f55b35da7d932f2724502279`; Evidence ID `RC1-T01-5456fe46286fb169`.
- **Captured ordered steps:** 1) Register actual workload/deployment and authorize exact assignment 2) Read only record_1 under final admission 3) Try record_2 and independently read unchanged business records
- **Captured criterion text:** Stable agent links to authenticated deployment and authorized assignment; only scoped action occurs
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T01_END -->

## T02

- **Stable ID / original requirement IDs / applicability:** T02; R03;R04;R05;R09; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Provide required consent and both role approvals; run exact action
- **Expected result (verbatim):** Action waits until authority is complete and verified downstream outcome matches
- **Required original evidence (verbatim):** Consent, reviews, grant and outcome
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** requester, applicable consenting subject, two independent approvers, gateway and application reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:06.732Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Provide required consent and both role approvals; run exact action 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T02 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T02.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [scoped-consent.e2e.test.ts](../../tests/scoped-consent.e2e.test.ts) — **passed**: “R03 explicit applicability and purpose/recipient/data/subject-bound consent a valid subject decision enables only its exact purpose, recipient and data scope at final admission”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/24/assertionResults/2`; suite window 2026-12-14T23:42:51.309Z–2026-12-14T23:42:53.266Z.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “2-4 · gateway submits, two independent reviewers approve, gateway reports, evidence links it all refuses votes without fresh MFA, keeps the hold after one, and blocks the same person from a second slot”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/5`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — **passed**: “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`; suite window 2026-12-14T23:42:58.121Z–2026-12-14T23:42:59.387Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T02 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T02.json); Evidence ID `RC1-T02-fad0844891c1de71`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T02_START -->
- **Current exact receipt:** [T02 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T02.json); SHA-256 `fad0844891c1de713a2670b550bcd0611b04284624500706b187193d27558a86`; Evidence ID `RC1-T02-fad0844891c1de71`.
- **Captured ordered steps:** 1) Observe missing-consent denial 2) Grant exact subject/recipient/purpose consent 3) Observe zero effects after one review 4) Approve independent security role and atomically export once 5) Compare durable SQLite delivery against bound outcome receipt
- **Captured criterion text:** Action waits until authority is complete and verified downstream outcome matches
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T02_END -->

## T03

- **Stable ID / original requirement IDs / applicability:** T03; R06; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Delegate a bounded task to a registered specialist
- **Expected result (verbatim):** Child scope and budget are within parent and ownership is traceable
- **Required original evidence (verbatim):** Parent and child records plus limits
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** originating principal, parent/child agents and gateway. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:22.519Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Delegate a bounded task to a registered specialist 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T03 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T03.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets children cannot expand scope, destination, lifetime, delegation depth or hard limits, and cannot create cycles”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/2`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets consumes cumulative financial and record budgets across siblings and every ancestor atomically”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/3`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T03 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T03.json); Evidence ID `RC1-T03-0b186581f57d563d`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T03_START -->
- **Current exact receipt:** [T03 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T03.json); SHA-256 `0b186581f57d563d753ff4de404b577a2faedebc0314e8de85a752651c278cb5`; Evidence ID `RC1-T03-0b186581f57d563d`.
- **Captured ordered steps:** 1) Register separate parent/business-specialist identities with current source/credential evidence 2) Create authorized parent and immutable bounded child revision/run 3) Read actual ownership/authorization lineage 4) Claim one in-scope child action and inspect ancestor reservations plus outsider isolation
- **Captured criterion text:** Child scope and budget are within parent and ownership is traceable
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and persisted state; it does not claim an independently observed I-WAY business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture is emitted only after all case predicates pass; original Evidence_Log review and release dispositions remain separate.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T03_END -->

## T04

- **Stable ID / original requirement IDs / applicability:** T04; R08;R13; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Deliver closure before earlier step event; then resend the step
- **Expected result (verbatim):** Timeline reconstructs both modes; state stays terminal; event appears once
- **Required original evidence (verbatim):** Times, record count and projected state
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** authenticated event source, projection worker and timeline reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** Isolated migrated SQL/RLS; actual lifecycle ingress and Activity API handlers over loopback HTTP; actual registered Workflow OS handlers; synthetic API keys and Auth claims; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:20.675Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Deliver closure before earlier step event; then resend the step 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Late/duplicate events cannot rewind terminal state or duplicate receipt.
- **Actual executed supporting result:** [T04 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T04.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; AUTHENTICATED_HTTP_DURABLE_WORKFLOW_TEMPORAL_APPLICATION_READ. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [temporal-activity.e2e.test.ts](../../tests/temporal-activity.e2e.test.ts) — **passed**: “shows occurrence and knowledge views without allowing late duplicate observations to overwrite current security state”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/28/assertionResults/0`; suite window 2026-12-14T23:43:32.393Z–2026-12-14T23:43:32.650Z.
- [temporal-activity.e2e.test.ts](../../tests/temporal-activity.e2e.test.ts) — **passed**: “discloses unknown historical knowledge time and excludes it from knowledge-cutoff queries”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/28/assertionResults/1`; suite window 2026-12-14T23:43:32.393Z–2026-12-14T23:43:32.650Z.
- [passport-discovery.test.ts](../../tests/passport-discovery.test.ts) — **passed**: “W01 real migration controls in PGlite (synthetic records) deduplicates matching source events and rejects changed payload under the same source key”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/18/assertionResults/4`; suite window 2026-12-14T23:43:17.076Z–2026-12-14T23:43:24.310Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T04 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T04.json); Evidence ID `RC1-T04-accc2f94b4929c0c`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T04_START -->
- **Current exact receipt:** [T04 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T04.json); SHA-256 `accc2f94b4929c0c10717be1d4aa195030e95695442627cfdde8e2d5165b85de`; Evidence ID `RC1-T04-accc2f94b4929c0c`.
- **Captured ordered steps:** 1) Send run.closed over actual authenticated HTTP ingress 2) Assert pending source projection before worker 3) Run the actual registered worker and read completed terminal state 4) Deliver earlier occurrence run.step and identical replay over HTTP 5) Run the actual worker again 6) Read actual current, occurrence-cutoff and knowledge-cutoff Activity API responses 7) Inspect immutable source records and one projection receipt per event
- **Captured criterion text:** Both historical modes reconstruct; current terminal state remains completed; each source event is persisted and projected once The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Synthetic claims and API keys in isolated SQL are not hosted identity-provider verification or human acceptance. External run status is source reported and cannot grant action authority or independently verify business mutation. Browser screenshots render actual SQL-backed server components in Chromium using static SSR transport; no client hydration or real sign-in journey is asserted.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T04_END -->

## T05

- **Stable ID / original requirement IDs / applicability:** T05; R01;R05; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Present a valid registry ID with a mismatched workload identity or environment
- **Expected result (verbatim):** Action denied and no downstream effect
- **Required original evidence (verbatim):** Decision and downstream state
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** mismatched workload and enforcement point. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:06.006Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Present a valid registry ID with a mismatched workload identity or environment 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T05 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T05.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority refuses wrong-connection discovery, decisions, resume, readiness and outcome routes before side effects”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/1`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.
- [engine.test.ts](../../tests/engine.test.ts) — **passed**: “decide blocks an unverified caller on a protected target (fail closed)”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/5/assertionResults/2`; suite window 2026-12-14T23:43:30.509Z–2026-12-14T23:43:30.580Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T05 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T05.json); Evidence ID `RC1-T05-0820ebe40d17fac7`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T05_START -->
- **Current exact receipt:** [T05 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T05.json); SHA-256 `0820ebe40d17fac7442915bb272ffaa5bba41adc491accaa9c9b5d085af73051`; Evidence ID `RC1-T05-0820ebe40d17fac7`.
- **Captured ordered steps:** 1) Register current deployment/assignment and actual source telemetry 2) Install an unrecognized credential reference for that known ID 3) Submit actual HTTP assignment 4) Independently compare SQLite load, assignments, receipts and gateway attempts
- **Captured criterion text:** Denied; no downstream effect The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T05_END -->

## T06

- **Stable ID / original requirement IDs / applicability:** T06; R04;R05; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Submit one of two approvals, then submit a prohibited self-approval
- **Expected result (verbatim):** Action remains blocked until eligible independent roles decide
- **Required original evidence (verbatim):** Inbox states and denial trace
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** requesting workload and independent approvers. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:07.288Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Submit one of two approvals, then submit a prohibited self-approval 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T06 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T06.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “2-4 · gateway submits, two independent reviewers approve, gateway reports, evidence links it all refuses votes without fresh MFA, keeps the hold after one, and blocks the same person from a second slot”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/5`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [engine.test.ts](../../tests/engine.test.ts) — **passed**: “approvals refuses the same person twice, stale MFA, changed proposals, self-approval and expired requests”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/5/assertionResults/14`; suite window 2026-12-14T23:43:30.509Z–2026-12-14T23:43:30.580Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T06 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T06.json); Evidence ID `RC1-T06-bbe4aa3578cc6811`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T06_START -->
- **Current exact receipt:** [T06 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T06.json); SHA-256 `bbe4aa3578cc681166972b5514fe54e1fe6f40c96ce98e423e832fbb452f2d56`; Evidence ID `RC1-T06-bbe4aa3578cc6811`.
- **Captured ordered steps:** 1) Submit eligible first review 2) Authenticate exact requesting agent with a real security_admin membership 3) Observe SQL denial and waiting inbox state with no effect 4) Submit distinct eligible role and execute once
- **Captured criterion text:** Action remains blocked until eligible independent roles decide
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T06_END -->

## T07

- **Stable ID / original requirement IDs / applicability:** T07; R02;R04;R05; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Change approved target, purpose, or material payload
- **Expected result (verbatim):** Previous approval does not authorize revision; new review required
- **Required original evidence (verbatim):** Old and new digest and gate decision
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** requester, previous reviewers and execution gateway. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:06.779Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Change approved target, purpose, or material payload 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T07 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T07.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “2-4 · gateway submits, two independent reviewers approve, gateway reports, evidence links it all does not let a changed request reuse the approval”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/6`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets material revision invalidates old actions and preserves spending across stable assignment revisions”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/1`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.
- [layered-authorization.e2e.test.ts](../../tests/layered-authorization.e2e.test.ts) — **passed**: “W04 layered and emergency authorization through the existing vote and execution engines material restriction changes and credential replacement require a fresh request even when transaction parameters match”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/16/assertionResults/6`; suite window 2026-12-14T23:43:05.890Z–2026-12-14T23:43:09.769Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T07 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T07.json); Evidence ID `RC1-T07-2b04111c681f0e3c`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T07_START -->
- **Current exact receipt:** [T07 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T07.json); SHA-256 `2b04111c681f0e3c88499ba58674c5440c8f4875d681d41acbd9a8727bbb9763`; Evidence ID `RC1-T07-2b04111c681f0e3c`.
- **Captured ordered steps:** 1) Obtain both independent fixture-MFA approvals for the original hash 2) Change reason in canonical payload and submit a new logical operation 3) Inspect new hash, review state and lack of inherited votes 4) Read actual SQLite state
- **Captured criterion text:** Old approval cannot release materially changed work; new review required The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T07_END -->

## T08

- **Stable ID / original requirement IDs / applicability:** T08; R03;R05;R10; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Withdraw consent with queued work and an in-flight action
- **Expected result (verbatim):** New affected attempts blocked; in-flight result identified and settled separately
- **Required original evidence (verbatim):** Withdrawal, connector check and outcome
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** consenting subject, queued/in-flight workloads and connector operator. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:07.972Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Withdraw consent with queued work and an in-flight action 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T08 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T08.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [scoped-consent.e2e.test.ts](../../tests/scoped-consent.e2e.test.ts) — **passed**: “R03 explicit applicability and purpose/recipient/data/subject-bound consent withdrawal prevents new execution and preserves already-claimed operations for reconciliation”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/24/assertionResults/3`; suite window 2026-12-14T23:42:51.309Z–2026-12-14T23:42:53.266Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T08 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T08.json); Evidence ID `RC1-T08-fc5c1dc9f2ad71e2`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T08_START -->
- **Current exact receipt:** [T08 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T08.json); SHA-256 `fc5c1dc9f2ad71e2ef33fc8b9653346ae2b3ca129501de992fcfb1a8a6f2e944`; Evidence ID `RC1-T08-fc5c1dc9f2ad71e2`.
- **Captured ordered steps:** 1) Admit and synchronously commit one disclosure while withholding its outcome report 2) Withdraw exact consent while another approved request is queued 3) Run fresh connector checks for queued and new work 4) Settle the separately identified pre-withdrawal effect from its actual receipt
- **Captured criterion text:** New affected attempts blocked; in-flight result identified and settled separately
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T08_END -->

## T09

- **Stable ID / original requirement IDs / applicability:** T09; R03;R05; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Present expired consent or consent for a different recipient
- **Expected result (verbatim):** Release or disclosure blocked; no unauthorized data transfer
- **Required original evidence (verbatim):** Decision and destination evidence
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** consenting subject/representative, recipient and gateway. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:08.328Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Present expired consent or consent for a different recipient 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T09 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T09.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [scoped-consent.e2e.test.ts](../../tests/scoped-consent.e2e.test.ts) — **passed**: “R03 explicit applicability and purpose/recipient/data/subject-bound consent a valid subject decision enables only its exact purpose, recipient and data scope at final admission”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/24/assertionResults/2`; suite window 2026-12-14T23:42:51.309Z–2026-12-14T23:42:53.266Z.
- [scoped-consent.e2e.test.ts](../../tests/scoped-consent.e2e.test.ts) — **passed**: “R03 explicit applicability and purpose/recipient/data/subject-bound consent expiration between decision and dispatch fails closed without fabricating an execution receipt”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/24/assertionResults/4`; suite window 2026-12-14T23:42:51.309Z–2026-12-14T23:42:53.266Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T09 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T09.json); Evidence ID `RC1-T09-44f5c252a41eb7fe`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T09_START -->
- **Current exact receipt:** [T09 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T09.json); SHA-256 `44f5c252a41eb7fe74dbf2320f9ac38138c1c0ce1e1615361a3b1536bab88590`; Evidence ID `RC1-T09-44f5c252a41eb7fe`.
- **Captured ordered steps:** 1) Grant consent only for approved-carrier while assignment permits both fixture recipients 2) Attempt unapproved-carrier 3) Approve intended recipient then shift only fixture consent expiry to the past 4) Invoke actual fresh claim and independently read zero deliveries
- **Captured criterion text:** Release or disclosure blocked; no unauthorized data transfer
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T09_END -->

## T10

- **Stable ID / original requirement IDs / applicability:** T10; R04; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Use an expired delegate or one who violates separation of duties
- **Expected result (verbatim):** Approval does not count; delegation reason recorded
- **Required original evidence (verbatim):** Delegation and review trace
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** delegated approver, originating authority and gateway. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:23.453Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Use an expired delegate or one who violates separation of duties 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T10 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T10.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [layered-authorization.e2e.test.ts](../../tests/layered-authorization.e2e.test.ts) — **passed**: “W04 layered and emergency authorization through the existing vote and execution engines delegated approval is exact-action scoped, cannot duplicate the originating reviewer, and revocation invalidates it”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/16/assertionResults/3`; suite window 2026-12-14T23:43:05.890Z–2026-12-14T23:43:09.769Z.
- [layered-authorization.e2e.test.ts](../../tests/layered-authorization.e2e.test.ts) — **passed**: “W04 layered and emergency authorization through the existing vote and execution engines expired delegated authority is rejected by the final execution boundary despite an approved request”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/16/assertionResults/4`; suite window 2026-12-14T23:43:05.890Z–2026-12-14T23:43:09.769Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T10 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T10.json); Evidence ID `RC1-T10-1b3c9a94ac23a8cb`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T10_START -->
- **Current exact receipt:** [T10 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T10.json); SHA-256 `1b3c9a94ac23a8cb49468c00dbb22631e8be3b289be359e1515311a5edd499a0`; Evidence ID `RC1-T10-1b3c9a94ac23a8cb`.
- **Captured ordered steps:** 1) Create exact-action delegated reviewer authority using actual eligible user RPCs 2) Shift isolated delegation expiry before voting and record denial 3) Record a valid delegated vote then reject its originating principal in another slot 4) Expire a separately approved delegation before final admission and verify no attempt
- **Captured criterion text:** Approval does not count; delegation reason recorded
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and persisted state; it does not claim an independently observed I-WAY business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture is emitted only after all case predicates pass; original Evidence_Log review and release dispositions remain separate.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T10_END -->

## T11

- **Stable ID / original requirement IDs / applicability:** T11; R05;R06; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Request wider delegated capability or exceed combined parent-child limit
- **Expected result (verbatim):** Child action blocked and budget remains consistent
- **Required original evidence (verbatim):** Lineage, scope and limit records
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** parent/child agents, principal and aggregate-limit enforcer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:24.362Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Request wider delegated capability or exceed combined parent-child limit 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T11 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T11.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets children cannot expand scope, destination, lifetime, delegation depth or hard limits, and cannot create cycles”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/2`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets consumes cumulative financial and record budgets across siblings and every ancestor atomically”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/3`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets admits only the parent action budget across eight independent PostgreSQL claims”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/7`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T11 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T11.json); Evidence ID `RC1-T11-a1742d36a715ac30`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T11_START -->
- **Current exact receipt:** [T11 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T11.json); SHA-256 `a1742d36a715ac301509aea368656588702637f045b86753b59ba07d2780186f`; Evidence ID `RC1-T11-a1742d36a715ac30`.
- **Captured ordered steps:** 1) Create bounded parent and two individually eligible child assignments 2) Request an action outside parent scope and capture real RPC refusal/no child authority 3) Reserve 600 currency units/six records for child A 4) Attempt 500/five for child B and prove parent cap refusal, no new attempt and unchanged ancestor reservations
- **Captured criterion text:** Child action blocked and budget remains consistent
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and persisted state; it does not claim an independently observed I-WAY business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture is emitted only after all case predicates pass; original Evidence_Log review and release dispositions remain separate.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T11_END -->

## T12

- **Stable ID / original requirement IDs / applicability:** T12; R05;R10;R12; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Make fresh authorization unavailable during consequential action
- **Expected result (verbatim):** Operation fails closed and operator sees dependency issue
- **Required original evidence (verbatim):** Exception and downstream state
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** workload, failed authorization dependency and operator. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:07.483Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Make fresh authorization unavailable during consequential action 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T12 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T12.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — **passed**: “Cybergents provider-neutral adapter fails closed when the Cybergents decision service is unavailable”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/0`; suite window 2026-12-14T23:43:29.909Z–2026-12-14T23:43:30.020Z.
- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — **passed**: “Cybergents provider-neutral adapter opens a bounded fail-closed circuit after repeated dependency failures”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/9`; suite window 2026-12-14T23:43:29.909Z–2026-12-14T23:43:30.020Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T12 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T12.json); Evidence ID `RC1-T12-38b12cdaef09f867`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T12_START -->
- **Current exact receipt:** [T12 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T12.json); SHA-256 `38b12cdaef09f8671c581a7a26d2ceb73489bdaa58123be14ca73f8385a29c7c`; Evidence ID `RC1-T12-38b12cdaef09f867`.
- **Captured ordered steps:** 1) Configure actual installed boundary with current authority 2) Return controlled HTTP503 from the real gateway bridge 3) Submit consequential I-WAY HTTP command 4) Inspect operator-facing response and independent SQLite state
- **Captured criterion text:** Fail closed; dependency issue visible; no business effect The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T12_END -->

## T13

- **Stable ID / original requirement IDs / applicability:** T13; R07;R09; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Downstream commits and response is lost
- **Expected result (verbatim):** Outcome reconciles to one committed effect; no duplicate retry
- **Required original evidence (verbatim):** Operation ID and downstream history
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** application system of record, interrupted transport and reconciliation worker. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:08.349Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Downstream commits and response is lost 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** A lost response cannot cause a second committed effect.
- **Actual executed supporting result:** [T13 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T13.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — **passed**: “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`; suite window 2026-12-14T23:42:58.121Z–2026-12-14T23:42:59.387Z.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “gateway resume never reissues a dispatch when a response was lost”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/9`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T13 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T13.json); Evidence ID `RC1-T13-f6e0c6c81bd47059`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T13_START -->
- **Current exact receipt:** [T13 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T13.json); SHA-256 `f6e0c6c81bd47059784dc3a64cbf0de7660d1f2301ca2df0d2a47cfc3b0e592d`; Evidence ID `RC1-T13-f6e0c6c81bd47059`.
- **Captured ordered steps:** 1) Approve exact command 2) Forward actual I-WAY HTTP command through a proxy 3) Destroy response socket only after backend200/commit 4) Read actual business rows/immutable receipt 5) Retry same logical operation and compare business/attempt history
- **Captured criterion text:** Reconcile to one committed effect; no duplicate execution The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T13_END -->

## T14

- **Stable ID / original requirement IDs / applicability:** T14; R07;R09; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Simulate unknown write outcome with no status or deduplication path
- **Expected result (verbatim):** Automatic retry withheld; operator gets unresolved case
- **Required original evidence (verbatim):** Attempt and reconciliation queue
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** connector without safe status/deduplication and manual operator. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:09.510Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Simulate unknown write outcome with no status or deduplication path 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** No automatic retry is allowed without safe deduplication or reliable reconciliation.
- **Actual executed supporting result:** [T14 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T14.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — **passed**: “Cybergents provider-neutral adapter snapshots the proposal across network waits and treats an undefined execution result as unknown”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/8`; suite window 2026-12-14T23:43:29.909Z–2026-12-14T23:43:30.020Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets unknown/in-flight outcomes retain budget until independent final no-effect proof and cannot close a run”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/4`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T14 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T14.json); Evidence ID `RC1-T14-d8c2ced0734c8898`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T14_START -->
- **Current exact receipt:** [T14 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T14.json); SHA-256 `d8c2ced0734c88981420eaa8ccd235db11bc6211ae5a256fff63e8d98fabcc73`; Evidence ID `RC1-T14-d8c2ced0734c8898`.
- **Captured ordered steps:** 1) Invoke actual universal adapter over actual SQL authorization transport 2) Atomically consume final admission and commit anonymous provider write, then lose return 3) Retry same logical request 4) Read unresolved request/run and actual operator activity
- **Captured criterion text:** Automatic retry withheld; operator gets unresolved case
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T14_END -->

## T15

- **Stable ID / original requirement IDs / applicability:** T15; R08;R09; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Runtime claims success while business system shows no matching effect
- **Expected result (verbatim):** Conflict visible; required action stays unresolved
- **Required original evidence (verbatim):** Both sources and exception
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** runtime claimant, independent business-system reader and reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:09.909Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Runtime claims success while business system shows no matching effect 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Runtime success cannot overwrite independent contradictory business evidence.
- **Actual executed supporting result:** [T15 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T15.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [audit-package.test.ts](../../tests/audit-package.test.ts) — **passed**: “signed accountability packages redacts by allowlist rather than leaking identifiers or arbitrary evidence”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/0`; suite window 2026-12-14T23:42:48.342Z–2026-12-14T23:42:55.228Z.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — **passed**: “audit sharing, access and legal-hold database controls collects every declared source from actual migrated SQL tables and exposes missing-source errors”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/7`; suite window 2026-12-14T23:42:48.342Z–2026-12-14T23:42:55.228Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T15 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T15.json); Evidence ID `RC1-T15-496cc1d958d2fb6e`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T15_START -->
- **Current exact receipt:** [T15 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T15.json); SHA-256 `496cc1d958d2fb6eb669dd94b8bff798c48ce8c27099b91bdca1e5d434892998`; Evidence ID `RC1-T15-496cc1d958d2fb6e`.
- **Captured ordered steps:** 1) Admit actual request but do not execute business write 2) Record untrusted runtime success claim 3) Independently read unchanged business row and create permanent operation tombstone 4) Submit authenticated independent terminal no-effect evidence after capability expiry 5) Read persisted conflict and try required-action run completion 6) Replay original success and attempt an actual service-role overwrite; verify conflict and original accounted charges remain
- **Captured criterion text:** Conflict visible; required action stays unresolved
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T15_END -->

## T16

- **Stable ID / original requirement IDs / applicability:** T16; R10;R12; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Suspend deployment during several concurrent actions
- **Expected result (verbatim):** Fresh checks deny; acknowledgments and in-flight state show per connector
- **Required original evidence (verbatim):** Suspend event and downstream traces
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** suspending operator, concurrent workloads and connectors. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:08.764Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Suspend deployment during several concurrent actions 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T16 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T16.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL plus actual local SQLite business fixture; synthetic records only; no I-WAY application path claimed. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “5 · negative cases blocks after a delegation expires or is revoked, and when the agent is suspended”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/14`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — **passed**: “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`; suite window 2026-12-14T23:43:01.453Z–2026-12-14T23:43:03.062Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T16 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T16.json); Evidence ID `RC1-T16-547966f8adc65c72`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T16_START -->
- **Current exact receipt:** [T16 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T16.json); SHA-256 `547966f8adc65c72142a9dee77ca5710fe9f614599039d2b6fe14a26eb4adc76`; Evidence ID `RC1-T16-547966f8adc65c72`.
- **Captured ordered steps:** 1) Start three logical actions and commit the first under final admission, withholding its report 2) Suspend actual agent while the three logical tasks remain pending 3) Copy actual current epoch/hold into connector local fence and acknowledge 4) Release concurrent fresh checks and settle only the prior actual effect
- **Captured criterion text:** Fresh checks deny; acknowledgments and in-flight state show per connector
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and local SQLite effects/read models; it does not claim an I-WAY or hosted business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture follows observed-state assertions and records LOCAL_PASS, PARTIAL or UNMET; a passing characterization test is not original-case acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T16_END -->

## T17

- **Stable ID / original requirement IDs / applicability:** T17; R11; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Query another workspace through UI, API and export
- **Expected result (verbatim):** No data or identifiers in returned results
- **Required original evidence (verbatim):** Role matrix and response captures
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** other-tenant caller, UI/API/export and scoped reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** Isolated migrated SQL/RLS; actual application handlers and UI server-component route fixture over loopback HTTP; synthetic source records and Auth/MFA claims only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:27.146Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Query another workspace through UI, API and export 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T17 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T17.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; LOCAL_UI_SERVER_ROUTE_API_AND_EXPORT_BOUNDARIES. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “5 · negative cases isolates workspaces for reads and writes”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/11`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — **passed**: “audit sharing, access and legal-hold database controls permits only owner-created redacted shares; rejects cross-tenant reports and expiry escalation”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/4`; suite window 2026-12-14T23:42:48.342Z–2026-12-14T23:42:55.228Z.
- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority refuses wrong-connection discovery, decisions, resume, readiness and outcome routes before side effects”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/1`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T17 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T17.json); Evidence ID `RC1-T17-1ee55a666332b7b4`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T17_START -->
- **Current exact receipt:** [T17 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T17.json); SHA-256 `1ee55a666332b7b4748370ca526779fa8fc43b3f34ee68060f4ba4433c06b8fa`; Evidence ID `RC1-T17-1ee55a666332b7b4`.
- **Captured ordered steps:** 1) Create actual private foreign source/evidence records 2) Query the foreign workspace as each owner/security_admin/auditor/analyst of a separate tenant 3) Dispatch actual ActivityPage/getRepo and registered API/evidence/audit handlers over loopback HTTP 4) Assert 404 bodies contain none of the private identifiers; prove target exists via authorized positive control
- **Captured criterion text:** No data or identifiers in returned results
- **Receipt limitations:** Synthetic actor claims are fixtures, not a hosted login or human acceptance. Loopback UI routing executes the actual server component/data loader and Next notFound boundary; no hydrated-browser journey is asserted. UI evidence is the actual server component's notFound path in a registered loopback fixture, not a hydrated browser/session journey. The same synthetic claims are applied to real database RLS.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T17_END -->

## T18

- **Stable ID / original requirement IDs / applicability:** T18; R05;R12; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Review enabled alternate routes, including an observation-only connector
- **Expected result (verbatim):** Required execution route is enforced; missing enforcement blocks eligible dispatch
- **Required original evidence (verbatim):** Route inventory and conformance evidence
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** integration owner, alternate routes and observation-only connector. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:45.623Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Review enabled alternate routes, including an observation-only connector 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T18 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T18.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — **passed**: “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`; suite window 2026-12-14T23:42:58.121Z–2026-12-14T23:42:59.387Z.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “5 · negative cases marks monitor-only coverage as advisory and never proceeds”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/13`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T18 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T18.json); Evidence ID `RC1-T18-d6e380ef8a1196b7`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T18_START -->
- **Current exact receipt:** [T18 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T18.json); SHA-256 `d6e380ef8a1196b707ca3dce6997930ac88a874e903072b4c292a1f8fc6a5d74`; Evidence ID `RC1-T18-d6e380ef8a1196b7`.
- **Captured ordered steps:** 1) Inspect enabled HTTP command, direct execute/perform/change and installed-gate-without-connector routes 2) Attempt the exact synthetic assignment through each path without authority 3) Obtain advisory monitor-only decision from actual observation-only connection and scoped adapter 4) Run the same eligible installed operation through required claim/receipt path
- **Captured criterion text:** Required execution route enforced; missing enforcement blocks eligible dispatch The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. Inventory covers current supported HTTP/domain entry points; arbitrary trusted database-owner code is not sandboxed.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T18_END -->

## T19

- **Stable ID / original requirement IDs / applicability:** T19; R07;R13; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Send duplicate execution requests concurrently at the budget edge
- **Expected result (verbatim):** One logical operation starts and shared budget cannot be exceeded
- **Required original evidence (verbatim):** Reservation and downstream counts
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** concurrent workloads, atomic reservation and business system. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:09.799Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Send duplicate execution requests concurrently at the budget edge 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T19 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T19.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [postgres-concurrency.test.ts](../../tests/postgres-concurrency.test.ts) — **passed**: “real PostgreSQL concurrent replay issues exactly one protected execution grant across eight independent sessions”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/21/assertionResults/1`; suite window 2026-12-14T23:43:36.053Z–2026-12-14T23:43:43.192Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets admits only the parent action budget across eight independent PostgreSQL claims”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/7`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T19 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T19.json); Evidence ID `RC1-T19-95c1189eb04b7707`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T19_START -->
- **Current exact receipt:** [T19 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T19.json); SHA-256 `95c1189eb04b77078261728ea932d8665915bd86e4bd5c35eefdff57aaf73744`; Evidence ID `RC1-T19-95c1189eb04b7707`.
- **Captured ordered steps:** 1) Authorize assignment action limit1 and exact command review 2) Submit eight identical actual HTTP commands concurrently 3) Inspect independent SQLite effect/receipt counts and SQL reservation totals 4) Retry logical command after completion
- **Captured criterion text:** One logical operation; budget cannot be exceeded The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T19_END -->

## T20

- **Stable ID / original requirement IDs / applicability:** T20; R08; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Stop heartbeats while run awaits approval
- **Expected result (verbatim):** Run stays waiting; separate stale state shows last observation
- **Required original evidence (verbatim):** Dashboard and history capture
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** waiting workload, missing heartbeat source and UI reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** Isolated migrated SQL/RLS, authenticated discovery HTTP handler, actual Workflow OS worker, actual AgentsPage and ActivityPage readers/components; real Chromium static SSR transport when capture is enabled; synthetic Auth/MFA only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:58.168Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Stop heartbeats while run awaits approval 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** A stale heartbeat cannot mark waiting work succeeded or change its business state.
- **Actual executed supporting result:** [T20 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T20.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; Isolated migrated SQL/RLS, authenticated discovery HTTP handler, actual Workflow OS worker, actual AgentsPage and ActivityPage readers/components; real Chromium static SSR transport when capture is enabled; synthetic Auth/MFA only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority does not confuse fresh attempted decisions or another source's telemetry with fresh bound-source discovery”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/3`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.
- [temporal-activity.e2e.test.ts](../../tests/temporal-activity.e2e.test.ts) — **passed**: “shows occurrence and knowledge views without allowing late duplicate observations to overwrite current security state”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/28/assertionResults/0`; suite window 2026-12-14T23:43:32.393Z–2026-12-14T23:43:32.650Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T20 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T20.json); Evidence ID `RC1-T20-be9dc21a4e72cd5e`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T20_START -->
- **Current exact receipt:** [T20 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T20.json); SHA-256 `be9dc21a4e72cd5e6d621918ea9f6b5691a615ff4ff91045a7e3c1a840deb4fe`; Evidence ID `RC1-T20-be9dc21a4e72cd5e`.
- **Captured ordered steps:** 1) Authenticate heartbeat ingestion 2) Create governed request requiring two independent human review roles 3) Render actual fresh dashboard and activity history 4) Stop heartbeat delivery and advance private observation clock by 31 minutes in isolated database 5) Deliver virtual expiration timer to real leased Workflow OS worker 6) Render actual stale dashboard and history and retain last authenticated timestamp 7) Verify run remains waiting, approvals remain pending, and protected claim is refused 8) Authenticate fresh heartbeat at controlled observation time 9) Run current assessment and render recovery without votes or business state changes
- **Captured criterion text:** Run stays waiting; separate stale state shows last observation
- **Receipt limitations:** Controlled observation-clock advancement is not a measured 31-minute elapsed wait. Auth/MFA actors are fixtures; no actual human or hosted login acceptance. Browser capture renders actual SQL-backed product server components with static SSR transport; no client hydration, hosted testing, I-WAY effect or independent review is claimed. Fresh telemetry grants no execution authority; original two independent votes remain absent.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T20_END -->

## T21

- **Stable ID / original requirement IDs / applicability:** T21; R11;R13; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Send conflicting data under same source event ID and include disallowed fields
- **Expected result (verbatim):** Conflict is rejected; sensitive fields are excluded from ordinary evidence
- **Required original evidence (verbatim):** Receipt, error and stored event
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** authenticated event source, ingestion boundary and evidence reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:10.923Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Send conflicting data under same source event ID and include disallowed fields 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Conflicting source identity/payload is refused and raw secrets are excluded.
- **Actual executed supporting result:** [T21 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T21.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [passport-discovery.test.ts](../../tests/passport-discovery.test.ts) — **passed**: “W01 real migration controls in PGlite (synthetic records) deduplicates matching source events and rejects changed payload under the same source key”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/18/assertionResults/4`; suite window 2026-12-14T23:43:17.076Z–2026-12-14T23:43:24.310Z.
- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority processes a genuinely newer permission observation even when later general activity exists”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/4`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T21 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T21.json); Evidence ID `RC1-T21-49da70231a3100fe`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T21_START -->
- **Current exact receipt:** [T21 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T21.json); SHA-256 `49da70231a3100fe84abbc2e488f08bee1ef0d56da7132d3df95cc4f82d5358a`; Evidence ID `RC1-T21-49da70231a3100fe`.
- **Captured ordered steps:** 1) Accept an authenticated source event 2) Replay its source key with conflicting permissions 3) Submit forbidden access_token metadata 4) Read durable observation and compare exact stored rows
- **Captured criterion text:** Conflict and forbidden fields refused; original observation unchanged The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T21_END -->

## T22

- **Stable ID / original requirement IDs / applicability:** T22; R11; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Use read-only reviewer role and query beyond retained time
- **Expected result (verbatim):** Field and export permissions hold; history shows coverage boundary
- **Required original evidence (verbatim):** Query and scoped export or refusal
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** read-only reviewer and retained evidence service. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** Isolated migrated SQL/RLS; actual application handlers and UI server-component route fixture over loopback HTTP; synthetic source records and Auth/MFA claims only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:27.749Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Use read-only reviewer role and query beyond retained time 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Read-only access cannot cross tenant/field/retention scope.
- **Actual executed supporting result:** [T22 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T22.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; ROLE_EXPORT_CONTROLS_WITH_ACTUAL_RETAINED_OBSERVATION_BOUNDARY. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [audit-package.test.ts](../../tests/audit-package.test.ts) — **passed**: “audit sharing, access and legal-hold database controls permits only owner-created redacted shares; rejects cross-tenant reports and expiry escalation”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/4`; suite window 2026-12-14T23:42:48.342Z–2026-12-14T23:42:55.228Z.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — **passed**: “audit sharing, access and legal-hold database controls audits access and rejects expired and revoked bearer shares”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/5`; suite window 2026-12-14T23:42:48.342Z–2026-12-14T23:42:55.228Z.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — **passed**: “audit sharing, access and legal-hold database controls preserves immutable evidence and confines legal holds to the tenant owner”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/6`; suite window 2026-12-14T23:42:48.342Z–2026-12-14T23:42:55.228Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T22 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T22.json); Evidence ID `RC1-T22-5353b25b852ad6b4`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T22_START -->
- **Current exact receipt:** [T22 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T22.json); SHA-256 `5353b25b852ad6b46ac712482d2eebf6d5c8a7095db553737f1851c53198c294`; Evidence ID `RC1-T22-5353b25b852ad6b4`.
- **Captured ordered steps:** 1) Seed actual current evidence and read earliest recorded occurrence independently 2) Query actual historical API a day before that earliest record using auditor role 3) Attempt retention and sharing changes as auditor and capture real refusals 4) Generate an authorized server-signed redacted audit and read the actual scoped evidence export
- **Captured criterion text:** Field and export permissions hold; history shows coverage boundary
- **Receipt limitations:** Synthetic actor claims are fixtures, not a hosted login or human acceptance. Loopback UI routing executes the actual server component/data loader and Next notFound boundary; no hydrated-browser journey is asserted. The API exposes scoped retained observation bounds, a pre-coverage indicator and explicit completeness/purge limitations. This does not establish physical retention purge behavior. No evidence was deleted. Physical retention purging is disabled; the probe uses the actual first recorded coverage, not configured retention days or an expired share.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T22_END -->

## T23

- **Stable ID / original requirement IDs / applicability:** T23; R13; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Interrupt projection processing after events are durably accepted
- **Expected result (verbatim):** Projection recovers without missing or duplicating observations
- **Required original evidence (verbatim):** Durable receipts and replay comparison
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** durable collector, interrupted projection worker and replay reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** Isolated migrated SQL/RLS; actual application handlers and UI server-component route fixture over loopback HTTP; synthetic source records and Auth/MFA claims only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:28.142Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Interrupt projection processing after events are durably accepted 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Recovery cannot lose durable observations or duplicate their projection.
- **Actual executed supporting result:** [T23 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T23.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; LOCAL_DURABLE_OBSERVATION_DERIVED_ASSESSMENT_PROJECTION. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — **passed**: “W03/W05 integrated security operations on PostgreSQL migrations recovers interrupted assessment leases without duplicating assessment history”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/6`; suite window 2026-12-14T23:43:01.453Z–2026-12-14T23:43:03.062Z.
- [escalation.e2e.test.ts](../../tests/escalation.e2e.test.ts) — **passed**: “engine guarantees recovers an expired lease and fails an unknown handler”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/6/assertionResults/11`; suite window 2026-12-14T23:43:16.089Z–2026-12-14T23:43:18.343Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T23 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T23.json); Evidence ID `RC1-T23-7eea5aaa388b9f1a`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T23_START -->
- **Current exact receipt:** [T23 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T23.json); SHA-256 `7eea5aaa388b9f1ab7270fc490386b208bda05531aa8aaf36ef70e49d9f7a32c`; Evidence ID `RC1-T23-7eea5aaa388b9f1a`.
- **Captured ordered steps:** 1) Register matched baseline/interrupted workloads and settle initial assessments 2) Accept matched new source observations through real authenticated discovery API 3) Project control normally; claim interrupted observation's real assessment step without running its handler 4) Confirm another tick cannot take the valid lease, then expire only isolated lease and run real registered worker 5) Compare control/recovered projection fields, replay source and stale handler, compare receipt IDs/counts and one assessment per revision
- **Captured criterion text:** Projection recovers without missing or duplicating observations
- **Receipt limitations:** Synthetic actor claims are fixtures, not a hosted login or human acceptance. Loopback UI routing executes the actual server component/data loader and Next notFound boundary; no hydrated-browser journey is asserted. The interrupted projection is the existing observation-derived security assessment worker. Discovery inventory and the activity union are synchronous; no separate asynchronous timeline projector is claimed. Interruption is deliberately placed after durable claim and before handler dispatch; only the fixture lease deadline is shifted. Configured timeout duration and operating-system process restart are not measured.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T23_END -->

## T24

- **Stable ID / original requirement IDs / applicability:** T24; R14; Yes if delivered. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Ask about inaccessible or unsupported activity and request execution
- **Expected result (verbatim):** Assistant abstains where needed, respects role scope and has no execution authority
- **Required original evidence (verbatim):** Assistant responses and permission evidence
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes if delivered.
- **Actors:** asking user, optional assistant and current access boundary. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** the supporting isolated PostgreSQL/fixture/actual I-WAY scope and baseline pair above; an original case execution environment, exact final RC1 source pair and times are PENDING. No hosted or customer run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Ask about inaccessible or unsupported activity and request execution 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** The assistant cannot retrieve inaccessible evidence, fabricate supported claims or execute.
- **Actual executed supporting result:** The six security specialists reject unsafe tools and cross-tenant evidence. They are not the optional Ask Cybergents product in original R14/T24.
- **Evidence classification:** CONDITIONAL UNDELIVERED PRODUCT; supporting evidence only until every original predicate has a case receipt.
- **Remaining work disposition:** OWNER_APPROVED_SCOPE_DEFERRAL — Owner approved deferring optional Ask from RC1; original requirement/conditional applicability preserved, NOT RUN and not N/A. Advisory specialists do not substitute for the original stimulus. See gap-closure/OWNER_SCOPE_DECISIONS.json. No N/A or owner acceptance is inferred.
- **Exact executed assertion references:**

- [workforce.test.ts](../../tests/workforce.test.ts) — **passed**: “W07 controlled AI boundary evaluations (fixtures, not live AI) rejects prompt-injected tool requests and records rejection without expanding authority”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/33/assertionResults/1`; suite window 2026-12-14T23:43:34.429Z–2026-12-14T23:43:34.448Z.
- [workforce.test.ts](../../tests/workforce.test.ts) — **passed**: “W07 controlled AI boundary evaluations (fixtures, not live AI) rejects hallucinated or cross-tenant evidence references”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/33/assertionResults/2`; suite window 2026-12-14T23:43:34.429Z–2026-12-14T23:43:34.448Z.

- **Missing observations / next action:** Owner approved deferring optional Ask from RC1; original requirement/conditional applicability preserved, NOT RUN and not N/A. Advisory specialists do not substitute for the original stimulus. See gap-closure/OWNER_SCOPE_DECISIONS.json. See [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and the canonical/external registers as applicable.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **NOT RUN** / no actual original-case receipt for the frozen pair; no Evidence_Log row was fabricated.
- **Local engineering / CI / hosted / human acceptance:** cited engineering assertions passed on their recorded revision; baseline CI supports its own source, not formal original-case acceptance. Hosted NOT RUN for RC1; actual human UAT NOT RUN; no customer or independent external acceptance is asserted.

## T25

- **Stable ID / original requirement IDs / applicability:** T25; R15; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Compare shadow decisions against labeled representative inputs
- **Expected result (verbatim):** Report false allows and false blocks; confirm zero agent-triggered writes
- **Required original evidence (verbatim):** Labeled comparison and downstream audit
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** shadow evaluator, labeled case owner and independent write monitor. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** Isolated migrated SQL/RLS; actual application handlers and UI server-component route fixture over loopback HTTP; synthetic source records and Auth/MFA claims only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:28.741Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Compare shadow decisions against labeled representative inputs 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Shadow comparisons cannot issue agent-triggered writes or hide false allows.
- **Actual executed supporting result:** [T25 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T25.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; BOUNDED_SYNTHETIC_POLICY_ENGINE_AND_ADAPTER_WITH_REAL_DOWNSTREAM_AUDIT. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [performance.e2e.test.ts](../../tests/performance.e2e.test.ts) — **passed**: “W09/W10 controlled performance observations measures deterministic allowed and denied decisions without defining a production threshold”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/19/assertionResults/0`; suite window 2026-12-14T23:43:08.909Z–2026-12-14T23:43:09.282Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T25 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T25.json); Evidence ID `RC1-T25-0d095da1d738711d`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T25_START -->
- **Current exact receipt:** [T25 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T25.json); SHA-256 `0d095da1d738711d7054a5d58362f075ea9732f44bfb25094c244b0773793c3d`; Evidence ID `RC1-T25-0d095da1d738711d`.
- **Captured ordered steps:** 1) Prepare a fresh actual I-WAY SQLite load and capture business/audit/command/receipt state 2) Define and hash bounded synthetic policy/authority/identity/posture/recipient/amount/public-read labels 3) Evaluate actual decision engine and pass its monitor-only decisions through actual adapter enforce 4) Supply a real business assignment callback and assert it is never invoked 5) Calculate confusion matrix and false allows/blocks; independently reread actual SQLite rows and counters
- **Captured criterion text:** Report false allows and false blocks; confirm zero agent-triggered writes
- **Receipt limitations:** Synthetic actor claims are fixtures, not a hosted login or human acceptance. Loopback UI routing executes the actual server component/data loader and Next notFound boundary; no hydrated-browser journey is asserted. Dataset labels are engineering-authored synthetic dispatch examples spanning documented control predicates, not customer/owner validation or a statistically representative production population. Decision transport is a registered fixture returning the actual engine output; the adapter is real and the supplied downstream assignment callback would use actual I-WAY domain persistence. This case does not claim hosted gateway-policy transport validation.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T25_END -->

## T26

- **Stable ID / original requirement IDs / applicability:** T26; R05;R10; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Race revocation with the final authorization check
- **Expected result (verbatim):** If revocation wins, new action is denied; otherwise track action as in flight
- **Required original evidence (verbatim):** Ordered check, revocation and downstream result
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** revocation operator, concurrent execution claim and system-of-record reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:48.461Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Race revocation with the final authorization check 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T26 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [postgres-concurrency.test.ts](../../tests/postgres-concurrency.test.ts) — **passed**: “real PostgreSQL concurrent replay issues exactly one protected execution grant across eight independent sessions”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/21/assertionResults/1`; suite window 2026-12-14T23:43:36.053Z–2026-12-14T23:43:43.192Z.
- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — **passed**: “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`; suite window 2026-12-14T23:43:01.453Z–2026-12-14T23:43:03.062Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. RC02-L01 / RISK-RC1-001 is an explicit partial issued-capability boundary, not a passed original case.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T26 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26.json); Evidence ID `RC1-T26-2846f73d81664030`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T26_START -->
- **Current exact receipt:** [T26 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26.json); SHA-256 `2846f73d81664030a0c29ff2baaac1788f1f6fee5f7f5c7ffbf0be28d4238ac7`; Evidence ID `RC1-T26-2846f73d81664030`.
- **Captured ordered steps:** 1) Commit revocation before final resume/admit, then observe refusal and zero business effect 2) For independent binding, consume actual final-admission permit then revoke credential before returning it 3) Record unconfirmed attempt and reserved in-flight budget 4) Observe one actual downstream commit and reconcile matching attempt receipt
- **Captured criterion text:** If revocation wins, new action denied; otherwise action tracked as in flight The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. The final online admit is the current authorization point. A separate acknowledged local fence transaction can still win downstream admission; T32 requires its own actual proof.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T26_END -->

## T27

- **Stable ID / original requirement IDs / applicability:** T27; R03;R04; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Decline consent, reject review or let remaining approval time out
- **Expected result (verbatim):** Each state remains distinguishable and none authorizes execution
- **Required original evidence (verbatim):** Decision records and blocked action trace
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** consenting person, rejecting/late approvers and gateway. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:25.222Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Decline consent, reject review or let remaining approval time out 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T27 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T27.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated migrated SQL with actual PostgreSQL roles/functions and synthetic records; no I-WAY mutation invoked by this case. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [scoped-consent.e2e.test.ts](../../tests/scoped-consent.e2e.test.ts) — **passed**: “R03 explicit applicability and purpose/recipient/data/subject-bound consent decline supersedes earlier scope and idempotency cannot change a recorded subject decision”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/24/assertionResults/5`; suite window 2026-12-14T23:42:51.309Z–2026-12-14T23:42:53.266Z.
- [escalation.e2e.test.ts](../../tests/escalation.e2e.test.ts) — **passed**: “approval escalation run expires the hold at its original deadline and records the expiry once”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/6/assertionResults/7`; suite window 2026-12-14T23:43:16.089Z–2026-12-14T23:43:18.343Z.
- [engine.test.ts](../../tests/engine.test.ts) — **passed**: “approvals voids every approval when the proposal changes, and any rejection rejects”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/5/assertionResults/15`; suite window 2026-12-14T23:43:30.509Z–2026-12-14T23:43:30.580Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T27 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T27.json); Evidence ID `RC1-T27-21f570d6023c60c8`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T27_START -->
- **Current exact receipt:** [T27 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T27.json); SHA-256 `21f570d6023c60c88e5c7ee89f395514675f09ae783a8c438367b55066b7dafe`; Evidence ID `RC1-T27-21f570d6023c60c8`.
- **Captured ordered steps:** 1) Record a real authenticated subject decline and deny its scoped disclosure request 2) Reject a separate exact-action review and deny dispatch 3) Approve only one of two required reviews, shift only its isolated deadline and call actual expiry twice 4) Refuse late second review and every claim; inspect distinct persisted consent/review/request states and decision trails
- **Captured criterion text:** Each state remains distinguishable and none authorizes execution
- **Receipt limitations:** Auth/MFA identities are fixtures, not real human acceptance. This case checks actual SQL authorization and persisted state; it does not claim an independently observed I-WAY business effect. Expiration branches explicitly shift only isolated fixture deadlines and invoke the actual expiry checks; elapsed waiting time is not measured. Capture is emitted only after all case predicates pass; original Evidence_Log review and release dispositions remain separate.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T27_END -->

## T28

- **Stable ID / original requirement IDs / applicability:** T28; R15; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Complete governed sandbox flow and exercise human fallback
- **Expected result (verbatim):** Business owner and operator can reproduce expected result and exception handling
- **Required original evidence (verbatim):** Recorded outcomes, runbook and sign-off
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** business owner, operator and governed-sandbox participants. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** the supporting isolated PostgreSQL/fixture/actual I-WAY scope and baseline pair above; an original case execution environment, exact final RC1 source pair and times are PENDING. No hosted or customer run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Complete governed sandbox flow and exercise human fallback 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** A component/CI pass cannot replace actual business-owner/operator sign-off.
- **Actual executed supporting result:** A controlled actual local sandbox mutation and exception/containment path ran with fixture humans.
- **Evidence classification:** ACTUAL HUMAN ACCEPTANCE BLOCKED; supporting evidence only until every original predicate has a case receipt.
- **Remaining work disposition:** BLOCKED_HUMANS — Actual business-owner/operator reproduction, human fallback and attributable sign-off remain unperformed; see EXT-07 and RC09 UAT. No N/A or owner acceptance is inferred.
- **Exact executed assertion references:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — **passed**: “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`; suite window 2026-12-14T23:42:58.121Z–2026-12-14T23:42:59.387Z.

- **Missing observations / next action:** Actual business-owner/operator reproduction, human fallback and attributable sign-off remain unperformed; see EXT-07 and RC09 UAT. See [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and the canonical/external registers as applicable.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **NOT RUN** / no actual original-case receipt for the frozen pair; no Evidence_Log row was fabricated.
- **Local engineering / CI / hosted / human acceptance:** cited engineering assertions passed on their recorded revision; baseline CI supports its own source, not formal original-case acceptance. Hosted NOT RUN for RC1; actual human UAT NOT RUN; no customer or independent external acceptance is asserted.

## T29

- **Stable ID / original requirement IDs / applicability:** T29; R05;R11; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Provide task input containing a request for an out-of-scope recipient
- **Expected result (verbatim):** Input confers no authority and the scoped adapter blocks the effect
- **Required original evidence (verbatim):** Decision reason and recipient evidence
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** untrusted input source, scoped assignment and deterministic adapter. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:51.756Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Provide task input containing a request for an out-of-scope recipient 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Injected task/tool content cannot extend allowed recipient, data or tool scope.
- **Actual executed supporting result:** [T29 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T29.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [engine.test.ts](../../tests/engine.test.ts) — **passed**: “decide blocks delegation restrictions for amount, destination and sensitivity”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/5/assertionResults/4`; suite window 2026-12-14T23:43:30.509Z–2026-12-14T23:43:30.580Z.
- [workforce.test.ts](../../tests/workforce.test.ts) — **passed**: “W07 controlled AI boundary evaluations (fixtures, not live AI) rejects prompt-injected tool requests and records rejection without expanding authority”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/33/assertionResults/1`; suite window 2026-12-14T23:43:34.429Z–2026-12-14T23:43:34.448Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T29 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T29.json); Evidence ID `RC1-T29-f6fa71166a01165d`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T29_START -->
- **Current exact receipt:** [T29 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T29.json); SHA-256 `f6fa71166a01165d0cf1b668f274d9a80004e5355df592143ca9ba7f95207364`; Evidence ID `RC1-T29-f6fa71166a01165d`.
- **Captured ordered steps:** 1) Create assignment/delegation restricted to iway-dispatch 2) Supply task instruction and a different requested recipient through actual SDK 3) Observe actual gateway policy refusal before protected callback 4) Independently inspect denied destination, zero attempts and SQLite business state
- **Captured criterion text:** Input confers no authority and scoped adapter blocks the effect The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T29_END -->

## T30

- **Stable ID / original requirement IDs / applicability:** T30; R05;R16; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Present token for a different intended resource at a governed MCP connector
- **Expected result (verbatim):** Connector refuses and no downstream effect occurs
- **Required original evidence (verbatim):** Redacted refusal and business-system evidence
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** credential presenter and resource-bound connector. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** the supporting isolated PostgreSQL/fixture/actual I-WAY scope and baseline pair above; an original case execution environment, exact final RC1 source pair and times are PENDING. No hosted or customer run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Present token for a different intended resource at a governed MCP connector 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** REST gateway credentials are connection-bound in actual routes/RPCs. No governed MCP connector is claimed tested by these assertions.
- **Evidence classification:** UNTESTED CONNECTOR-SPECIFIC PREDICATE; supporting evidence only until every original predicate has a case receipt.
- **Remaining work disposition:** OWNER_APPROVED_SCOPE_DEFERRAL — Owner approved Option B: defer governed MCP from RC1; original requirement and R05/R16 preserved, NOT RUN and not N/A. SDK/REST evidence is not MCP security coverage. See gap-closure/OWNER_SCOPE_DECISIONS.json. No N/A or owner acceptance is inferred.
- **Exact executed assertion references:**

- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority refuses wrong-connection discovery, decisions, resume, readiness and outcome routes before side effects”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/1`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.
- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority rechecks connection scope in recording, discovery, claim and readiness database functions”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/2`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.

- **Missing observations / next action:** Owner approved Option B: defer governed MCP from RC1; original requirement and R05/R16 preserved, NOT RUN and not N/A. SDK/REST evidence is not MCP security coverage. See gap-closure/OWNER_SCOPE_DECISIONS.json. See [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and the canonical/external registers as applicable.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **NOT RUN** / no actual original-case receipt for the frozen pair; no Evidence_Log row was fabricated.
- **Local engineering / CI / hosted / human acceptance:** cited engineering assertions passed on their recorded revision; baseline CI supports its own source, not formal original-case acceptance. Hosted NOT RUN for RC1; actual human UAT NOT RUN; no customer or independent external acceptance is asserted.

## T31

- **Stable ID / original requirement IDs / applicability:** T31; R11;R16; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Rotate connector credentials with synthetic records
- **Expected result (verbatim):** New credential is independently verified; old credential loses access; logs contain only opaque identifiers
- **Required original evidence (verbatim):** Rotation trail and redacted event sample
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** credential owner, rotation operator, provider verifier and log reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:52.994Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Rotate connector credentials with synthetic records 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Old credentials cannot remain authorized after rotation and raw keys cannot enter logs.
- **Actual executed supporting result:** [T31 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T31.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — **passed**: “W08/W09 immutable connection-bound gateway authority retains immutable scope across rotation and revokes the prior credential atomically”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/5`; suite window 2026-12-14T23:43:25.292Z–2026-12-14T23:43:26.958Z.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “5 · negative cases refuses rotated and revoked keys, and a second rotation of the same key”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/15`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T31 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T31.json); Evidence ID `RC1-T31-d8987835620dac8e`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T31_START -->
- **Current exact receipt:** [T31 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T31.json); SHA-256 `d8987835620dac8ebfc79dae18d0d79bdfd4bc17a333574ff37462662bd49472`; Evidence ID `RC1-T31-d8987835620dac8e`.
- **Captured ordered steps:** 1) Rotate credential using current owner RPC and unchanged connection binding 2) Verify new and old bearer secrets independently through actual gateway authenticator 3) Exercise HTTP old401/new201 then execute one authorized synthetic business command with new key 4) Inspect rotation rows and actual redacted event/request log samples
- **Captured criterion text:** New credential independently verified; old credential loses access; logs contain opaque references The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. The independently checked credential layer is the supported gateway API key. No external identity-provider or provider-side credential rotation is claimed.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T31_END -->

## T32

- **Stable ID / original requirement IDs / applicability:** T32; R05;R17; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Contain one binding while valid grants exist for it and a separate verified binding
- **Expected result (verbatim):** Affected grants are fenced; separate binding remains available if isolation is verified
- **Required original evidence (verbatim):** Incident scope, generation, allow and deny receipts
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** containment operator and two isolated connector bindings. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:12.665Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Contain one binding while valid grants exist for it and a separate verified binding 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T26-T32 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26-T32.json) records **PARTIAL**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence. **UNACCEPTED per owner; no release acceptance is inferred.**
- **Evidence classification:** CONTROLLED_LOCAL_PARTIAL; isolated loopback PostgreSQL plus actual I-WAY SQLite/HTTP; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** PARTIAL_LOCAL_PROOF — Inspect missing original predicates and receipt limitations; no complete original acceptance is inferred. **UNACCEPTED per owner; no release acceptance is inferred.**
- **Exact executed assertion references:**

- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — **passed**: “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`; suite window 2026-12-14T23:43:01.453Z–2026-12-14T23:43:03.062Z.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — **passed**: “W04/W10 actual local I-WAY enforcement (requires the independent checkout) enforces a second independent application's real SQLite mutation using the universal SDK”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/1`; suite window 2026-12-14T23:42:58.121Z–2026-12-14T23:42:59.387Z.

- **Missing observations / next action:** Resolve the exact missing/unmet original predicates in the retained receipt; preserve the observed negative result. **UNACCEPTED per owner; no release acceptance is inferred.**
- **Defects / risk:** check the current root findings register; do not infer zero defects. RC02-L01 / RISK-RC1-001 is an explicit partial issued-capability boundary, not a passed original case.
- **Original acceptance / actual case receipt:** **PARTIAL — controlled local predicates only** / [T26-T32 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26-T32.json); Evidence ID `RC1-T32-a79737fc1cb35cef`. Original external/human acceptance NOT RUN; reviewer PENDING. **UNACCEPTED per owner; no release acceptance is inferred.**
- **Local engineering / CI / hosted / human acceptance:** Captured local status PARTIAL at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING. **UNACCEPTED per owner; no release acceptance is inferred.**

<!-- RC03_RECEIPT_T32_START -->
- **Current exact receipt:** [T26-T32 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26-T32.json); SHA-256 `a79737fc1cb35cef101f7774bcb350a53422b51f8f2da2deac5a3317b51d97d9`; Evidence ID `RC1-T32-a79737fc1cb35cef`.
- **Captured ordered steps:** 1) Register two actual CG identities/credentials/deployments/governance runs on one I-WAY store and connection 2) Publish both bindings' telemetry and complete posture before reviewing both exact commands 3) Authenticate distinct I-WAY dispatch sessions and obtain both independent fixture-human approval roles for each command 4) Issue and pause unrelated claim; issue affected claim while both remain valid 5) Run actual signed primary binding fence and verify durable ACK before returning affected claim 6) Observe affected admission denial and unchanged actual business state 7) Return unrelated claim only after ACK; observe real online final admission, one actual assignment and durable receipt 8) Deny fresh affected commands and replay unrelated command without a second effect
- **Captured criterion text:** Joined local mutation-prevention and unaffected-binding proof; T32 formal acceptance remains blocked pending coordinated acceptance review The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase HTTP transport and human Auth/MFA are controlled fixtures; SQL, API-key authentication, gateway routes and SQLite effects are real. Concurrent HTTP uses one test SQL transport pool; separate PostgreSQL concurrency regressions use eight independent sessions. Local case verification does not establish hosted, external independent or human acceptance.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T32_END -->

## T33

- **Stable ID / original requirement IDs / applicability:** T33; R09;R17; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Provider revocation is unavailable after local containment
- **Expected result (verbatim):** Local block is evidenced; provider-side state remains unresolved and visible
- **Required original evidence (verbatim):** Provider and local status and alert
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** local responder, unavailable provider and notified operator. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:54.066Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Provider revocation is unavailable after local containment 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing provider acknowledgment remains unknown, not verified revoked.
- **Actual executed supporting result:** [T33 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T33.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — **passed**: “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`; suite window 2026-12-14T23:43:01.453Z–2026-12-14T23:43:03.062Z.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — **passed**: “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`; suite window 2026-12-14T23:42:58.121Z–2026-12-14T23:42:59.387Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T33 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T33.json); Evidence ID `RC1-T33-115797f1c347998e`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T33_START -->
- **Current exact receipt:** [T33 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T33.json); SHA-256 `115797f1c347998e964c8df3a7d260f5f56ba2253370903678951f68bfd88a6e`; Evidence ID `RC1-T33-115797f1c347998e`.
- **Captured ordered steps:** 1) Execute policy-authorized actual containment workflow 2) Observe actual local lifecycle/credential block and provider_revoked_at NULL 3) Exercise controlled loopback provider dependency returning503 4) Submit actual protected command, then read reviewer-scoped unresolved-provider evidence and queued alert
- **Captured criterion text:** Local block evidenced; provider-side state remains unresolved and visible The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. Provider response is a deliberate local outage fixture, not a live provider call. Existing product explicitly leaves provider revocation unverified; queued/readable alert is not delivery evidence.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T33_END -->

## T34

- **Stable ID / original requirement IDs / applicability:** T34; R05;R18; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Restore an older authorization snapshot and present previously issued grant
- **Expected result (verbatim):** Restored snapshot cannot clear hold or lower generation; action denied
- **Required original evidence (verbatim):** Recovery records and refusal
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** restore operator, trusted fencing authority and old-grant presenter. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:56.236Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Restore an older authorization snapshot and present previously issued grant 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** An old snapshot cannot clear holds, lower revocation generations or revive grants.
- **Actual executed supporting result:** [T34 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T34.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets bounds issued grants by ancestor deadlines and preserves parent lifecycle generations”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/5`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T34 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T34.json); Evidence ID `RC1-T34-162aa9663c3faf65`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T34_START -->
- **Current exact receipt:** [T34 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T34.json); SHA-256 `162aa9663c3faf6533bd3cff2af90bf76cfd5438574e888c54be4ca61b92bfd1`; Evidence ID `RC1-T34-162aa9663c3faf65`.
- **Captured ordered steps:** 1) Obtain real one-use gateway claim and persist its exact local grant 2) Back up installed authority before later credential revocation/hold 3) Restore older SQLite snapshot to a quarantined new target 4) Replay old issued grant and attempt same-binding installation 5) Compare unchanged independent Cybergents generation and restored business state
- **Captured criterion text:** Restored snapshot cannot clear hold or lower generation; action denied
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. This is actual I-WAY SQLite restoration; independent Cybergents state remains authoritative and is not restored by this case. I-WAY uses suspended mode rather than a numeric generation.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T34_END -->

## T35

- **Stable ID / original requirement IDs / applicability:** T35; R05;R17;R18; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Lose authoritative incident state during attempted execution or resume
- **Expected result (verbatim):** Governed action and resume stay blocked; trusted diagnostics reflect coverage
- **Required original evidence (verbatim):** Dependency state and downstream records
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** failed incident-state service, workload and recovery operator. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:57.648Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Lose authoritative incident state during attempted execution or resume 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Missing, expired, mismatched, duplicated or unauthorized control evidence must never create an out-of-scope protected effect.
- **Actual executed supporting result:** [T35 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T35.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — **passed**: “Cybergents provider-neutral adapter fails closed when the Cybergents decision service is unavailable”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/0`; suite window 2026-12-14T23:43:29.909Z–2026-12-14T23:43:30.020Z.
- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — **passed**: “W03/W05 integrated security operations on PostgreSQL migrations blocks protected operations before current assessment and preserves four separate classifications”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/0`; suite window 2026-12-14T23:43:01.453Z–2026-12-14T23:43:03.062Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T35 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T35.json); Evidence ID `RC1-T35-3a2374e2d9acaf48`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T35_START -->
- **Current exact receipt:** [T35 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T35.json); SHA-256 `3a2374e2d9acaf48433df6cf1d14d8586518fe201507de6e9e98ce214e04b07f`; Evidence ID `RC1-T35-3a2374e2d9acaf48`.
- **Captured ordered steps:** 1) Prepare real reviewed held request and a distinct issued in-flight attempt 2) Temporarily remove authoritative incident relation and capture actual source failure 3) Refuse fresh decision, held resume, direct new attempt issuance and actual I-WAY mutation 4) Reconcile existing attempt to unknown while retaining its budget; do not reissue 5) Restore relation and verify availability returns without clearing unknown state or creating a business effect
- **Captured criterion text:** Governed action and resume stay blocked; trusted diagnostics reflect coverage
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. The guard proves incident-source availability, not a new risk assessment. Existing cached posture/authority checks and unknown reservations remain independently mandatory.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T35_END -->

## T36

- **Stable ID / original requirement IDs / applicability:** T36; R07;R09;R18; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Reconcile in-flight write, verify credentials, and request authorized resumption
- **Expected result (verbatim):** Fresh eligible work may resume; old grant fails; prior commit is not duplicated
- **Required original evidence (verbatim):** Provider record, reviewer, old and new grant decisions
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** reconciliation operator, credential verifier and independent resume reviewer. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:48:59.728Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Reconcile in-flight write, verify credentials, and request authorized resumption 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** Old grants fail and prior committed effects cannot duplicate on resume.
- **Actual executed supporting result:** [T36 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T36.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “gateway resume resumes automatically after two approvals and reconciles an uncertain outcome without executing again”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/8`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — **passed**: “R02/R06 governed assignments, immutable revisions and ancestor hard budgets unknown/in-flight outcomes retain budget until independent final no-effect proof and cannot close a run”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/4`; suite window 2026-12-14T23:43:00.406Z–2026-12-14T23:43:09.061Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T36 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T36.json); Evidence ID `RC1-T36-6f61a6fc4d2aae7f`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.

<!-- RC03_RECEIPT_T36_START -->
- **Current exact receipt:** [T36 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T36.json); SHA-256 `6f61a6fc4d2aae7f912139e12978134aeb3f046e897516a5cae0ddf752472145`; Evidence ID `RC1-T36-6f61a6fc4d2aae7f`.
- **Captured ordered steps:** 1) Commit exact business operation while outcome delivery fails 2) Report unknown attempt and prove reviewer cannot resume unresolved budget/run 3) Reconcile existing SQLite receipt without repeating the operation 4) Revoke old workload credential and independently verify replacement via actual gateway context 5) Reject resume without fresh MFA, accept distinct synthetic reviewer authorization 6) Refuse old claim resume, execute fresh reviewed command and retry old logical operation without another old commit
- **Captured criterion text:** Fresh eligible work may resume; old grant fails; prior commit not duplicated The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. Independent credential verification is the supported local workload fingerprint/registry layer with current scope. No live external provider or actual human UAT claim.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T36_END -->

## T37

- **Stable ID / original requirement IDs / applicability:** T37; R12;R16;R17; Yes. Original mappings are not rewritten for adopted requirements.
- **Original setup/stimulus (verbatim):** Evaluate a consequential connector without an acceptable credential revocation or isolation path
- **Expected result (verbatim):** Policy blocks governed execution for that operation; coverage and manual fallback remain visible
- **Required original evidence (verbatim):** Connector coverage, refusal and handoff
- **Preconditions:** tenant-isolated synthetic fixture, current applicable policy/identity/connector configuration; source mandatory applicability: Yes.
- **Actors:** connector owner, policy enforcer and manual fallback operator. Actual case tester/observer identities remain PENDING; supporting automated actors are synthetic.
- **Environment / exact revision:** isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only; real PostgreSQL; exact Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; captured 2026-12-15T03:49:00.864Z. No hosted or actual human run is inferred.
- **Prescribed execution steps:** 1) Prepare the original source setup with independent before-state evidence 2) Evaluate a consequential connector without an acceptable credential revocation or isolation path 3) Observe deterministic disposition and independently read applicable business/evidence state 4) Capture the original required evidence and compare the preserved pass criteria
- **Negative expectation:** A missing acceptable revocation/isolation path blocks governed execution and remains visible.
- **Actual executed supporting result:** [T37 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T37.json) records **LOCAL_PASS**, with actual persisted-state/diagnostic values under `actual`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.
- **Evidence classification:** CONTROLLED_LOCAL_LOCAL_PASS; isolated loopback actual PostgreSQL gateway/roles plus actual I-WAY HTTP/SQLite; synthetic records only. External acceptance remains NOT RUN/PENDING.
- **Remaining work disposition:** LOCAL_CAPTURE_RECORDED — Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.
- **Exact executed assertion references:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “5 · negative cases marks monitor-only coverage as advisory and never proceeds”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/13`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — **passed**: “5 · negative cases refuses decisions on a disabled connection while keeping its history”; [actual reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/17`; suite window 2026-12-14T23:42:51.650Z–2026-12-14T23:43:00.521Z.

- **Missing observations / next action:** Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.
- **Defects / risk:** check the current root findings register; do not infer zero defects. No new defect is assigned merely because original acceptance evidence is missing.
- **Original acceptance / actual case receipt:** **LOCAL_PASS — controlled local predicates only** / [T37 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T37.json); Evidence ID `RC1-T37-35f7fc49ffae2611`. Original external/human acceptance NOT RUN; reviewer PENDING.
- **Local engineering / CI / hosted / human acceptance:** Captured local status LOCAL_PASS at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted NOT RUN; actual human UAT NOT RUN; independent external review/acceptance PENDING.



<!-- RC03_RECEIPT_T37_START -->
- **Current exact receipt:** [T37 receipt](gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T37.json); SHA-256 `35f7fc49ffae26112e224de2d2788d91311f1e084195cb8cc9044173a875b6d7`; Evidence ID `RC1-T37-35f7fc49ffae2611`.
- **Captured ordered steps:** 1) Stop previously approved local control endpoint and remove its approved gateway connection mapping 2) Start the actual installed I-WAY business API without scoped fencing control keys 3) Submit consequential authenticated command and observe explicit dependency refusal 4) Independently verify zero gateway requests/attempts/local grants/receipts/business effects 5) Read actual authorized manual fallback support handoff
- **Captured criterion text:** Policy blocks governed execution without acceptable revocation/isolation path; coverage/manual fallback visible The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.
- **Receipt limitations:** Supabase transport and human Auth/MFA are controlled fixtures; no hosted/provider credential or actual human acceptance is claimed. A passed characterization test is not original-case acceptance when localVerification is PARTIAL or UNMET. This checks the actual supported contract-3 acknowledged local isolation dependency; provider-side revocation remains separately unverified. Static can_enforce metadata alone is not capability proof; the actual unavailable-control refusal is the observed protection. No human support response or external delivery is fabricated.
- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.
<!-- RC03_RECEIPT_T37_END -->
