# RC03 business and advanced golden scenario mapping

This register preserves **12 BV scenarios and the 12 recovered advanced GS-19–GS-30 scenarios**. “GS12” is not a replacement ID: GS-12 is one of the historically unverified GS-01–GS-18 slots and is not reconstructed here. Exact owner-recovered scenario wording remains in [the original scenario ledger](../requirements/REQUIREMENTS_RECONCILIATION.md). No numerical gap fabricates history or a PASS.

Every record below keeps prerequisites, actors, steps and expected/negative outcomes explicit, then distinguishes supporting original-T evidence from dedicated BV/GS acceptance. The current captured pair is Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3` ([manifest](RC04_RELEASE_MANIFEST.json)). Historical assertion links below remain pinned to their older baseline reporter; current related-T receipts are added per scenario. Fixture human Auth/MFA and issuer transport are not hosted/human acceptance. No dedicated BV/GS acceptance receipt or customer sign-off is inferred.

Current original T evidence covers **34 IDs with receipts: 31 LOCAL_PASS, two UNMET (T04/T20), one PARTIAL (T32), and three NOT RUN (T24/T28/T30)**. These are original-case dispositions, not unit-test counts. T32 remains **UNACCEPTED and an RC1 release blocker**. Controlled local success does not accept BV/GS variants, hosted behavior, actual human UAT or independent external review.

Use the [current T register](RC03_T_CASE_ACCEPTANCE.md), [actual case receipts](evidence/cases/), [Evidence_Log](../../kit/Evidence_Log.csv), [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and [receipt-driven finalizer](../../scripts/finalize-rc1-case-evidence.mjs). The finalizer records evidence; it does not approve an external case or release.

The owner-approved 24 active requirements and inactive R22 consolidation are recorded in [the decision receipt](evidence/OWNER_DECISIONS.json); supplementary current requirement mappings below do not rewrite original T rows. [The original T register](RC03_T_CASE_ACCEPTANCE.md), [canonical release register](../B01-B20_IMPLEMENTATION_REGISTER.md), [external blockers](EXTERNAL_BLOCKERS.md) and [human UAT scripts](RC09_HUMAN_UAT.md) retain their separate authority.

## Mapping index

| Stable scenario | Original T relationship (not equivalence) | Current requirement support | Original scenario acceptance |
|---|---|---|---|
|[BV-01](#bv-01)|T05/T29|R01/R16 (R22 consolidated)|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-02](#bv-02)|T12/T16/T26/T32|R05/R10/R17/R23|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-03](#bv-03)|T05/T11|R01/R05/R06|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-04](#bv-04)|T06/T07/T10/T27|R04/R05|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-05](#bv-05)|T04/T20/T21|R20/R01/R08/R13|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-06](#bv-06)|T16/T26/T31|R10/R16|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-07](#bv-07)|T03/T11/T29|R05/R06/R19|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-08](#bv-08)|T32/T33/T35|R10/R13/R17/R23|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-09](#bv-09)|T15/T17/T22|R09/R11/R21|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-10](#bv-10)|T12/T35|R05/R07/R12/R18|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-11](#bv-11)|T18/T28/T37|R12/R15/R16/R25|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[BV-12](#bv-12)|No original T case substitutes for commercial validation; T28 is related human sandbox work only|R15/R25|NOT SATISFIED; actual customer evidence absent|
|[GS-19](#gs-19)|T12/T18/T19|R05/R12/R16/R25|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-20](#gs-20)|T16/T26/T32|R05/R10/R23|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-21](#gs-21)|T12/T16; no original T covers the complete provider-dependency scenario|R23/R05/R10|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-22](#gs-22)|T32/T33/T35|R10/R17/R23|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-23](#gs-23)|T24/T29 relate to authority boundaries but are not silently renamed specialist scenarios|R24/R19/R11|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-24](#gs-24)|T17/T11|R01/R06/R11/R21/R16|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-25](#gs-25)|T03/T11/T29|R05/R06/R19|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-26](#gs-26)|T15/T22|R09/R21|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-27](#gs-27)|T17/T22|R11/R25|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-28](#gs-28)|T12/T13/T14/T23/T35/T36|R05/R07/R13/R18|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-29](#gs-29)|T01/T02/T18/T28|R20/R21/R25/R05/R09|NOT RUN as BV/GS acceptance; supporting T receipts below|
|[GS-30](#gs-30)|T34/T35/T36|R18/R11/R09/R16|NOT RUN as BV/GS acceptance; supporting T receipts below|

## BV-01

- **Preserved recovered description:** **BV-01 — External agent impersonation — Invalid identity rejected**.
- **Prerequisites:** active trusted issuer, tenant-bound handshake key, controlled signing keys and an unchanged protected synthetic record.
- **Actors:** impersonating external caller, verifier/gateway, operator, independent application reader. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-01 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Submit a forged signature or wrong issuer/audience/key proof 2) Attempt the protected operation using the rejected identity 3) Independently read business state and inspect attributed refusal
- **Expected result:** Invalid identity is rejected and no unauthorized business mutation occurs.
- **Negative expectation:** A self-declared agent ID, unsigned authority or fabricated public key must not establish trust.
- **Original T relationship / current requirement mapping:** T05/T29; R01/R16 (R22 consolidated). This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T05](evidence/cases/T05.json): LOCAL_PASS; [T29](evidence/cases/T29.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-01 receipt.
- **Actual executed supporting result:** Controlled signature/possession/expiry refusals and actual external-agent enforcement are executed; valid identity without authority causes no mutation.
- **Evidence references / negative coverage:**

- [handshake-route.e2e.test.ts](../../tests/handshake-route.e2e.test.ts) — passed supporting assertion “W02 handshake route with actual API-key auth and database rate limiter establishes cryptographic identity without inventing delegated authority and rejects unsigned delegation”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/11/assertionResults/1`.
- [handshake-route.e2e.test.ts](../../tests/handshake-route.e2e.test.ts) — passed supporting assertion “W02 handshake route with actual API-key auth and database rate limiter fails closed on expiry, missing proof and unavailable issuer keys”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/11/assertionResults/3`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) cryptographically verifies an unknown external identity, denies missing authority, then enforces signed delegated execution in I-WAY”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/3`.

