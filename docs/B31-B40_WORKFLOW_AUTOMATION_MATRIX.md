# B31–B40 workflow and automation matrix

At `b542956`, native execution matched all 70 exact proof titles and all 37 required semantic predicates. The current registered catalogue has 16/17 implemented workflows (94.12%), with 16/16 active workflows and 19/19 bindings locally qualified. The check reproduced all 27 candidate source checks. Hosted execution and whole-family configuration acceptance retain separate denominators. [Frozen workflow qualification](rc1/b31-b40/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/certification/semantic-qualification.json)

The B31 baseline is `53849451d09fcf5721f7acf9feb93a756536858c`. The executable catalog has 16 workflows across 19 step bindings. One additional definition, `credential_hygiene`, is planned. All three OS layers share the PostgreSQL workflow tables, runtime entry point and handler registry. The module matrix owns API, UI, engine and persona mappings. [Module and engine matrix](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md) · [Prior per-workflow predicates, scopes, handlers and negative tests](B22-B30_WORKFLOW_AUTOMATION_MATRIX.md) · [Registered handlers](../lib/workflows/index.ts)

## Execution and recovery

Workflow OS persists versioned definitions, runs, dependencies, steps and outcomes. Runtime OS authenticates scheduler calls, leases due work, dispatches bounded batches, records acknowledgments and allows replacements after lease expiry. Flow Orchestration OS starts children from domain events and checks dependency completion, authority and workspace scope. Trace a step through workspace, subject, run, parent run, step and tick identifiers. Trace a business decision separately through its bound request, current authorization and downstream receipt. [Runtime worker](../lib/workflows/runtime.ts) · [Scheduler entry point](../app/api/internal/reliability/route.ts) · [Cross-layer regression](../tests/three-os-service.e2e.test.ts)

| Workflow | Trigger, worker and scoped effect | Recovery or authority boundary |
| --- | --- | --- |
| `organization_onboarding` (sync, evaluate) | Confirmed registration, setup or source change synchronizes tenant checkpoints and readiness | Resume on the next material change. Activation requires current independent reviews. |
| `domain_control_check` (verify) | Authorized current challenge checks its scoped DNS evidence | Recheck challenge ownership, expiry and polling authority. |
| `onboarding_audit` (generate) | Reviewed activation schedules one signed initial audit | Stable report identity reconciles a lost response. Signing custody is required. |
| `connector_sync` (sync) | Approved installation, manual synchronization or due poll updates cursors, inventory and candidates | Recheck grants, scope, credentials and source tenant. Duplicate observations retain their original provenance. |
| `external_lifecycle_projection` (project) | Authenticated external run event updates the per-connection lifecycle projection | Check event identity, ordering, occurrence time and receipt time. |
| `observation_freshness` (evaluate) | Source observation or scheduled expiry recalculates the agent's freshness | Stale observations constrain admission. Freshness alone grants no business authority. |
| `security_assessment` (assess) | Material change or due posture assessment records agent risk, findings and evidence | Superseded revisions and stale leases fence completion. B35 bounds positive credential observations by the last current credential's expiry. |
| `specialist_analysis` (analyze) | Authorized task, governed assessment routing or bounded handoff invokes a scoped specialist | Track evidence IDs, task, controls revision, budget and advisory output. Ambiguous provider reservations remain held. |
| `approval_escalation` (remind, escalate, settle) | A held request with an applicable rule schedules notices and settlement against its deadline | Resolution cancels obsolete work. The original business approval and consent remain separate. |
| `emergency_review` (postreview) | Scoped emergency review schedules a retrospective review | Evidence and independent reviewers are required. The reminder cannot grant execution. |
| `incident_containment` (contain) | Current response policy or authorized suspension places a hold on affected bindings | Retain the hold through uncertain delivery. Record a scoped, authenticated downstream acknowledgment. |
| `agent_remediation_validation` (validate) | Fresh authorized request inspects held bindings and current material | Missing, stale or mismatched readback leaves validation open. |
| `agent_recovery` (recover) | Two current independent reviews authorize recovery against the exact proposal | Reserve the release epoch and reconcile downstream readback before clearing a hold. |
| `connector_conformance` (verify) | Installation owner requests verification of the current native binding | Recheck exact scope, nonce, verifier and authenticated receipts. T32 remains unaccepted. |
| `customer_success` (check) | Authorized service monitoring records due observations and service messages | Expired or paused grants stop monitoring. Terminal offboarding stops previous authority. |
| `provider_revocation` (revoke) | Independent review of exact observed Google scope creates one write intent | Reconcile ambiguous outcomes by inspection. A new write requires its own authority. |
| `credential_hygiene` (planned) | No activated sweep, handler or queued steps for scan, notify or revoke | Security assessment checks existing credential records. External password and key rotation still require separate provider scope, custody and approval. |

