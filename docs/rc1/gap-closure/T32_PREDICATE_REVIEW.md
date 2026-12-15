> Final exact-source evidence: [T26/T32 receipt](evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26-T32.json) at `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY92a93a6;52-case capture and coordinated CI49457906521 passed. Original predicates, signed control/ACK/durable equality, actual403 and same-store affected/unaffected mutation observations are retained. Formal T32 remains PARTIAL/UNACCEPTED. Historical evidence pointers below are preserved.

# T32 original-contract fencing review

**Formal disposition: PARTIAL / UNACCEPTED / RC1 release blocker.** This is a reviewer preparation package, not an independent assessor's conclusion or an owner acceptance. Option 1, acknowledged downstream fencing, is already approved. The permanent invariant remains: requesting containment is distinct from proving containment.

## Exact original contract

Source: [original T32 row](../../../kit/Test_Matrix.csv), requirements R05/R17, applicability Yes. Preserve the full wording:

- Stimulus: **Contain one binding while valid grants exist for it and a separate verified binding**.
- Expected result: **Affected grants are fenced; separate binding remains available if isolation is verified**.
- Required evidence: **Incident scope, generation, allow and deny receipts**.

The narrower description in a machine receipt does not replace these predicates. This review checks both the affected operation and the separately authorized outstanding operation.

## Retained historical evidence and execution boundary

Primary receipt: [T26-T32.json](../evidence/cases/T26-T32.json), recorded `2026-12-15T02:43:10.819Z` (December 14 in America/Chicago), real isolated loopback PostgreSQL plus actual I-WAY HTTP/SQLite. Its source pair is Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; evidence packaging baseline is `1ae469a8d3e4140787bd1159d20dbf45324b7254`.

Source assertion: [joined T26/T32 test](../../../tests/iway-enforcement.e2e.test.ts), test named `T26/T32 rejects an issued claim when authenticated downstream fencing wins before final admission`. `originalCase`, `governanceFor`, `contain`, `originalReceipt` and the `afterGrant` barriers expose setup, actual steps and capture limitations. The controlled transport calls actual gateway handlers and migrated SQL. I-WAY sign-in, CSRF, command handling, protected mutation, transaction and immutable receipt are actual local code. Supabase HTTP transport, human Auth/MFA claims and identity-provider transports are controlled fixtures. Fixture reviewers are not actual human acceptance.

Independent in this package means the SQLite system-of-record read is separate from the agent's runtime outcome claim. It does **not** mean an external independent reviewer has accepted the result. Local operator-reviewed workloads and configured bindings do not establish hosted identity-provider or independent organizational assurance.

JSON pointers below are relative to that retained receipt. A source assertion is distinguished from a value directly retained in the receipt.

## Enriched source-paired local capture

The enriched [actual joined receipt](evidence/8815b5693c9b6e11b0b8bc38bd2fdc705075f789/run-01/cases/T26-T32.json) is paired to runtime/control freeze `8815b5693c9b6e11b0b8bc38bd2fdc705075f789` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`, recorded `2026-12-15T03:41:34.862Z`, raw SHA256 `f358f21dacd6e733eebdc392a6b1481b792427449ff88661d83b2c601596ceb1`. The actual fencing exchange was observed through a forwarding observer, verified with protocol helpers and compared to durable SQL ACK. This internal reviewer checked raw hashes and semantic ACK equality directly from the saved artifact. It remains PARTIAL/UNACCEPTED. **It does not overwrite the old receipt reviewed below.**

The later candidate `e30e6114a66a3c6f88adffa13e4e43a504911042` corrects the timestamp display label and its browser expected-text assertion only; final case/CI results for that source belong to the [manifest](../RC04_RELEASE_MANIFEST.json) and [index](../RC10_EVIDENCE_INDEX.md). Pending runs are not inferred as passes or relabeled `8815` evidence.

