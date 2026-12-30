# B81–B90 readiness-gap closure

These are new working labels for the owner's December 30, 2026 instruction, “Continue B81–B90 by closing existing readiness gaps.” They continue the [B71–B80 handoff](B71-B80_EVIDENCE_INDEX.md) and the existing mandates. They do not introduce replacement requirements, additional product scope or acceptance exceptions. The [canonical register](B01-B20_IMPLEMENTATION_REGISTER.md) remains the release authority.

Starting branch: `b01-consolidated`, commit `b414654c1d20d14545f956c6e6a5d899f642491f`. Starting application: `244acef42002432643789bafe441f0a2e7a020b1`. Compatible I-WAY: `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. The existing 24 active requirements, consolidated R22 and 37 original scenario IDs are preserved. Official branding, Direction C layouts, eight personas, six specialists and the single PostgreSQL workflow infrastructure are retained.

## Work and acceptance boundaries

Implementation, local execution, hosted execution and human acceptance are separate statuses. A tooling check cannot accept T28 or T32. Passing one isolated retry cannot erase an earlier failure or establish its cause.

| Phase | Existing requirement trace | Concrete closure criterion | Current status |
| --- | --- | --- | --- |
| B81 · baseline and diagnosis | R09, R15 | Reproduce the actual current baseline, retain failures, diagnose them and qualify the ending source with complete regression evidence. | In progress. Unchanged baseline: 850 passed, 4 failed, 12 skipped. |
| B82 · complete candidate identity | R09, R18 | Generate a reusable, complete Git-source inventory including current migration paths, binary assets and explicitly excluded historical Gitlinks. Unknown source, ignored executables and unsafe paths must fail comparison. | Implementation and negative verification in progress. |
| B83 · current T28 preparation | R15, R18 | Distinguish complete current-source preparation from historical enumerated-only matching. Preserve actual Auth/MFA, participant and acceptance blockers. | Implementation in progress; current candidate not yet frozen. |
| B84 · current deployment observations | R08, R09, R15 | Compare explicitly supplied, source-qualified application receipts; reject mismatched identities and distinguish stale, future and historical evidence. Never inherit database or browser proof. | Focused tooling verification recorded separately. |
| B85 · owned PostgreSQL cleanup | R13, R18 | Bound controller lifetimes, verify ownership and stopped status, attempt all owned-cluster cleanups, preserve graceful failures and retain data if shutdown is uncertain. | Ten focused safety tests passed; fresh native and recovery exercises pending. |
| B86 · truthful scheduler observation | R08, R13 | Inconsistent worker/snapshot times and device-clock discrepancies cannot establish recent successful activity. Preserve freshness boundaries after hydration. | Nineteen focused operational-observation tests passed; hydrated verification pending. |
| B87 · isolated staging readiness | R12, R13, R25 | Read the approved project's migration metadata and separately qualify the designated recurring caller and responder. No activation is implied. | Blocked: the explicitly approved metadata query received HTTP 403 during login-role initialization. |
| B88 · native service and containment qualification | R05, R07, R16, R17 | Reproduce the actual synthetic service journey, keep adverse cases and reconcile supported native I-WAY effects. Preserve unknown outcomes and independent acceptance requirements. | Diagnosis in progress. An isolated two-test journey passed after earlier complete and combined-run failures; no functional fix is inferred. |
| B89 · browser and recovery qualification | R08, R15, R18 | Run source-qualified browser, accessibility and physical/logical recovery checks; retain manual accessibility and hosted recovery limitations. | Pending ending implementation. |
| B90 · reconciled handoff | R09, R15, R25 | Publish the exact verified source and evidence on the approved development branch, reconcile the current manifest/register and report each remaining owner gate. | Pending ending verification. |

## Standing decisions

The approved isolated staging project is already identified as `fnihmhirznwmvdvbmkbe`; no replacement or new paid project is requested. The owner explicitly approved a read-only query of migration count and latest version on December 30. That query was denied by the connected account's privileges before SQL execution. This approval authorizes no database write, migration, scheduler activation, credential change or infrastructure creation.

Local engineering and synthetic verification: GO. Existing protected application Preview: authorized within its established scope. Full hosted qualification remains blocked. Actual provider/AI usage, notification delivery, customer participation and commercial acceptance require their existing owner decisions and evidence. T24/T30 remain approved deferrals with NOT RUN status. T28 remains NOT RUN. T32 remains PARTIAL/UNACCEPTED and release-blocking. External pilot, live enforcement and production remain NO-GO.

Use the [evidence index](B81-B90_EVIDENCE_INDEX.md) for actual executions and the [single owner action center](rc1/EXTERNAL_BLOCKERS.md) for external dependencies. An unavailable external dependency does not excuse an independently executable engineering defect.
