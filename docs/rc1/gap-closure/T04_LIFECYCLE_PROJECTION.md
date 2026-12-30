# T04 external lifecycle projection

The dedicated `/api/v1/lifecycle/events` ingress accepts authenticated, source-reported external run events. It requires a currently valid `discovery:write` key bound to the exact active discovery connection. A broad compatibility key is insufficient. Stable run identifiers are scoped by workspace and connection, and each run's source agent identifier is immutable. These observations do not update governed assignments, requests, approvals, budgets, credentials, consent or execution claims.

The immutable `external_lifecycle_events` log stores source occurrence time, platform receipt time, authenticated source key and a database-generated acceptance sequence. A missing source clock remains explicitly unknown. A source event identifier is unique within its workspace and connection: identical delivery returns the original receipt; changed content receives a conflict response. The existing Workflow OS creates and leases projection work. Its SQL handler serializes against ingestion and applies accepted events in durable sequence order. Projection receipts are append-only and attributable to the processing workflow run.

The current source-reported projection latches its first accepted terminal state. Earlier events remain in history, subsequent nonterminal events cannot reopen it, and contradictory terminal reports are retained with a `conflicting_terminal` disposition. This is an observational projection; a runtime's claim of completion is never independent verification of a protected mutation.

`external_lifecycle_history` authorizes workspace staff, applies occurrence and knowledge cutoffs independently, and reconstructs source-reported historical states from qualifying projected events. State reconstruction occurs before display limits. Unknown occurrence clocks are disclosed and excluded when an occurrence cutoff is requested. Accepted events awaiting the worker appear as pending. The Activity API includes this result as `externalLifecycle` alongside existing observation history.

`tests/external-lifecycle.e2e.test.ts` executes the original T04 stimulus through actual loopback HTTP ingress, the real gateway key verifier, migrated SQL/RLS, the registered Workflow OS handlers and the actual Activity API. It proves closure delivery starts pending, becomes terminal through the worker, remains terminal after earlier-step delivery and replay, and reconstructs both historical clocks with two immutable event records and two projection receipts. Additional assertions cover source identity and tenant boundaries, conflicting delivery, unknown authority fields, source-clock uncertainty, terminal contradictions and interrupted lease recovery.

Focused verification on the working source: three tests passed on PGlite and three passed on local PostgreSQL. These runs overlap and represent three unique tests. Versioned original-case evidence uses `tests/rc1-capture.ts`; historical T04 UNMET evidence remains immutable. Exact revision, evidence digests, full regression and browser evidence are recorded by the consolidated RC1 package after source freeze. Independent review, human acceptance and hosted validation remain unperformed. Production remains NO-GO.

## Control review

| Control check | Local assessment | Evidence or boundary |
|---|---|---|
| Identity | Pass | Permanent source agent identifier, external run ID, event ID and worker run ID remain distinct; workspace and connector bind source keys. |
| Scope | Pass | Only observational lifecycle events are accepted; strict route validation refuses authority fields. |
| Consent | Pass | No consent table or authorization basis changes. |
| Approval | Pass | No approval, proposal digest or separation-of-duties changes. |
| Enforcement | Pass | This route grants no protected execution authority; existing final admission remains mandatory. |
| Outcome | Pass | External lifecycle remains source reported, with explicit absence of independent mutation verification. |
| Revocation | Pass | Revoked source keys are rejected; observational terminal state cannot acknowledge containment. |
| Untrusted input | Pass | Source data cannot widen permissions; conflicting source IDs are refused and terminal contradictions are recorded. |
| Containment | Pass | No change to contract 3 epochs, holds, final admission, per-connector acknowledgment or restore controls. |
| Traceability | Pass | Original T04/R08/R13 acceptance wording and stable identifiers are preserved; versioned receipts determine final local disposition. |

Independent review and hosted/human acceptance remain Unknown with the external reviewer and owner/operator respectively; they are separate release gates.