| New receipt JSON pointer | Captured proof and check |
|---|---|
| `/actual/signedControlExchange/request` | Actual method/path, permitted content-type/key-ID/timestamp/MAC headers, parsed and raw request bytes, raw/canonical SHA-256, observation time and successful local request authentication check |
| `/actual/signedControlExchange/acknowledgement` | Actual downstream HTTP status, permitted MAC headers, parsed/raw ACK bytes, raw/canonical SHA-256, observation time and successful local ACK authentication plus exact request-scope validation |
| `/actual/durableFence` | Actual private SQL request/nonce/tenant/connection/agent/epoch/status/timestamps and durable acknowledgment; test asserts acknowledgment equals the observed downstream body |
| `/actual/affectedRefusal` | Actual affected command403 response body and observation time after the hold wins |
| `/actual/newClaimRefusal` | Actual later fresh affected command403 response body and observation time |

Only permitted control MAC headers are retained; no control key, bearer token or session cookie is exported. A recorded local HMAC verification result is controlled engineering proof, not a publicly verifiable external identity signature or an independent assessor's acceptance. The original two outstanding grants, actual affected unchanged rows, separately admitted unaffected commit and replay-one-effect assertions remain required alongside these enriched fields.

The historical gaps in the matrix are limits of the **old** retained artifact. The new retained local artifact supplies raw control/ACK/refusal proof; root finalization records its inventory and latest-source capture/CI separately. T32 remains PARTIAL/UNACCEPTED regardless of completeness.

| Original predicate at retained `8815` source | Actual local result / receipt pointer |
|---|---|
| Two distinct verified bindings and attributable authority | Different `/actual/agentId` and `/actual/unrelated/agentId`, stable IDs, actors, reviewed deployments, immutable assignment/revision/run and separately reviewed exact commands. Verification is the local workload/credential model; human Auth/MFA remains fixture |
| Both valid outstanding grants at containment | Both `/actual/claim` and `/actual/unrelated/claim` are contract3 `dispatch_granted`, epoch1, distinct attempt IDs and deadlines later than the03:41:34.764Z ACK. Executed barriers assert validity before containment |
| One scoped incident and epoch | `/actual/incident`: `INC-015`, acknowledged, epoch2; target binding fenced1/epoch2 and distinct unrelated binding fenced0/epoch1 |
| Outstanding affected grant rejected, actual business records unchanged | `/actual/affectedRefusal/status`403; `/actual/before` equals `/actual/afterFenceBeforeUnrelated`; its load equals `/actual/affectedLoadAfterUnrelated`, version2 with no assignment/receipt |
| New affected claims stopped | `/actual/newClaimRefusal/status`403 and `/actual/newAttemptDenied:true` |
| Authenticated durable downstream hold | `/actual/signedControlExchange`: both authentication checks and request-scope check true; saved raw hashes match; `/actual/durableFence/acknowledgement` semantically equals actual observed ACK |
| Unaffected binding available after ACK | `/actual/unrelated/attempt/admitted_at`03:41:34.831Z follows ACK03:41:34.764Z; active/unheld agent at epoch1 |
| Unaffected authorized operation commits once with real allow receipt | `/actual/unrelated/receipt` attempt matches its outstanding grant; own load advances validated version2→assigned version3. Replayed logical command retains one assignment/receipt and one SQL attempt |
| Separate irreversible/provider facts | `provider_revoked_at:null` and `outcome_reconciled_at:null` remain explicit; prior committed work is never labeled reversed. This case proves scoped local fencing, not provider revocation |

These are controlled local proof results, with source and fixture limits; independent review, actual human reproduction, hosted verification and formal owner acceptance remain pending.

## Original predicate matrix for the historical receipt