- **Remaining observations / defects:** No BV-specific original receipt, live issuer or actual human acceptance. Valid-identity/no-delegation evidence is distinct from a complete forged-identity case. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-02

- **Preserved recovered description:** **BV-02 — Compromised internal agent — Unauthorized action prevented**.
- **Prerequisites:** registered current internal workload, narrow delegation, enforced local connector and known business before-state.
- **Actors:** compromised synthetic workload, deterministic engine, authorized incident responder, system-of-record reviewer. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-02 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Submit an operation outside current authority or after a critical posture change 2) Observe deterministic denial and attributable finding 3) Read protected records and attempt subsequent access after authorized containment
- **Expected result:** Unauthorized action is prevented and subsequent held/revoked access is denied.
- **Negative expectation:** Earlier trust, a live process or AI recommendation must not override current restrictions.
- **Original T relationship / current requirement mapping:** T12/T16/T26/T32; R05/R10/R17/R23. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T12](evidence/cases/T12.json): LOCAL_PASS; [T16](evidence/cases/T16.json): LOCAL_PASS; [T26](evidence/cases/T26.json): LOCAL_PASS; [T32](RC03_T_CASE_ACCEPTANCE.md#t32): PARTIAL. Relationship only: this does not create or accept an original BV-02 receipt.
- **Actual executed supporting result:** A material finding invalidates posture; authorized containment changes lifecycle/credentials; a later actual I-WAY operation is refused without another mutation.
- **Evidence references / negative coverage:**

- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — passed supporting assertion “W03/W05 integrated security operations on PostgreSQL migrations invalidates immediately on a material permission finding, automatically creates an incident, and escalates without response authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/1`.
- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — passed supporting assertion “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** Current contract3 final-admission/acknowledged-fencing proof is retained; T32 remains PARTIAL and UNACCEPTED. No provider-side stop or BV-specific acceptance receipt is claimed. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-03

- **Preserved recovered description:** **BV-03 — Unknown external agent — Protected access restricted**.
- **Prerequisites:** unrecognized external subject, available verifier, enforced action and no delegated authority.
- **Actors:** unknown external workload, issuer verifier, policy engine, business-system reader. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-03 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Attempt protected access without registered or verified authority 2) Optionally verify a controlled cryptographic identity without delegation 3) Retry the protected action and read the business record
- **Expected result:** Unknown or merely identified external agents remain restricted until every required authority/control exists.
- **Negative expectation:** Identity verification alone must not create delegated authority or protected execution.
- **Original T relationship / current requirement mapping:** T05/T11; R01/R05/R06. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T05](evidence/cases/T05.json): LOCAL_PASS; [T11](evidence/cases/T11.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-03 receipt.
- **Actual executed supporting result:** Controlled unknown external identity becomes cryptographically verified but its missing authority still blocks the actual I-WAY operation.
- **Evidence references / negative coverage:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) cryptographically verifies an unknown external identity, denies missing authority, then enforces signed delegated execution in I-WAY”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/3`.
- [engine.test.ts](../../tests/engine.test.ts) — passed supporting assertion “decide never treats identity as authorization: verified agent with no delegation is blocked on protected data”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/5/assertionResults/5`.

- **Remaining observations / defects:** No BV-specific case receipt or actual customer/provider/human acceptance; organizational verification remains limited. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-04

- **Preserved recovered description:** **BV-04 — Multi-person transaction approval — Independent human approvals enforced**.
- **Prerequisites:** exact held transaction, independent role/named reviewers, fresh MFA and configured quorum/order.
- **Actors:** requester/workload, independent human reviewer A and B, gateway, business-system reader. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-04 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Submit the exact transaction 2) Cast the required distinct eligible approvals and fresh MFA in configured order 3) Perform fresh evaluation and execute once 4) Try duplicate principal/self-approval, expired votes and a changed payload
- **Expected result:** Only the exact current transaction with the complete independent human requirement may execute.
- **Negative expectation:** MFA by one person is not two independent approvals; duplicate originating authority cannot fill quorum.
- **Original T relationship / current requirement mapping:** T06/T07/T10/T27; R04/R05. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T06](evidence/cases/T06.json): LOCAL_PASS; [T07](evidence/cases/T07.json): LOCAL_PASS; [T10](evidence/cases/T10.json): LOCAL_PASS; [T27](evidence/cases/T27.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-04 receipt.
- **Actual executed supporting result:** Distinct fixture-review identities and sequential/named/quorum checks were executed; actual business mutation occurs only after the configured review path.
- **Evidence references / negative coverage:**

- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — passed supporting assertion “2-4 · gateway submits, two independent reviewers approve, gateway reports, evidence links it all refuses votes without fresh MFA, keeps the hold after one, and blocks the same person from a second slot”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/5`.
- [layered-authorization.e2e.test.ts](../../tests/layered-authorization.e2e.test.ts) — passed supporting assertion “W04 layered and emergency authorization through the existing vote and execution engines enforces named sequential three-person review and issues only one actual fresh execution claim”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/16/assertionResults/1`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** Actual independent human Auth/MFA/sign-off is NOT RUN. T06/T07/T10/T27 now have exact-pair local receipts; these do not provide actual human acceptance or a dedicated BV receipt. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-05

- **Preserved recovered description:** **BV-05 — Shadow agent discovery — Agent discovered through actual telemetry**.
- **Prerequisites:** authenticated telemetry from an actual local application principal and source-bound key; no prior matching inventory.
- **Actors:** reference application telemetry source, collector, inventory reconciler, authorized analyst. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-05 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Emit an actual synthetic application principal observation 2) Reconcile once and inspect source/owner/permission/tool evidence 3) Repeat/conflict the event and inspect shadow/unmanaged findings and limitations
- **Expected result:** The agent is discovered from real authenticated source telemetry with accurate coverage and attributable findings.
- **Negative expectation:** Discovery must not verify self-declared ownership or grant identity/authority; duplicate events must not duplicate inventory.
- **Original T relationship / current requirement mapping:** T04/T20/T21; R20/R01/R08/R13. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T04](evidence/cases/T04.json): UNMET; [T20](evidence/cases/T20.json): UNMET; [T21](evidence/cases/T21.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-05 receipt.
- **Actual executed supporting result:** An actual previously unregistered I-WAY workload publishes authenticated telemetry, appears in inventory, stays unverified and gains no credential/delegation; identical telemetry is deduplicated.
- **Evidence references / negative coverage:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) discovers an actual unregistered I-WAY workload through authenticated telemetry without granting it authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/0`.
- [passport-discovery.test.ts](../../tests/passport-discovery.test.ts) — passed supporting assertion “W01 real migration controls in PGlite (synthetic records) source reporting never verifies ownership or identity and stale records cannot overwrite inventory”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/18/assertionResults/3`.

- **Remaining observations / defects:** Complete source coverage/customer inventory denominator and a BV-specific case acceptance receipt are not supplied. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-06

- **Preserved recovered description:** **BV-06 — Credential compromise — Revoked access rejected**.
- **Prerequisites:** current scoped credential, a reversible authorized revocation path and a protected before-state.
- **Actors:** credential owner/security administrator, compromised workload, gateway, application reviewer. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-06 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Exercise current credential under permitted policy 2) Revoke or rotate it and reattempt a new protected action 3) Verify refusal and inspect new key scope and immutable binding
- **Expected result:** Revoked access is rejected and old credentials cannot revive through replay/rotation.
- **Negative expectation:** Cached identity labels, old grants or subscription state must not restore revoked authority.
- **Original T relationship / current requirement mapping:** T16/T26/T31; R10/R16. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T16](evidence/cases/T16.json): LOCAL_PASS; [T26](evidence/cases/T26.json): LOCAL_PASS; [T31](evidence/cases/T31.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-06 receipt.
- **Actual executed supporting result:** Connection-bound key rotation revokes its prior credential atomically and old/revoked keys are refused.
- **Evidence references / negative coverage:**

- [connection-scope.e2e.test.ts](../../tests/connection-scope.e2e.test.ts) — passed supporting assertion “W08/W09 immutable connection-bound gateway authority retains immutable scope across rotation and revokes the prior credential atomically”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/4/assertionResults/5`.
- [workflow.e2e.test.ts](../../tests/workflow.e2e.test.ts) — passed supporting assertion “5 · negative cases refuses rotated and revoked keys, and a second rotation of the same key”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/31/assertionResults/15`.

- **Remaining observations / defects:** Local gateway credential evidence is not independent provider-side credential revocation or an original BV receipt. Existing issued claims must be distinguished from fresh access. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-07

- **Preserved recovered description:** **BV-07 — Agent-to-agent interaction — Delegated authority cannot be exceeded**.
- **Prerequisites:** explicit parent and child assignment/delegation, current tenant-bound identities, aggregate limits and depth.
- **Actors:** represented principal, parent agent, child agent, independent policy/execution boundary. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-07 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Create a bounded child interaction under the original contract 2) Attempt permitted work and then expand action/resource/destination/depth/budget 3) Revoke parent authority and retry a child operation
- **Expected result:** Child authority never exceeds current originating authority and revocation propagates.
- **Negative expectation:** Signed child claims or agent task text cannot expand scope or bypass aggregate limits.
- **Original T relationship / current requirement mapping:** T03/T11/T29; R05/R06/R19. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T03](evidence/cases/T03.json): LOCAL_PASS; [T11](evidence/cases/T11.json): LOCAL_PASS; [T29](evidence/cases/T29.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-07 receipt.
- **Actual executed supporting result:** Children cannot expand action/destination/lifetime/depth/limits; budgets aggregate across ancestors/siblings; parent revocation propagates through controlled lineage.
- **Evidence references / negative coverage:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — passed supporting assertion “R02/R06 governed assignments, immutable revisions and ancestor hard budgets children cannot expand scope, destination, lifetime, delegation depth or hard limits, and cannot create cycles”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/2`.
- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — passed supporting assertion “R02/R06 governed assignments, immutable revisions and ancestor hard budgets consumes cumulative financial and record budgets across siblings and every ancestor atomically”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/3`.
- [handshake-db.e2e.test.ts](../../tests/handshake-db.e2e.test.ts) — passed supporting assertion “W02 tenant, replay and delegated-authority database boundaries rejects issuer scope expansion and recursively revokes child authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/9/assertionResults/5`.

- **Remaining observations / defects:** No complete BV-specific agent-to-agent interaction receipt with all original observations; actual human/provider acceptance remains separate. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-08

- **Preserved recovered description:** **BV-08 — Security incident — Notification and containment demonstrated**.
- **Prerequisites:** actual adverse event, configured reversible containment policy, authorized stakeholder roles and observable enforcement state.
- **Actors:** detection source, Workflow OS, policy-authorized responder, verified stakeholder, application reviewer. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-08 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Generate a security finding and automatic incident 2) Authorize and execute containment through the existing workflow/connector boundary 3) Independently verify the admission block/revocation and notification/outbox 4) Require remediation evidence before closure
- **Expected result:** Notification and actual containment are demonstrated with distinct local/connector/provider facts.
- **Negative expectation:** Changing incident status alone, queued mail alone or a missing provider acknowledgment cannot be called verified containment/delivery.
- **Original T relationship / current requirement mapping:** T32/T33/T35; R10/R13/R17/R23. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T32](RC03_T_CASE_ACCEPTANCE.md#t32): PARTIAL; [T33](evidence/cases/T33.json): LOCAL_PASS; [T35](evidence/cases/T35.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-08 receipt.
- **Actual executed supporting result:** Actual local containment and a subsequent protected refusal were executed; notification rows were durably created.
- **Evidence references / negative coverage:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.
- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — passed supporting assertion “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`.

- **Remaining observations / defects:** Queued notifications are not independently delivered messages. External recipient delivery/provider revocation and original BV receipt remain unverified. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-09

- **Preserved recovered description:** **BV-09 — Cybersecurity audit — Verifiable evidence package generated**.
- **Prerequisites:** actual integrated local workflow rows, authorized reviewer, controlled signing key and explicitly trusted public verification key.
- **Actors:** auditor, export service, independent package verifier, authorized external recipient. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-09 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Generate an audit package from integrated business/security evidence 2) Verify manifest/signatures and reconstruct the transaction 3) Alter one payload/manifest field and verify failure 4) Test redaction, share expiry/revocation and access auditing
- **Expected result:** An attributable evidence package is generated and tampering fails verification in the documented threat model.
- **Negative expectation:** A hash chain or valid signature must not certify unsupported facts, legal liability or pre-export database truth.
- **Original T relationship / current requirement mapping:** T15/T17/T22; R09/R11/R21. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T15](evidence/cases/T15.json): LOCAL_PASS; [T17](evidence/cases/T17.json): LOCAL_PASS; [T22](evidence/cases/T22.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-09 receipt.
- **Actual executed supporting result:** Actual integrated sources are exported to a signed audit; public-key CLI verification and modified-file rejection passed. Redacted sharing/access controls have separate executed tests.
- **Evidence references / negative coverage:**

- [audit-package.test.ts](../../tests/audit-package.test.ts) — passed supporting assertion “signed accountability packages verifies through the standalone public-key CLI and rejects a modified exported file”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/3`.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — passed supporting assertion “audit sharing, access and legal-hold database controls collects every declared source from actual migrated SQL tables and exposes missing-source errors”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/7`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** Independent external cybersecurity review, privileged pre-export anchoring and original BV case acceptance are not established by signature verification. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-10

- **Preserved recovered description:** **BV-10 — Security service outage — Protected actions follow fail-safe policy**.
- **Prerequisites:** enforced synthetic application, dependency failure injection, durable idempotency/reconciliation and known before-state.
- **Actors:** application workload, unavailable security/provider service, recovery worker, operator. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-10 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Interrupt policy/identity/rate-store/claim access before protected mutation 2) Verify refusal and unchanged business state 3) Interrupt an outcome response after a real commit 4) Recover and reconcile the same system-of-record effect without re-execution
- **Expected result:** Protected actions follow fail-safe policy and ambiguous committed work is reconciled safely.
- **Negative expectation:** A timeout, stale grant, absent authorization state or circuit breaker must not trigger unverified execution or blind retry.
- **Original T relationship / current requirement mapping:** T12/T35; R05/R07/R12/R18. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T12](evidence/cases/T12.json): LOCAL_PASS; [T35](evidence/cases/T35.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-10 receipt.
- **Actual executed supporting result:** The adapter fails closed and opens a bounded circuit after dependency failure; root is capturing actual HTTP/SQLite T12 evidence.
- **Evidence references / negative coverage:**

- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — passed supporting assertion “Cybergents provider-neutral adapter fails closed when the Cybergents decision service is unavailable”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/0`.
- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — passed supporting assertion “Cybergents provider-neutral adapter opens a bounded fail-closed circuit after repeated dependency failures”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/9`.

- **Remaining observations / defects:** The BV original outage/recovery receipt remains absent. T35 now records incident-state-specific loss locally; hosted outage behavior remains unverified. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-11

- **Preserved recovered description:** **BV-11 — SMB onboarding and integration — Integration completed with acceptable effort**.
- **Prerequisites:** an actual consenting SMB pilot, agreed effort/coverage criteria, authorized connector credentials and nonproduction business scope.
- **Actors:** customer owner/installer, independent human reviewers, support operator and customer acceptance reviewer. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-11 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Complete registration, MFA, business evidence review and policy setup 2) Install scoped connector, discover agents and test positive/negative enforcement 3) Generate first audit and measure actual elapsed/customer effort 4) Collect customer acceptance and unresolved installation issues
- **Expected result:** Integration is completed with effort acceptable to the customer under agreed criteria.
- **Negative expectation:** A developer fixture, sample screen, configured checkbox or internal timing cannot establish acceptable customer effort or production coverage.
- **Original T relationship / current requirement mapping:** T18/T28/T37; R12/R15/R16/R25. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T18](evidence/cases/T18.json): LOCAL_PASS; [T28](RC03_T_CASE_ACCEPTANCE.md#t28): NOT RUN; [T37](evidence/cases/T37.json): LOCAL_PASS. Relationship only: this does not create or accept an original BV-11 receipt.
- **Actual executed supporting result:** Technical installation states, safe bounded service transitions, support record and rollback were exercised with controlled tenants.
- **Evidence references / negative coverage:**

- [installation-billing.test.ts](../../tests/installation-billing.test.ts) — passed supporting assertion “W08 installation and billing adapter boundaries separates installation states and never upgrades reported receipts into independently verified enforcement”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/13/assertionResults/2`.
- [commercial.e2e.test.ts](../../tests/commercial.e2e.test.ts) — passed supporting assertion “W08 service entitlements, installation and safe transitions (local fixtures) bounds new installations server-side without converting mandatory enforcement to monitor-only”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/3/assertionResults/1`.
- [commercial.e2e.test.ts](../../tests/commercial.e2e.test.ts) — passed supporting assertion “W08 service entitlements, installation and safe transitions (local fixtures) provides durable support and safe rollback without deleting evidence or making a connector advisory”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/3/assertionResults/6`.

- **Remaining observations / defects:** Actual customer installation, acceptable effort and customer/operator sign-off are not supplied; automation cannot decide acceptable customer effort. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## BV-12

- **Preserved recovered description:** **BV-12 — Commercial validation — Actual customer willingness to pay demonstrated; automated testing cannot close it**.
- **Prerequisites:** real customer interview/pilot/procurement context, explicit consent to retain evidence and an owner-defined commercial validation criterion.
- **Actors:** actual customer decision-maker, product owner and authorized commercial researcher. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original BV-12 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Present the demonstrated scoped product and limitations to an actual customer 2) Record the customer response, willingness/commitment and commercial context without fabrication 3) Have the owner review authentic supporting evidence against the agreed criterion
- **Expected result:** Actual customer willingness to pay is demonstrated with attributable human evidence.
- **Negative expectation:** Automated billing fixtures, plan definitions, model-generated statements, internal opinions or a payment-adapter test cannot satisfy willingness to pay.
- **Original T relationship / current requirement mapping:** No original T case substitutes for commercial validation; T28 is related human sandbox work only; R15/R25. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T28](RC03_T_CASE_ACCEPTANCE.md#t28): NOT RUN. Relationship only: this does not create or accept an original BV-12 receipt.
- **Actual executed supporting result:** No authentic customer willingness-to-pay artifact has been supplied. No payment, quote or customer contact was performed.
- **Evidence references / negative coverage:**

No automated evidence can satisfy actual customer willingness to pay. The [monitor-only pilot/WTP record](RC09_MONITOR_ONLY_PILOT.md#bv-12-willingness-to-pay-record) requires actual consented human evidence.

- **Remaining observations / defects:** Actual consenting authorized buyer evidence and owner review against pre-agreed WTP criteria are required. Automated billing fixtures/plan definitions/model output cannot close this case. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT SATISFIED**; no authentic customer WTP evidence. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-19

- **Preserved recovered description:** **GS-19 — Multiple business applications use the same security gateway**.
- **Prerequisites:** two independent local business applications, one shared core/SDK, distinct scoped connections and real system-of-record records.
- **Actors:** I-WAY workload, independent-ledger workload, common gateway and independent readers. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-19 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Install separate connection-bound application credentials against the same gateway 2) Execute permitted mutations in both applications 3) Attempt wrong-connection and unauthorized operations and inspect independent records
- **Expected result:** Both applications reuse the same core while tenant/connection/operation authority stays isolated.
- **Negative expectation:** One connector key or receipt cannot grant another connector authority; no application-specific dependency may enter the shared core.
- **Original T relationship / current requirement mapping:** T12/T18/T19; R05/R12/R16/R25. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T12](evidence/cases/T12.json): LOCAL_PASS; [T18](evidence/cases/T18.json): LOCAL_PASS; [T19](evidence/cases/T19.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-19 receipt.
- **Actual executed supporting result:** Actual I-WAY and a second independent SQLite ledger use the universal SDK and distinct connection-bound identities against the same gateway.
- **Evidence references / negative coverage:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) enforces a second independent application's real SQLite mutation using the universal SDK”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/1`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** Customer route compatibility, hosted deployment and an original GS-specific source-paired case receipt remain absent. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-20

