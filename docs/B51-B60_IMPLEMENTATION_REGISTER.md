# B51–B60 hosted execution and gap closure

The recovery and first migration rehearsal used `b5429566ebaa7ac130bb34aa68e84692d4731a10`. The evidence starting point was `8d7df1c`. The pinned I-WAY revision is `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. [Exact-source evidence](B31-B40_EVIDENCE_INDEX.md#verified-application-candidate)

**The target-derived logical backup passed recovery. The first rehearsal identified a release-blocking permissions defect in `b542956`.** On 2026-12-19 UTC the designated owner confirmed the organization Owner role. The authenticated CLI confirmed project `fnihmhirznwmvdvbmkbe`, organization `ckegzjkxjjmomzzcvvgo`, region `us-east-1` and status `ACTIVE_HEALTHY`. [Recovery and rehearsal receipt](rc1/b51-b75/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/staging/target-derived-logical-recovery.json)

The archived CLI and SQL observations contain only the project metadata, migration identifiers and aggregate counts used below. [Hosted inventory receipt](rc1/b51-b75/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/staging/owner-cli-backup-inventory.json)

| Hosted observation | Result on 2026-12-19 UTC |
| --- | --- |
| Provider backup inventory | `backups list` returned zero listed backups and `pitr_enabled=false`. No recovery point was restored. |
| Database | PostgreSQL 17.12, 33,027,763 bytes at observation. Installed extensions included `pg_cron` 1.6.4, `pg_net` 0.20.4 and `supabase_vault` 0.3.2. |
| Recovery inventory | One Auth user, zero Storage objects, two enabled cron jobs and one Vault entry. A name-only predicate confirmed that the entry is the staging scheduler credential. No secret value was read. |
| Logical recovery | The 19-file encrypted source archive passed a fresh isolated PostgreSQL 17.12 replay in 28.914 seconds. All 65 table contents, six sequences, four migration ledgers, security metadata and two disabled schedule definitions matched. An independent local Vault credential replaced the scheduler bearer in the restore. A disposable clone passed nine synthetic tenant, evidence and workflow checks. Hosted physical restoration remains open. |

### Migration comparison at `b542956`

The candidate contains 63 SQL migrations with 63 distinct version prefixes. A read of the target's `supabase_migrations.schema_migrations` returned exactly the seven version/name pairs below. All seven match the historical record and the first seven candidate files in version order. [Historical rollout record](ARCHITECTURE.md#6-rollout) · [Target-specific reliability record](ARCHITECTURE.md#8-staging-scheduler-and-notifications)

| Hosted and candidate version | Hosted and candidate name |
| --- | --- |
| `20261204000659` | `core` |
| `20261204001255` | `hardening` |
| `20261204010307` | `admin_console` |
| `20261204010413` | `admin_fk_indexes` |
| `20261204013434` | `operational_reliability` |
| `20261204013443` | `rate_bucket_pruning` |
| `20261204030103` | `workflow_os` |

All seven source migration bodies match the frozen files except for one terminal newline in four files. A clean first-seven baseline matched all 421 application schema sections. The 56 files beginning with `20261204111848_gateway_resume` applied in the isolated clone and matched the hosted CLI dry-run plan. The resulting 63-version clone retained table-wide privileges on application relations for low-privilege users. Verification used permission metadata. No destructive operation was exercised. The original application candidate is withheld from staging. [Recovery and rehearsal receipt](rc1/b51-b75/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/staging/target-derived-logical-recovery.json)

| Batch | Disposition | Local evidence and outstanding dependency |
| --- | --- | --- |
| B51 Gap closure | PARTIAL | Owner sign-in, the exact project and organization, and seven hosted migration versions were confirmed. The consolidated B31 register and module matrix track the other requirements. |
| B52 IAM and configuration | PARTIAL · hosted BLOCKED | Tenant provisioning, role-bound staff changes, versioned workspace settings and credential expiry are covered locally. The 11 required configuration families lack complete operational lifecycle evidence. A recoverable target backup precedes schema reconciliation, hosted IAM/MFA tests and deployment configuration. |
| B53 Hosted three-OS execution | PARTIAL · hosted BLOCKED | The canonical queue, admission, receipts, retries and stale leases have local backend tests. Hosted scheduler identity, autonomous ticks, restart survival and callbacks remain unobserved. |
| B54 Governed workforce | PARTIAL · hosted BLOCKED | Six named identities and twelve duties are mapped. Deterministic actions and proposed model output remain separately attributed. Approved hosted model/cost evidence is absent. |
| B55 Identity and enforcement | PARTIAL | Current-role and time-bound key checks, credential-limited posture evidence and downstream admission are exercised locally. Generic scheduled provider rotation/revocation and hosted enforcement remain open. |
| B56 Approval, incident and recovery | PARTIAL | Exact-action approvals, MFA, negative/replay tests and held recovery are in the local suites. Human acceptance and native downstream effect verification require authorized participants and endpoints. |
| B57 Native integrations | LOCAL VERIFIED for pinned I-WAY regression · hosted BLOCKED | The actual pinned I-WAY source ran 807 passing tests. No hosted synthetic carrier, driver or fleet transaction was issued. |
| B58 Modules | PARTIAL | Twenty modules map to nine domains. The source adds support assignment/escalation, workspace configuration rollback, key expiry and a personal notification inbox. Whole-module hosted and human acceptance remain open. |
| B59 Continuous operation | PARTIAL | A 60-second isolated SQL queue workload, native concurrency cases and physical recovery exercise specific controls. The infrastructure owner must establish equivalent measurements on the approved staging deployment and account for actual resource and service costs. |
| B60 Hosted certification | BLOCKED | The requested deployment order requires approved database configuration before candidate deployment. The protected app currently serves an earlier revision with its backend disabled. Hosted families fully certified are 0/20. |

The single [module/engine matrix](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md) defines the acceptance criteria. [B51–B60 edition](B51-B60_MODULE_ENGINE_CERTIFICATION_MATRIX.md) · [Workflow/configuration accounting](B51-B60_WORKFLOW_AUTOMATION_MATRIX.md) · [Twenty hosted families](B51-B60_HOSTED_CERTIFICATION_REPORT.md) · [Measured security/reliability](B51-B60_SECURITY_RELIABILITY_REPORT.md) · [Operational handoff](B51-B60_STAGING_OPERATIONS_RUNBOOK.md) · [Evidence](B51-B60_EVIDENCE_INDEX.md)

Development and isolated test preparation are GO. Hosted execution certification, controlled pilot and production are NO-GO. T28 requires actual designated participants and Auth/MFA. T32 remains formally unaccepted pending designated independent review. The approved T24/T30 deferrals and the original T01–T37 evidence retain their recorded scope. [Canonical register](B01-B20_IMPLEMENTATION_REGISTER.md) · [Original case evidence](../kit/Evidence_Log.csv)
