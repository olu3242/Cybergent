# Cybergents — Architecture v0.1

Extends `kit/Technical_Contracts.md`. Diagram image: `architecture.svg`.

## Components
```mermaid
flowchart TD
  UI["Operator console"] --> CP["Control plane: assignments, consent, approvals, policy, grants"]
  IDP["Identity providers"] --> CP
  RT["Agent runtime (GUARDIAN)"] --> AD["Tool adapter: enforcement point"]
  AD -->|"atomic check at action entry"| CP
  AD --> BS["Dispatch system"]
  AP["Approval workflow"] --> CP
  CP --> EV["Activity and evidence store"]
  RT -->|"reported events"| EV
  BS -->|"independent evidence"| EV
  EV --> PJ["Projections: live view, event-time and knowledge-time timeline"]
  PJ --> UI
  CP --> NT["Notifications"]
```

## Trust boundary
The control plane owns assignments, decisions and grants. The adapter is the only enforcement point; downstream write credentials stay with the adapter (or the downstream system enforces equivalent policy). Runtime outcomes are labeled *reported*. Only business-system evidence on the same target and logical operation counts as *independently verified*.

## Successful execution
```mermaid
sequenceDiagram
  participant R as Runtime (GUARDIAN)
  participant A as Adapter
  participant C as Control plane
  participant D as Dispatch system
  R->>A: propose reassign LW-1042 to carrier B
  A->>C: evaluate(proposal digest)
  C-->>A: ready (approvals match digest)
  A->>C: begin execution (atomic reservation + short-lived grant)
  C-->>A: grant g_91, expires soon
  A->>D: reassign (idempotency key)
  D-->>A: ok
  D-->>C: change record (independent evidence)
  C-->>R: outcome verified
```

## Adverse execution: lost response
```mermaid
sequenceDiagram
  participant A as Adapter
  participant C as Control plane
  participant D as Dispatch system
  A->>D: reassign (idempotency key k1)
  D--xA: response lost
  A->>C: attempt state = unknown
  C->>D: status read by logical operation ID
  D-->>C: committed once
  C-->>C: reconcile to verified, no retry
```
If neither safe deduplication nor a status read exists, automatic retry is withheld and an operator receives the case (T14).

## State tables
Entity states and transitions are defined in `kit/Technical_Contracts.md` (Agent, Assignment, Run, Action, Consent, Approval). This package adds no new states.

## Logical data model (tenant-scoped; every table has `workspace_id`)
Agent(agent_id, owner) → Version(version_id) → Deployment(deployment_id, environment, workload_binding) → Assignment(assignment_id, revision, parent_assignment_id) → Run(run_id) → Action(action_id, proposal_digest, logical_operation_id) → Attempt(attempt_id, idempotency_ref, disposition). Consent, Approval, Grant, Evidence(occurred_at, received_at, source, verification_status) link to Action or Assignment. Agent IDs are never reused.

## Contracts (examples; synthetic)
Authorization request
```json
{"schema":"cg.authz.request.v1","workspace_id":"ws_demo","deployment_id":"dep_guardian_prod_01","assignment_id":"asg_7f3","assignment_revision":2,"operation":"dispatch.load.reassign","target":{"load_id":"LW-1042","to_carrier":"CR-B"},"proposal_digest":"sha256:9c1e...","idempotency_key":"k1"}
```
Authorization response
```json
{"decision":"allow","grant_id":"g_91","bound_to":{"deployment_id":"dep_guardian_prod_01","digest":"sha256:9c1e...","adapter":"adp_dispatch"},"expires_at":"2026-12-01T14:05:00Z","policy_version":"pol_12","reason":null}
```
Action proposal
```json
{"action_id":"act_204","run_id":"run_88","operation":"dispatch.load.reassign","normalized_params":{"load_id":"LW-1042","to_carrier":"CR-B","rate_cap_usd":1850},"data_purpose":"internal_dispatch","recipients":[],"proposal_digest":"sha256:9c1e..."}
```
Approval record
```json
{"approval_id":"apv_31","role":"finance_approver","approver":"usr_fin_02","delegation":null,"reviewed_digest":"sha256:9c1e...","decision":"approved","decided_at":"2026-12-01T13:58:00Z","policy_version":"pol_12"}
```
Verified outcome event
```json
{"event_id":"src_dispatch:chg_5512","source":"dispatch_system","type":"outcome.verified","action_id":"act_204","occurred_at":"2026-12-01T14:00:03Z","received_at":"2026-12-01T14:00:09Z","verification":"independent","evidence_ref":"dispatch://changes/5512"}
```
Any change to target, rate cap, purpose or recipients changes the digest and voids prior approvals (T07).