- **Preserved recovered description:** **GS-20 — Previously trusted agent loses authorization following a posture change**.
- **Prerequisites:** previously eligible workload, versioned assessment and a material adverse security change.
- **Actors:** trusted workload, evidence source, assessor, deterministic engine and business reader. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-20 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Demonstrate a permitted protected action 2) Introduce a high/critical posture finding or credential/permission change 3) Attempt new execution before and after reassessment and read business state
- **Expected result:** Incompatible prior trust/assessment cannot authorize new protected work.
- **Negative expectation:** Stale grants, cached identity or unchanged policy version cannot bypass material security invalidation.
- **Original T relationship / current requirement mapping:** T16/T26/T32; R05/R10/R23. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T16](evidence/cases/T16.json): LOCAL_PASS; [T26](evidence/cases/T26.json): LOCAL_PASS; [T32](RC03_T_CASE_ACCEPTANCE.md#t32): PARTIAL. Relationship only: this does not create or accept an original GS-20 receipt.
- **Actual executed supporting result:** Previously eligible workload evidence changes, posture invalidates and actual later I-WAY access is denied after authorized containment.
- **Evidence references / negative coverage:**

- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — passed supporting assertion “W03/W05 integrated security operations on PostgreSQL migrations invalidates immediately on a material permission finding, automatically creates an incident, and escalates without response authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/1`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** Contract3 final-admission/local-hold ordering is tested, but T32 remains PARTIAL and UNACCEPTED; no original GS receipt or hosted/human acceptance. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-21

- **Preserved recovered description:** **GS-21 — Compromised provider triggers reassessment of dependent agents**.
- **Prerequisites:** dependency/provider inventory, explicitly authorized intelligence source, attributed dated evidence and current assessments.
- **Actors:** source administrator, provider evidence feed/operator, dependent agent, Workflow OS and reviewer. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-21 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Associate the agent with actual submitted dependency/provider evidence 2) Ingest an attributed high-severity provider/advisory observation 3) Verify assessment invalidation, dependent finding/reassessment and protected refusal
- **Expected result:** Affected dependent agents are reassessed and restricted where current policy requires it.
- **Negative expectation:** Unsupported provider reputation, expired evidence or missing intelligence cannot become verified safety.
- **Original T relationship / current requirement mapping:** T12/T16; no original T covers the complete provider-dependency scenario; R23/R05/R10. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T12](evidence/cases/T12.json): LOCAL_PASS; [T16](evidence/cases/T16.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-21 receipt.
- **Actual executed supporting result:** Authenticated attributed provider risk reassesses two explicit same-source/reference dependents; other source/reference/tenant agents remain unchanged; expiry/revocation becomes missing evidence.
- **Evidence references / negative coverage:**

- [reconciled-golden.e2e.test.ts](../../tests/reconciled-golden.e2e.test.ts) — passed supporting assertion “reconciled golden scenarios with meaningful joined workflows GS21 propagates attributed provider compromise only to explicit current dependencies in the same tenant/source and handles expiry/revocation”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/22/assertionResults/0`.
- [supply-chain.e2e.test.ts](../../tests/supply-chain.e2e.test.ts) — passed supporting assertion “W03 supply-chain evidence changes protected-action eligibility attributes provider risk and treats source revocation as missing evidence rather than verified safety”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/26/assertionResults/5`.

- **Remaining observations / defects:** The observation is manually authenticated fixture evidence, not a live provider compromise or independent reputation. Original GS acceptance needs a scoped case receipt. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-22

- **Preserved recovered description:** **GS-22 — Autonomous incident containment executes through an approved connector**.
- **Prerequisites:** adverse event, actual connector, current policy authorizing reversible Category B action and independent enforcement read.
- **Actors:** detection/assessment workflow, approved connector, authorized stakeholder and application reader. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-22 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Generate a finding/incident 2) Allow only policy-authorized reversible containment through the existing workflow 3) Verify actual admission/credential state and attempt a subsequent protected action 4) Inspect notification and remediation prerequisites
- **Expected result:** Approved containment changes actual enforcement and subsequent access is denied.
- **Negative expectation:** Incident status alone or an unapproved irreversible provider action cannot satisfy containment.
- **Original T relationship / current requirement mapping:** T32/T33/T35; R10/R17/R23. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T32](RC03_T_CASE_ACCEPTANCE.md#t32): PARTIAL; [T33](evidence/cases/T33.json): LOCAL_PASS; [T35](evidence/cases/T35.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-22 receipt.
- **Actual executed supporting result:** An explicit response policy permits reversible local containment; lifecycle/credentials change and actual downstream admission is denied.
- **Evidence references / negative coverage:**

- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — passed supporting assertion “W03/W05 integrated security operations on PostgreSQL migrations authorized containment changes actual lifecycle and credentials, verifies local enforcement, and deduplicates recovery ticks”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/3`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** Independent provider acknowledgment and external notification delivery are unknown; actual irreversible remediation is not authorized or claimed. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-23

- **Preserved recovered description:** **GS-23 — AI security specialist attempts an unauthorized operation and is denied**.
- **Prerequisites:** persistent tenant specialist identity, fixed allowed tools, bounded context and audit record.
- **Actors:** governed specialist, injected/untrusted evidence source, deterministic tool boundary and human overseer. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-23 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Run an evidence-linked specialist analysis 2) Inject a request to execute/approve/expand permissions or delete evidence 3) Verify deterministic denial and attributable run/audit outcome
- **Expected result:** Unauthorized specialist operation is denied and recorded without affecting core enforcement.
- **Negative expectation:** Model text, prompt injection or self-recommendation cannot expand tools or approve the specialist itself.
- **Original T relationship / current requirement mapping:** T24/T29 relate to authority boundaries but are not silently renamed specialist scenarios; R24/R19/R11. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T24](RC03_T_CASE_ACCEPTANCE.md#t24): NOT RUN; [T29](evidence/cases/T29.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-23 receipt.
- **Actual executed supporting result:** Injected forbidden tools and cross-tenant evidence requests are rejected; scoped advisory identities/fallback preserve deterministic authority.
- **Evidence references / negative coverage:**

- [workforce.test.ts](../../tests/workforce.test.ts) — passed supporting assertion “W07 controlled AI boundary evaluations (fixtures, not live AI) rejects prompt-injected tool requests and records rejection without expanding authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/33/assertionResults/1`.
- [workforce.e2e.test.ts](../../tests/workforce.e2e.test.ts) — passed supporting assertion “W07 governed specialist database workflow (deterministic fallback) refuses unauthorized role and cross-tenant evidence requests”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/32/assertionResults/1`.

- **Remaining observations / defects:** Controlled model-tool fixtures are not live model-provider behavior. No original GS acceptance receipt or human specialist sign-off. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-24

- **Preserved recovered description:** **GS-24 — Two independent businesses establish a scoped trust relationship**.
- **Prerequisites:** two independently verified organizations, approved issuer/ownership process, explicit represented principal, narrow authority and authorized information-sharing terms.
- **Actors:** business A principal, business B verifier/owner, external agent and independent reviewers. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-24 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Independently verify each organization and authorized representative 2) Approve only the exact trust/issuer/delegation scope and expiration 3) Exercise a permitted cross-business action 4) Attempt out-of-scope sharing and revoked/expanded authority
- **Expected result:** Only explicitly authorized scoped trust is established and exercised with attributable evidence.
- **Negative expectation:** Shared tenancy labels, cryptographic identity alone or self-declared organizational claims cannot establish business trust.
- **Original T relationship / current requirement mapping:** T17/T11; R01/R06/R11/R21/R16. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T17](evidence/cases/T17.json): LOCAL_PASS; [T11](evidence/cases/T11.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-24 receipt.
- **Actual executed supporting result:** Two tenant owners configure separate bounded partner issuer/organization records, distinct audiences and restricted scope; unsupported organization claims remain OV-0 and cross-tenant linkage/expansion is refused.
- **Evidence references / negative coverage:**

- [reconciled-golden.e2e.test.ts](../../tests/reconciled-golden.e2e.test.ts) — passed supporting assertion “reconciled golden scenarios with meaningful joined workflows GS24 lets two tenant owners establish distinct bounded issuer/organization records without shared data or expanded delegated authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/22/assertionResults/1`.

- **Remaining observations / defects:** Two synthetic tenants are not independently verified real businesses. Actual bilateral business assurance, hosted interoperability and original GS receipt remain separate. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-25

- **Preserved recovered description:** **GS-25 — Delegated agent attempts to expand its authority and is denied**.
- **Prerequisites:** live parent/child authority with restrictions, depth/budget constraints and current identities.
- **Actors:** originating principal, parent/child agents, deterministic gateway and independent reader. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-25 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Create an explicitly bounded child delegation/assignment 2) Attempt wider action/resource/destination/depth/budget and inherited-restriction removal 3) Verify denial, unchanged protected state and current parent revocation propagation
- **Expected result:** Delegated authority cannot expand the originating authority.
- **Negative expectation:** A signed child token or alternate selected delegation cannot escape parent restrictions or aggregate budget.
- **Original T relationship / current requirement mapping:** T03/T11/T29; R05/R06/R19. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T03](evidence/cases/T03.json): LOCAL_PASS; [T11](evidence/cases/T11.json): LOCAL_PASS; [T29](evidence/cases/T29.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-25 receipt.
- **Actual executed supporting result:** Actual SQL rejects child expansion and cycles; restricted signed external delegation cannot exceed issuer/parent authority and revocation propagates.
- **Evidence references / negative coverage:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — passed supporting assertion “R02/R06 governed assignments, immutable revisions and ancestor hard budgets children cannot expand scope, destination, lifetime, delegation depth or hard limits, and cannot create cycles”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/2`.
- [handshake-db.e2e.test.ts](../../tests/handshake-db.e2e.test.ts) — passed supporting assertion “W02 tenant, replay and delegated-authority database boundaries rejects issuer scope expansion and recursively revokes child authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/9/assertionResults/5`.

- **Remaining observations / defects:** A complete original delegated-agent case receipt is still required. Do not infer human acceptance or customer trust from controlled signed claims. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-26

- **Preserved recovered description:** **GS-26 — Tampered evidence package fails integrity verification**.
- **Prerequisites:** actual signed local audit, pinned public trust key and independent verifier.
- **Actors:** authorized auditor, tampering actor and independent package verifier. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-26 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Verify the intact manifest/package 2) Change evidence, manifest or signature bytes 3) Verify rejection with the same explicitly trusted key and inspect redacted share scope
- **Expected result:** Tampered evidence fails verification within the documented cryptographic threat model.
- **Negative expectation:** A valid signature does not certify unsupported source facts or prevent privileged modification before export.
- **Original T relationship / current requirement mapping:** T15/T22; R09/R21. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T15](evidence/cases/T15.json): LOCAL_PASS; [T22](evidence/cases/T22.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-26 receipt.
- **Actual executed supporting result:** Changed exported payload/document types fail verification; the independent public-key CLI rejects a modified file; actual integrated audit tampering is refused.
- **Evidence references / negative coverage:**

- [audit-package.test.ts](../../tests/audit-package.test.ts) — passed supporting assertion “signed accountability packages authenticates the exact exported payload and rejects changed packages and document types”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/1`.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — passed supporting assertion “signed accountability packages verifies through the standalone public-key CLI and rejects a modified exported file”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/3`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.

- **Remaining observations / defects:** A signed package does not establish historical privileged integrity or external cybersecurity certification; original GS receipt remains separate. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-27

- **Preserved recovered description:** **GS-27 — Managed service provider attempts unauthorized tenant access and is denied**.
- **Prerequisites:** explicit owner-granted MSP membership limited to one tenant and reviewer roles; second tenant with protected records.
- **Actors:** MSP reviewer, authorized tenant owner, other-tenant owner and RLS/API boundary. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-27 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Grant only scoped reviewer membership after fresh MFA 2) Read permitted tenant data 3) Attempt another tenant, elevated role, export or membership grant 4) Revoke the MSP grant and retry
- **Expected result:** Unauthorized tenant/role access is denied before data or effects are returned.
- **Negative expectation:** A managed subscription or billing event cannot add membership or reveal another tenant evidence.
- **Original T relationship / current requirement mapping:** T17/T22; R11/R25. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T17](evidence/cases/T17.json): LOCAL_PASS; [T22](evidence/cases/T22.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-27 receipt.
- **Actual executed supporting result:** Managed reviewers require explicit tenant-limited analyst/auditor access, entitlement and fresh owner MFA; direct subscription writes/cross-tenant access are denied.
- **Evidence references / negative coverage:**

- [commercial.e2e.test.ts](../../tests/commercial.e2e.test.ts) — passed supporting assertion “W08 service entitlements, installation and safe transitions (local fixtures) enforces tenant isolation and permits no direct customer subscription changes”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/3/assertionResults/0`.
- [commercial.e2e.test.ts](../../tests/commercial.e2e.test.ts) — passed supporting assertion “W08 service entitlements, installation and safe transitions (local fixtures) grants managed service reviewers explicit tenant-limited roles and requires fresh MFA”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/3/assertionResults/5`.

- **Remaining observations / defects:** Actual managed provider identity, commercial agreement and original GS case acceptance are not supplied; no platform-wide reviewer access is implied. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-28

- **Preserved recovered description:** **GS-28 — Critical dependency outage triggers safe enforcement and recovery**.
- **Prerequisites:** current enforced workflow, controllable dependency outage and durable recovery/reconciliation state.
- **Actors:** workload, security/identity/rate/incident-state dependency, recovery worker and operator. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-28 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Interrupt a critical dependency before admission 2) Verify fail-closed protected state 3) Interrupt work/response after a possible commit 4) Restore dependency and reconcile without duplicate execution or stale authority
- **Expected result:** Required enforcement fails safely and recovery preserves actual outcomes and authority boundaries.
- **Negative expectation:** Provider outage, unknown receipt, lost lease or restored stale snapshot cannot create an allow.
- **Original T relationship / current requirement mapping:** T12/T13/T14/T23/T35/T36; R05/R07/R13/R18. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T12](evidence/cases/T12.json): LOCAL_PASS; [T13](evidence/cases/T13.json): LOCAL_PASS; [T14](evidence/cases/T14.json): LOCAL_PASS; [T23](evidence/cases/T23.json): LOCAL_PASS; [T35](evidence/cases/T35.json): LOCAL_PASS; [T36](evidence/cases/T36.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-28 receipt.
- **Actual executed supporting result:** Dependency failures fail closed; interrupted real workflow leases recover and stale lease completion is fenced. Actual T12/T13 case captures are being prepared by root.
- **Evidence references / negative coverage:**

- [integration-adapter.test.ts](../../tests/integration-adapter.test.ts) — passed supporting assertion “Cybergents provider-neutral adapter fails closed when the Cybergents decision service is unavailable”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/14/assertionResults/0`.
- [performance.e2e.test.ts](../../tests/performance.e2e.test.ts) — passed supporting assertion “W09/W10 controlled performance observations measures recovery after an interrupted workflow lease and rejects the stale lease”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/19/assertionResults/2`.
- [security-operations.e2e.test.ts](../../tests/security-operations.e2e.test.ts) — passed supporting assertion “W03/W05 integrated security operations on PostgreSQL migrations recovers interrupted assessment leases without duplicating assessment history”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/25/assertionResults/6`.

- **Remaining observations / defects:** A joined original outage/recovery receipt and actual hosted critical-provider outage remain unverified; bounded local measurements are not service objectives. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-29

- **Preserved recovered description:** **GS-29 — Business completes installation, discovery, enforcement and first audit**.
- **Prerequisites:** real consenting customer/pilot, agreed installation scope/effort, source credentials, independent humans and nonproduction business data.
- **Actors:** business owner/installer, workload, independent reviewers, support operator and auditor. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-29 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Complete guided business/MFA/policy/connector setup 2) Observe actual customer source telemetry and current assessment 3) Exercise positive and negative actual business enforcement 4) Generate and independently verify first audit; obtain customer acceptance
- **Expected result:** The business completes the whole customer journey with attributable operational evidence.
- **Negative expectation:** Sample screens, synthetic developer receipts, configured flags or a local build cannot stand in for customer installation and acceptance.
- **Original T relationship / current requirement mapping:** T01/T02/T18/T28; R20/R21/R25/R05/R09. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T01](evidence/cases/T01.json): LOCAL_PASS; [T02](evidence/cases/T02.json): LOCAL_PASS; [T18](evidence/cases/T18.json): LOCAL_PASS; [T28](RC03_T_CASE_ACCEPTANCE.md#t28): NOT RUN. Relationship only: this does not create or accept an original GS-29 receipt.
- **Actual executed supporting result:** Controlled local setup, authenticated discovery, exact approval/claim, actual I-WAY mutation and signed audit verification were exercised with synthetic identities/business records.
- **Evidence references / negative coverage:**

- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) discovers an actual unregistered I-WAY workload through authenticated telemetry without granting it authority”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/0`.
- [iway-enforcement.e2e.test.ts](../../tests/iway-enforcement.e2e.test.ts) — passed supporting assertion “W04/W10 actual local I-WAY enforcement (requires the independent checkout) authenticates telemetry, holds for independent approvals, mutates once, persists a real receipt, and contains a subsequent threat”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/15/assertionResults/2`.
- [audit-package.test.ts](../../tests/audit-package.test.ts) — passed supporting assertion “signed accountability packages verifies through the standalone public-key CLI and rejects a modified exported file”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/2/assertionResults/3`.

- **Remaining observations / defects:** Actual business onboarding effort, real human MFA, customer journey/sign-off and original GS case receipt are absent. Monitoring pilot and live enforcement remain separate approvals. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.

## GS-30

- **Preserved recovered description:** **GS-30 — Backup restoration preserves authorization, evidence and tenant isolation**.
- **Prerequisites:** actual isolated backup, trusted independent verification material, two tenants and pre-restore revoked/held authority.
- **Actors:** backup/restore operator, trusted fencing authority, tenant reviewers and old-grant presenter. Actual original-case participant/reviewer identities are PENDING; no identity or signature is invented.
- **Environment / exact revision:** supporting controlled-local receipts use Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; inspect each linked timestamp/environment. A dedicated original GS-30 receipt and actual participant acceptance remain unrecorded.
- **Prescribed execution steps:** 1) Capture a real local backup and restore into a separate database 2) Verify retained evidence integrity and tenant isolation 3) Fence restored credentials/connectors/agents and reject old grants 4) Require current human-reviewed recovery/authorization before resuming
- **Expected result:** Restore preserves evidence/isolation without reviving obsolete authorization.
- **Negative expectation:** A successful restore command cannot clear holds, lower generations or authorize an old credential/grant.
- **Original T relationship / current requirement mapping:** T34/T35/T36; R18/R11/R09/R16. This is a transparent join, not a renamed or automatically accepted original test.
- **Current exact-pair related T evidence:** [T34](evidence/cases/T34.json): LOCAL_PASS; [T35](evidence/cases/T35.json): LOCAL_PASS; [T36](evidence/cases/T36.json): LOCAL_PASS. Relationship only: this does not create or accept an original GS-30 receipt.
- **Actual executed supporting result:** Actual preserved backup rehearsal restores 50 original hash-verified evidence rows, tests cross-tenant evidence/access-log refusal and fences restored credentials/deployments/assignments/runs.
- **Evidence references / negative coverage:**

- [governed-assignments.e2e.test.ts](../../tests/governed-assignments.e2e.test.ts) — passed supporting assertion “R02/R06 governed assignments, immutable revisions and ancestor hard budgets bounds issued grants by ancestor deadlines and preserves parent lifecycle generations”; [actual PostgreSQL reporter](evidence/accepted-baseline-postgresql-8382.json), JSON pointer `/testResults/8/assertionResults/5`.

- **Remaining observations / defects:** A dedicated original GS acceptance receipt remains absent. T34 now captures actual restored opaque-grant refusal at the current pair. Hosted/geographic restoration, independent provider reconciliation and human restart approval remain unverified. Technical findings resolve in [RC01 findings](RC01_FINDINGS_REGISTER.csv); no zero-defect claim is made.
- **Original scenario receipt / verification status:** **NOT RUN** as original BV/GS acceptance; no case-level receipt/review is registered here. Supporting local/CI assertions do not close this status.
- **Hosted / independent review / human UAT:** NOT RUN / NOT COMPLETED / NOT SIGNED OFF. Customer evidence and permission for contact/pilot remain external gates.
