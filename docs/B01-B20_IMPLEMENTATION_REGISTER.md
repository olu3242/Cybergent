# Cybergents unified B01–B20 / H01–H10 / W01–W10 implementation register

Status date: 2026-12-14. Branch: `b01-consolidated`. Production **NO-GO**.

Historical W01–W10 checkpoint (superseded by the current RC1 section): starting commit: `2b585a3c051f6b853344fa738c37cdd17c3088af`. Ending tested implementation commit: `8382cdd99580c3654844780b60a0a58433426859`. I-WAY base: `1bb110c7a8caf8301702ce403b3ca430394e1389`; isolated branch `cybergents-w04-enforcement`; ending commit `9ed3a76bc3ee2226bd87c07657a22734f08cba00`.

This is the authoritative status register; the requirements CSV and evidence-package index refer to it. Historical 60/63/68-test reports are not current release claims. The starting 68-test baseline was independently re-executed once and passed with TypeScript, 12 migrations, database checks and build. Existing untracked user source/design/guidance files were preserved.

## RC01–RC10 assurance checkpoint

This is the **current** assurance section. The W01–W10 execution tables below remain the historical 8382cdd implementation checkpoint; their213/218 and789 counts are not current RC1 verification. The exact ending source pair, migration/source hashes and current CI are in [RC04_RELEASE_MANIFEST.json](rc1/RC04_RELEASE_MANIFEST.json). The published owner decision is [acknowledged downstream fencing](rc1/RC02_CLAIM_ADMISSION_DECISION.md); T32 remains unaccepted and an RC1 release blocker.

| Workstream | Actual authorized outcome / remaining boundary |
|---|---|
| RC01 | Internal coordinated source review and reversible security fixes; [findings](rc1/RC01_FINDINGS_REGISTER.csv) and [review](rc1/RC01_SECURITY_REVIEW.md). Internal agents and automated tests are not an independent external assessment. |
| RC02 | Contract 3 one-use final online admission, exact decimal epochs, scoped authenticated durable downstream holds, manual suspension, pending/acknowledged containment, immutable committed receipts and restore/legacy quarantine. Final paired reporters are authoritative; T32 acceptance is withheld. |
| RC03 | Owner-approved24 active requirements; R22 preserved as an inactive R01/R16 cross-reference, all original R01–R19/T01–T37 retained. Case statuses require [actual receipts](rc1/evidence/cases/), [Evidence_Log](../kit/Evidence_Log.csv) and [case register](rc1/RC03_T_CASE_ACCEPTANCE.md). T04/T20 have actual unmet predicates. T24/T30 delivery applicability is pending; T28 requires real people and sign-off. |
| RC04 | Existing isolated branches and draft PRs; exact compatible pair pinned for CI. No merge. External PR-description edits require approval after automatic review blocked the proposed I-WAY metadata change. Prepared text will be reviewable locally. |
| RC05 | Dedicated Cybergents target remains unselected; historical fnihmhirznwmvdvbmkbe inaccessible. Complete names-only [configuration inventory](rc1/RC05_ENVIRONMENT_INVENTORY.csv), [held migration/rollback plan](rc1/RC05_STAGING_MIGRATION_ROLLBACK.md) and one [blocker register](rc1/EXTERNAL_BLOCKERS.md). I-WAY-UAT and every other application's Auth/data/credentials remain separate. No project creation/cost. |
| RC06 | Hosted testing BLOCKED by explicit owner decision; no hosted I-WAY business mutation/enforcement evidence is claimed. [Held conformance runbook](rc1/RC06_HOSTED_VERIFICATION.md). |
| RC07 | Actual identity/model provider validation NOT RUN; no other application's credentials reused, no model requests/charges, no fabricated latency/tokens/cost. [Provider record](rc1/RC07_PROVIDER_AI_VALIDATION.md). |
| RC08 | Local performance, actual isolated backup/restore, failure/recovery and browser evidence, with final receipts below. Local block/notification timing does not measure successful downstream containment or production RTO/RPO. |
| RC09 | Prepared14 human journeys/eight roles, independent-review handoff and dedicated monitor-only SMB pilot measurements. Actual tester/reviewer/customer participation, consent, installation acceptance and WTP remain unperformed. |
| RC10 | [Consolidated30-deliverable evidence index](rc1/RC10_EVIDENCE_INDEX.md), [release notes](rc1/RC1_RELEASE_NOTES.md), [residual risks](rc1/RESIDUAL_RISKS.md) and the separate decisions below. |

