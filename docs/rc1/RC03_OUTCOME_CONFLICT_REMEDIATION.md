# RC03 original-case contradiction probe and remediation

This records controlled local findings from original T15, plus the run-completion failure it exposed. It is internal engineering evidence, not a human acceptance signature, independent external review, hosted result, or release decision. The [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns release status. The final [manifest](RC04_RELEASE_MANIFEST.json) and source-paired case receipts bind the candidate; these focused observations preceded final capture.

## Observed before remediation

The actual migrated PostgreSQL test registered a reviewed deployment and assignment, issued a final admission, and submitted an intentionally untrusted runtime success report without executing the SQLite business write. The independent reader observed record value `10`, zero business receipts, and created a permanent tombstone for the exact operation/binding. A separately keyed, connection-bound, configured and independently reviewed verifier then submitted terminal no-effect evidence after the capability's controlled expiry.

The existing `record_independent_no_effect` transaction called `reconcile_assignment_reservation`, which raised SQLSTATE `P0001`: `accounted or reported execution remains charged; conflicting outcome needs investigation`. The whole transaction rolled back. The persisted request remained runtime-successful, no conflict was visible, and the run remained `running`. This is a confirmed local P1 evidence/finality defect, not a missing provider credential. Preserving the charge was correct; dropping the contradiction was not.

Attempting ordinary required-action run completion also raised SQLSTATE `42702`: `column reference "revision" is ambiguous` in `set_assignment_run_status`. That incidental SQL failure did not establish semantic protection against completing contradictory work.

The before probe explicitly returned T15 `UNMET`: `conflictVisible=false` and `requiredActionUnresolved=false`. It did not accept a test-framework pass as original-case acceptance.

## Bounded repair

The CLI-generated [additive migration](../../supabase/migrations/20261215015927_rc1_conflicting_outcome_evidence.sql) preserves the existing policy, consent, identity, approval, assignment and finality engines. It:

- Retains the authenticated independent attestation and both contradictory assertions in immutable evidence, with a durable `outcome.conflict` event.
- Changes current request state to `outcome_unknown` with unknown assurance and the run to `reconciling`.
- Preserves the original confirmed attempt, runtime receipt, runtime timestamps and every accounted ledger row, amount, action and record charge. It issues no refund and makes no automatic choice between contradictory sources.
- Prevents a runtime update from overwriting unresolved conflict. An identical gateway success replay returns the current unknown state.
- Qualifies the actual assignment-revision lookup in run completion, removing the SQL ambiguity without changing required-action policy.

No automatic conflict-resolution feature is introduced. A trusted verifier authenticates a source assertion; it does not certify the truth of all business history.

## Verification recorded

`npx vitest run tests/rc1-remaining-authority-cases.e2e.test.ts tests/governed-assignments.e2e.test.ts --maxWorkers=2 --reporter=verbose` passed **18/18** tests against isolated real PostgreSQL on December 14, 2026, in **23.70 seconds**. This overlaps the coordinated regression and is not added to its count.

The [T15 probe](../../tests/rc1-remaining-authority-cases.e2e.test.ts) independently reads the SQLite business state and SQL projections. Its six acceptance predicates now pass: independent no-effect observation, permanent operation tombstone, visible conflict, semantic unresolved required action, runtime assurance never presented as verified, and charges retained. It also asserts original receipt immutability, complete accounted-row equality, safe gateway replay and actual service-role overwrite refusal. T01 completes a normal successful required-action run through the same repaired RPC, proving the ambiguity was removed rather than merely hidden by an earlier refusal. The [existing governed-assignment regression](../../tests/governed-assignments.e2e.test.ts) independently checks conflicting finality, unchanged charges, retained runtime receipt, conflict event and run-completion refusal, while preserving its eight-session budget concurrency test.

The same file characterizes T20 as **UNMET**: actual request state is `on_hold`, but assignment run state is `queued`; authenticated discovery history and the actual dashboard's controlled `31 min ago` observation age are retained, but a separate reporting-stale indicator is absent. This remains a local semantic/display gap under the feature freeze, not an external-access blocker. The controlled UI view clock did not advance SQL time or claim a real elapsed 31-minute wait.

`CG_CAPTURE_RC1_EVIDENCE` was not enabled for this focused development run. Original T/BV/GS acceptance records remain unchanged until actual source-paired receipts are captured and reviewed. Hosted and human UAT remain **NOT RUN**.

The Supabase CLI security-advisor attempt used `supabase db advisors --local --type security --fail-on error`; it could not connect to the local Supabase database (`LegacyDbConnectError`). No advisor success or hosted substitute is claimed. Actual migrated PostgreSQL execution, role checks and state assertions above provide the local verification described here.