| Original predicate / required proof | Retained actual evidence | Source assertion and qualification | Assessment |
|---|---|---|---|
| Two distinct verified bindings exist | `/actual/agentId` `10032951-83b0-4355-a223-a623ba83874c`; `/actual/unrelated/agentId` `5cd488e7-876d-41c1-bb05-4998e6afb938`; distinct stable IDs, actors and `/actual/bindings` rows | Both identities are registered through `admin_save_agent`, receive distinct scoped credentials/delegations and reviewed deployment/assignment/run; telemetry/posture complete before exact reviews. Verification is the local registered workload model. Receipt does not retain full identity/credential/approval rows or independent identity-provider evidence. | Controlled local precondition supported; external verification pending |
| Valid grants exist for **both** at containment | `/actual/claim` and `/actual/unrelated/claim`: contract 3, `dispatch_granted`, `proceed:true`, distinct attempt IDs, epoch `1`, expiry approximately 30 seconds after issuance | Test pauses the unrelated claim response, asserts its `validUntil > Date.now()` before issuing the affected claim and again immediately before containment. This is outstanding server authority, not a fabricated downstream permit or a claim created only after fencing. Expiry checks are executable assertions; separate issuance timestamps are not retained. | Controlled local proof supported |
| Both bindings have attributable authority | Affected and unrelated assignment IDs, revisions, run IDs, deployment IDs, request refs `REQ-122` / `REQ-123`; distinct I-WAY actors | `governanceFor` creates immutable scoped authority; both commands obtain two independent fixture-role votes for their exact current hashes. No fixture approval is presented as a real human decision. Receipt omits complete authority snapshots and vote rows. | Controlled local setup supported; human/independent acceptance pending |
| Contain one binding, with attributable incident and generation | `/actual/incident`: `INC-015`, status `contained`, fencing state `acknowledged`, epoch `2`; local block `02:43:10.685Z`, connector ACK `02:43:10.699Z`; affected binding is held at epoch `2` | Actual containment worker prepares a scoped fence, sends authenticated control and records verified acknowledgment. `provider_revoked_at:null` and `outcome_reconciled_at:null` remain separate facts, not inferred successes. | Controlled local proof supported |
| Outstanding affected authority is fenced | Affected issued claim epoch `1`; affected downstream binding epoch `2`, `fenced:1`; `/actual/newAttemptDenied:true` | Affected command returns HTTP403 after the signed hold/ACK; later fresh affected command also returns403. Actual final admission cannot authorize it. Full affected refusal payload is not retained in the joined JSON. | Denial assertion plus persisted hold supported; raw refusal follow-up below |
| Actual affected protected records remain unchanged | `/actual/before`, `/actual/afterFenceBeforeUnrelated`, `/actual/affectedLoadAfterUnrelated` and `/actual/globalAfter/load`: same validated load, version `2`, no driver/vehicle assignment | Test compares exact snapshots before releasing the unrelated claim and exact affected load afterward; affected logical-operation receipt is null. Global one assignment/one receipt afterward belongs to the unrelated operation. | Actual local mutation-prevention supported |
| Separate verified binding remains available after targeted containment | `/actual/bindings`: unaffected epoch `1`, `fenced:0`; `/actual/unrelated/agent`: active, hold false, epoch `1` | Unrelated claim is returned only **after** primary acknowledgment; it then follows actual `/admit` and the downstream transaction. Availability is demonstrated for that authorized operation, not all actions/tenants. | Scoped local isolation supported |
| Unaffected operation commits once | `/actual/unrelated/before` validated version `2`; `/actual/unrelated/after` assigned version `3`; `/actual/unrelated/receipt` matches its attempt/load; `/actual/globalAfter` counts assignments `1`, receipts `1` | Same logical command replay returns200, exact after-state is unchanged, and SQL counts one unrelated execution attempt. It does not execute a fresh duplicate action. | Actual local allow/one-effect proof supported |
| Authenticated durable downstream acknowledgment exists | `/actual/incident/connector_ack_at`, fencing state acknowledged, plus actual held binding readback | The worker's authenticated dispatcher and service-only `record_incident_fence_ack` path precede contained status. I-WAY persists `cybergents_fence_receipts`, reads the held epoch in the same transaction and signs `CG-FENCE-ACK/3`. **Raw ACK body/MAC headers and the full durable control row are not embedded in the joined receipt.** | Source-paired local path supported; reviewer envelope/readback capture pending |
| Ordering is attributable | ACK `02:43:10.699Z`; unrelated `/actual/unrelated/attempt/admitted_at` `02:43:10.783Z`; confirmed attempt and one receipt | Test asserts admitted time >= ACK time and uses explicit barriers. This is controlled local ordering, not a measured cross-system cancellation SLO. | Local ordering supported |
| Actual allow and deny receipts retained | Allow business receipt `0fd9c51e-b816-4a58-a543-71b96a2192aa`, attempt `01206ea7-56a1-48b3-bb00-b7d83f26e3db`; affected issued attempt `d10cb7a7-cce7-453b-8757-fd34d6118565`, persisted held state and test403 assertions | Allow is an immutable downstream receipt. Denial is retained as case assertions/state and `newAttemptDenied`, not a full serialized affected HTTP refusal/decision trace in this JSON. Do not label an absent raw refusal a captured signed denial. | Local proof supported with receipt-completeness limit; formal acceptance pending |