## Governance workflow
![Eight-step governance workflow with continuous oversight and compromise response](Cybergents_Circular_Workflow.png)

## Three layers of authority (kit v0.2)
| Layer | Credential | Enforcement |
|---|---|---|
| Agent to Cybergents | Workload identity bound to one deployment | Resolve agent, environment, assignment server-side |
| Cybergents to adapter | Short-lived grant bound to deployment, exact action, adapter audience, environment and revocation generations | Recheck policy, consent, approvals and generations before reserving a logical operation; never widen scope |
| Adapter to provider | Separate connector identity, opaque key reference, rotation owner | Credentials stay outside the agent runtime and out of events and approval records (R16, T30, T31) |

Per connector operation the registry adds: owning team, credential type, key reference, rotation status, last verified time, provider revocation capability, observed revocation delay, read/write coverage, independent evidence source (P09).

## Containment and restart
Normal → Contained (block scope, increment revocation generation) → Recovering (diagnostics only, from trusted identities) → Ready for review → Resumed (fresh grants, new activation generation). The incident hold and generations live in an independently verified control record; a restored authorization database cannot clear the hold or lower a generation (R18, T34). If fresh authoritative state cannot be verified, governed execution and resume stay blocked (T35).

```mermaid
sequenceDiagram
  participant O as Operator
  participant C as Control plane
  participant A as Adapter
  participant P as Provider
  O->>C: contain dispatch binding (generation g to g+1)
  C-->>A: fence grants below g+1
  A-->>C: connector acknowledged
  C->>P: verify credential revoked
  P-->>C: confirmed or unavailable (stays unresolved)
  C->>C: reconcile unknown writes by logical operation ID
  O->>C: reviewed resume (new activation generation)
  C-->>A: fresh grant; old grant refused
```
Stop evidence records four separate facts: local block, connector acknowledgment, provider revocation, reconciled outcome (R17, T33).

## Integration capability model
Per operation, record four independent capabilities: observe, verify, gate, cancel. A connector that can only observe never satisfies a required gate (R12, T18). If live authorization, verification or cancellation is unavailable, consequential operations fail closed and the exception is visible to operators (T12).

## Reliability, ingestion and time
Acknowledge events only after durable receipt. Deduplicate on workspace + authenticated source + source event ID; identical content returns the original receipt, conflicting content is rejected (T21). Projections are replayable from checkpoints (T23). Event time and receipt time are both stored so the timeline can be viewed as it happened or as it was known (T04).

## Untrusted input
Task inputs and tool outputs are data. Authority comes only from the registered assignment, policy and decisions; the adapter blocks out-of-scope recipients regardless of what the input says (T29, R19).

## Key decisions
| Decision | Rationale |
|---|---|
| Enforcement at the adapter, not the runtime | The runtime is the thing being governed |
| Digest-bound approvals | Prevents approving one thing and executing another |
| Separate reported vs verified | Avoids trusting an agent's own success claim |
| Fail closed for consequential writes | Missing authority never defaults to allow |
| Relational store plus durable event feed | Constraints for lineage, replay for projections |

## Status
Designed only. Nothing here has been built or executed.
