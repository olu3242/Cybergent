# B25/B26 focused internal control review

2026-12-17 America/Chicago. Source reviewed: `781bc3b56ff55f0999f27625c6b7d77be62db3a4`, following root's fast-forward from `43ac8ed`. This is an internal engineering review, not independent certification. No real provider, credentials, account, customer data or external transport is activated. All prepared fixtures use synthetic local values.

| Control review check | Source assessment | Requirement and evidence boundary |
| --- | --- | --- |
| Identity | Pass by source inspection | R01/R21/R24: six persistent specialists reference permanent agents; twelve logical duties in `lib/workforce/responsibilities.ts`. Existing context RPC checks active agent/specialist lifecycle and revision. New tests do not establish hosted identity assurance. |
| Scope | Pass in focused local fixtures | R16/R19/R24: DB task evidence/depth and provider token/cost budgets remain bounded. Input, adapter identity/callable and citation authority are now snapshotted across reservation awaits; adapters receive a separate evidence copy. Previously failing mutable-input fixtures now pass. |
| Consent | Pass by source inspection, unaffected | R03/R04: specialist tools are read-only advisory; no new business mutation or provider disclosure authorization is introduced. No owner consent or provider configuration is inferred from fixtures. |
| Approval | Pass by source inspection, unaffected | R05/R09/R24: provider controls and security lifecycle need current roles/fresh MFA; feedback/proposals are review-only. AI gains no vote, policy-publication, recovery or execution authority. |
| Enforcement | Pass in focused local fixtures | R01/R16/R23: connector credentials/configuration are snapshotted; finite credential and permission-review expiry are checked before/after requests/bodies and before every full/partial success publication. Malformed non-string bearer values are refused before network use. Monitoring-only integrations remain monitoring-only. |
| Outcome | Pass by source inspection; external proof unknown | R08/R13/R24: provider usage is reported, never independent verification. Missing/ambiguous provider transport retains the worst-case reservation. No real model/provider outcome is verified. |
| Revocation | Pass by source inspection for existing DB fences | R16/R17/R24: connector current-installer/revision/entitlement checks reject stale completions; task cancellation and provider revision checks remain. Offboard grants are separately owned by the lifecycle agent; do not duplicate its migration. |
| Untrusted input | Pass in focused local fixtures | R19/R24: allowed citations derive from the pre-dispatch source snapshot; providers cannot change original IDs or inject late secret-bearing caller changes into exported evidence. Independent SQL task/citation checks remain intact. No prompt or output gains execution authority. |
| Containment | Pass by source inspection, unaffected | R16–R18: no change to downstream epoch/ACK, one-use admission, budgets, approvals or recovery gates. Optional read suppression is not a downstream containment acknowledgment. T32 acceptance remains separate. |
| Traceability | Local focused evidence; final CI/hosted pending | R01/R16/R19/R23/R24, policies P01/P05/P09–P11 as applicable. `tests/workforce-connector-boundaries.test.ts` adds ten meaningful cases. Original T01–T37 IDs and dispositions are untouched. Root owns canonical traceability, final frozen source and CI/hosted evidence. |

## Concrete gaps and owners

1. **B25 provider boundary snapshot** — workforce owner; fixed locally in `lib/workforce/provider.ts` and `lib/workforce/governance.ts`. Preserve a bounded authority snapshot across reservation awaits; adapters receive a separate copy and allowed IDs are determined before awaiting an analyzer. Reserved adapter identity/callable stays stable.
2. **B26 per-request credential currentness** — connector owner (this agent); fixed locally in `lib/connectors/providers.ts`. Resolver/config binding is snapshotted. Finite credential/permission-review expiry during tenant lookup, pagination or final body read discards partial candidates and reports failure. Non-string bearer values are rejected before transport.

## Unknowns and external owners

- Live model-backed execution, tokenizer/provider billing accuracy and approved credentials: provider/account owner; unverified, no paid activation.
- Hosted credential rotation/revocation, real IdP scopes and actual provider grants: integration/security owner; controlled fixtures cannot certify them.
- Hosted scheduler/database and current exact-source staging certification: root/platform owner; no result inferred here.
- Human acceptance, original scenario acceptance and independent audit: designated humans/reviewers; not self-certified.

## Verification status

These are actual local executions on the dirty development tree based on `781bc3b`, alongside concurrent root/lifecycle changes; they are not an exact frozen ending-source CI or hosted acceptance claim.

| Execution | Actual result | Raw report |
| --- | --- | --- |
| New adversarial reproduction before source edits | 9 failed / 0 passed, demonstrating the mutable-boundary/expiry defects | `workforce-connector-before.json` |
| Malformed bearer reproduction before the final type guard | 1 failed / 9 intentionally filtered, demonstrating a non-string bearer could produce observed status | `connector-malformed-credential-before.json` |
| Final seven-file unit/boundary suite | 64 passed / 0 failed / 0 skipped | `workforce-connector-final-unit.json` |
| Existing native PostgreSQL workforce/connector authority regression | 18 passed / 0 failed / 0 skipped; before final non-string guard; workforce sources unchanged afterward | `workforce-connector-postgresql.json` and `.log` |
| Final native PostgreSQL connector authority replay | 5 passed / 0 failed / 0 skipped after the final type guard | `connector-final-postgresql.json` and `.log` |
| Scoped ESLint / full TypeScript / owned diff check | Passed after concurrent route/test syntax corrections; earlier in-progress errors were reported to root | Tool exit results, no independent attestation |

The focused/native/backend runs overlap and are not summed as unique acceptance coverage. Final native connector replay is recorded separately. No additive migration was created; the six identities, twelve duties, persistent tasks/handoffs and existing single queue remain. Reserved/uncertain budgets and current-role/lease/MFA/approval/consent/containment controls are preserved. Paid AI/provider credentials and external side effects remain unactivated; live provider behavior, hosted verification and human acceptance remain unverified.

## Method `this` follow-up and final owned source

Root's internal review identified that binding the original method preserved its callable but not the original object's public configuration: a method reading `this.modelId` could observe a changed model after reservation while attribution retained the earlier model. A new actual-method regression failed before the follow-up (`workforce-method-this-before.json`, 1 failed/10 filtered).

The provider boundary now compares the original provider/model/version/transport/callable to the reviewed snapshot in the same dispatch microtask, before invoking. A change refuses dispatch, returns deterministic fallback, retains the worst-case reservation and confers no refund or retry. Public configuration changes detected after transport retain uncertainty rather than accepting model output. The original callable-change regression now expects refusal, preserving the same authority assertion. This does **not** sandbox arbitrary server adapter code, private instance state, getters, captured closures or provider internals; adapters remain explicitly approved trusted server integrations.

Final follow-up verification: 44 focused unit/boundary/build-provenance cases passed (`workforce-method-this-final.json`); 13 native PostgreSQL workforce ownership/quota/circuit/lifecycle cases passed (`workforce-method-this-postgresql.json` and `.log`); scoped lint and full typecheck passed. These overlap earlier results. The owned boundary file now contains eleven tests, and earlier source hashes in `workforce-connector-execution-context.json` are preserved historical checkpoint hashes, superseded by this narrow follow-up and the root's eventual frozen source inventory. No final CI, hosted/model/human acceptance is inferred.
