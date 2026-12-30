# B31–B40 staging operations

The owner subsequently identified historical staging project `fnihmhirznwmvdvbmkbe`. OLU denied access, and the project was absent from the CLI and four connector inventories. Restore an approved connection to this project, validate its isolation and establish a baseline before migrations. The B60 owner instruction makes database configuration a prerequisite to the next candidate deployment. [Current staging handoff](B51-B60_STAGING_OPERATIONS_RUNBOOK.md)

Use the existing protected `cybergents-staging` project and `b01-consolidated` branch. Release authority remains with the owners identified in the [external decision register](rc1/EXTERNAL_BLOCKERS.md).

| Step | Owner and operation | Evidence required to proceed |
| --- | --- | --- |
| Source and dependencies | Release engineer freezes the Cybergents candidate, pins native I-WAY and verifies both draft PR targets. Run the complete default and native PostgreSQL suites, SDK, build, lint, desktop/mobile browser CI and local restore rehearsals. | Exact commits, CI run IDs, pass/fail/skip counts and build identities. |
| Resource identification | Infrastructure owner identifies a dedicated isolated Supabase project and synthetic tenant scope. Use the approved connection and secret store. Inspect database identity, pooling, roles, network access, authentication and backups. | Approved project reference, owner and environment with safe identifiers. Keep credentials out of receipts. |
| Schema and recovery | Database owner rehearses the entire migration chain and validates RLS, ACLs and representative tenant-denial cases. Verify a physical backup and bring up a fresh quarantined data directory. | Migration versions, backup manifest digest, restored cluster identity, tenant read results and recovery duration. |
| Environment and access | Auth owner configures preview-scoped IAM, synthetic identities and MFA. Confirm the preview origin, protection and absence of production alias changes. | Deployment ID, Git SHA, anonymous protection response, authenticated health and exact observed backend state. |
| Worker and routing | Scheduler owner authorizes the existing bounded reliability tick. Issue a synthetic trigger and interrupt and replace a worker. Inspect the durable claim, lease generation, terminal state and operational receipt. | Scheduler invocation identity, elapsed time, workspace/run/step/tick IDs, stale completion rejection and deduplicated outcome. |
| Integration and AI | I-WAY owner connects an approved native synthetic target and reads its enforcement/receipt journal. AI owner authorizes a model, account, data scope and spend ceiling before any measured live run. | Both source SHAs, scoped decision, downstream receipt, evidence hash. For AI, capture actual model, usage, cost and deterministic review. |
| Scenario certification | QA exercises each family at both published denominators. Include eight personas, two isolated tenants, the corresponding authenticated controls, missing/stale authority and recovery. | One row per family with UTC timestamps, expected/observed results, attempted trigger, actor, tenant, decisions, correlations and receipts. Record a missing field as unobserved. |
| Incident and recovery | On unexpected authority, duplicate effects or an indeterminate response, stop the affected worker/connector, preserve the journal and route to the tenant security owner. Reconcile current downstream state before a retry. | Incident, evidence and reviewed recovery IDs. Only the designated current actor clears a hold after reassessment. |
| Release decision | Product owner coordinates T28 with real participants and T32 with the designated independent reviewer. Commercial owner verifies actual cost inputs; release owner decides separately on pilot and production. | Signed, source-bound acceptance and explicit release authority. |

### Local commands

Run `npm run verify` and `npm run lint`. With `CG_TEST_DATABASE_URL` pointed at a disposable loopback PostgreSQL administrator database, run `npm run test:pg`, `npm run test:recovery` and `node scripts/measure-queue.mjs`. The logical restore checks historical receipts and execution fencing. Run `npm run test:physical-recovery` with local PostgreSQL binaries to initialize two isolated cluster data directories, verify the backup manifest and boot a restored copy. Run `npm run verify` in the pinned I-WAY checkout. Record exact source, version, migration count and machine-specific timings.

### Hosted incident evidence

Keep the shared preview access token, user sessions, database passwords, private keys and provider credentials outside the evidence directory. Capture only the tokenless origin, HTTP results, sanitized correlation IDs and exact revision. A committed or uncertain external effect needs an independent downstream receipt. The previous [staging runbook](B22-B30_STAGING_OPERATIONS_RUNBOOK.md) documents existing quarantine and release holds.