The B33 notification path uses the existing delivery queue on the same reliability tick. It validates the complete claimed batch before looking up recipients. Duplicate delivery identities, invalid leases and attempts outside the database contract make the stage unavailable. Explicit SQL null indicates an ineligible recipient. An indeterminate result leaves the delivery leased for bounded recovery and permits healthy sibling jobs to finish. Provider acceptance, database acknowledgment and mailbox delivery have different evidence requirements. Live mailbox delivery is unverified. [Notification claim tests](../tests/reliability-notification-claims.test.ts) · [Recipient SQL](../supabase/migrations/20261204030103_workflow_os.sql) · [Lease and retry tests](../tests/reliability.test.ts)

M16 adds a persistent personal inbox view and acknowledgment receipt. The normal page filters pending acknowledgments before the 100-row display limit. Staff can inspect tenant delivery history. At the table and in the inbox, an external contact can read notices bound to their own user ID and untargeted role-wide broadcasts. External acknowledgment requires a direct user-ID binding. Staff acknowledgment requires a current recipient role and matching direct recipient or an eligible role broadcast. Duplicate acknowledgments return the original timestamp. The two personal tables hold inbox state, while the existing outbox, approval records and worker govern delivery and action. [Personal inbox migration](../supabase/migrations/20261218230349_personal_notification_inbox.sql) · [External recipient read policy](../supabase/migrations/20261218231549_external_notification_visibility.sql) · [Notification page](../app/w/%5Bworkspace%5D/notifications/page.tsx) · [Scoped HTTP, database and rendered-page regression](../tests/notification-inbox.e2e.test.ts)

The B35 assessment measures whether an agent has any current credential. When several qualify, the last expiry marks when that observation becomes false. Each presented credential remains subject to its own expiry and scope at admission. A new assessment stores the earliest applicable freshness deadline in both its immutable record and the current agent record. The migration also shortens legacy current pointers and preserves the original receipts. With zero current credentials, a negative assessment retains its bounded reassessment window. The due scheduler uses its existing single-run and revision guards. [B35 migration](../supabase/migrations/20261218230002_posture_credential_expiry.sql) · [Credential expiry regression](../tests/posture-credential-expiry.e2e.test.ts)

| B35 coverage | What establishes it | Remaining boundary |
| --- | --- | --- |
| Observed | An authenticated installation or discovery event records source, timestamp and tenant. Candidates need registration and independent identity/operator evidence. | A discovered candidate can lack an authenticated runtime binding. |
| Monitor-only | A scoped read credential, cursor, provider observation and freshness receipt can establish sustained visibility. | Assert only the provider operations and time range actually observed. |
| Identity and scope verified | Current Passport proof, issuer/operator evidence, delegation, exact connection and presented credential must satisfy their own checks. | Renewal, expiration, revocation and changed scope trigger current checks and can invalidate future admission. |
| Actively enforced | An installed native boundary consults the final admission decision for the exact bound action. Preserve authorization, downstream effect and receipt separately. | Confirm actual native outcomes in the appropriate environment. Hosted native certification and designated T32 acceptance are open. |

