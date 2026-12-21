# Cybergents — Product Requirements Document (PRD)

Version 0.2 · Proposed design baseline · Builds on kit v0.2 (`kit/Product_Specification.md`, `kit/Containment_and_Recovery.md`). Requirement IDs R01–R18 and test IDs T01–T37 are preserved.

## 1. Problem
Teams running AI agents across more than one system cannot reliably answer which agent acted, under whose ownership, with what authority, what the downstream system confirmed, and what remains uncertain. Cybergents is a vendor-neutral control plane that governs agents across existing runtimes and business systems.

## 2. Mission questions (every release must answer these)
1. Which agent acted, in which environment, under whose ownership?
2. What assignment did it receive, and what was it allowed to do?
3. Whose consent or approval was required, and was it valid when the action began?
4. What did the agent attempt, what did the downstream system confirm, what is uncertain?
5. What was happening at a selected time, and what could operators have known then?
6. Can an authorized operator suspend new work and account for actions already in flight?

## 3. Personas and jobs to be done
| Persona | Job to be done | V1 authority |
|---|---|---|
| Operations / automation owner (champion) | Run a consequential multi-system agent workflow without losing control | Agent owner, requester |
| Dispatch operations director | Own the business decision to let GUARDIAN reassign loads | Policy owner, assignment approver |
| Approver / delegate | Decide on the exact proposed change with clear impact | Role-bound, time-bound |
| Operator | Investigate, stop, reconcile | Suspend; resume only via fresh policy evaluation |
| Reviewer / auditor | Reconstruct what happened as of a chosen time | Read-only, scoped export |
| Workspace admin | Manage membership and connectors | No automatic business approval authority |

## 4. V1 scope
**In:** one workspace workflow; a registered production-like deployment; one controlled execution path (tool adapter); one approval workflow; consent check where applicable; one independent outcome source; monitoring of imported runs with per-operation coverage labels.
**Out of V1:** connector marketplace, broad discovery, emergency permission expansion, Ask Cybergents (read-only, post-core, R14).

## 5. Reference workflow: I-WAY / GUARDIAN load reassignment (synthetic)
GUARDIAN proposes moving load `LW-1042` from carrier A to carrier B across the **agent runtime → approval workflow → dispatch system**. Existing I-WAY capabilities are **unverified** until supplied materials establish them.

- **Consent applicability.** Internal reassignment using operational dispatch data: consent is inapplicable. Record the policy basis and the accountable decision-maker (Dispatch Operations Director).
- **Consent-required variant.** Disclosing a driver's live location or a customer contact to a third-party carrier requires purpose- and recipient-bound consent. Withdrawal and revocation are validated on this variant.
- **Approvals.** Dispatch supervisor plus finance/cost approver (independent roles). Self-approval is prohibited. Approval is bound to the exact proposal digest.
- **Outcome verification.** The dispatch system's change record (before/after), read independently of the agent runtime's own claim.

### Consequential actions
| Action | Description | Owner | Enforcement point | Outcome verification |
|---|---|---|---|---|
| A1 | Read load and carrier status | Dispatch supervisor | Tool adapter, policy P01 | Dispatch read log |
| A2 | Reassign load to carrier B | Dispatch Ops Director | Tool adapter, fresh grant at action entry (P03/P04) | Dispatch system change record |
| A3 | Disclose driver/customer data to carrier B (variant) | Data owner | Tool adapter plus consent check (P02) | Recipient-side receipt or access evidence |
| A4 | Delegate rate quote to a specialist agent | Agent owner | Child assignment, scope intersection (P05) | Parent/child lineage records |

## 6. Requirements
R01–R18 carry forward unchanged from kit v0.2 (R16–R18 are the connector-credential and containment requirements). Clarifications and one addition:

