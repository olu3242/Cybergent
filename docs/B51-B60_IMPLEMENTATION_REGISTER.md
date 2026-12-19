# B51–B60 hosted execution and gap closure

The recovery and first migration rehearsal used `b5429566ebaa7ac130bb34aa68e84692d4731a10`. The evidence starting point was `8d7df1c`. The pinned I-WAY revision is `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. [Exact-source evidence](B31-B40_EVIDENCE_INDEX.md#verified-application-candidate)

**Corrected source `399a0bd9b65d0a51b2eee53d62bd188cf726fa86` is deployed to protected Preview, and its 65 migrations are verified on staging.** On December 19 UTC, the authenticated CLI confirmed project `fnihmhirznwmvdvbmkbe` in organization `ckegzjkxjjmomzzcvvgo`. The designated account holder confirmed the Owner role. The project was healthy in `us-east-1`. [Hosted execution receipt](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-execution.json)

The first restore exposed excess PostgreSQL grants under the original candidate. Two forward migrations corrected them. After independent sequential and atomic rehearsals matched across 1,955 schema sections, the owner session applied all 58 pending versions in one transaction in 14.065 seconds. Subsequent readback preserved all seven historical records, accounted for all eight originally populated tables and all six sequence states, and found zero invalid application indexes or constraints. [Corrected release and readback](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-execution.json)

Vercel built the exact corrected Git source for `b01-consolidated`. The Preview reached READY on December 19 at 01:50:46 UTC with eight verified branch-scoped settings. Deployment ID is `dpl_ANmu8uaPL52wTy7qjVqm5ByLChsi`. The database checks below used real Supabase Auth and PostgREST. Full application acceptance also requires protected browser, scheduler and downstream receipts. [Immutable Preview](https://cybergents-staging-q0t803mwz-eduradiusllc.vercel.app) · [Hosted evidence](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-execution.json)

The archived CLI and SQL observations contain only the project metadata, migration identifiers and aggregate counts used below. [Hosted inventory receipt](rc1/b51-b75/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/staging/owner-cli-backup-inventory.json)

| Pre-migration recovery baseline | Observed on 2026-12-19 UTC |
| --- | --- |
| Provider backup inventory | `backups list` returned zero listed backups and `pitr_enabled=false`. No recovery point was restored. |
| Database | PostgreSQL 17.12, 33,027,763 bytes at observation. Installed extensions included `pg_cron` 1.6.4, `pg_net` 0.20.4 and `supabase_vault` 0.3.2. |
| Recovery inventory | One Auth user, zero Storage objects, two enabled cron jobs and one Vault entry. A name-only predicate confirmed that the entry is the staging scheduler credential. No secret value was read. |
| Logical recovery | The 19-file encrypted source archive passed a fresh isolated PostgreSQL 17.12 replay in 28.914 seconds. All 65 table contents, six sequences, four migration ledgers, security metadata and two disabled schedule definitions matched. An independent local Vault credential replaced the scheduler bearer in the restore. A disposable clone passed nine synthetic tenant, evidence and workflow checks. Hosted physical restoration remains open. |

### Observed staging operations at the corrected source

The backend pass reached 20/20 module entries across nine mapped domains. A synthetic installation case progressed through five independently read-back transitions to resolution. The 60-second two-tenant workload returned 12/12 expected own-case IDs and 0/12 foreign-case rows. [Module entries](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-module-read-evidence.json) · [Support case](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-support-case-lifecycle.json) · [Concurrent tenant reads](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-concurrent-tenant-reads.json)

The owner confirmed four exact callback entries and enabled TOTP enrollment and verification. A synthetic owner completed all nine MFA checks, including AAL2, removal of the test factor and a fresh AAL1 session. The governed role test passed 47 assertions. One auditor accepted a bounded invitation and then lost access after revocation. The isolated persona workspace ended with one owner, zero pending invitations and zero test-recipient memberships. The six other persona paths retain the limits recorded individually in the receipt. [Auth configuration](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/staging-auth-redirect-mfa-readback.json) · [MFA](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-synthetic-totp.json) · [Persona operations](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-persona-operations.json)

The evidence-only commit `3d762c04e207294bb53bca47fcc9d401746a2d73` also ran the pinned I-WAY suite. Its first attempt recorded 806 passes, one failure and zero skips. The competing account-acceptance test encountered an existing database trigger during setup. That failure occurred in the independent I-WAY checkout before the Cybergents steps. The corrected application SHA had previously passed all 807 pinned tests. The integration owner must reconcile the inconsistent result before claiming repeatable native qualification. The authenticated browser check also remains open because the browser connection was unavailable. [First handoff CI attempt](https://github.com/olu3242/Cybergent/actions/runs/50429815231/attempts/1) · [Same-revision rerun](https://github.com/olu3242/Cybergent/actions/runs/50429815231/attempts/2) · [Handoff browser assurance](https://github.com/olu3242/Cybergent/actions/runs/50429815238)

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
| B52 IAM and configuration | PARTIAL | The logical restore, hosted schema and eight branch-scoped settings are verified. Two owner sessions exercised persisted writes and read isolation. Eight-persona and full configuration lifecycle certification remain open. |
| B53 Hosted three-OS execution | PARTIAL · hosted BLOCKED | The canonical queue, admission, receipts, retries and stale leases have local backend tests. Hosted scheduler identity, autonomous ticks, restart survival and callbacks remain unobserved. |
| B54 Governed workforce | PARTIAL · hosted BLOCKED | Six named identities and twelve duties are mapped. Deterministic actions and proposed model output remain separately attributed. Approved hosted model/cost evidence is absent. |
| B55 Identity and enforcement | PARTIAL | Current-role and time-bound key checks, credential-limited posture evidence and downstream admission are exercised locally. Generic scheduled provider rotation/revocation and hosted enforcement remain open. |
| B56 Approval, incident and recovery | PARTIAL | Exact-action approvals, MFA, negative/replay tests and held recovery are in the local suites. Human acceptance and native downstream effect verification require authorized participants and endpoints. |
| B57 Native integrations | LOCAL VERIFIED for pinned I-WAY regression · hosted BLOCKED | The actual pinned I-WAY source ran 807 passing tests. No hosted synthetic carrier, driver or fleet transaction was issued. |
| B58 Modules | PARTIAL | Twenty modules map to nine domains. The source adds support assignment/escalation, workspace configuration rollback, key expiry and a personal notification inbox. Whole-module hosted and human acceptance remain open. |
| B59 Continuous operation | PARTIAL | A 60-second isolated SQL queue workload, native concurrency cases and physical recovery exercise specific controls. The infrastructure owner must establish equivalent measurements on the approved staging deployment and account for actual resource and service costs. |
| B60 Hosted certification | PARTIAL · release gate open | Vercel built and deployed the corrected source to protected Preview. Direct Auth and database checks passed. Zero of 20 complete hosted families have all required receipts. |

The single [module/engine matrix](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md) defines the acceptance criteria. [B51–B60 edition](B51-B60_MODULE_ENGINE_CERTIFICATION_MATRIX.md) · [Workflow/configuration accounting](B51-B60_WORKFLOW_AUTOMATION_MATRIX.md) · [Twenty hosted families](B51-B60_HOSTED_CERTIFICATION_REPORT.md) · [Measured security/reliability](B51-B60_SECURITY_RELIABILITY_REPORT.md) · [Operational handoff](B51-B60_STAGING_OPERATIONS_RUNBOOK.md) · [Evidence](B51-B60_EVIDENCE_INDEX.md)

Isolated staging is GO for the deployed Preview, verified schema and scoped synthetic checks. Full hosted certification, controlled pilot and production are NO-GO. T28 requires designated participants and Auth/MFA. T32 remains UNACCEPTED pending independent review. The approved T24/T30 deferrals and original T01–T37 evidence retain their recorded scope. [Canonical register](B01-B20_IMPLEMENTATION_REGISTER.md) · [Original case evidence](../kit/Evidence_Log.csv)
