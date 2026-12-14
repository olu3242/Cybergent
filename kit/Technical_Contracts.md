# Technical contracts

## Architecture and trust

```mermaid
flowchart TD
    UI["Registry and operator console"] --> CT["Assignment, decisions and policy"]
    ID["Human and workload identity"] --> CT
    RT["Agent runtime"] --> GW["Controlled tool adapter"]
    GW --> CT
    GW --> APP["Business system"]
    CT --> EV["Activity and evidence store"]
    RT --> EV
    APP --> EV
    EV --> UI
```

The control plane owns assignments, decisions, and grants. The adapter is the execution enforcement point. The runtime holds the ability to call the adapter. For governed writes, downstream credentials remain with the adapter or the downstream system enforces equivalent policy. Outcomes from the runtime are marked reported. Business-system evidence may independently confirm the effect on the same target and logical operation.

Use tenant-scoped durable collections for identities, agent registrations, versions, deployments, capability bindings, assignments, runs, actions, attempts, policy revisions, consent, approval requests and decisions, grants, evidence, and alerts. Use relational constraints for workspace ownership and lineage. Record changes and their outbound events atomically when they originate within Cybergents. Build live and historical views as reproducible projections with replay checkpoints. Separate sensitive evidence references from operational event payloads.

## Containment and recovery

[Containment and recovery](Containment_and_Recovery.md) defines credential boundaries, incident scopes, generation fencing, evidence, and the reviewed restart protocol. Apply these controls in the operation authorization path and show separate local, connector, provider and outcome evidence.

## IDs and records

Use opaque, server-generated IDs unique within each entity type. Never reassign an agent ID. Correlation IDs and client references are supplementary. Provider resource IDs are scoped to their connector and environment.

| Record | Required design fields |
|---|---|
| Agent and deployment | Workspace, agent ID, owner, purpose, immutable version ID, deployment ID, environment, verified workload binding, allowed capabilities, review status |
| Assignment | Requester, accountable owner, agent and eligible deployment, revision, objective, data and resource scope, actions, destinations, limits, validity, applicable policy, optional parent |
| Action | Run and assignment revision, operation, connector and environment, canonical target and parameters, data purpose and recipients if applicable, proposal revision and digest, logical operation ID |
| Consent | Subject or representative, identity and authority reference, purpose, data scope, recipient scope, policy basis, notice version, validity, current state, evidence |
| Approval | Approver and role, delegation relationship if applicable, decision stage, reviewed assignment revision or action digest, applicable policy, times, reason if required |
| Grant and attempt | Deployment binding, assignment and action, approved digest, live decision references, expiry, reservation or attempt ID, idempotency reference, execution disposition |
| Event and evidence | Canonical ID, verified source, event type, event occurrence and ingestion times, entity links, optional source order, redacted metadata, verification status, source reference |

## States and transitions

| Entity | Primary states and transition conditions |
|---|---|
| Agent | Draft → Under review → Active. Active → Suspended or Retired. Suspend blocks new grants. Reactivate only through approved review and current deployment verification. Retirement ends execution eligibility. |
| Assignment | Draft → Under review → Blocked, Awaiting decisions, or Authorized. Authorized → Dispatched → Running → Reconciling or Completed. Expired, denied, cancelled and suspended are explicit dispositions. Resume from suspension requires reassessment. Material scope changes create a new revision and revoke authority derived from the old scope. |
| Run | Queued → Running ↔ Waiting. Ends as Succeeded, Failed, Cancelled, or Needs reconciliation. A retry is a separate linked run. A heartbeat is reporting evidence and does not determine a terminal state. |
| Action | Proposed → Evaluated → Pending decisions or Ready. Ready → Executing after final authorization. Executing → Confirmed, Failed, or Unknown. Unknown waits for reconciliation. A pre-execution refusal produces Blocked, Denied, or Expired as applicable. |
| Consent | Requested → Granted or Declined. Granted → Withdrawn or Expired. Scope change requires applicable fresh consent. |
| Approval | Pending → Approved, Rejected, Expired, or Superseded. A revised proposal creates a new decision request. |

Assignment completion requires a resolved outcome for required actions. Optional unresolved exceptions stay visible under policy. Changes in projected state follow causal links and valid transitions. Receiving a late earlier event can refine history without replacing known terminal status. The system retains both event time and receipt time. When trusted ordering is ambiguous, show it and preserve the source records.

## Authorization and execution contract

1. Resolve the workload identity to an active deployment in the assignment environment. Evaluate requester authority at assignment and scope changes.
2. Resolve the registered operation and risk. Policies deny unclassified or unregistered operations. A deny takes precedence over any allow. Apply the strictest applicable bounds across workspace, deployment, assignment, and parent assignment.
3. Verify that applicable consent and approvals cover the action's exact normalized proposal. The proposal digest includes operation, target, material parameters, environment, data purpose and recipients where relevant, and assignment revision. Scope changes require reassessment.
4. At action entry, bind a short-lived grant to the deployment, action digest, and adapter. Verify fresh policy and decisions. Use an atomic reservation so concurrent requests cannot each obtain an executable attempt for the same logical operation or exceed a shared budget. Timeout, expiry, cancellation, or dependency failure produces a recorded refusal when fresh authority is required.
5. Record the last authorization check and when execution begins. A revocation serialized before that check blocks the attempt. Actions that already crossed the boundary are reported as in flight until reconciled. Distributed stop status is confirmed per connector.
6. Preserve the same logical operation and provider idempotency reference across transport retries where supported. A lost response is uncertain. Use an authoritative status read or callback to settle it before retry. If neither safe deduplication nor reliable reconciliation is available, route uncertainty to an operator and withhold automatic retries.

## Operation and event interface

The endpoint names are proposed interface contracts. Each response returns the corresponding record ID and a machine-readable status or refusal reason.

| Interface | Minimum contract |
|---|---|
| Register or review an agent/deployment | Versioned profile, identity proof, capability declarations, activation decision and audit reference |
| Submit or revise an assignment | Idempotency key, scope revision, requester and owner, time limits, returned control plan and outstanding decisions |
| Submit consent or approval decision | Decision authority, target revision or scope, outcome, timestamp and evidence reference |
| Evaluate a proposed action | Registered operation, normalized scope, requested target, proposal digest, required decisions, refusal reason if applicable |
| Begin or stop governed execution | Bound identity, action, idempotency reference, and eligibility check. Record stop request and downstream acknowledgment separately |
| Publish activity or evidence | Source-scoped event ID, schema version, entity links, times, event type, redacted details, evidence classification |
| Query timeline or export | Workspace-authorized scope, time range and clock mode, records with source and confidence, pagination and access audit |

Event ingestion acknowledges only after durable receipt. Scope deduplication to workspace, authenticated source and source event ID. Repeated matching content returns the original receipt. Conflicting content under the same key is rejected and investigated. Keep rejected payloads minimized. At a selected time, event-time reconstruction uses known records whose occurrence time falls in scope. Knowledge-time reconstruction constrains both occurrence and receipt time. Exact query results depend on record coverage, retention, and source clock quality.

For every connector operation document identity, environment, read or write classification, gate location, alternative routes, idempotency, status read, evidence authority, freshness and stop behavior. Contract tests verify capabilities per operation. A connector outage is visible in the UI and affects eligibility when the workflow depends on that connector.