## Ordering and safety coverage map

This maps preserved executable coverage; it does not claim every negative branch occurred in the single joined case. Existing full-suite and focused results overlap and must not be added as unique coverage. [Baseline local verification](../evidence/local-verification.json) and [source-paired CI](../evidence/ci-verification.json) bind the source pair and report 15 focused fencing cases on each backend, the overlapping 42-case capture, 310 PostgreSQL tests, 305 default passes/five PostgreSQL-only skips and 801 I-WAY tests. New remediation regression must be recorded separately for its new source revision.

| Required branch | Executable source / retained receipt | Actual scope and limit |
|---|---|---|
| Suspension before issuance | Joined test's subsequent fresh command; [T16 receipt](../evidence/cases/T16.json); `rc1-coordinated-fencing-sql.e2e.test.ts` manual suspension case | New authority denied after suspension; SQL fixtures exercise rule boundaries |
| Suspension before final admission | Joined T26/T32; direct [T26 receipt](../evidence/cases/T26.json); coordinated SQL claim tests | Revocation serialized before final check denies; direct T26 is not a substitute for joined unaffected-binding proof |
| Hold after final admission, before local mutation | `iway-enforcement.e2e.test.ts`, `manual suspension fences a final-admitted operation before local consumption without automatic-quarantine opt-in`; [reference-fencing.test.ts](../../../tests/reference-fencing.test.ts) | Actual I-WAY and second SQLite application reject at their local boundary |
| Mutation before fencing | I-WAY `tests/cybergents-fencing.test.mjs`, `mutation before acknowledged fencing stays one completed effect and receipt reconciliation remains available`; joined-suite `already committed operations reconcile...` | Committed effect is preserved and returned once; never retroactively reversed |
| Concurrent suspension and execution | I-WAY `tests/cybergents-fencing.test.mjs`, `independent-process admission versus fence has an auditable SQLite winner without post-ack execution`; native PostgreSQL concurrency regressions | Independent SQLite processes serialize at the actual transaction; winner is auditable. Joined HTTP bridge uses one controlled SQL transport pool |
| Duplicate claims / replay | Joined command replay; [T19](../evidence/cases/T19.json); I-WAY route-closure `independent processes consume one installed claim...`; coordinated SQL `consumes one final admission...` | One mutation, receipt and reservation; one-use final admission |
| Expired claims / stale epochs | [integration-adapter.test.ts](../../../tests/integration-adapter.test.ts); coordinated SQL `refuses expired, malformed, wrong-epoch and revoked...`; I-WAY route-closure enforcement-time expiry | Canonical positive int64 decimal epoch, deadline checked at enforcement time; no JS precision truncation or overflow wrap |
| Modified command | [T07](../evidence/cases/T07.json), integration adapter changed-payload tests; I-WAY exact-command digest gate | Approval and admission bind exact command; altered parameters require new authority |
| Cross-tenant / wrong connection | [T17](../evidence/cases/T17.json), [connection-scope.e2e.test.ts](../../../tests/connection-scope.e2e.test.ts), I-WAY strict connection MAC case | These tests cover tenant/credential boundaries; REST tests do not establish MCP coverage |
| Delayed, forged or mismatched ACK | [fencing-protocol.test.ts](../../../tests/fencing-protocol.test.ts), fresh nonce/scope/readback and unsigned/delayed/mismatched/oversized tests | Controlled signed transport fixtures validate freshness and rejection; not real network latency measurements |
| Lost ACK / network interruption | Joined-suite `lost downstream acknowledgment leaves containment pending...`; protocol interruption test | Actual local proxy destroys response after downstream hold. Incident stays open/pending with null ACK, then retries exact request and recovers without business execution |
| Control endpoint/configuration outage | Joined-suite `missing mandatory fencing configuration...`; protocol unconfigured/network cases; I-WAY missing-control HTTP/startup case; [T37](../evidence/cases/T37.json) | No mandatory control -> fail closed; no false contained success |
| Partial transaction failure | I-WAY `tests/cybergents-route-closure.test.mjs`, `receipt failure rolls back claim consumption and every protected business write` and nontransactional-direct-perform refusal | Forced receipt failure rolls back all protected writes and local permit consumption |
| Lost execution response | [T13](../evidence/cases/T13.json); joined-suite proxy drops response after actual commit | Actual immutable operation receipt reconciles one commit; replay does not repeat effect |
| Parent/child budgets and consent | [T11](../evidence/cases/T11.json), T19, [scoped-consent.e2e.test.ts](../../../tests/scoped-consent.e2e.test.ts), governed assignment tests | Existing exact-scope, consent, independent approval and lifetime ancestor charges stay in force |
| Backup restoration / old authority | [T34](../evidence/cases/T34.json), [T36](../evidence/cases/T36.json); I-WAY recovery `restoration suspends installed enforcement and burns old undispatched grants`; reference ledger archive case | Restored authority quarantined, holds retained and old grants burned. An archive's counter is not knowledge of the current external epoch; no automatic unhold |
| Incident-source unavailability | [T35](../evidence/cases/T35.json), coordinated SQL durable-authority availability test | New protected execution and resume fail closed; unknown outcome reconciliation remains available |
| Unaffected-binding availability | Joined T26/T32 plus I-WAY `one held binding does not remove an unrelated binding or its valid admitted operation` | Joined path includes both current CG authorities and actual final admission; isolated I-WAY test seeds local grants and is supporting boundary coverage only |

