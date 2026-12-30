# B81–B90 source-qualified evidence

This index records the December 30 continuation approved by the owner: close existing readiness gaps. The [scope register](B81-B90_IMPLEMENTATION_REGISTER.md) identifies the ten working phases; the [canonical register](B01-B20_IMPLEMENTATION_REGISTER.md) owns release decisions. Earlier B71–B80 evidence remains unchanged.

Starting checkout: `b414654c1d20d14545f956c6e6a5d899f642491f` on `b01-consolidated`. Starting application: `244acef42002432643789bafe441f0a2e7a020b1`. Compatible I-WAY remains `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. Ending source and durable receipt links will be recorded after execution; development checks below are not ending-source certification.

## Observations during implementation

| Execution | Actual result | Qualification |
| --- | --- | --- |
| Unchanged Windows `npm run verify` | 850 passed, 4 failed, 12 skipped; exit 1, December 30 13:23:00–13:34:12 UTC. | Default four workers. Verification stopped at regression failures; later migration/build stages are not claimed for this invocation. |
| Unchanged three-file retry | 23 passed, 2 failed, zero skipped; one worker. | Pilot and coordinated fencing cases passed; the service journey stalled awaiting current assessments and its dependent rendering case could not run successfully. An unhandled connection reset was also retained. |
| Tooling development run | 32 passed, 1 failed. | Readiness, candidate identity and owned PostgreSQL tests passed except one T28 Git/CLI integration test exceeding its 15-second harness timeout. This remains a failed run, not an assertion pass. |
| Operational-observation development run | 19 passed, zero failed/skipped. | Synthetic timestamp and rendering predicates; no hosted scheduler or human evidence. |
| Isolated service diagnosis | Two passed, zero failed/skipped. | The failure-only diagnostic was not exercised. No assertion or product deadline changed, so the cause of earlier failures remains unproven. |
| Approved hosted metadata read | HTTP 403 during CLI login-role initialization. | Exact owner-approved SELECT of migration count/latest version. SQL did not execute; no remote database change occurred. An earlier CLI argument error is retained separately. |

These runs overlap and are not summed as unique tests. Current local logs and JSON reporters are retained under `.verification/b81-b90/` while implementation continues. Final immutable collections must preserve their original bytes, timestamps, actual source/dirty-state qualification and failed attempts.

## Release boundaries

Source inventory completeness, migration counts, a READY deployment and application health are distinct facts. None supplies actual role-separated Auth/MFA, recurring worker receipts, native hosted mutation prevention, real provider behavior, manual accessibility or independent acceptance.

T28 NOT RUN; T32 PARTIAL/UNACCEPTED; T24/T30 deferred NOT RUN. Full hosted qualification remains blocked. External pilot, live enforcement and production remain NO-GO. No retrospective acceptance or numerical completion target is inferred from this evidence.