The local identity and connector suites cover scoped installation, expired credentials, stale grants, changed scope, replacement and failure recovery using the stated fixtures. A non-secret read credential or discovered application grants no provider write capability. [Identity and execution tests](../tests/iway-enforcement.e2e.test.ts) · [Connector authority tests](../tests/connector-current-authority.e2e.test.ts) · [Connector observation tests](../tests/connectors.test.ts)

Finite leases and actual local worker replacement have prior native PostgreSQL coverage. General lease renewal and arbitrary workflow compensation lack accepted implementations. Reconciliation uses the procedures defined for each domain. Hosted scheduler execution, restart, throughput, recovery and delivery remain **BLOCKED** pending isolated service configuration and authorized transports. [Process replacement test](../tests/runtime-process-recovery.e2e.test.ts) · [Completion receipts](../tests/workflow-completion-receipts.e2e.test.ts) · [Hosted report](B31-B40_HOSTED_CERTIFICATION_REPORT.md)

## B34 specialist assignments

| Scoped identity | Logical assignments | Advisory input and result |
| --- | --- | --- |
| AUDITOR | ONBOARD, ASSURANCE | Review setup prerequisites and control evidence. Return cited gaps and assurance observations. |
| TRACE | CONNECT, RESPONDER | Review installation diagnostics, incidents and containment receipts. Recommend an investigation or governed response. |
| SENTINEL | SCOUT, SENTINEL | Examine discovery observations and threat evidence. Identify unexplained activity for review. |
| VERITAS | IDENTITY, TRUST | Examine attributed identity assertions, delegation and issuer evidence. Record provenance and limits. |
| ORACLE | RISK, EVOLVE | Interpret measured posture, supply-chain evidence and reviewed feedback. Propose improvements. |
| GUARDIAN | POLICY, GATEKEEPER | Explain policy and admission decisions. Prepare recommendations for review. |

Each identity runs through `specialist_analysis.analyze` on a tenant-scoped, current task. Material events, authorized tasks or a bounded handoff supply work. There is no independent scheduler per duty. Execution rechecks identity status, assigned responsibility, lease, task and tenant evidence. The provider boundary accepts up to 50 evidence records and returns schema-checked findings and recommendations with evidence IDs. The SQL program persists controls, feedback, policy proposals, provider reservations, usage and circuit health. Its configured GUARDIAN-to-AUDITOR handoff requires current controls and a current advisory policy. Human review owns policy changes and recovery. [Identity and duty mapping](../lib/workforce/responsibilities.ts) · [Scoped task worker](../lib/workforce/workflow.ts) · [Governed program SQL](../supabase/migrations/20261215164915_b26_governed_workforce_program.sql) · [Governance tests](../tests/workforce-program.e2e.test.ts)

| Execution mode | Evidence and acceptance |
| --- | --- |
| Deterministic | Implemented default. Uses attributed evidence and reports fallback mode and cause. Generated recommendations confer no authorization. |
| Controlled model adapter | Local fixtures exercise cost, token, timeout, invalid output, circuit, review and reconciliation paths. Reservations bind provider, model, adapter, task and lease. |
| Live hosted model | **BLOCKED**. The default worker passes no provider adapter. An approved adapter, permitted tenant evidence, finite provider account budget and actual hosted receipts are required. |

[Output contract](../lib/workforce/governance.ts) · [Provider reservation and reconciliation](../lib/workforce/provider.ts) · [Controlled provider tests](../tests/workforce-provider.test.ts)

## B32 eligible configuration inventory

The denominator contains the eleven families named in B32. A family earns complete automation credit when routine provisioning or authorized changes are repeatable, validated and attributable, and its applicable drift, approved remediation and rollback paths are demonstrated. A complete isolated local rehearsal could qualify a family for this measure. Hosted acceptance is counted separately. Human consent and external account ownership remain prerequisites wherever required.

