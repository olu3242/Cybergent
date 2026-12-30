# RC09 source-derived review data model

This is a navigational ER subset derived from source DDL, with contract3/finality review entry points below, not a claim that hosted schema was inspected or that every runtime check is a foreign key. Review the [complete migration directory](../../supabase/migrations) and exact [RC04 manifest](RC04_RELEASE_MANIFEST.json), at the frozen RC1 pair Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`. The root [security review](RC01_SECURITY_REVIEW.md) and [findings register](RC01_FINDINGS_REGISTER.csv) remain authoritative for review outcomes.

## Tenant identity, assignment and execution

```mermaid
erDiagram
  workspaces ||--o{ memberships : owns
  workspaces ||--o{ connections : scopes
  workspaces ||--o{ agents : registers
  agents ||--o{ agent_credentials : has
  agents ||--o{ delegations : receives
  agents ||--o{ governed_deployments : binds
  governed_deployments ||--o{ governance_assignments : executes
  governance_assignments ||--o{ assignment_revisions : versions
  assignment_revisions o|--o{ assignment_revisions : parent_revision
  assignment_revisions ||--o{ assignment_authorizations : authorizes
  assignment_revisions ||--o{ assignment_runs : starts
  action_requests ||--o| execution_attempts : reserves_once
  action_requests ||--o{ approval_votes : reviews
  action_requests ||--o{ assignment_budget_ledger : charges
  assignment_runs ||--o{ assignment_budget_ledger : accounts
```

`execution_attempts` is in the private `app` schema; the other displayed tables are public. Core references are in [core DDL](../../supabase/migrations/20261204000659_core.sql), [attempt DDL](../../supabase/migrations/20261204111848_gateway_resume.sql) and [governed assignment DDL](../../supabase/migrations/20261214225620_governed_assignments.sql). Composite tenant foreign keys and final functions enforce scope; inspect the exact constraint definitions rather than treating the diagram's labels as authorization. The assignment parent edge is to an immutable `(workspace_id, assignment_id, revision)`, not a mutable display name.

## Evidence and independently authenticated finality

```mermaid
erDiagram
  workspaces ||--o{ evidence : retains
  action_requests o|--o{ evidence : attributes
  action_requests ||--o{ independent_no_effect_attestations : binds
  independent_outcome_verifiers ||--o{ independent_no_effect_attestations : authenticates
  connections ||--o{ independent_outcome_verifiers : observes
  api_keys ||--o{ independent_outcome_verifiers : dedicates
  api_keys ||--o{ independent_no_effect_attestations : authenticated_key
  evidence ||--o| independent_no_effect_attestations : immutable_proof
```

See [independent finality DDL/functions](../../supabase/migrations/20261214232218_independent_finality_attestations.sql). `attempt_id`, binding hash, provider operation, time and reviewed source are also checked by functions; do not assume an ER edge proves finality. A runtime's missing receipt or a grant's expiration alone cannot release an unknown reservation. Independently authenticated terminal proof is still a provider-contract assertion requiring actual external validation.

## Other review domains and source entry points

| Domain | Actual principal tables | Invariant/review point |
|---|---|---|
| Identity/organization/passport | `agents`, `agent_credentials`, `organizations`, `organization_evidence`, passport history/export tables | Signed artifact, source evidence and organizational assurance are different facts; [W01](../W01_DISCOVERY_PASSPORT_SPEC.md) |
| External identity | `trusted_identity_issuers`, `external_handshakes`, `external_identity_bindings`, handshake proof replay records | Tenant issuer scope, replay/revocation and signed delegation; [W02](../W02_EXTERNAL_HANDSHAKE.md) |
| Observation/posture/intelligence | `discovery_events`, `security_findings`, `security_assessments`, dependency inventory and vulnerability/provider evidence | Authenticated source time, evidence expiry, material revision invalidation; [posture](../W03_CONTINUOUS_POSTURE_OPERATIONS.md), [supply chain](../W03_SUPPLY_CHAIN_EVIDENCE.md) |
| Consent/independent review | `consent_applicability_policies`, `consent_subjects`, `scoped_consent_records`, `approval_votes`, `approval_authority_delegations`, `approval_withdrawals`, `emergency_authorizations` | Distinct purpose/recipient consent, independent principal, fresh authority and exact proposal; [consent](../R03_SCOPED_CONSENT.md), [human controls](../W04_HUMAN_EMERGENCY_AUTHORIZATION.md) |
| Incident/workflow/outbox | `incidents`, `workflow_runs`, `workflow_steps`, `notifications` | Response authority, leased/fenced durable work and separate delivered status; [handlers](../../lib/workflows), [queue](../W09_QUEUE_RESILIENCE.md) |
| Audit/sharing/retention | `evidence`, `events`, `audit_reports`, `audit_shares`, `evidence_access_log`, retention policies | Append-only source confidence, signature, share scope/revocation, holds; [audit SOP](../W06_AUDIT_ACCOUNTABILITY_SOP.md) |
| Security specialists | `security_specialists`, `specialist_analyses`, existing workflow tables | Persistent advisory identities and tenant-bound evidence; [workforce](../W07_AI_WORKFORCE_GOVERNANCE.md) |
| Service lifecycle | `service_plans`, `tenant_subscriptions`, `service_usage`, `billing_events`, `customer_support_cases`, memberships | Entitlement is not execution authority; scoped managed access and no payment-driven bypass; [service](../W08_INSTALLATION_COMMERCIAL.md) |

Source-derived relationships are not a substitute for actual RLS/grant testing, live schema inventory, function lock-order review, current membership/MFA checks or independent business evidence. The complete DDL and frozen source pair must accompany the reviewer package.

## Current contract 3 and contradictory finality review

[Protocol migration](../../supabase/migrations/20261215013319_rc1_coordinated_execution_fencing.sql) adds monotonic agent epochs/holds, immutable attempt admission identity, private `app.binding_fence_requests` and `app.manual_fence_authorizations`, and authenticated acknowledgment projection into incident state. [Conflict preservation](../../supabase/migrations/20261215015927_rc1_conflicting_outcome_evidence.sql) retains independent/runtime assertions and accounted charges while current request/run remain unknown/reconciling. Review actual functions and constraints rather than inferring authorization from this diagram. Use the [current T register](RC03_T_CASE_ACCEPTANCE.md), [actual case receipts](evidence/cases/), [Evidence_Log](../../kit/Evidence_Log.csv), [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and [receipt-driven finalizer](../../scripts/finalize-rc1-case-evidence.mjs). The finalizer records evidence; it does not approve an external case or release.
