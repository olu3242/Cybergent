# W01–W10 control, threat and engine contracts

Status: local implementation and controlled verification; production NO-GO. The authoritative execution register is [B01-B20_IMPLEMENTATION_REGISTER.md](B01-B20_IMPLEMENTATION_REGISTER.md). Original R01–R19/P01–P11/T01–T37 IDs are preserved. The authoritative baseline is 19 requirements and 37 original tests. All 12 BV scenarios and 12 advanced GS-19–GS-30 scenarios are recovered; GS-01–GS-18 and the historical 26 total remain historically unverified. Six R20–R25 proposals await identifier adoption. Numerical history discrepancies do not block engineering; missing architecture labels are not invented.

## Trust boundaries and decisions

The business server authenticates its user and selects a tenant-bound workload mapping. Agent input cannot select the server's tenant, connector keys, privileged tools or independent reviewer identities. Discovery observations can describe ownership and permissions but cannot verify identity, organizational assurance, authorization or security safety.

The gateway authenticates a scoped, revocable workspace key. Internal identity comes from a registered runtime-bound current credential. External identity uses administrator-configured issuer/audience/algorithm restrictions, public-key verification and required DPoP. Signed delegation is independently constrained by the issuer's allowed authority and every parent. Cryptographic identity never supplies missing delegated authority.

The existing deterministic engine combines identity, credential scope, covering delegation, current versioned posture, policy and applicable consent. Human reviews can satisfy a policy gate but cannot override missing identity, revoked credentials, out-of-scope delegation, an unsafe assessment, a missing consent decision or a mandatory deny. Emergency review strengthens an otherwise eligible exact request and never bypasses these controls.

Every API decision returns `proceed:false`. The existing `/resume` route performs fresh evaluation and calls an atomic, one-use PostgreSQL claim. The claim serializes admission, policy and security state, checks current review/aggregation/consent authority, and expires no later than the credential, delegation, assessment, request or 30-second maximum. Replays return reconciliation state without another grant. Grant expiry does not deny a later read-only reconciliation of work already started.

In I-WAY, `Operations.perform` consumes an exact-command local grant inside the same SQLite transaction as the business mutation and receipt. Existing permissions, tenant/relationship rules, load versions and driver/vehicle eligibility remain authoritative. The generated SDK and I-WAY proposal contract come from one TypeScript source, with checked source hashes. The independent ledger imports the same SDK and has its own SQLite system of record.

## Mandatory control matrix

| Mandate invariant | Actual control location | Executable evidence / remaining limit |
|---|---|---|
| 1. No cross-tenant access | RLS, composite FKs, role-checked RPCs, tenant-bound connector mappings | migration/security suites; Supabase Auth claims are local fixtures |
| 2. No unauthorized protected execution | `lib/engine/decide.ts`, `/resume`, `claim_gateway_resume`, I-WAY `Operations.perform` | actual I-WAY/ledger mutations and denied unchanged records |
| 3. No self-declared identity trust | `deriveIdentity`, JOSE, trusted issuers, DPoP | handshake unit, transport, route and PostgreSQL suites |
| 4. Discovery grants no authority | source-scoped `ingest_discovery_event` | stale/conflict/dedup tests; no telemetry owner promotion |
| 5–6. No self-approval or duplicate independent humans | `cast_vote`, unique reviewer/originating-authority constraints | direct, delegated and multi-person review tests |
| 7–8. No expired or changed-action approval | exact binding includes sensitivity, destination, amount, records and canonical parameters; expiry and withdrawal checks | approval freshness, layered authorization and actual app tests |
| 9. No privilege expansion | signed issuer scope; parent-bound delegation and recursive revocation | handshake/delegation suites |
| 10. No stale grants | fresh context/policy/revision comparison; bounded expiry; one attempt | eight independent PostgreSQL session claim test |
| 11. No mandatory gate bypass | configured I-WAY tenant guard at authoritative mutation | direct alternative `perform` refusal; complete hosted route conformance remains unverified |
| 12–13. No AI authorization or unrestricted remediation | scoped read-only specialist tools; deterministic runtime authority | controlled prompt/tool-expansion/evidence-reference evaluations; live AI remains unverified |
| 14. No raw secrets in evidence/logs | bounded protected JSON; known credential pattern/key rejection; audit scrubbing/allowlist | metadata tests; not a general-purpose guarantee that arbitrary free text contains no secret |
| 15. No silent failures | fail-closed responses; durable leases/outboxes; bounded retries/dead letters | outage/recovery tests; external mail delivery remains unverified |
| 16. No fabricated verified execution | immutable actual business receipts; API receipt assertions classified `reported` | independent local SQLite reads verify actual effects; an API assertion alone is not independent proof |
| 17. No unauthorized evidence changes | append-only history; ES256 signed manifests; external public verifier | tampering rejected; privileged pre-export database rewrite requires independent anchoring |
| 18. Honest coverage | configured/authenticated/telemetry states distinct from independent enforcement conformance | installation diagnostics never auto-promote a reported receipt |
| 19–20. Controlled organizational trust/sharing | tenant issuer administration; reviewed organizational evidence; expiring redacted-only audit shares | role/isolation/revocation tests; no broad cross-organization intelligence exchange |
| 21. Attributed provider evidence | source/reference/time/expiry/confidence; no invented reputation scores | supply-chain evidence suite |
| 22. No automatic platform access | tenant membership/RLS still required | cross-tenant and MSP negative tests |
| 23. No billing security bypass | server entitlements and safe service transition; enforced connector cannot silently become observation-only | commercial tests; no paid provider activated |
| 24. No unapproved production deployment | isolated development branches; release gates remain NO-GO | no production release or merge performed |