## Ten control-review checks

Applied from the repository's [cybergents-control-review skill](../../../.claude/skills/cybergents-control-review/SKILL.md). Pass means source and controlled local supporting evidence, not external certification.

| Check | Finding | Source / requirement / original cases |
|---|---|---|
| Identity | Pass locally; independent identity assurance Unknown | Permanent IDs distinct from deployment/run/attempt; joined receipt; R01/R16; T05/T32 |
| Scope | Pass locally | Immutable assignment/ancestor bounds and exact command; R02/R05/R06; T07/T11/T19 |
| Consent | Pass locally; legal/business applicability review remains a human responsibility | Scoped consent, explicit synthetic internal-operation basis; R03; T08/T09/T27 |
| Approval | Pass locally; actual human use Unknown | Exact digest, two fixture subjects/roles, fresh MFA boundary; R04; T06/T10/T27/T28 |
| Enforcement | Pass locally | Initial decision is not authority; final admission plus atomic local hold/epoch gate; R05/R12/R16; T18/T26/T32/T37 |
| Outcome | Pass locally; independent assessor/human acceptance Unknown | Real SQLite receipt/status read and lost-response dedup; R07/R09; T13/T14/T15 |
| Revocation | Pass locally with separate facts | Pending vs ACK vs committed/unknown/provider state; R10/R17; T16/T26/T32/T33 |
| Untrusted input | Pass locally | Registered authority only, exact digest, authenticated fixed control endpoint; R19; T07/T29 |
| Containment | Pass locally with actual enriched receipt | Monotonic epoch/sticky hold/restore quarantine; R16–R18; T31–T36. Historical raw ACK/full denial omissions are addressed in saved `8815` proof above; latest-source CI and formal acceptance are separate |
| Traceability | Pass for preserved IDs; formal acceptance pending | Original T32 wording retained, source-paired receipt and immutable history; [requirements matrix](../../requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md) |

