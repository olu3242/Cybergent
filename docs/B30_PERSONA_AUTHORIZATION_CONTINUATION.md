# December 18 local persona authorization continuation

Starting source: `da07181669c124efeb446478403bcccfcc1c6891`. Compatible I-WAY remains `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. This continues SB30's persona-authorization work under the [existing scope](B22-B30_IMPLEMENTATION_REGISTER.md); it changes no requirement or original test identifier.

Implementation commit: `c66c997aa524dc7bd866a7a93c80a0bce8d63719`, pushed to the existing `b01-consolidated` branch. Local invocations began before this commit; their changed-source hashes and actual outcomes remain separately qualified in the evidence index.

## Membership authority change

The prior authenticated table grant let a workspace owner at AAL1 insert a privileged membership directly, including for an account without a confirmed email. That path bypassed the existing invitation and managed-access checks.

Additive migration [20261218222118_b30_governed_membership_writes.sql](../supabase/migrations/20261218222118_b30_governed_membership_writes.sql) revokes authenticated `INSERT`, `UPDATE` and `DELETE` on `memberships` and removes its three writer policies. Membership reads, trusted service privileges and membership-revocation triggers remain. No existing membership row or role is changed by this migration.

Supported application provisioning continues through the existing `SECURITY DEFINER` functions:

- `create_workspace` creates the caller's initial owner membership.
- `invite_onboarding_administrator` requires an owner and fresh MFA to issue a bounded role invitation; `accept_onboarding_invitation` requires the confirmed recipient to accept the exact email-bound token.
- `admin_managed_access` requires an owner, fresh MFA and the applicable entitlement for grants limited to analyst/auditor; its governed removal path remains available.

The [membership regression suite](../tests/membership-authority.e2e.test.ts) checks the privilege transition, direct-write refusal for all eight personas at AAL1/AAL2, unchanged records after refusals, and those supported provisioning/removal paths.

## Governed RPC permission matrix

The [RPC matrix](../tests/persona-rpc-permissions.e2e.test.ts) exercises each operation below with each of the eight persona identities. Authorized cases assert an effect within a rolled-back transaction; unauthorized and cross-tenant calls require SQLSTATE `42501`. The table describes the selected operation's existing role requirement, with its other prerequisites supplied by synthetic fixtures.

| Selected operation | Existing function | Allowed tenant roles in this matrix |
| --- | --- | --- |
| Agent administration | `admin_save_agent` | owner, security_admin |
| Credential revocation | `admin_revoke_credential` | owner, security_admin |
| Delegation revocation | `admin_revoke_delegation` | owner, security_admin |
| Gateway key revocation | `admin_revoke_api_key` | owner, integration_admin |
| Policy publication | `admin_publish_policy` | owner, security_admin |
| Specialist lifecycle | `manage_security_specialist` | owner, security_admin |
| Advisory analysis request | `request_specialist_analysis` | owner, security_admin, analyst, auditor |
| Support case creation | `admin_support_case` | owner, security_admin, analyst, integration_admin, auditor |
| Service report | `customer_service_report` | owner, security_admin, analyst, integration_admin, auditor |
| Governed offboarding | `admin_service_transition` | owner |
| Audit access recording | `record_evidence_access` | owner, security_admin, auditor |
| Retention configuration | `set_evidence_retention` | owner |
| Bounded role invitation | `invite_onboarding_administrator` | owner |
| Designated business approval slot | `cast_vote` for an `approver` slot | approver |

Platform administrator status and an external-contact membership grant none of these tenant operations. An owner does not acquire an `approver` slot merely by owning the workspace. Audit access recording is distinct from reading its log: the latter remains restricted to owner/auditor.

## Core SQL read matrix

The [read-access suite](../tests/persona-read-access.e2e.test.ts) uses real migrated table privileges and RLS with two synthetic tenants. “Sensitive rows” below means the selected agent, action-request and evidence fixtures. Incident-step visibility inherits the parent incident's visibility.

| Persona | Sensitive rows | Membership roster | Safe key identifier | Workspace / connection metadata | Incidents and steps |
| --- | --- | --- | --- | --- | --- |
| Platform administrator, without tenant membership | Denied | Denied | Denied | Both tenants' metadata | Denied |
| Business owner | Own tenant | Own tenant | Own tenant | Own tenant | Own tenant |
| Security administrator | Own tenant | Own tenant | Denied | Own tenant | Own tenant |
| Security analyst | Own tenant | Own tenant | Denied | Own tenant | Own tenant |
| Business approver | Own tenant | Own tenant | Denied | Own tenant | Own tenant |
| Integration administrator | Own tenant | Own tenant | Own tenant | Own tenant | Own tenant |
| Auditor | Own tenant | Own tenant | Denied | Own tenant | Own tenant |
| External agent owner/provider (`external_contact`) | Denied | Own tenant | Denied | Own workspace; connections denied | Own tenant's explicitly shared cases only |

Every persona is denied API key hashes and wildcard key-row reads. Known IDs from the unrelated tenant cannot expose sensitive records, membership rows, key identifiers or shared incident steps. Anonymous callers are denied the tested tables. The platform metadata exception supplies no tenant evidence or membership authority. These checks preserve the existing policies; the persona appearance selector grants no server role.

## Migration and rollback

Apply the complete reviewed **57-migration chain**, including the new membership migration, before normal-mode operation. Existing hosted authorization and isolation prerequisites in the [staging runbook](B22-B30_STAGING_OPERATIONS_RUNBOOK.md) still apply.

An application rollback must retain the restricted membership ACL and removed writer policies. Do not restore authenticated table writes. Retain membership rows, audit history, invalidation triggers and the existing governed functions above; use their bounded paths for application changes under the applicable authorization.

## Evidence and limits

Execution receipts, actual source qualification, full-suite outcomes and preserved failures belong to the [December 18 local persona continuation evidence](B22-B30_EVIDENCE_INDEX.md#december-18-local-persona-continuation). This note defines the implementation and test scope.

The matrix covers representative permissions, selected records and synthetic Auth/MFA claims. It does not cover every RPC, route, role combination, delegated approval, hydrated browser flow or real identity lifecycle. No hosted login, actual-human MFA or human acceptance is established. Mandatory hosted family #2 remains unaccepted; no complete-family or product-completion percentage is claimed. T28 remains NOT RUN, T32 remains PARTIAL/UNACCEPTED, and hosted backend/pilot/production decisions retain their existing blockers.