## Threat review coverage

The reviewed surfaces cover credential impersonation; issuer/JWKS SSRF and key substitution; replay/races; delegation expansion; cross-tenant disclosure; approval/self-delegation circumvention; transaction modification/splitting; stale/revived grants; alternate mutation routes; prompt/tool injection; vulnerable dependencies and unsupported provider assertions; dependency/queue failures; and evidence tampering/unauthorized sharing. These descriptive categories do not substitute for missing original baseline threat identifiers.

The trusted application server, authentication provider, signing-key custody and database administrator are explicit boundaries. A malicious database owner can alter pre-export facts; the database hash chain alone does not provide independent anchoring. Removing signing keys revokes verification but requires public key lifecycle distribution. Offline signatures cannot discover later per-document revocation without a current revocation source. Controlled issuer and MFA fixtures cannot establish commercial-provider or hosted security assurance.

## Existing executable engine contracts

| Owner / authoritative implementation | Input → durable output | Security boundary |
|---|---|---|
| Discovery ingestion | authenticated source event → inventory, findings, source receipt | source-scoped dedup, freshness, no authority promotion |
| Passport / organizational review | reviewed evidence + current agent records → expiring ES256 export/history | independent reviewer, OV-3 unavailable, public-key verification |
| External handshake | issuer JWT + DPoP → issuer-subject identity, credential and signed delegation | bounded pinned JWKS fetch, issuer-scoped replay and revocation |
| Identity / delegation | current credential + parent chain → scoped identity/authority context | no self-declared identity, no broader child authority |
| Continuous assessment | current discovery/credential/delegation/finding/incident/intelligence evidence → immutable assessment | independent identity/authority/posture/confidence, evidence expiry |
| Deterministic policy | normalized context + exact proposal + versioned rules → allow/review/block | no model authority, deny wins |
| Human authorization | exact request + current human roles/MFA + independent votes → review state | named/sequential/quorum/delegated authority/withdrawal rules |
| Assignment authority | reviewed deployment + immutable authorized scope/revision + run → captured lineage and budget reservation | parent non-expansion, monotone authority revisions, ancestor deadlines, serialized cumulative budgets |
| Execution admission | fresh context + completed mandatory controls → one short-lived attempt | atomic serialization, bounded validity, no replay grant |
| Connector / system of record | bound attempt → actual transaction + immutable receipt | business auth/version/eligibility preserved; uncertain work reconciles |
| Workflow OS | versioned definitions/events/due steps → leased durable work | bounded retries, fencing, recovery and tenant fairness |
| Incident response | finding → assessment → incident → authorized Category B quarantine | actual suspension/revocation, missing provider acknowledgment remains unknown |
| Notification delivery | durable notice → scoped recipient lease/provider response | eligibility recheck, stable idempotency, no claim of inbox delivery |
| Evidence / audit | actual operational records → hash chain/signed JSON/PDF/redacted shares | append-only records, access audit, revocation and retention/holds |
| Governed workforce | tenant specialist identity + bounded evidence → structured recommendation | fixed read-only tools, evidence attribution, deterministic fallback |
| Supply-chain evidence | bounded inventory + attributed expiring advisory/provider evidence → findings | exact coordinates, no external fetch/execution or invented reputation |
| Installation / commercial | owner configuration + source evidence + signed billing event → lifecycle/entitlement/usage | no membership from billing; mandatory protection preserved |
| Recovery | isolated backup → restored, integrity-checked, fenced review state | no automatic restoration of prior execution authority |