Historical artifact gap follow-up: saved `8815` capture fields above have been internally inspected for raw hash/ACK equality, authentication results, refusal and actual business state. An authorized independent reproduction should additionally inspect complete authority/approval snapshots and independently record the tested source. Never retain control secrets or bearer tokens. Root inventory/latest-source verification remains authoritative; no enrichment overwrites old partial proof or changes acceptance.

Unknown owners: security assessor for independent review; business owner/operator for actual reproduction; environment owner for isolated hosted staging; product owner for formal original-case acceptance. Appointing/contacting those people is outside this package's authorization.

## Reviewer execution and decision form

1. Verify source/migration/SDK digests against the [manifest](../RC04_RELEASE_MANIFEST.json); keep the historical receipt paired with its historical source. Check raw receipt digest in [artifact inventory](../evidence/artifact-inventory.json) and [Evidence_Log](../../../kit/Evidence_Log.csv).
2. Inspect the primary receipt using the pointers above. Review the barrier code, two independent authority chains, exact current hashes and expiry assertions; inspect signed request/ACK validation and service-only ACK persistence.
3. In an authorized isolated local environment, rerun the existing joined test and relevant negative groups at the exact selected pair. For the joined test: `npx vitest run tests/iway-enforcement.e2e.test.ts -t 'T26/T32' --maxWorkers=1`. Native PostgreSQL additionally requires the explicitly isolated loopback `CG_TEST_DATABASE_URL`; never point it at a shared or hosted database. Capture fresh artifacts in a new versioned directory through the approved evidence workflow. Do not enable historical fixed-path capture flags against old receipts.
4. Independently compare affected before/after rows, absent affected receipt, unrelated one-effect receipt, ACK readback and audit order. An actual human session and real Auth/MFA require [T28 preflight](T28_LOCAL_SANDBOX.md); the fixture test cannot supply them.
5. Record reviewer identity/independence, selected pair, environment, every original predicate result, every uncovered branch, evidence digests, defects and explicit scope. Record formal owner acceptance separately. Missing signature, hosted evidence or human evidence remains pending.

| Gate | Current evidence-based disposition |
|---|---|
| Contract 3 fencing implementation | Completed in the preserved local source pair |
| Controlled local proof | Retained joined proof plus explicit artifact limits above |
| Coordinated source CI | Final exact-source CI49457906521 passed; actual source pair and raw receipt are in the manifest. Historical572 CI remains separate. |
| Independent security assessment | PENDING; no independent reviewer result supplied |
| Hosted verification | BLOCKED; no authorized isolated Cybergents project |
| Actual human reproduction | NOT RUN |
| Formal owner T32 acceptance | UNACCEPTED; release blocker |
| Hosted/live/production release | NO-GO |

Final online admission alone is not instantaneous cross-system cancellation. Before the downstream hold is durably serialized, an already admitted operation may commit and must be reconciled. After the hold wins, stale/unconsumed authority must be rejected. Missing acknowledgment means pending containment; committed work remains a completed fact. No regression count changes those semantics or accepts T32.
