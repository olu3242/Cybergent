# RC1 consolidated evidence package

Owner-facing date: 2026-12-14, America/Chicago. Scope is security assurance, reversible remediation and preparation; feature development is frozen. The [B01–B20 / H / W authoritative register](../B01-B20_IMPLEMENTATION_REGISTER.md) also owns RC01–RC10 status and separate release decisions. This index is a document map, not a second acceptance register. Production, customer enforcement and hosted validation remain NO-GO/BLOCKED as recorded by the owner.

Current frozen source pair: Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; [manifest](RC04_RELEASE_MANIFEST.json). Original-case evidence:34 IDs with receipts, 31 LOCAL_PASS  / 2 UNMET(T04/T20)  / 1 PARTIAL(T32), 3 NOT RUN(T24/T28/T30). T32 remains **UNACCEPTED**. All local outcomes remain separate from external acceptance.

| Mandated deliverable | Actual package artifact / evidence boundary |
|---|---|
| 1. Exact compatible release commit manifest | [RC04_RELEASE_MANIFEST.json](RC04_RELEASE_MANIFEST.json); source pair and hashes, no invented deployment |
| 2–3. Coordinated review/findings/remediation | [Internal review](RC01_SECURITY_REVIEW.md), [findings CSV](RC01_FINDINGS_REGISTER.csv), [identity review](RC01_IDENTITY_TENANCY_AUDIT_REVIEW.md), [audit provenance](RC01_AUDIT_STORAGE_REMEDIATION.md), [actual boundary review](RC02_EXECUTION_BOUNDARY_REVIEW.md) |
| 4. Requirements governance | [Governance](RC03_REQUIREMENTS_GOVERNANCE.md), [approved owner decisions](RC03_OWNER_DECISIONS.md), [actual response receipt](evidence/OWNER_DECISIONS.json);24 active IDs, inactive R22 cross-reference |
| 5. Original T01–T37 acceptance | [Case register](RC03_T_CASE_ACCEPTANCE.md), [actual case receipts](evidence/cases/), original [matrix](../../kit/Test_Matrix.csv) and [evidence log](../../kit/Evidence_Log.csv); original predicates preserved; [remaining applicability/humans](RC03_REMAINING_APPLICABILITY.md), [receipt finalizer](../../scripts/finalize-rc1-case-evidence.mjs) |
| 6–7. BV/advanced GS and traceability | [BV/GS register](RC03_BV_GS_MAPPING.md), [authoritative CSV](../REQUIREMENTS_TRACEABILITY.csv), [requirements register](../requirements/REQUIREMENTS_REGISTER.md) |
| 8. CI verification | [Coordinated CI49448869162](https://github.com/olu3242/Cybergent/actions/runs/49448869162) / job 152217017551 SUCCESS at the frozen pair; includes pinned I-WAY 801, Cybergents suites and artifact upload. Artifact 16835633637: 5 files, 40834 bytes. No independent I-WAY PR28 CI claim. |
| 9. PR readiness | [Compatibility/sequence](RC04_COMPATIBILITY_AND_SEQUENCE.md), draft [PR2](https://github.com/olu3242/Cybergent/pull/2) and [PR28](https://github.com/olu3242/I-WAY/pull/28); not merged |
| 10–11. Environment/migration/rollback | [Inventory CSV](RC05_ENVIRONMENT_INVENTORY.csv), [sanitized observations](evidence/environment-observation.json), [held staging plan](RC05_STAGING_MIGRATION_ROLLBACK.md) |
| 12. Hosted business evidence | [RC06 report/runbook](RC06_HOSTED_VERIFICATION.md): BLOCKED, no hosted mutation receipt fabricated |
| 13–14. Live identity/AI validation | [RC07 record](RC07_PROVIDER_AI_VALIDATION.md): NOT RUN, provider decisions/cost authorization required |
| 15–16. Performance/resilience/backup | [RC08 scope/results](RC08_RESILIENCE_PERFORMANCE.md), [existing performance definition](../W09_PERFORMANCE_REPORT.md), [recovery runbook](../W09_BACKUP_RECOVERY_RUNBOOK.md), fresh receipts in [evidence](evidence/) |
| 17–18. Human UAT / external review | [14-journey UAT package](RC09_HUMAN_UAT.md), [independent reviewer handoff](RC09_INDEPENDENT_REVIEW_HANDOFF.md); no actual tester/reviewer sign-off invented |
| 19–20. SMB install/pilot measurements | [Dedicated monitor-only pilot package](RC09_MONITOR_ONLY_PILOT.md); existing installation guide [W08](../W08_INSTALLATION_COMMERCIAL.md). Consent, acceptable effort and WTP remain external. |
| 21. Actual workflow screenshots | [Actual governed workflow screenshot](evidence/workflow/iway-governed-assignment.png), [receipt-bound browser provenance](evidence/workflow/iway-governed-browser.json), [installed Chrome checks](evidence/browser/browser-accessibility-report.json), [signed workflow audit PDF](evidence/workflow/integrated-audit.pdf). No hosted/UAT screenshot claim. |
| 22–23. Incident/recovery SOPs | [RC08 operator supplement](RC08_RESILIENCE_PERFORMANCE.md#incident-and-recovery-operator-supplement), [existing response SOP](../W03_CONTINUOUS_POSTURE_OPERATIONS.md), [recovery runbook](../W09_BACKUP_RECOVERY_RUNBOOK.md) |
| 24. Release notes | [RC1_RELEASE_NOTES.md](RC1_RELEASE_NOTES.md) |
| 25–26. Residual risks / external blockers | [Risks](RESIDUAL_RISKS.md), [single actionable blocker register](EXTERNAL_BLOCKERS.md) |
| 27–30. MVP / RC1 / commercial / production | Separate gate assessments in [the authoritative release register](../B01-B20_IMPLEMENTATION_REGISTER.md); no mandatory gate inferred from schema/UI/test existence |

Reproduction requires the exact reviewed pair, Node version, explicit isolated PostgreSQL URL, generated SDK source check and migration ledger. Raw default/PostgreSQL reporter counts overlap; focused runs, original-case receipts and full regressions must not be summed as unique coverage. Source occurrence, receipt, test and export times remain distinct.

The package enables an independent professional to inspect actual source/tests and limitations. Preparing this package does not establish independent assessment or human acceptance. No hosted writes, infrastructure creation, paid provider activation, customer contact, merge or production release is authorized by this index.

Current local results: full PostgreSQL 310/310; default 305 passed plus 5 PG-only skips;40 migrations/42 named database checks; type/lint/build passed. The strengthened 15-case proof passed both backends and the source-paired capture group passed 42/42. These overlapping runs are not summed as unique coverage. [Raw local summary](evidence/verification-summary.json), [PG reporter](evidence/regression-postgresql.json), [capture reporter](evidence/rc1-case-capture-postgresql.json) and [case register](RC03_T_CASE_ACCEPTANCE.md) preserve their distinct scope.
