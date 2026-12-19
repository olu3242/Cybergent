# B55 optional Microsoft 365 permission discovery

Local implementation evidence only. Live Microsoft transport, customer consent, hosted execution and independent acceptance remain **UNVERIFIED**. This read-only addition changes no original requirement/scenario status, T28/T32 acceptance or release decision.

The unchanged Microsoft 365 v1 recipe reads organization and service principals by default. Optional permission inventory starts **off**. A current owner with enrolled MFA and fresh MFA must separately approve one to five freshly observed service-principal object IDs, application-role reads, optional delegated-grant reads and a finite expiry no later than the source authorization or seven days. The UI proposes 24 hours. Approval binds the current installation revision and existing workspace/connection credential reference. Delegated inventory requires `Directory.Read.All` already approved on the installation and credential; there is no automatic scope upgrade. The source configuration UI discloses that additional scope in a separate unchecked option.

The optional reads use fixed Graph origin/target paths, GET only, at most two pages of 100 rows per approved endpoint, 100 distinct permission descriptors per target, 256 KiB per response, eight seconds including headers/body per request and the existing whole-operation 20-second bound. Pagination cannot change the target, origin or selected fields. Wrong tenant/client/principal, duplicate rows, unobserved approved targets, denied/partial reads, oversized metadata, expiry or stale revision publish no candidates or permission-completeness receipt. An incomplete directory-wide base inventory cannot prove absence of unobserved principals.

Only successful reads of every approved target produce `permissionInventory.coverage=complete_for_approved_targets`. Opaque `application:<resourceId>:<appRoleId>` and `delegated:<resourceId>:<scope>` descriptors are provider-observed candidate evidence. User identifiers, raw grant bodies and tokens are discarded. Unselected workloads and default empty permission arrays have no permission-completeness claim. Descriptors do not resolve role names, prove AI identity, authorize business operations or establish immediate provider revocation. Existing linked-candidate permission expansion findings remain separate from source availability and require review.

Ordinary reconfiguration, pause/reconnect and restoration revision changes clear the separate option. Removal/regrant of the distinct permission owner, verified MFA removal/re-enrollment, and account assurance changes permanently clear it. A subsequent role/factor/account regrant cannot revive the previous option. The leased worker context and atomic receipt completion both validate current scope; a changed/expired grant cannot persist fresh permission evidence. Disabling observation does not revoke Microsoft grants or clear local containment.

Implementation: `lib/connectors/microsoft365-permissions.ts`, contracts/providers/workflow, existing connectors HTTP route and lifecycle UI, and additive CLI migration `20261216013859_b55_microsoft365_permission_inventory.sql`. The existing queue and audit source catalogue remain authoritative; no table, engine, identity or Microsoft mutation route was added.

| Automation contract | Current evidence |
| --- | --- |
| Requirement/policy/scenarios | R12/R20/R23; P01/P06/P07/P09; supporting T04/T20/T21 and restoration T34–T36 predicates, with original IDs/statuses preserved |
| Configuration/enablement/authority | Explicit owner RPC `configure_microsoft365_permission_inventory`; exact revision, approved IDs, expiry, account/MFA and preapproved read scopes |
| Trigger/handler/states | Existing authenticated scheduler → `connector_sync.sync`; leased context → bounded provider reads → atomic immutable receipt, or skipped/failure/retry |
| Runtime/orchestration/effect | Existing queue, lease, entitlement and configuration checks. Candidate observations and drift findings only; no business mutation or permission grant |
| Receipt/recovery | Exact approved-target coverage on successful receipt; ambiguous/partial reads fail without candidate refresh. Fresh owner opt-in after revocation/reconfiguration/restoration |
| Local E2E | Five native PostgreSQL cases passed in `.verification/b55-m365-native-3.json`; 11 synthetic transport cases in `.verification/b55-m365-units.json` |
| Hosted/human/blocker | No live Graph, hosted connector or actual owner/customer acceptance evidence. Dedicated environment and approved scoped credential remain required |

Local SQL proof bootstrapped all 53 migrations and exercised owner scope/MFA, current observed targets, candidate drift, stale claimed work, forged optional receipts, role/factor/account revoke and regrant, final-completion expiry and restored-revision fencing. Scoped ESLint and fixture syntax checks passed. The first two development SQL runs are retained separately; their fixture expiry and stale-queue selection errors were corrected. No original test assertion or authority interval was relaxed. The physical restore fixture now additionally seeds an actual owner opt-in through configuration/leased synthetic receipt RPCs and asserts option erasure, archived lease denial and immutable receipt preservation; the ending physical dump/restore result must be cited separately when executed.

| Control review | Finding |
| --- | --- |
| Identity | Pass — R20: workload candidates remain separate from permanent agent identity; no identity created |
| Scope | Pass — R12/P01: exact targets, read endpoints, expiry, current revision, pages/bytes/deadlines and credential binding |
| Consent | Unknown — live tenant consent not established; accountable owner must approve provider/data-use basis before activation |
| Approval | Pass locally — R05/P06: fresh current owner, finite exact configuration; business approval controls untouched |
| Enforcement | Pass for observation boundary — R12: unsupported routes absent; no SaaS business enforcement claim |
| Outcome | Pass locally — R09: complete approved-target evidence only after all reads; live observation remains unverified |
| Revocation | Pass locally — R10/P07: optional authority irreversibly fenced; provider revocation remains separate and unverified |
| Untrusted input | Pass — R20/R23: fixed hosts/paths, bounded schema/pagination, wrong-principal and scope checks; no generated authorization |
| Containment | Pass locally — R16–R18: no clearance/recovery bypass; revision quarantine prevents resurrected optional authority |
| Traceability | Pass for supporting tests — R12/R20/R23 and existing T predicates above; local evidence does not accept a scenario |

Remaining owners: the tenant owner/security reviewer must establish actual consent, least-privilege provider configuration, credential custody and live evidence. Independent reviewers retain scenario acceptance. The release owner retains hosted/pilot/live/production gates.

Primary documentation reviewed 2026-12-15:

- [List appRoleAssignments](https://learn.microsoft.com/en-us/graph/api/serviceprincipal-list-approleassignments?view=graph-rest-1.0): per-client service-principal GET; least-privilege read permission `Application.Read.All`. Microsoft documents replication delays, so a read does not prove immediate removal.
- [List oauth2PermissionGrants](https://learn.microsoft.com/en-us/graph/api/serviceprincipal-list-oauth2permissiongrants?view=graph-rest-1.0): per-client delegated-grant GET; least-privilege permission `Directory.Read.All`. Delegated callers also require a supported tenant role.
- [appRoleAssignment](https://learn.microsoft.com/en-us/graph/api/resources/approleassignment?view=graph-rest-1.0) identifies the assigned principal, resource and role GUID; [oAuth2PermissionGrant](https://learn.microsoft.com/en-us/graph/api/resources/oauth2permissiongrant?view=graph-rest-1.0) distinguishes the client object ID, consent type, user principal and resource scope values. The adapter preserves only bounded permission descriptors.
- [Supabase migration CLI](https://supabase.com/docs/reference/cli/supabase-migration-new), [database functions](https://supabase.com/docs/guides/database/functions), [API grants and RLS](https://supabase.com/docs/guides/api/securing-your-api) and [changelog](https://supabase.com/changelog.md): migration created with installed CLI 2.117.0 after command-help review, empty search paths and explicit privileged function grants/revokes. No relevant database/RLS breaking change was identified in the reviewed changelog index. No cloud migration or infrastructure write was performed.