Implementation source **572a50ca3d80f2371165d9785782645bf1d07fdc** is paired with I-WAY **92a93a6c03c53384b2cdce429be16c1decacbcc3**. [Coordinated CI 49448869162](https://github.com/olu3242/Cybergent/actions/runs/49448869162) passed on the PR merge ref for that exact source/pin; [actual receipt](rc1/evidence/ci-verification.json) records job 152217017551 and artifact 16835633637 (five files,40,834 bytes). The later documentation/evidence commit does not change runtime source. Both PRs remain draft, unmerged and mergeable on the observed intended bases. No status is inferred from a schema/UI, request, component count or expired lease.

| Final verification | Actual result / retained evidence |
|---|---|
| npm run verify | Passed baseline/SDK/typecheck, full default regression, all40 migrations/42 checks and production build; no deployment. [Raw log](rc1/evidence/local-verification.log). |
| Default/PGlite | **305 passed,0 failed,5 real-PostgreSQL-only skips**;310 total/47 files. [Reporter](rc1/evidence/regression-default.json). |
| Real PostgreSQL18 | **310 passed,0 failed,0 skipped**/47 files, all40 migrations and42 named checks. Includes independent-session replay/claim/budget/queue concurrency. [Reporter](rc1/evidence/regression-postgresql.json), [raw log](rc1/evidence/postgresql-verification.log). |
| Unique test grouping |99 unit,188 database/workflow integration,15 actual cross-application,3 performance,5 controlled AI evaluations. Backend repeats/focused/capture runs overlap and are not summed. [Summary](rc1/evidence/verification-summary.json). |
| Strengthened same-store isolation | Existing15-case cross-app group passed both backends; affected issued claim is denied after authenticated fenceACK, while a separate authorized issued claim reaches final admission afterward and mutates once on the same store/connection. No test count inflation. T32 remains unaccepted. |
| Source-paired original capture | **42/42** assertions across five files;34 original IDs have hash-bound receipts/Evidence_Log rows: **31 LOCAL_PASS,1 PARTIAL(T32),2 UNMET(T04/T20),3 NOT RUN(T24/T28/T30)**. Controlled local outcomes are not hosted/human/external acceptance. [Case register](rc1/RC03_T_CASE_ACCEPTANCE.md), [summary](rc1/evidence/original-case-summary.json). |
| I-WAY | **801/801** plus source/syntax/site/IP contracts, on92a93a6; exact SDK source/vendor check passed locally and pinned CI. [Receipt](rc1/evidence/iway-verification.json), [raw log](rc1/evidence/iway-verification.log). |
| Lint/dependencies | Lint/typecheck passed; npm audit reported0 known vulnerabilities at this run, not a security certification. [Audit receipt](rc1/evidence/rc1-npm-audit.json). |
| Browser |6 checks,5 axe scans,0 violations,4 incomplete-rule observations,0 page errors. Explicit Cybergents sample UI plus actual local I-WAY session/record and missing-fencing503 with unchanged business state. [Receipt](rc1/evidence/browser/browser-accessibility-report.json). |
| Audit | Actual controlled workflow signed JSON and two-page PDF; public-key CLI verification passed; PDF first/last pages inspected for clipping/readability. [Workflow evidence](rc1/evidence/workflow/). No independent external security review claimed. |
| Recovery | Actual pg_dump/restore recovered50/50 evidence rows with recomputed hashes, tenant isolation and sticky restored authority; measured restore-to-fenced-review6,049ms for a tiny synthetic snapshot, excluding setup/cleanup. The deliberate post-snapshot probe is absent. No production RTO/RPO claim. [Receipt](rc1/evidence/backup-recovery-report.json). |
| Hosted/provider/UAT/customer | NOT RUN/BLOCKED as applicable; owner keeps hosted/live/production NO-GO. No actual customer consent/WTP, provider activation or external reviewer certification. |

Requirements reconciliation: **24 active IDs** (original19 plus approved R20/R21/R23/R24/R25); R22 remains an inactive consolidated cross-reference retaining W02 controls. No unapproved requirement count is manufactured. All37 original T IDs/criteria are preserved;12 recovered business scenarios and12 recovered advanced golden scenarios remain distinct inventories. Original26 and originalGS01–18 historical completeness remain unverified. [Reconciliation](requirements/REQUIREMENTS_RECONCILIATION.md), [remaining applicability/human audit](rc1/RC03_REMAINING_APPLICABILITY.md).

| Decision | Current assessment |
|---|---|
| Engineering continuation | GO for authorized coordinated local security remediation/assurance. |
| MVP acceptance | Engineering candidate only; original functional/security predicates and actual human reproduction remain unresolved. |
| RC1 acceptance | NO-GO; T32 remains unaccepted/release-blocking and other original-case gaps and applicable external gates remain open. |
| Commercial readiness | NOT VALIDATED; no actual customer willingness-to-pay or accepted onboarding-effort evidence. |
| Hosted testing / live enforcement | NO-GO / BLOCKED by owner; await dedicated isolated target and separate applicable authorization. |
| Production | NO-GO. No merge, deployment or paid activation authorized. |

## Historical W01–W10 execution and evidence (8382cdd)

CI passed on the recorded source/workflow revision: [factual receipt](evidence/ci-verification.json), [successful run](https://github.com/olu3242/Cybergent/actions/runs/49423789218). A later evidence-packaging change includes hidden reporter JSONs in the selected upload paths; current follow-up checks are available from [draft PR2](https://github.com/olu3242/Cybergent/pull/2). Original scenario acceptance, hosted and UAT remain separate gates.

Final controlled local verification passed on 2026-12-14. Machine receipts are preserved in [verification-summary.json](evidence/verification-summary.json), [default reporter](evidence/regression-default.json), [PostgreSQL reporter](evidence/regression-postgresql.json), [ordinary verify log](evidence/local-verification.log) and [PostgreSQL verify log](evidence/postgresql-verification.log). Backend runs overlap and are not summed as unique coverage.

| Check | Actual result |
|---|---|
| Starting baseline, re-executed before implementation | 68 tests, TypeScript, 12 migrations and build passed |
| Final npm run verify | Passed baseline checks, generated SDK check, typecheck, tests, migrations and production build; no deployment |
| Final default/PGlite regression | 213 passed, 0 failed, 5 real-PostgreSQL-only concurrency skips; 218 total in 34 files |
| Final real PostgreSQL18 regression | 218 passed, 0 failed, 0 skipped in 34 files |
| Test grouping on PostgreSQL | 68 unit; 138 database/workflow integration; 4 cross-application; 3 performance; 5 controlled AI evaluations |
| Migrations and named database checks | All 34 migrations and 42 named checks passed on both backends; separate from Vitest counts |
| Separate lint | Passed, 0 warnings/errors |
| Dependency advisory check | npm audit: 0 known vulnerabilities at this run; not a security certification |
| Actual isolated I-WAY npm run verify | 789 passed, 0 failed/skipped; source/site build/IP/site contract checks passed; [receipt](evidence/iway-verification.json), [raw log](evidence/iway-verification.log) |
| Final integrated evidence capture | 4/4 passed on PostgreSQL; actual I-WAY/ledger records and governed I-WAY browser capture; [reporter](evidence/integrated-capture-postgresql.json) |
| Audit package | 30 source queries, exact collection window, ES256 signature accepted by standalone public-key CLI; tampered package rejection is tested |
| Browser/accessibility | 4 earlier checks, 4 axe scans with 0 violations and 3 incomplete-rule observations; latest actual governed I-WAY screenshot captured separately |
| Backup/recovery | Actual pg_dump/restore, 50/50 evidence rows and recomputed integrity; tenant and old-authority fences passed; [receipt](evidence/backup-recovery-report.json) |
| Hosted/customer/external review | Not verified for the implementation revision; production and pilot remain NO-GO |

An initial attempt ran both complete backends concurrently with unbounded file workers and timed out under machine contention. Those failed receipts were retained locally. File concurrency is now bounded to four, and both complete successful runs were executed sequentially. Explicit eight-session database cases remain genuinely concurrent. Performance observations include the stated fixture limits and do not establish production service objectives.

New behavior requiring integration review: every API allow/review decision requires a fresh one-use execution claim; protected/sensitive actions require explicit reviewed consent applicability; material originating-authority changes invalidate undispatched approvals; API receipt assertions are reported until independently reconciled.

Read-only remote check: existing draft PR1 remains on982a764 (not this new branch). Existing Vercel staging preview is on982a764, health200/live but gatewayApi:false. Only public client variables are configured. The historical Supabase project is absent from all four connected project listings. No hosted migration or production deployment was performed. See `docs/evidence/hosted-validation.json`.

## Workstream status

| Workstream | Current implementation | Local evidence boundary | Release status |
|---|---|---|---|
| W01 | Source-attributed discovery, findings/remediation, independently verifiable Security Passport and reviewed organizational evidence | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W02 | Issuer administration, cryptographic identity, DPoP, signed scoped delegation and atomic replay/revocation | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W03 | Versioned continuous evidence assessment, attributed inventory/advisory/provider evidence and dynamic restrictions | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W04 | Actual I-WAY/independent business enforcement, fresh one-use claims, layered/emergency approvals, consent and anti-splitting | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W05 | Event-driven incident creation, policy-authorized reversible containment, local revocation and recovery gating | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W06 | Signed accountability/audit exports, PDF companion, redacted expiring/revoked shares, access logs, retention/holds | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W07 | Six persistent scoped security specialists, structured attributed recommendations and deterministic fallback | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W08 | Installation diagnostics/telemetry SDK, safe service lifecycle, server entitlements, usage, trial, MSP/support and signed billing boundary | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W09 | Actual PostgreSQL tests, rate/size limits, circuit breaking, fair durable queues, recovery, source/target isolation and measurements | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W10 | Integrated local internal/external agent and second independent application verification; consolidated evidence package | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |

## W01 — Source-attributed discovery, findings/remediation, independently verifiable Security Passport and reviewed organizational evidence

- **Original batch/harmonized source:** B03 B05 B15 B16 / H02 H03 H04 / V01.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/identity/passport.ts; app/api/v1/discovery/events; components/workspace/security-inventory.tsx.
- **Database migrations:** 20261214160000_w01_passport_discovery.sql; 175000 authenticated freshness.
- **API endpoints:** /discovery/events; /workspaces/:slug/organizations; /passports/:stableId; public JWKS.
- **Existing UI screens:** Agents; Agent profile; Verification.
- **Automated workflows:** Existing source telemetry/checkpoint + security assessment workflows.
- **Security controls:** Stale/conflict/dedup; no telemetry authority; independent reviewers; OV-3 unavailable; public-key expiry/history.
- **Tests executed/evidence references:** passport-discovery; iway-enforcement; authenticated-telemetry freshness; exact final counts in captured results.
- **Business side-effect evidence:** Actual local I-WAY principal observations; passport/audit signing tests.
- **Remaining defects/external blockers:** Owned-domain live validation and approved independent organizational assurance are unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W02 — Issuer administration, cryptographic identity, DPoP, signed scoped delegation and atomic replay/revocation

- **Original batch/harmonized source:** B04 B05 B15 B16 / H03 H04.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/identity/handshake.ts; app/api/v1/handshake; components/admin/issuers-admin.tsx.
- **Database migrations:** 20261214161000_handshake_hardening.sql; 174000 connection-bound keys.
- **API endpoints:** /handshake; /workspaces/:slug/issuers.
- **Existing UI screens:** Verification; Keys.
- **Automated workflows:** Credential trust changes invalidate derived authority and assessment.
- **Security controls:** Pinned DNS/TLS; no redirects/private/special/oversized JWKS; restricted algorithms; tenant isolation.
- **Tests executed/evidence references:** handshake; handshake-fetch; handshake-db; handshake-route; postgres-concurrency; exact final counts in captured results.
- **Business side-effect evidence:** Actual local external JOSE/DPoP identity → missing-authority denial → signed delegation → actual I-WAY mutation.
- **Remaining defects/external blockers:** Commercial identity providers and hosted issuer/MFA verification unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W03 — Versioned continuous evidence assessment, attributed inventory/advisory/provider evidence and dynamic restrictions

- **Original batch/harmonized source:** B06 B13 B14 B16 / H05.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/engine/decide.ts; lib/gateway/assemble.ts; lib/security; components/workspace/security-posture.tsx.
- **Database migrations:** 162000 continuous posture;165400 supply chain;175000 authenticated telemetry freshness.
- **API endpoints:** /workspaces/:slug/security; /supply-chain.
- **Existing UI screens:** Agent profile; Agents; Automations.
- **Automated workflows:** Existing Workflow OS event/scheduled reassessment.
- **Security controls:** Separate identity/authority/posture/confidence; evidence expiry; material changes invalidate decisions.
- **Tests executed/evidence references:** security-operations; supply-chain; performance; iway-enforcement; exact final counts in captured results.
- **Business side-effect evidence:** Known advisory fixture -> actual high finding -> assessment -> blocked protected decision.
- **Remaining defects/external blockers:** No live threat feed/provider reputation claim; exact coordinate matching only.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W04 — Actual I-WAY/independent business enforcement, fresh one-use claims, layered/emergency approvals, consent and anti-splitting

- **Original batch/harmonized source:** B02 B11 B12 / H01 H07.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/integrations; sdk; lib/engine/approvals.ts; I-WAY Operations.perform; existing request authorization UI.
- **Database migrations:** 163000 execution grants;163100 MFA;165300 layered;170000 aggregation;173000 consent; originating authority snapshot.
- **API endpoints:** /decisions; /requests/:ref/resume; /outcome; /votes; /authorization; /consent.
- **Existing UI screens:** Approvals; Policies; Activity.
- **Automated workflows:** Existing approval escalation/emergency review; durable I-WAY outcome reconciliation on existing checkpoint.
- **Security controls:** Exact snapshots; current originating authority; independent humans; fresh MFA; non-overridable denies; explicit consent; atomic aggregate reservations.
- **Tests executed/evidence references:** iway-enforcement; layered-authorization; scoped-consent; transaction-aggregation; originating-authority; postgres-concurrency; I-WAY route-closure; exact final counts in captured results.
- **Business side-effect evidence:** Actual persistent load/assignment/shipment + ledger mutation; authoritative immutable receipt; unchanged unauthorized records; lost-report recovery.
- **Remaining defects/external blockers:** Hosted I-WAY path conformance, actual human MFA/UAT and customer business rules remain unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W05 — Event-driven incident creation, policy-authorized reversible containment, local revocation and recovery gating

- **Original batch/harmonized source:** B06 B13 B14 / H06.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/workflows/security-operations.ts; existing Workflow OS/runtime and incidents UI.
- **Database migrations:** 162000 continuous posture;172000 fair workflow admission.
- **API endpoints:** /workspaces/:slug/security; existing incident/admin routes.
- **Existing UI screens:** Incidents; Automations; Notifications.
- **Automated workflows:** Detect → assess → incident → authorize Category B containment → actual suspend/revoke → verify → outbox.
- **Security controls:** Expiring MFA-backed response policy; evidence-required closure; provider stop distinct from local admission.
- **Tests executed/evidence references:** security-operations; performance; iway-enforcement; reliability; exact final counts in captured results.
- **Business side-effect evidence:** Actual local suspended lifecycle and revoked credentials deny the subsequent I-WAY operation.
- **Remaining defects/external blockers:** Provider-side credential revocation and external email delivery not verified; sensitive irreversible actions remain human gated.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W06 — Signed accountability/audit exports, PDF companion, redacted expiring/revoked shares, access logs, retention/holds

- **Original batch/harmonized source:** B07 B17 / H08.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/audit; scripts/verify-audit.mjs; components/workspace/audit-operations.tsx.
- **Database migrations:** 165000 accountability audits;171000 honest reported receipts.
- **API endpoints:** /workspaces/:slug/audit; /audit-shares/:token; /evidence.
- **Existing UI screens:** Evidence.
- **Automated workflows:** Actual operational records collected with explicit bounded collection window.
- **Security controls:** Public-key integrity; no automatic source assertion verification; allowlist redaction; owner shares; immutable history.
- **Tests executed/evidence references:** audit-package; audit-classifications; iway-enforcement; independent CLI; exact final counts in captured results.
- **Business side-effect evidence:** Signed actual local workflow JSON/PDF independently checked with exported public trust key; modified package rejected.
- **Remaining defects/external blockers:** Independent pre-export anchoring and owner-approved physical archive/purge process not configured; no legal/certification claim.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W07 — Six persistent scoped security specialists, structured attributed recommendations and deterministic fallback

- **Original batch/harmonized source:** B08 B14 / H09.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/workforce; lib/workflows/security-operations.ts; components/workspace/security-workforce.tsx.
- **Database migrations:** 165100 governed workforce.
- **API endpoints:** /workspaces/:slug/specialists.
- **Existing UI screens:** Automations.
- **Automated workflows:** Existing Workflow OS specialist_analysis; durable leases/retries/history.
- **Security controls:** Read-only approved tools; fixed authority; tenant context; bounded execution; no model approvals/revocation/enforcement.
- **Tests executed/evidence references:** workforce; workforce.e2e; exact final counts in captured results.
- **Business side-effect evidence:** Actual durable specialist records/evidence; controlled unsafe tool/reference output rejected.
- **Remaining defects/external blockers:** Live AI evaluation/credentials and provider-specific evaluations unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W08 — Installation diagnostics/telemetry SDK, safe service lifecycle, server entitlements, usage, trial, MSP/support and signed billing boundary

- **Original batch/harmonized source:** B09 B18 / H10.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/integrations/installation.ts; lib/commercial; components/admin/service-operations.tsx.
- **Database migrations:** 165200 installation commercial;174000 connector-bound keys.
- **API endpoints:** /workspaces/:slug/installation; /service; /billing/events.
- **Existing UI screens:** Setup; Integrations; Keys.
- **Automated workflows:** Existing reliability/telemetry lifecycle; billing has no membership grant path.
- **Security controls:** Monitor/configured/authenticated/telemetry/independent enforcement distinct; no subscription security bypass.
- **Tests executed/evidence references:** commercial.e2e; installation-billing; gateway-key-binding; iway-enforcement; exact final counts in captured results.
- **Business side-effect evidence:** Two actual local applications share generated SDK; cancellation/offboarding preserve or safely suspend mandatory controls.
- **Remaining defects/external blockers:** No paid services activated; approved pricing, billing provider, customer installation/UAT and willingness-to-pay evidence absent.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W09 — Actual PostgreSQL tests, rate/size limits, circuit breaking, fair durable queues, recovery, source/target isolation and measurements

- **Original batch/harmonized source:** B01 B19 / H10.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** scripts/db-harness.mjs; verify-postgres.mjs; verify-backup-recovery.mjs; metadata.ts; SDK; existing reliability runtime.
- **Database migrations:** 163200 ingestion budgets;172000 queue fairness;174000 key scope;175000 freshness.
- **API endpoints:** /api/internal/reliability; health; existing scoped APIs.
- **Existing UI screens:** Automations; Setup; Notifications; existing health/status.
- **Automated workflows:** Existing scheduler, leases/backoff/dead letters, I-WAY checkpoint/outcome outbox.
- **Security controls:** No raw known credentials in metadata; real multi-session atomicity; restore fenced before review.
- **Tests executed/evidence references:** postgres-concurrency; queue-fairness; performance; metadata-security; backup recovery; I-WAY full verify; exact final counts in captured results.
- **Business side-effect evidence:** Actual isolated PG18 dump/restore50 evidence rows with recomputed integrity and restored authority fenced.
- **Remaining defects/external blockers:** No production SLO, geographical failover, external inbox delivery or hosted recovery assertion.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W10 — Integrated local internal/external agent and second independent application verification; consolidated evidence package

- **Original batch/harmonized source:** B10 B20 / all H / requested V01–V07.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md; REQUIREMENTS_TRACEABILITY.csv.
- **Database migrations:** All final migrations applied in isolated PGlite and PostgreSQL.
- **API endpoints:** Actual handler/DB boundary tests; existing application routes.
- **Existing UI screens:** Browser evidence distinguished sample vs actual synthetic app.
- **Automated workflows:** Combined discovery/assessment/approval/enforcement/containment/audit/recovery scenarios.
- **Security controls:** No unexecuted test/customer/hosted/AI result promoted to pass.
- **Tests executed/evidence references:** Full regression JSON; named DB checks; actual I-WAY verify; browser evidence; internal peer review; exact final counts in captured results.
- **Business side-effect evidence:** Actual local source-of-record receipts, signed package, independent verification, denial unchanged records.
- **Remaining defects/external blockers:** Historical 26 total and GS-01–GS-18 remain unverified; all 12 BV and GS-19–GS-30 wordings are recovered. Numerical history is not an engineering blocker. Hosted/provider/customer review, UAT and owner release acceptance remain pending.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## Preserved B01–B20 identifiers

B01–B10 retain the supplied register descriptions: baseline reconciliation; enforcement; discovery; external identity; organizational/delegated assurance; defense; audit; governed workforce; installation; integrated verification. B11–B20 were only grouped in the supplied harmonized register, without their full original requirement wording. The mapping below preserves those groups and does not fabricate detailed closure.

| Original identifier | Preserved workstream mapping | Requirement closure |
|---|---|---|
| B01 | W09 W10 | Component/local scenario evidence above; hosted/UAT open |
| B02 | W04 | Component/local scenario evidence above; hosted/UAT open |
| B03 | W01 | Component/local scenario evidence above; hosted/UAT open |
| B04 | W02 | Component/local scenario evidence above; hosted/UAT open |
| B05 | W01 W02 | Component/local scenario evidence above; hosted/UAT open |
| B06 | W03 W05 | Component/local scenario evidence above; hosted/UAT open |
| B07 | W06 | Component/local scenario evidence above; hosted/UAT open |
| B08 | W07 | Component/local scenario evidence above; hosted/UAT open |
| B09 | W08 | Component/local scenario evidence above; hosted/UAT open |
| B10 | W10 | Component/local scenario evidence above; hosted/UAT open |
| B11 | W04 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B12 | W04 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B13 | W03 W05 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B14 | W05 W07 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B15 | W01 W02 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B16 | W02 W03 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B17 | W06 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B18 | W08 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B19 | W09 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B20 | W10 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |

## Preserved H01–H10 / V01–V07 identifiers

| Original identifier | Available source mapping | Status |
|---|---|---|
| H01 | W04 actual integration | Local workflow evidence above; hosted/UAT unverified |
| H02 | W01 authenticated discovery | Local workflow evidence above; hosted/UAT unverified |
| H03 | Original wording unavailable | Historically unverified; no invented completion |
| H04 | Original wording unavailable | Historically unverified; no invented completion |
| H05 | W03 assessment | Local workflow evidence above; hosted/UAT unverified |
| H06 | W05 containment | Local workflow evidence above; hosted/UAT unverified |
| H07 | W04 layered human authorization | Local workflow evidence above; hosted/UAT unverified |
| H08 | W06 audit | Local workflow evidence above; hosted/UAT unverified |
| H09 | W07 workforce | Local workflow evidence above; hosted/UAT unverified |
| H10 | W08 installation / W09 resilience | Local workflow evidence above; hosted/UAT unverified |
| V01 | W01 discovery-to-passport | Local workflow evidence above; hosted/UAT unverified |
| V02 | Original wording unavailable | Historically unverified; no invented completion |
| V03 | Original wording unavailable | Historically unverified; no invented completion |
| V04 | Original wording unavailable | Historically unverified; no invented completion |
| V05 | Original wording unavailable | Historically unverified; no invented completion |
| V06 | Original wording unavailable | Historically unverified; no invented completion |
| V07 | Original wording unavailable | Historically unverified; no invented completion |

## Preserved original inventories and current reconciliation

The original R01–R19/P01–P11 and37 original T01–T37 identifiers/criteria remain preserved. The owner approved R20/R21/R23/R24/R25 adoption and R22 consolidation into R01/R16, preserving all W02 controls: the authoritative register now has **24 active requirements and one inactive R22 cross-reference**, not six pending proposals. [Traceability](REQUIREMENTS_TRACEABILITY.csv) and [reconciliation](requirements/REQUIREMENTS_RECONCILIATION.md) record their sources. No count is forced to26.

The owner recovered12 BV scenarios and12 advanced golden scenarios GS-19–GS-30. OriginalGS-01–GS-18, historical26 completeness and complete CYB-REQ mapping remain historically unverified. Original seven-layer/thirteen-threat/twenty-engine/fourteen-group/forty-three-area enumerations remain source-unverified without invented labels. Numerical historical discrepancies do not block independently executable engineering.

Actual source-paired original-case receipts are now retained for34 IDs:31 controlled local passes,2 unmet (T04/T20),1 partial/unaccepted (T32); T24/T30 remain applicability pending and T28 requires actual humans. A passing characterization framework is not original acceptance. No human UAT, transactionally consistent reconstruction, delivered Ask/MCP product or hosted assurance is inferred. [Case register](rc1/RC03_T_CASE_ACCEPTANCE.md), [applicability audit](rc1/RC03_REMAINING_APPLICABILITY.md).

**All current release decisions are in the RC01–RC10 assurance checkpoint at the top of this same authoritative register.** T32 remains unaccepted/release-blocking; MVP/RC1 acceptance, commercial validation, hosted/live and production gates remain open/NO-GO as specified there. The historical workstream section is not a second release decision.

No force-push, production merge/deployment, paid-service activation, customer mutation or message to third parties is authorized by these local test results.
