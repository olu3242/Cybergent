# B01–B20 / H01–H10 / W01–W10 implementation and release register

## Current final assurance and release handoff

The current compatible application pair is **Cybergents `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`**; starting evidence `fd001fe9cac22b224a62b9926d4100ec64019c08`. [Manifest](rc1/RC04_RELEASE_MANIFEST.json), [final local report](rc1/final-handoff/RC1_FINAL_LOCAL_ASSURANCE.md), [20-deliverable map](rc1/RC10_EVIDENCE_INDEX.md), [single owner action center](rc1/EXTERNAL_BLOCKERS.md#consolidated-owner-action-center--final-rc1-handoff). The exact descendant handoff packaging SHA is reported at delivery; its read-only tooling digest/verification is separate from frozen application CI.

Confirmed clean-Windows SQL bootstrap defect fixed by enforcing LF checkout;42 migration blobs and control/application code unchanged. New isolated checkout:29/29 focused tests and42 migrations/42 database checks passed on each backend. Corrected-source CI49463941382 SUCCESS:315+5 default,320 PostgreSQL,801 I-WAY; type/lint/SDK/build passed. Existing composition99 unit/198 database-workflow/15 cross-application/3 performance/5 controlled AI remains320; overlapping runs never inflate it. [Reproduction](rc1/final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-reproduction.json), [CI receipt](rc1/final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/source-ci.json).

All251 prior raw artifacts,81 enumerated source hashes and42 migration hashes checked at start; no mismatch. All24 active requirements and37 original acceptance contracts preserved. Original dispositions remain **33 LOCAL_PASS /0 UNMET /1 PARTIAL /3 NOT RUN**. T04/T20 receipts remain at their actual e30 source. T24/T30 approved RC1 deferrals remain NOT RUN and preserve their requirements.

| Separate release gate | Current decision |
|---|---|
| Local engineering | GO; final local assurance and confirmed portability remediation complete |
| Coordinated application CI | VERIFIED SUCCESS at the corrected exact source pair; later handoff-head CI must be observed separately |
| Original-case local verification |33 LOCAL_PASS,1 PARTIAL T32,3 NOT RUN; controlled local proof only |
| T32 formal acceptance | PARTIAL / UNACCEPTED / RC1 release blocker; independent review and owner acceptance pending |
| T28 actual human acceptance | NOT RUN; appointed real people, provider subjects, independent MFA and signatures required |
| Real Auth/MFA | BLOCKED for actual local/hosted provider validation;15-item matrix and read-only preflight prepared |
| Independent cybersecurity review | PENDING; reviewer kit and unsigned findings/acceptance forms prepared, no reviewer contacted |
| PR merges | NOT AUTHORIZED; both PRs open/draft/unmerged, bases unchanged |
| Hosted staging | BLOCKED; dedicated Cybergents project/account not selected, historical project inaccessible |
| Hosted I-WAY enforcement | BLOCKED; approved persistent Operations runtime and actual mutation/fence conformance absent |
| Live identity providers | NOT RUN; approved nonproduction issuer/account and authority required |
| Live AI operations | NOT RUN; approved provider/budget and reviewed Analyzer wiring required; fallback alone is not live validation |
| SMB monitor-only pilot | BLOCKED pending actual consenting business/scope/data authorization |
| SMB active enforcement | NO-GO; separate explicit authorization and mandatory evidence required |
| Commercial readiness | NOT VALIDATED / NO-GO; no accepted onboarding effort or actual willingness-to-pay evidence |
| Production / formal RC1 release | NO-GO; independent/human/hosted/risk acceptance and explicit owner release authority remain open |

No additional product scope, unapproved infrastructure, paid activation, external communications or production action was performed. Independently executable work ends at the consolidated external dependencies.

## Historical fd001fe acceptance-gap checkpoint

This section is the retained fd001fe acceptance-gap checkpoint; the final assurance disposition above supersedes its candidate/CI references. It preserves actual source-specific history. Owner-facing date: December 14, 2026, America/Chicago. The current mandate began at **1ae469a8d3e4140787bd1159d20dbf45324b7254**, retaining the prior contract-3 implementation572a50c and I-WAY92a93a6. The final compatible implementation pair is **Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`**. Runtime/control code was frozen at `8815b5693c9b6e11b0b8bc38bd2fdc705075f789`; the two subsequent commits change a timestamp display label and its browser expected-text assertion only. The [manifest](rc1/RC04_RELEASE_MANIFEST.json) inventories exact source/migration/SDK hashes. The descendant documentation commit packages immutable evidence; its exact SHA is reported with delivery.

T04 and T20 now have actual source-paired **LOCAL_PASS** receipts. All37 original IDs/wording remain intact: **33 LOCAL_PASS,1 PARTIAL (T32),0 UNMET,3 NOT RUN (T24/T28/T30)**. These are controlled local predicates, not human, hosted or independent acceptance. The [case register](rc1/RC03_T_CASE_ACCEPTANCE.md), [baseline-to-final provenance](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/scenario-provenance.json) and [Evidence_Log](../kit/Evidence_Log.csv) retain starting dispositions, original contracts and all prior failed/partial receipts. The original70-artifact inventory remains byte-identical; intermediate captures and the failed old-label browser assertion are also retained.

| Authorized work | Actual outcome / remaining boundary |
|---|---|
| RC01 security assurance | Internal source review found and repaired typed lifecycle projection, independent freshness/waiting projection, future-heartbeat scheduling and mid-work lease expiry/rollback gaps. [Findings](rc1/RC01_FINDINGS_REGISTER.csv), [internal review](rc1/gap-closure/INTERNAL_SECURITY_REVIEW.md). Internal agents are not an independent professional assessment. |
| RC02 / T32 | Existing contract3, exact decimal epochs, scoped authenticated durable holds, pending/acknowledged containment, final online admission, immutable committed receipts and restore quarantine preserved. New joined receipt retains signed request/ACK, verifier results, durable ACK equality, actual403s, affected zero effects and separately authorized unaffected one-time mutation after ACK. [Predicate/reviewer matrix](rc1/gap-closure/T32_PREDICATE_REVIEW.md). **T32 UNACCEPTED; RC1 release blocker.** |
| RC03 requirements / scope |24 active requirements; R22 remains inactive consolidated R01/R16 cross-reference. Original37 T IDs,12 recovered BV and12 recovered advanced GS retained. Owner approved deferring optional Ask(T24) and governed MCP(T30) from RC1; [decision receipt](rc1/gap-closure/OWNER_SCOPE_DECISIONS.json). Both stay NOT RUN, never N/A or accepted; R05/R16 and original requirements preserved. |
| RC04 compatibility / CI / PRs | SDK0.3.0, wire3 and vendored provenance unchanged;42 ordered additive migrations. [Final-source coordinated CI](https://github.com/olu3242/Cybergent/actions/runs/49457906521) **SUCCESS**, including pinned I-WAY801 and full Cybergents suites/build/security checks. PR2 and PR28 remain open/draft/unmerged on main and ui-opt-001-010; no target changes. The latter is not an established production branch. |
| RC05 / RC06 environments | Dedicated Cybergents hosted project/account unselected; historical fnihmhirznwmvdvbmkbe inaccessible. [Migration/rollback package](rc1/RC05_STAGING_MIGRATION_ROLLBACK.md) and [one blocker register](rc1/EXTERNAL_BLOCKERS.md) prepared. I-WAY-UAT and all other applications remain independent. Hosted testing BLOCKED; no infrastructure creation or hosted migrations. |
| RC07 providers / AI | Existing deterministic governed workforce preserved; real external identity/model activation NOT RUN. No other application's credentials, paid provider activation or invented costs/latency. |
| RC08 resilience / recovery | Existing independent-session concurrency and actual I-WAY mutation-prevention/replay/loss/recovery regressions passed. Actual local pg_dump/restore preserved50 evidence rows, recomputed hashes, isolation and fenced restored authority. [Recovery receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/backup-recovery-report.json). Tiny synthetic rehearsal is not production RTO/RPO. |
| RC09 people / review | [Local sandbox](rc1/gap-closure/T28_LOCAL_SANDBOX.md), separate owner/operator runbooks and empty sign-off form prepared. Actual real local Auth/PostgREST/TOTP stack and human participants remain pending under EXT-07; fixture claims never count as people. No independent reviewer or customer contacted. |
| RC10 evidence | [Consolidated20-deliverable map](rc1/RC10_EVIDENCE_INDEX.md), exact manifest, versioned reporters/case receipts/screenshots, requirements traceability, risks and blockers reconciled. |

| Verification | Actual source and result |
|---|---|
| Full local npm run verify | At runtime/control source `8815b5693c9b6e11b0b8bc38bd2fdc705075f789`:315 passed +5 PG-only skips,320 total/49 files;42 migrations/42 named checks; SDK/typecheck/build passed. Final display-label/assertion-only delta is explicit in [scope receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/local-verification-scope.json). |
| Full local PostgreSQL18 |320/320,0 failed/skipped,49 files;42 migrations/42 database checks. Includes actual8-session concurrency. [Reporter](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/regression-postgresql.json). |
| Full final-source CI |[Run 49457906521](https://github.com/olu3242/Cybergent/actions/runs/49457906521) passed on `e30e6114a66a3c6f88adffa13e4e43a504911042` with exact I-WAY pin; full default315+5, PostgreSQL320, I-WAY801, lint/type/SDK/build and artifact upload. [CI receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/ci-verification.json). |
| Unique test categories |99 unit;198 database/workflow integration;15 cross-application;3 performance;5 controlled AI evaluations =320. Backend/focused/capture repeats overlap and are never summed. [Summary](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/verification-summary.json). |
| Focused local remediation | T04 three and T20 seven meaningful tests passed on both backends; future activation/expiry, lost mid-work lease rollback, terminal latch/conflicts, source authentication/RLS and actual application reads included. These10 overlap the full320. |
| Final source-paired capture |52/52 across7 files at `e30e6114a66a3c6f88adffa13e4e43a504911042`;34 original IDs have new immutable receipts. Nine actual Chrome screenshots show T04 current/occurrence/knowledge views and T20 waiting+fresh/stale/recovered dashboard/history. [Report](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/case-capture-postgresql.json), [screenshots](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/browser/). Actual SQL-backed SSR, controlled observation clock and fixture Auth; no hydrated login or human acceptance. |
| Independent I-WAY checkout |801/801 plus syntax/site/IP contracts, unchanged `92a93a6c03c53384b2cdce429be16c1decacbcc3`. Source/vendor SDK verification passed. [Raw log](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/iway-verification.log). |
| Dependency advisory check | npm audit reported0 known vulnerabilities at this run; no security certification inferred. [Receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/npm-audit.json). |

| Readiness decision | Current disposition |
|---|---|
| Local implementation / engineering continuation | GO for the authorized local assurance work; T04/T20 controlled original predicates verified. |
| Coordinated source CI | VERIFIED SUCCESS for the exact final implementation pair. |
| Original-case local verification |33 LOCAL_PASS /1 PARTIAL T32 /3 NOT RUN; no local UNMET cases in the final retained capture. |
| T32 formal acceptance / RC1 acceptance | **UNACCEPTED / NO-GO** pending independent/human/owner acceptance and applicable external evidence. |
| Requirements applicability | T24/T30 RC1 scope deferrals explicitly approved; original requirements remain; neither original case accepted or N/A. |
| Independent security review / actual human UAT | PENDING / NOT RUN. T28 requires attributable actual people and real Auth/MFA. |
| Hosted staging / live identity / live AI | BLOCKED / NOT RUN / NOT RUN; owner authorization and isolated environments still required. |
| MVP / SMB pilot / commercial | Engineering candidate only; actual business reproduction, consent, installation acceptance and willingness to pay absent. |
| Live enforcement / production / merges | **NO-GO / NO-GO / NOT AUTHORIZED**. |

The original26-requirement and GS01–18 historical completeness remain unverified; no numerical inventory was manufactured. The earlier W01–W10 checkpoint below is historical and does not supersede these current results or gates.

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