| Family | Current automation and owner | Outstanding certification |
| --- | --- | --- |
| Tenant defaults | Confirmed registration provisions tenant-scoped records and onboarding. The workspace settings path supports owner-governed display-name revisions and restoration. | Full configuration profile drift, rollback and hosted lifecycle. |
| Starter policies | Workspace creation installs the baseline policy and rules. Sensitive policy publication uses governed controls. | Complete tenant policy reconciliation and approved rollback through hosted entry points. |
| Approved connections | Authorized installation drives scoped polling, cursor updates and observation. | End-to-end configuration revision, approved repair and rollback across the declared connector inventory. |
| Specialists | Provisioning installs six identities. Durable tasks bind their evidence and duties. | Round-trip configuration repair and rollback for all applicable specialist controls. |
| Workflow triggers | Trusted material events start versioned runs. Current revision and idempotency constrain repeats. | Detection and approved repair of a missing trigger throughout the required tenant configuration. |
| Event subscriptions | Fixed application event triggers and authenticated ingress project supported events. | A complete attributable set of required tenant subscriptions and reconciliation for each supported source. |
| Schedules | Due rows use one authenticated reliability tick and bounded claims. A protected staging scheduler template exists. | Reconciliation of schedule configuration and approved restoration after schedule drift. |
| Notifications | Role and event eligibility generate deduplicated deliveries. B33 checks the whole claim batch and unknown recipient state. M16 stores personal inbox filters and idempotent acknowledgments. | Audited provisioning and restoration of the applicable tenant delivery configuration and actual hosted provider receipts. |
| Posture assessments | Source changes and expiry queue the canonical assessment. B35 bounds the credential evidence window. | Complete configuration change, drift, repair and rollback receipt for assessment controls. |
| Evidence retention | Owner policy records retention and legal hold. Append-only forensic records retain their original evidence. | Complete provisioned retention policies, archive and authorized lifecycle proof. |
| Credential lifecycle monitoring | Changes trigger assessment. Expiration, revocation and scope are checked at their existing admission and connector boundaries. | Planned hygiene sweep, approved provider rotation and hosted lifecycle measurements. |

[Tenant provisioning](../supabase/migrations/20261215164841_b21_autonomous_onboarding.sql) · [Staging scheduler template](../supabase/staging/scheduler.sql) · [Retention and legal holds](../supabase/migrations/20261214165000_accountability_audits.sql) · [Connector controls](connectors/CONNECTOR_INSTALLATION_GUIDE.md)

## Separate denominators

| Measure | Numerator / denominator | Scope |
| --- | --- | --- |
| Catalog implementation | 16/17 (94.12%) | Executable workflow keys with registered production handlers. The planned credential hygiene workflow is included in the denominator. |
| OS, identities and responsibilities mapped | 3/3, 6/6, 12/12 (100% each) | Inventory of logical layers, permanent identities and named duties. |
| Strict controlled-local workflow qualification | 16/16 workflows and 19/19 bindings (100% each) at `4faa37e50e57996528208f29f88d9e537628aba8` | Historical source-bound ledger with 70 predicate proofs and 27 source checks. The current run's software tests have their own receipts. |
| Full B32 configuration automation evidenced | 0/11 (0%) complete families | Each row above has outstanding proof for full lifecycle certification. Partial implementation is enumerated separately. |
| Mandatory B40 hosted scenarios certified | 0/20 (0%) | Full database-backed hosted families. Historical protected-preview browser checks have narrower scope. |
| B40 scenario families with designated human acceptance | 0/20 (0%) | No designated human sign-off recorded for these twenty families. |

[Historical semantic ledger](rc1/b22-b30/evidence/4faa37e50e57996528208f29f88d9e537628aba8/run-01/semantic-coverage-ledger.json) · [Current verification evidence](B31-B40_EVIDENCE_INDEX.md) · [Release decisions](B31-B40_IMPLEMENTATION_REGISTER.md)
