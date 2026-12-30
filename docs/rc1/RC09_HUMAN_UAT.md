# RC09 human UAT package

**Prepared; all 14 journeys are NOT RUN by actual human testers. No tester identity or sign-off has been supplied.** Controlled JWT/MFA fixtures, headless browser checks and CI are supporting engineering evidence, not human acceptance. The [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns release status; actual tester selection/access and staging prerequisites belong only to [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md).

The current candidate is Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; after runtime/control freeze `8815`, the source timestamp label changed to ISO8601 and its browser expected-text assertion was corrected; all control/database code is unchanged. Before actual human execution use the finalized [manifest](RC04_RELEASE_MANIFEST.json) and [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md) for exact source/digests and source-specific verification. Earlier `572a50c`/CI49448869162 and retained `8815` captures remain historical engineering support. Record actual running pair/migrations/runbook; no pending, hosted or human journey is inferred.

Current original-case dispositions are receipt-driven in the [T register](RC03_T_CASE_ACCEPTANCE.md); no target count is predetermined here. T04/T20 now have source-frozen LOCAL_PASS [case receipts](gap-closure/evidence/8815b5693c9b6e11b0b8bc38bd2fdc705075f789/run-01/cases/) and nine real Chromium SSR screenshots; earlier UNMET receipts remain retained. The browser evidence uses actual SQL-backed components, fixture Auth and controlled observation time, with no hydrated/real sign-in or human acceptance claim. T32 remains **UNACCEPTED and an RC1 release blocker**. Owner-approved [T24/T30 deferrals](gap-closure/OWNER_SCOPE_DECISIONS.json) preserve NOT RUN and original requirements/applicability; neither case is accepted or N/A. Actual T28 and all human journeys remain NOT RUN.

The prepared [T28 local sandbox](gap-closure/T28_LOCAL_SANDBOX.md), [business-owner runbook](gap-closure/T28_BUSINESS_OWNER_RUNBOOK.md), [operator runbook](gap-closure/T28_OPERATOR_RUNBOOK.md) and [unsigned sign-off form](gap-closure/T28_SIGNOFF_TEMPLATE.md) provide concrete local installation, real MFA, two-person approval, allowed/denied operation, containment/ACK, fallback, reconciliation, recovery-quarantine and audit instructions. Real local Auth/PostgREST/TOTP is not demonstrated: installed executables alone and the PostgreSQL fixture harness are insufficient. Actual people/access and that environment remain under existing EXT-07, without a second roster. Hosted validation remains BLOCKED and no new infrastructure is authorized by this preparation.

The sandbox now has one [ordered startup/preflight procedure](gap-closure/T28_LOCAL_SANDBOX.md#single-startup-procedure), all [17 mandatory human coverage rows](gap-closure/T28_LOCAL_SANDBOX.md#seventeen-required-human-steps), explicit reset/cleanup/troubleshooting, and a [15-item Auth/MFA classification matrix](gap-closure/AUTH_MFA_ASSURANCE.md). `node scripts/t28-preflight.mjs` is read-only release tooling: enumerated source/SDK integrity and a TCP listener never establish login, MFA or actual human acceptance. No real local provider is currently demonstrated; account recovery, session revocation/expiration and human-account suspension remain explicit real-provider verification gaps. T28 and all 14 journeys remain NOT RUN.

Use the [current T register](RC03_T_CASE_ACCEPTANCE.md), [actual case receipts](evidence/cases/), [Evidence_Log](../../kit/Evidence_Log.csv), [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and [receipt-driven finalizer](../../scripts/finalize-rc1-case-evidence.mjs). The finalizer records evidence; it does not approve an external case or release.

## Eight participant roles

| Human persona | Minimum intended access | Independence and limits | Journeys |
|---|---|---|---|
| Business owner | Workspace owner in the approved synthetic tenant | Accountable for scope, consent applicability, onboarding/offboarding; ownership does not substitute for independent business approvals | 01, 02, 04, 06, 08, 12, 14 |
| Security administrator | `security_admin` | Reviews issuers, identity, security policy, revocation and response within assigned tenant; fresh MFA for sensitive changes | 01, 04, 05, 07, 09, 10, 13 |
| Security analyst | `analyst` | Reads/investigates and proposes review; cannot grant authority or execute privileged changes | 03, 07, 10, 13 |
| Independent approver | Current `approver` or explicitly required named/role slot | At least two distinct real accounts where quorum requires it; neither requester/self nor duplicate originating authority counts twice | 06, 08 |
| Integration administrator | `integration_admin` | Configures assigned connector and connection-bound keys; cannot use that access as business approval | 02, 03, 09, 13, 14 |
| External agent operator | Approved nonproduction workload identity; no automatic tenant staff role | Can present only its scoped claims; owner/security administrator controls trusted issuer/organization records | 05, 07 |
| Authorized audit reviewer | `auditor` in the approved tenant or a deliberately scoped expiring share | Read-only; independent verification uses separately pinned public keys; no cross-tenant access | 04, 11, 12 |
| Managed security provider | Explicit owner-granted `analyst`/`auditor` membership in the selected tenant and applicable service entitlement | No global tenant access; current implementation does not grant provider owner/security-admin powers | 03, 11, 13, 14 |

These are role assignments to be made, not a roster of appointed people. Store the real account subject and authorization evidence in access-controlled test records. A single person changing roles cannot satisfy a two-person independence check.

## Run prerequisites and evidence rules

1. Confirm the approved isolated **local** human sandbox, compatible running pair/migrations and genuine Auth/PostgREST/TOTP. Follow T28 preflight; actual accounts and independent authenticators are required. Hosted staging remains a separate blocked gate and cannot be substituted with another application's project. Configure only approved local notification handling; queued/disabled delivery is not delivered-provider evidence. Older previews/health responses alone are insufficient. Check RC05/RC06 and [external blockers](EXTERNAL_BLOCKERS.md).
2. Use synthetic business records and consenting test accounts. No live customer enforcement, production writes, reusable credentials in screenshots, private signing keys, TOTP seed or six-digit code in evidence. Capture successful MFA method/time and redacted identity references, not the secret.
3. Assign a test facilitator and an independent observer. Record before-state from the business system independently of runtime success claims. Treat outcome API assertions as reported until matched to actual system-of-record evidence.
4. Record exact tenant, connection, agent/deployment/version, assignment/revision/run, policy version, canonical proposal hash, request, claim/attempt and receipt identifiers where applicable. Capture timestamps and redacted before/after state, screen recording/screenshots and relevant audit export.
5. Execute allowed and denied branches. If any protected mutation occurs without current authority, tenant isolation fails, evidence leaks or a stop becomes advisory, halt the journey and open a finding; never relax the controls to finish the script.
6. Use GO / LIMITED GO / NO-GO only as a signed human disposition for the tested scope. It does not authorize merge, production, paid activation or a customer pilot. Unexecuted or failed required steps cannot be signed as passed.

## Per-journey result form

Copy this form into a restricted immutable evidence record for each execution, then link its approved redacted reference back to the case register. All fields below are currently **PENDING / NOT RUN**.

| Required field | To be captured by the actual tester |
|---|---|
| UAT ID / execution ID / original scenario links | Stable journey ID, new execution identifier, T/BV/GS references below |
| Actual tester identity / authenticated subject / assigned role | Real person and current authorization evidence; identify independent participants separately |
| Facilitator / independent observer | Real person and review role |
| Environment / deployed revisions / migration manifest | Exact Cybergents/I-WAY pair, URL/tenant, manifest digest, applicable provider identity |
| Start/end timestamps / preconditions | Recorded times and evidence that each prerequisite held |
| Expected result / actual result / negative branch | Step-level observed result and independent business-state comparison |
| Evidence | Redacted screenshots, request/attempt/receipt references, source records, signed exports and independent verification output |
| Defects / residual uncertainty / support effort | Finding IDs, severity, action owner, actual effort and unresolved observations |
| Tester sign-off / observer review / timestamp | Actual signature or authenticated approval reference; no prefilled signature |
| Owner disposition and limited scope | Pending explicit review; original acceptance and release decisions remain separate |

## UAT-01 — Register a business and complete MFA

- **Actors/prerequisites:** business owner and security administrator; approved tenant/accounts and working nonproduction Auth/TOTP. Actual tester/observer identities: PENDING.
- **Steps:** sign in; create the authorized synthetic business workspace; enroll a real authenticator; complete a challenge; reload the authenticated workspace; attempt a sensitive owner/security action with a fresh challenge and then with an expired challenge.
- **Expected/negative:** correct tenant and current role are shown; fresh MFA permits only an otherwise authorized operation; stale MFA and another tenant are refused. Do not photograph the QR seed/code.
- **Capture:** registration and MFA readiness evidence, redacted account subject, challenge time/method, refusal response and tenant boundary. Exact deployment pair/environment: PENDING.
- **Trace:** T01/T17; [MFA UI](../../components/workspace/approval-mfa.tsx); [assignment API](../../app/api/v1/workspaces/[slug]/assignments/route.ts). No real MFA journey is established by controlled test JWTs.
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-02 — Install and authenticate an application connector

- **Actors/prerequisites:** integration administrator and business owner; isolated synthetic application, approved connection and secrets transfer route. Tester identities: PENDING.
- **Steps:** inventory the operation and alternative routes; create the dedicated connector; issue its connection-bound least-scope key; configure the synthetic application without logging the key; perform readiness check; submit authenticated telemetry; repeat against the wrong connection with the same key.
- **Expected/negative:** configured, observed and verified capabilities remain distinct; wrong-target calls fail; observation-only is visibly advisory and cannot authorize execution. Preserve any pre-existing mandatory gate.
- **Capture:** configuration/capability inventory, redacted key ID/prefix, readiness response, telemetry receipt, wrong-target denial and unchanged protected records. Deployment/environment: PENDING.
- **Trace:** T12/T18/T30/T37, BV-11; [installation specification](../W08_INSTALLATION_COMMERCIAL.md), [bound-key tests](../../tests/connection-scope.e2e.test.ts). REST scope tests do not certify an untested MCP connector.
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-03 — Discover and identify an internal agent

- **Actors/prerequisites:** security analyst, integration administrator, optionally the explicitly tenant-granted managed reviewer; genuine authenticated synthetic runtime observation. Identities: PENDING.
- **Steps:** trigger the runtime's observation; inspect the registry source, confidence, permissions/tools and observation time; resubmit the same event; send an older conflicting observation; inspect the finding and source coverage.
- **Expected/negative:** one source receipt for an identical event; conflict/stale input cannot overwrite newer state; discovery does not grant verified identity or authority. A managed reviewer cannot read another tenant.
- **Capture:** source event/key identifiers, receipt, inventory before/after, freshness and permission exposure, denied cross-tenant read. Environment/revisions: PENDING.
- **Trace:** T04/T20/T21, BV-05; [W01](../W01_DISCOVERY_PASSPORT_SPEC.md), [actual unregistered discovery](evidence/rc1-case-capture-postgresql.json).
- **New candidate supplement:** inspect actual authenticated lifecycle closure/earlier-step/replay through both cutoff views, and a genuinely waiting governed run's distinct stale/fresh observation history. [T04 source](../../tests/external-lifecycle.e2e.test.ts) and [T20 source](../../tests/observation-freshness.e2e.test.ts) supply engineering reproduction; their controlled private clock and fixture Auth are not human acceptance. A human-controlled clock exercise requires an authorized platform facilitator in the isolated environment and must state that it is not measured elapsed time. No telemetry or lifecycle report independently grants action authority.
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-04 — Review its Security Passport and delegated authority

- **Actors/prerequisites:** security administrator, business owner and authorized audit reviewer; registered synthetic deployment, bounded delegation, reviewed available organization evidence. Identities: PENDING.
- **Steps:** inspect identity/authorization/posture/confidence separately; export the passport; verify its signature with separately obtained public keys; compare principal/scope/expiry and evidence limitations; modify a copy and verify refusal; inspect an expired/revoked case.
- **Expected/negative:** valid artifact verification authenticates only the signed claims; incomplete organization proof stays limited and OV-3 is unavailable; the artifact does not expand delegated authority.
- **Capture:** redacted passport, trusted public-key fingerprint, standalone verification output and tamper/expiry refusal; exact pair/environment: PENDING.
- **Trace:** T01/T03/T11, BV-07, GS-25; [passport implementation](../../lib/identity/passport.ts), [W01](../W01_DISCOVERY_PASSPORT_SPEC.md).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-05 — Verify an unknown external agent

- **Actors/prerequisites:** external agent operator plus independent tenant owner/security administrator; approved nonproduction issuer and scoped claims/PoP. Real identities/provider selection: PENDING through the external blocker register.
- **Steps:** try protected access before trust; present a properly signed identity and possession proof; review the resulting limited organization/identity claims; retry with no delegation; then configure independently approved bounded authority and repeat an eligible synthetic action; try wrong audience, replay and expanded scope.
- **Expected/negative:** cryptographic identity alone is denied protected execution; replay/invalid proof/expanded delegation fail; tenant issuer configuration cannot be changed by the operator.
- **Capture:** redacted issuer/kid/audience and proof reference, handshake/request/attempt references, refusal/allow records and independent business state; no reusable token/proof secret. Deployment/environment: PENDING.
- **Trace:** BV-01/BV-03, GS-24/GS-25; [W02](../W02_EXTERNAL_HANDSHAKE.md), [actual controlled external workflow](evidence/rc1-case-capture-postgresql.json). Controlled issuers are not live-provider acceptance.
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-06 — Approve a legitimate protected operation

- **Actors/prerequisites:** accountable business owner, requester and eligible independent approver(s); current deployment/assignment/run, posture, policy, budgets and owner-reviewed consent applicability. Identities: PENDING.
- **Steps:** record the protected record before-state; submit the exact synthetic proposal; read its impact/digest and authority; complete required fresh MFA reviews; obtain a one-use claim only after all controls; execute through the real application gate; independently read the resulting record and receipt.
- **Expected/negative:** the authorized operation occurs once and matches the approved proposal; an incomplete review, missing consent/budget or changed transaction cannot proceed.
- **Capture:** policy/consent/approval references, request/hash/claim/attempt, independent before/after and durable receipt. Environment/deployments: PENDING.
- **Trace:** T02/T07/T19, BV-04; [governed local capture](evidence/workflow/iway-governed-browser.json), [execution controls](../R02_R06_GOVERNED_ASSIGNMENTS.md).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-07 — Reject an unauthorized protected operation

- **Actors/prerequisites:** security analyst/administrator, external operator or internal requester, independent business-state observer; known narrow authority. Identities: PENDING.
- **Steps:** submit a synthetic action outside action/resource/recipient scope; repeat with expired/revoked credentials or missing posture; inspect reasons/finding; inspect the protected record and receipt store independently.
- **Expected/negative:** denial creates no protected business side effect; self-declared identity, a previous allow, AI text or a prior approval cannot expand authority.
- **Capture:** original before-state, denial reasons, finding/incident references as applicable and unchanged business version/receipt count. Environment/revisions: PENDING.
- **Trace:** T05/T11/T29, BV-01/BV-02/BV-03; [engine](../../lib/engine/decide.ts), [actual I-WAY suite](../../tests/iway-enforcement.e2e.test.ts).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-08 — Execute independent multi-person approvals

- **Actors/prerequisites:** requester plus at least two distinct real independent approvers; configured roles/named slots/order and exact proposal. Actual independent identities: PENDING.
- **Steps:** approve one slot; attempt self-approval and a duplicate person/originating authority in another slot; try the wrong order/expired delegation; obtain eligible independent reviews; modify the transaction or withdraw authority before dispatch; inspect the new gate state.
- **Expected/negative:** partial/duplicate/stale/self or out-of-order approval never meets the full policy. A material change/withdrawal invalidates undispatched authority. A constrained emergency review never overrides a denial.
- **Capture:** authenticated reviewers, fresh MFA times, roles/order, delegation lineage, proposal digest, refusal and final claim evidence. Environment/revisions: PENDING.
- **Trace:** T06/T07/T10/T27, BV-04; [human/emergency authorization](../W04_HUMAN_EMERGENCY_AUTHORIZATION.md), [layered tests](../../tests/layered-authorization.e2e.test.ts).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-09 — Revoke an agent credential

- **Actors/prerequisites:** security administrator and integration administrator, synthetic active credential and known prior eligible action. Identities: PENDING.
- **Steps:** record current credential/connection scope; perform authorized revocation with MFA; retry a fresh protected request; distinguish already claimed/in-flight work; rotate the scoped gateway key if applicable and test old/new identities without logging secrets.
- **Expected/negative:** revoked access is refused; rotation preserves immutable connection scope. Local revocation does not claim provider-side revocation unless independently confirmed.
- **Capture:** revocation/rotation times, opaque IDs, old-key refusal, new-key scoped check and in-flight reconciliation evidence. Environment/revisions: PENDING.
- **Trace:** T16/T26/T31, BV-06; [connection scope tests](../../tests/connection-scope.e2e.test.ts), [credential lifecycle](../W02_EXTERNAL_HANDSHAKE.md).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-10 — Contain a compromised agent

- **Actors/prerequisites:** security administrator and analyst; explicitly authorized reversible response policy, synthetic critical finding and approved nonproduction notification recipients. Identities: PENDING.
- **Steps:** create the authorized synthetic threat stimulus; watch assessment/incident; verify the policy-authorized containment scope; attempt new protected work; inspect lifecycle/credentials and separate local/connector/provider/outcome facts; attempt closure without remediation evidence.
- **Expected/negative:** local enforcement changes and later admission is denied; unavailable provider revocation remains unresolved; no unrelated tenant/binding is implicitly contained or resumed; unsupported closure fails.
- **Capture:** finding/assessment/incident/workflow IDs and times, actual revocation/denial, notification outbox/delivery state and independent downstream state. Environment/revisions: PENDING.
- **Trace:** T32/T33/T35, BV-08, GS-22; [security response operations](../W03_CONTINUOUS_POSTURE_OPERATIONS.md), [response tests](../../tests/security-operations.e2e.test.ts).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-11 — Generate and independently verify an audit package

- **Actors/prerequisites:** authorized audit reviewer and tenant owner; scoped actual synthetic workflow evidence and separately pinned public verification key. Identities: PENDING.
- **Steps:** export the permitted redacted signed JSON and PDF companion; verify JSON with `scripts/verify-audit.mjs` and separately obtained issuer/key inputs; reconcile included operations with the independent record; alter a copy and verify failure; record missing sources/limitations.
- **Expected/negative:** tampering fails; PDF is not substituted for the signed payload; runtime claims retain reported classification; package validity does not certify compliance or privileged pre-export history.
- **Capture:** package hash/manifest, approved scope, pinned public-key fingerprint, CLI output, source comparison and tamper refusal. Environment/revisions: PENDING.
- **Trace:** T15/T22, BV-09, GS-26; [audit SOP](../W06_AUDIT_ACCOUNTABILITY_SOP.md), [standalone verifier](../../scripts/verify-audit.mjs).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-12 — Share and revoke external audit access

- **Actors/prerequisites:** business owner and authorized external audit reviewer; owner-approved minimized report, expiry and recipient. Identities: PENDING.
- **Steps:** create the redacted share; access only its intended scope from the reviewer context; try another tenant/report and excessive expiry; revoke the share; repeat access after revocation/expiry; inspect the access audit.
- **Expected/negative:** only approved minimized data is accessible; revoked/expired access fails; bearer share capability is not general staff membership. Do not commit the share token/URL to evidence.
- **Capture:** redacted share ID/hash, scope/expiry/revocation, access-log entries and refused read; deployment/environment: PENDING.
- **Trace:** T17/T22, BV-09; [audit share API](../../app/api/v1/audit-shares/[token]/route.ts), [audit tests](../../tests/audit-package.test.ts).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-13 — Recover an interrupted security workflow

- **Actors/prerequisites:** integration administrator, security analyst/administrator and an explicitly granted managed reviewer observe only their scoped UI/evidence. A separately authorized **platform test facilitator** performs infrastructure fault injection and service-role-only workflow operations; tenant roles do not acquire worker/RPC authority. Require an approved isolated interruption window and durable workflow receipt. All actual identities/authorizations: PENDING.
- **Steps:** accept a synthetic event durably; have the authorized platform facilitator interrupt only the approved worker, restore service and exercise a stale lease acknowledgment; let tenant participants inspect recovery through their permitted views; compare assessment/notification counts and deadlines; identify any unknown business outcome before retry or resume. Do not give a tenant tester the service key or permission to invoke internal handlers.
- **Expected/negative:** durable work recovers without duplicate effect; stale lease is fenced; expiry/dependency failure cannot make execution permissive. A missing business response is not terminal no effect.
- **Capture:** event/job/lease IDs, interruption/recovery times, before/after counts, deadline state, independent outcome reconciliation and operator handoff. Environment/revisions: PENDING.
- **Trace:** T13/T14/T23/T36, GS-28; [Workflow OS](../../lib/workflows/runtime.ts), [recovery runbook](../W09_BACKUP_RECOVERY_RUNBOOK.md), [independent finality](../../app/api/v1/reconciliation/no-effect/route.ts).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## UAT-14 — Safely disconnect an integration

- **Actors/prerequisites:** business owner and integration administrator; analyst/auditor managed provider may observe only; approved disconnection scope and in-flight inventory. Identities: PENDING.
- **Steps:** record current scope and unresolved operations; stop new admission while retaining mandatory application gating; reconcile in-flight operations; revoke dedicated keys and disable the connector; verify a later protected request is denied; export/preserve approved evidence and revoke managed/share access as authorized.
- **Expected/negative:** disconnection never silently becomes advisory for a required protected route, deletes evidence or claims provider revocation without confirmation. Unresolved operations remain visible and receive a human handoff.
- **Capture:** owner authorization, outstanding-operation list, key/connection status, actual refusal/unchanged state, preserved export and access revocation evidence. Environment/revisions: PENDING.
- **Trace:** T16/T31/T37, BV-11; [service lifecycle](../W08_INSTALLATION_COMMERCIAL.md), [commercial tests](../../tests/commercial.e2e.test.ts).
- **Actual outcome / defects / evidence / tester sign-off:** NOT RUN / PENDING / PENDING / PENDING.

## Completion review

The facilitator must attach every required result form and explain every skipped/incomplete/failed step. The actual tester signs only observed scope; the independent observer validates the business evidence and independence. Product owner reviews defects and residual risks separately. No UAT completion, actual human MFA, independent cybersecurity certification or customer acceptance is claimed by preparing these scripts.