| ID | Clarification |
|---|---|
| R01 | `agent_id` is permanent and never reused. It is distinct from workload identity, `deployment_id`, `version_id`, `assignment_id`, `run_id`, `action_id` and `attempt_id`. |
| R05 | The authorization boundary is the atomic check at action entry that binds a short-lived grant to deployment, action digest and adapter. A revocation serialized before that check blocks the action; after it, the action is in flight until reconciled. |
| R10 | The UI shows queued, in-flight, committed and unknown actions separately, with stop acknowledgment per connector. |
| R12 | Every enabled route to a gated operation must be enforced, or dispatch is blocked. Observation-only connectors never count as enforcement. |
| R19 (new) | Untrusted task inputs and tool outputs cannot extend authority. Scope derives only from the registered assignment and policy (test T29). |

## 6a. Governance workflow (eight steps, from `architecture/Cybergents_Circular_Workflow.png`)
Register the agent once; recheck authority for every assignment and consequential action.
1. Verify agent identity (deployment and version) · 2. Scope assignment (purpose, tools, limits) · 3. Authorize assignment (eligibility before dispatch) · 4. Propose exact action (pin target and change) · 5. Confirm consent and approval · 6. Check and execute (recheck authority at the tool) · 7. Verify outcome (confirm or reconcile before retry) · 8. Close and review (record evidence and findings).
Continuous oversight surrounds the loop: live activity, reporting freshness, as-of history, decision evidence, and agent/assignment/action traceability. Validation order: synthetic tests → shadow mode → governed sandbox → signed decision.

## 6b. Containment and recovery (kit v0.2, R16–R18, P09–P11, T30–T37)
- **Three layers of authority:** agent → Cybergents (workload identity bound to one deployment); Cybergents → adapter (short-lived grant bound to deployment, exact action, adapter audience, environment and revocation generations); adapter → provider (separate connector identity, credentials never in model context, events or approval records).
- **States:** Normal → Contained → Recovering → Ready for review → Resumed. Resume issues fresh grants under a new activation generation; restoring an older authorization snapshot can never clear a hold or lower a generation (T34).
- **Four separate stop facts:** local admission blocked, connector acknowledged, provider credential independently verified revoked, downstream outcome reconciled. A missing provider acknowledgment stays unresolved (T33).
- **I-WAY exercise (synthetic):** approved reassignment of `LW-1042`, suspected dispatch credential compromise after an update may have been sent. Contain the binding, mark the write unknown, resolve by logical operation ID, verify recovery, refuse an old grant, reopen only the validated scope with one downstream effect and zero duplicates.
- Source note: the kit cites outside material (a CUES recovery session, a public profile, an MCP authorization specification page) as inspiration. Those citations are from the supplied kit and were not independently checked here.

## 7. Screens and states
Agent Registry · New Assignment · Decision Inbox · Consent Records · Live Activity · Run Timeline (As-of selector, event time vs knowledge time) · Exceptions and Stop · Integrations and Policies · Audit Review. A mobile-responsive reference design is in `design/index.html`.

| State | Token | Meaning |
|---|---|---|
| Pending | `gate` | Awaiting consent or approval |
| Blocked / revoked | `madder` | Denied or withdrawn; no execution |
| Verified | `verified` | Downstream system independently confirmed |
| Uncertain | `unknown` | Reconciling or conflicting evidence |
| Stale | `stale` | Reporting overdue; run state unchanged |

## 8. Success criteria (proposed defaults, agreed at intake)
Zero unauthorized effects · 100% of eligible mandatory controls passed (NOT RUN never counts as passed) · 100% outcome traceability on the sandbox set · zero false allows on safety-critical shadow cases · visibility p95 ≤ 5 s from durable receipt · per-connector revocation limits set before testing.

## 9. Release order
Foundation → Governed work → Operations → Validation (synthetic → shadow with writes disabled → governed sandbox → signed decision) → Read-only assistant.

Smallest vertical slice: agent identity → scoped assignment → consent where required → exact-action approval → execution-time enforcement → independently verified outcome.

## 10. Status
Designed: this document and `architecture/`. Verified from supplied material: the kit contents only. Assumed: see `docs/NOTES.md`. **Untested: all 37 test rows are NOT RUN.**
