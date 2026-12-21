# Cybergents product specification

## 1. Product and release boundary

Cybergents gives operations, platform, and assurance teams one place to register AI agents, authorize their work, monitor it as it happens, and reconstruct it later. The product governs both AI-model-driven and deterministic agents through the same assignment model.

The first governed release supports one workspace workflow with a registered production-like deployment, one controlled execution path, one approval workflow, an applicable consent check, and an independent source of outcome evidence. It also supports monitoring imported runs that have occurred outside Cybergents. Monitoring-only coverage is visible per operation. Policy can require governed coverage as a condition of dispatch.

**Business success** means an operator can answer who assigned an agent, which version acted, whether authority covered the action, and what the downstream system actually recorded. **Validation success** also requires evidence that adverse actions were blocked and that uncertain actions were reconciled.

## 2. Roles and authority

| Role | V1 authority and responsibility |
|---|---|
| Workspace admin | Manage membership and connector configuration. Route activation and policy changes for review. Configuration authority does not automatically confer business approval authority. |
| Agent owner | Register agent and deployment, declare capabilities, own operational health and incidents, and request activation or scope changes. |
| Requester | Submit an assignment within their business scope, track status, and withdraw an unexecuted request. |
| Policy owner | Define risk classifications, required approvals, scope limits, failure behavior, and exceptions. Policy changes are versioned and reviewed. |
| Approver / delegate | Decide within role and scope. Show delegating authority, validity, and separation-of-duties constraints. |
| Consenting person or verified representative | Grant or withdraw consent for a defined use. Verify identity and representative authority where required by the workflow. |
| Operator | Investigate runs, acknowledge alerts, and suspend work if explicitly authorized. Resume requires fresh policy evaluation and designated authority. |
| Reviewer | Reconstruct scoped activity and export permitted evidence. |
| Agent deployment | Accept eligible work and request action authorization using its own scoped workload identity. |
| Oversight assistant | Optional read-only explanation of authorized activity with evidence links. It uses the asking user's current permissions. |

An approval denial cannot be overridden by an operator. A new proposal may be submitted for fresh review. Emergency suspension is a restrictive operation with an audit trail. Emergency permission expansion is outside the first release.

## 3. User journeys and UI

| Screen | Primary experience | Decisions and feedback |
|---|---|---|
| **Agent Registry** | Search by stable ID, name, team, environment, or deployment. Open the agent's versions, owners, tools, and recent assignments. | Register, request activation, suspend or retire with the applicable role. Show deployment identity status and integration coverage. |
| **New Assignment** | Enter objective → select agent and environment → define data, actions and limits → review control requirements → submit. | Show why a request is blocked, awaiting consent or approval, or eligible for dispatch. Version the request when scope materially changes. |
| **Decision Inbox** | Review assignment and action requests, including the exact proposed change, destination, impact, expiry, and review sequence. | Record approve, reject, or request revision. Show outstanding roles and any delegation. |
| **Consent Record** | Present the relevant actor with the applicable purpose, scope, duration, and recipients. | Record grant or decline. Provide a withdrawal route and track affected actions. |
| **Live Activity** | Show reporting agents, current assignments, steps, elapsed time, pending decisions, and reporting freshness. | Separate stale reporting from run state. Distinguish imported activity from governed activity. |
| **Run and Action Timeline** | Link agent, version, requester, scope, proposals, decisions, calls, and evidence. | Offer event-time and knowledge-time views with a time-zone display. Show incomplete or disputed outcomes. |
| **Exceptions and Stop** | Show blocked actions, stale runs, unresolved writes, control outages, and affected assignments. | Acknowledge, suspend, hand off, reconcile, and resume as authorized. Show connector stop acknowledgments and in-flight actions. |
| **Integrations and Policies** | Register operation-level capabilities, test connection and control coverage, and manage published policy versions. | Show observe, verify, gate, and cancel capabilities independently. |
| **Audit and Review** | Filter and export a scoped case history with sources and verification status. | Apply field-level restrictions and record export access. |
| **Ask Cybergents** | Answer questions about agents, time, authority, and evidence. | Cite accessible records and disclose gaps. Read-only post-core feature. |

## 4. Requirements and release priorities

| ID | Priority | Requirement and acceptance |
|---|---|---|
| R01 | Core | Stable agent ID with lifecycle, owner, immutable version references, authenticated deployment bindings, and suspension. Wrong identity or environment is denied. |
| R02 | Core | Versioned assignments with scope, deadlines, cost and volume limits, and recorded applicant authority. A changed assignment invalidates authority derived from its prior revision. |
| R03 | Core | Purpose-bound consent where required. Decline, expiry, and withdrawal block affected future actions and leave a decision trail. |
| R04 | Core | Role- and proposal-bound approval with sequential or parallel reviews, rejection, timeout, delegation, and separation of duties. Partial approval never satisfies a full requirement. |
| R05 | Core | Execution-time enforcement at integrated tools. Expired, mismatched, or unavailable authority fails closed for consequential operations. |
| R06 | Core | Delegation creates a child assignment, inherits applicable restrictions, and respects aggregate budget, depth, and revocation. |
| R07 | Core | Retry and concurrency controls. An ambiguous downstream result enters reconciliation. An operation is retried only after the connector can establish that another attempt is safe. |
| R08 | Core | Live activity and alerts display business state, freshness, coverage, and time. Delayed events preserve both historical views. |
| R09 | Core | Attributable audit trail and independent verification where required. Conflicting records remain visible and trigger reconciliation. |
| R10 | Core | Suspension or revocation blocks fresh governed work. Track actions in flight and communicate connector acknowledgment precisely. |
| R11 | Core | Workspace, role, and data scope across API, UI, exports, and assistant. Sensitive fields are minimized, expiry is applied, and reviewer access is auditable. |
| R12 | Core | Integration capability inventory with conformance tests. Required enforcement must cover every enabled route to the action. |
| R13 | Core | Durable collection, idempotent event receipt, recoverable projections, and visible connector failures. |
| R14 | Next | Ask Cybergents can summarize evidence and abstain where it has insufficient accessible records. It cannot authorize an action. |
| R15 | Core | Validate the workflow through synthetic fixtures, a shadow comparison, and a controlled sandbox run before approving any live scope. |
| R16 | Core | Bind connector credentials to the correct resource, identity, environment and permitted operation. Rotation or credential compromise can be scoped and tracked without recording secrets. |
| R17 | Core | Containment independently fences outstanding grants. Distinguish the local stop, connector acknowledgment, provider credential status, and downstream effects. |
| R18 | Core | Resume only after trusted recovery checks, current authorization state and human review. Restoring older records cannot clear containment or reactivate old grants. |

## 5. Build and release order

1. **Foundation** — Workspace access, registry, authenticated ingestion, audit events, and operation capability inventory.
2. **Governed work** — Assignment intake, consent, approvals, policy versions, and a controlled execution adapter with isolated connector identity and grant fencing.
3. **Operations** — Live Activity, timeline, independent evidence, reconciliation, suspension, credential containment, verified recovery, and reviewed exports.
4. **Validation** — Exercise the test matrix against synthetic fixtures, shadow decisions, and governed sandbox execution as applicable. Freeze versions for the decision record.
5. **Read-only assistant** — Add question answering after the structured evidence and access gates pass, then validate it separately.

V1 design assumes a relational activity store, a durable event feed and projections, and a policy check integrated into the operation's execution path. The implementation design remains vendor-neutral.