No second policy engine, assessment engine, orchestration runtime or AI authorization path is introduced. The original twenty-engine labels remain historically unverified; this does not block independently executable engineering or justify invented identifiers.

## Database and execution diagram

```mermaid
erDiagram
  workspaces ||--o{ memberships : isolates
  workspaces ||--o{ connections : configures
  workspaces ||--o{ agents : owns
  agents ||--o{ agent_credentials : presents
  agents ||--o{ delegations : receives
  agents ||--o{ discovery_events : observed
  agents ||--o{ security_assessments : assessed
  agents ||--o{ security_findings : investigated
  agents ||--o{ external_handshakes : verified
  organizations ||--o{ organization_evidence : reviewed
  organizations ||--o{ agents : represents
  workspaces ||--o{ policies : versions
  policies ||--o{ policy_rules : constrains
  agents ||--o{ action_requests : proposes
  agents ||--o{ governed_deployments : binds
  governed_deployments ||--o{ governance_assignments : governs
  governance_assignments ||--o{ assignment_revisions : versions
  assignment_revisions ||--o{ assignment_authorizations : authorizes
  assignment_revisions ||--o{ assignment_runs : executes
  assignment_runs ||--o{ action_requests : scopes
  action_requests ||--o{ assignment_budget_ledger : reserves
  independent_outcome_verifiers ||--o{ independent_no_effect_attestations : attests_finality
  action_requests ||--o{ independent_no_effect_attestations : reconciles
  action_requests ||--o{ approval_votes : reviewed
  action_requests ||--o| execution_attempts : claims_once
  action_requests ||--o{ evidence : attributable
  consent_applicability_policies ||--o{ scoped_consent_records : scopes
  consent_subjects ||--o{ scoped_consent_records : decides
  agents ||--o{ incidents : contained
  workflow_definitions ||--o{ workflow_runs : versions
  workflow_runs ||--o{ workflow_steps : leases
  workspaces ||--o{ audit_reports : exports
  audit_reports ||--o{ audit_shares : redacted
```

## Recorded implementation decisions

1. Keep the existing deterministic engine and PostgreSQL Workflow OS as authorities; specialists produce recommendations only.
2. Use ES256 public-key documents with explicit issuer/kid/expiry and independently supplied trust keys; retain OV-0…OV-3 semantics without inventing OV-3 assurance.
3. Resolve/validate every JWKS address and pin the TLS connection; reject redirects, private/special address forms, unexpected ports and oversized/compressed key responses. Fetch per handshake, avoiding stale cross-tenant caches.
4. Make initial decisions advisory to execution until a fresh atomic claim. Preserve later reconciliation without reissuing authority.
5. Report gateway outcome assertions as `reported`. Verify local business effects independently from persisted I-WAY/ledger records in the integrated scenario.
6. Keep retention/hold configuration explicit; do not claim physical forensic purge or independent pre-export anchoring when neither exists.
7. Restore into a separate database and fence credentials, connectors, agents and old authority before review.
8. Keep historical inventory discrepancies labeled historically unverified without treating numerical history as an engineering blocker. Hosted credentials/validation, commercial-provider validation, actual customer willingness-to-pay evidence, independent external review and human UAT remain separate substantive release gates.
