# B31–B40 protected staging certification

The initial inventory below preceded the owner supplying historical Cybergents project `fnihmhirznwmvdvbmkbe`. Its identity is now known. Access and present isolation remain unverified. The existing protected frontend remains at its historical SHA until the dedicated database configuration is approved. [Current B60 access disposition](B51-B60_HOSTED_CERTIFICATION_REPORT.md)

**Functional release decision: NO-GO.** Four connected Supabase account inventories contained seven visible project entries. None was identified as the approved isolated replacement for Cybergents staging. Vercel preview configuration contained public client configuration and deployment-mode entries. The authenticated worker, native I-WAY connection and approved AI provider require additional environment-specific authority. No database or credentials from another application were selected.

The application deployment evidence and readiness response are indexed in the [current evidence index](B31-B40_EVIDENCE_INDEX.md). The provider's READY status describes the build. The API's backend, gateway and release fields describe the operating mode. The last protected application at the start of this batch served `4faa37e50e57996528208f29f88d9e537628aba8`. Supabase Auth, scheduled worker and downstream receipts require an active backend. [Previous preview report](B22-B30_HOSTED_CERTIFICATION_REPORT.md)

| B40 family | Required trigger and evidence | Hosted result |
| --- | --- | --- |
| 1 Customer lifecycle | Synthetic lead through activation and offboarding, with tenant and transition records | BLOCKED — database and IAM |
| 2 Twenty modules | Authenticated mutations/readbacks, recovery and responsive controls for each module | BLOCKED — database and IAM |
| 3 Eight personas | Scoped login, MFA, role transition and tenant-denial matrix | BLOCKED — Auth, tenants and authorized persona identities |
| 4 Autonomous operation | Trigger routine specialist work and record deterministic decisions and task results | BLOCKED — worker and durable state |
| 5 Sensitive approvals | Request, votes, expiry/revocation and exact-action resume | BLOCKED — IAM, database and dispatch |
| 6 Cross-OS execution | Event, dependent run/step leases, human handoff and terminal outcome | BLOCKED — scheduler and database |
| 7 Scheduler recovery | Authenticated timed invocation, worker interruption and replacement | BLOCKED — scheduler and database |
| 8 Duplicate/retry handling | Duplicate event, stale completion, retry exhaustion and dead letter | BLOCKED — scheduler and database |
| 9 Identity and posture | Discover, verify, assess and expire/revoke a synthetic identity | BLOCKED — IAM and database |
| 10 Policies | Review a version, activate, evaluate and authorize rollback | BLOCKED — IAM and database |
| 11 Native I-WAY | Real allow, block and approval pause at native enforcement with downstream readback | BLOCKED — approved isolated downstream and gateway |
| 12 Outcomes | Reconcile an acknowledged, delayed or indeterminate effect using independent receipts | BLOCKED — approved downstream and gateway |
| 13 Connector lifecycle | Authenticated sync, outage, scoped revocation and recovery | BLOCKED — dedicated credentials and connector |
| 14 Incident recovery | Detection through reviewed containment/recovery and reassessment | BLOCKED — worker, reviewers and downstream |
| 15 Live AI | Bounded call with registered model, usage, cost and deterministic review | BLOCKED — approved provider and spend |
| 16 Commercial and support | Isolated billing assertions, enforced entitlements, support assignment and resolution | BLOCKED — sandbox and IAM |
| 17 Gateway keys | Issue, rotate, expire and revoke a bound key; confirm denial with native operations | BLOCKED — database-backed gateway |
| 18 Evidence | Append/integrity check, redacted export and authorization receipt | BLOCKED — database and IAM |
| 19 Restoration and load | Verify isolated hosted recovery and queue behavior at stated load | BLOCKED — approved hosted database and restore target |
| 20 Browser and production gate | Desktop/mobile and accessibility with actual personas and mutations, plus release-gate denial | PARTIAL — frontend can be scanned; authenticated operations require backend |

The count of fully verified hosted families is **0/20**. The B22 scope is **0/22**. For blocked operations the trigger was not issued. There is no observed tenant, run ID, decision, receipt or execution timestamp for those operations. The evidence index identifies the timestamps and receipts of the app-only probes that actually ran. [B22 family crosswalk](B22-B30_MODULE_ENGINE_E2E_CERTIFICATION_REPORT.md)

### Ownership

The infrastructure owner must identify and authorize the isolated staging project. The IAM and scheduler owners must provision scoped credentials through the secret store. The I-WAY owner must authorize the compatible synthetic downstream, and the AI/commercial owners must identify approved providers and budgets. Real T28 participants and the independent T32 reviewer retain their decisions. [Staging runbook](B31-B40_STAGING_OPERATIONS_RUNBOOK.md) · [External decisions](rc1/EXTERNAL_BLOCKERS.md)
