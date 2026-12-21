# Connector installation and source operations

This guide covers B31/B32/B36–B40 under R01/R05/R06/R11/R16–R18/R20/R21/R23/R25. The [implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) remains authoritative for release decisions. Provider fixtures, local engineering checks, trusted verifier observations and independent human acceptance are distinct evidence classes. Hosted validation is BLOCKED; T32 is UNACCEPTED; live enforcement and production remain NO-GO. Governed MCP remains deferred under the approved T30 disposition.

## Supported boundaries

The canonical recipes are [catalogue.ts](../../lib/connectors/catalogue.ts). Each immutable version declares authentication, minimum scopes, implemented capabilities, exact route contracts, primary documentation and limitations. [contracts.ts](../../lib/connectors/contracts.ts) and PostgreSQL produce the same canonical SHA256 manifest/routes digests. A digest identifies declared capabilities; it does not prove installation or route coverage.

| Recipe | Implemented effect | What it cannot prove |
| --- | --- | --- |
| Microsoft 365 | GET organization and service-principal pages; at most five pages of 100 workload candidates | A service principal is not automatically an AI agent. No app mutation, provider credential revocation or business gate |
| Google Workspace | GET customer identity and OAuth application grants for at most 25 explicitly approved opaque user IDs | No organization-wide coverage claim; no AI identity or business gate. The user-security OAuth scope itself is broader than this GET-only adapter |
| QuickBooks | Sandbox CompanyInfo GET for the approved numeric realm | Connectivity only; no agent inventory, invoices, payments, mutation or enforcement. Accounting scope itself is broader than the implemented GET |
| Salesforce | Sandbox OAuth userinfo GET, checked against the approved organization | Current-subject connectivity only; no organization-wide inventory or CRM gate |
| I-WAY | Existing installed contract-3 load.assign:loads gate, authenticated telemetry, fenced admission, signed fence ACK and immutable business receipt | A configured recipe or passing key check does not establish hosted or universal route protection |
| Independent reference ledger | Existing independent SQLite ledger.credit:accounts gate and contract-3 receipts | Synthetic local reference only; no deployed customer application. Restoration/reopening remains held until governed recovery |
| Agent runtime | Existing scoped authenticated discovery telemetry ingestion | Telemetry never grants tool execution authority. MCP tool protection is not implemented by this recipe |

Custom APIs can use the existing SDK and a declared protected mutation contract. This catalogue does not assert that an arbitrary API is installed or conformance verified. It introduces no second reference ledger.

Primary provider capability sources checked for this implementation:

- [Microsoft service-principal list](https://learn.microsoft.com/en-us/graph/api/serviceprincipal-list?view=graph-rest-1.0) and [organization list](https://learn.microsoft.com/en-us/graph/api/organization-list?view=graph-rest-1.0).
- [Google customer GET](https://developers.google.com/workspace/admin/directory/reference/rest/v1/customers/get), [tokens list](https://developers.google.com/workspace/admin/directory/reference/rest/v1/tokens/list) and [token resource](https://developers.google.com/workspace/admin/directory/reference/rest/v1/tokens).
- [Intuit CompanyInfo](https://developer.intuit.com/docs/api/accounting/CompanyInfo) and [OAuth scopes](https://static.developer.intuit.com/output_html/qbo/docs/learn/scopes.html). CompanyInfo.Id is not treated as the realm ID.
- [Salesforce userinfo](https://help.salesforce.com/s/articleView?id=remoteaccess_using_userinfo_endpoint.htm&type=0) and [OAuth endpoints](https://help.salesforce.com/s/articleView?id=remoteaccess_oauth_endpoints.htm&language=en_US&type=5).

These document provider capabilities. Actual adapter verification uses the explicitly synthetic [provider fixtures](../../tests/fixtures/connector-providers.json); no live OAuth/provider connection has been activated.

## Repeatable source configuration

1. Create a workspace-owned active connection through Integrations. Preserve the existing gate's enforce/confirm capabilities and mandatory-enforcement flag. Provider observation does not change those flags.
2. Select the recipe in Connector lifecycle. An owner/integration administrator supplies the expected opaque provider tenant, an opaque credential binding reference, approved scopes and, for Google, approved user IDs. Fresh MFA is required. UI authorization lasts seven days; the API permits a bounded future expiration up to 30 days. Polling is 60–86400 seconds.
3. Install credentials through an operator-reviewed server resolver. The `CredentialResolver` receives **workspaceId, connectionId and credentialRef**; the tuple must resolve exactly. Never resolve by reference alone. Provider tokens exist in resolver memory only and never enter a job payload, operational snapshot, database, audit event or error response. The shipped production provider resolver is unavailable, so configuration cannot silently activate live OAuth transport.
4. Configuration queues `connector_sync.sync` on the existing PostgreSQL workflow queue. The authenticated reliability scheduler queues due enabled installations. Requests are deduplicated per current installation revision/poll bucket, one running request per revision, and bounded to 1000 requests/workspace/day. Existing current leases, concurrency, tenant fairness, retries and dead letters apply.
5. Queueing, pre-read context and atomic completion recheck the active connection, installation revision/expiration, installer's current owner/integration-administrator membership and existing `connector.reconnect` optional-service entitlement. A worker cannot publish an in-flight response after its authority changed. The adapter uses fixed provider hosts, GET only, no redirects, bounded pages/bytes, 8-second request timeouts and a cooperative 20-second dispatch deadline. Provider identity must match the approved tenant. Unapproved scopes prevent provider access.
6. Inspect immutable observation receipts and source health. Successful partial reads remain `observed_partial`; unseen records are never declared absent from partial data. Unseen mapped candidate evidence expires independently even when another workload remains fresh. A discovered workload remains an unclassified candidate until a security administrator/owner links it to an existing same-source registered agent for investigation. Linking grants no identity, delegation or execution authority.

The API is `/api/v1/workspaces/:slug/connectors`: authenticated staff GET; scoped configure/sync/pause/link/conformance POST with strict bounded schemas, same-origin defense and administrative rate limiting. RLS protects staff projections and immutable receipts; privileged completion/context functions are service-only. Endpoint URLs and raw credentials are absent from all client request schemas.

## Drift, source failures and offboarding

New provider grants on a linked candidate create a high `provider_permission_drift` finding. Source failure, disabled workload, complete-inventory disappearance, source expiration, paused configuration or stale mapped candidate evidence creates `provider_source_unavailable` for affected registered agents. Existing finding invalidation and security-assessment workflows apply actual dynamic restrictions. Independent telemetry's findings are not overwritten by these new kinds.

Fresh current observation can resolve only this connector's source-unavailable claim when every mapped candidate is present, enabled and fresh. Permission drift and unrelated findings require their own review. A clean partial observation cannot clear a previously missing/stale mapped workload. Provider-side revocation always remains **unverified** unless a separate actual provider revocation integration supplies evidence.

Pause increments the installation revision, invalidates in-flight observations and stops future polling. Disconnect/reconnect uses the existing installation API; reconnect leaves the source disabled until fresh explicit configuration. Neither action removes mandatory enforcement. Protected operations continue through their existing fail-closed gate. Raw provider credentials must be separately revoked using the provider's reviewed process. Evidence remains retained.

Removing/changing the installer's authorizing role permanently disables the installation and advances its revision; restoring the role does not resurrect the prior source grant. Explicit service offboarding disables optional OAuth reads and fences their in-flight snapshots. Existing native mandatory gates, incident response and evidence remain independent of that optional-service suspension. Fresh approved configuration is required before a disabled source can resume.

Dependency failures produce durable sanitized receipts and bounded retries. A reliability HTTP tick reports 503/degraded when work retries or exhausts; a recorded failure is not counted as a completed successful job.

## Installed business gate and scoped conformance

For I-WAY follow the [contract and sequence](../rc1/RC04_COMPATIBILITY_AND_SEQUENCE.md), the [SDK](../../lib/integrations), scoped gateway keys and the compatible pinned downstream revision. For the independent application reuse [reference-ledger.ts](../../examples/reference-ledger.ts) and [reference fencing tests](../../tests/reference-fencing.test.ts). Apply the corresponding versioned recipe; do not alter shared security core code for each installation.

An owner/integration administrator with fresh MFA may request a **scoped** conformance check. Only protected gateway manifests declaring contract 3, signed fencing ACK and business receipts qualify. The current policy, installation revision/digests/scopes, registered agent security material/epochs and active connection form the binding. Material includes identity, lifecycle/hold, posture classification/confidence, current credentials, delegation limits and deployments; an inert assessment counter or timestamp alone does not invalidate the proof. Current posture freshness and admission controls remain separate checks. Authority lasts at most five minutes and cannot exceed the source MFA timestamp plus ten minutes. Requester role, current binding, lease and authority are rechecked before dispatch and at completion.

The server-owned `CG_CONFORMANCE_CONNECTORS` secret configuration is nested by workspace ID and connection ID, with `endpoint`, `keyId`, `secret`, `verifierRef` and `environment`. The endpoint path is exactly `/api/ops/security/conformance`, with no query/redirect; HTTPS is required except literal loopback HTTP in `controlled_local`. `isolated_staging` must match independently approved server configuration. No real configuration is installed by this change.

The dispatcher signs a nonce-bound `CG-CONFORMANCE/1` request and verifies the matching `CG-CONFORMANCE-ACK/1` MAC, nonce, complete scope, pinned verifier, environment, freshness and expiry. All seven required business predicates plus authoritative receipt/state digests must be present. Only the trusted service verifier can record the receipt, atomically with the leased workflow completion. Unavailable configuration, invalid proof, changed binding, expired authority and interruption grant no qualification.

Trust boundary: a MAC authenticates the configured proof producer's observations; it is not independent certification. A real proof producer must actually exercise authorized mutation, unauthorized no-effect, replay, tenant isolation, mandatory route gating, acknowledged fencing and restoration denial. Synthetic passing booleans are not that evidence. The negative conformance tests intentionally use failed predicates and never claim qualified business protection. A qualified local receipt remains scoped to its declared routes/environment and short validity; it does not accept T32, hosted behavior, human UAT or production.

## Control review

| Check | Result | Evidence and traceability |
| --- | --- | --- |
| Identity | Pass, local scope | R01/R20; candidate-only provider projections, same-source explicit linking; connectors.e2e |
| Scope | Pass, local scope | R05/R06/R23; fixed hosts/GET/scopes/tenant/approved users, manifest routes/digests; connectors.test |
| Consent | Pass, configuration boundary | R05/R25; named requester/fresh MFA/expiration, no business consent inferred; existing business consent gates preserved |
| Approval | Pass, configuration boundary | R08/R09/R25; exact version/scope/revision and current role; actual business approval remains the existing independent gate |
| Enforcement | Gap for SaaS; existing gate only elsewhere | R05/R16; SaaS observation cannot prevent business mutations; owner/integration engineer must install and prove a supported gate |
| Outcome | Pass for negative local protocol checks; external proof open | R13/R16; immutable source receipts and authenticated scoped proof verifier; actual downstream conformance producer and independent review remain separately required |
| Revocation | Pass for local source invalidation; provider revocation open | R16–R18/R23; revision fencing, safe pause/disconnect, current lease/expiry; provider administrator owns real credential revocation |
| Untrusted input | Pass, local scope | R19; strict bounded DTOs, no client endpoints/keys/proof upload, no candidate-to-authority promotion; provider/conformance tests |
| Containment | Pass for preserving existing boundary; hosted unknown | R16–R18; workspace/connection-bound secrets, gate retained, no containment success inferred from source health; T32 remains UNACCEPTED |
| Traceability | Pass for engineering references; original acceptance open | R20/R23/R25; catalogue/contracts, two additive migrations, four connector test files; original T01–T37 untouched |

Open owners: provider administrators approve actual OAuth setup/revocation; integration engineers implement missing SaaS mutation gates and genuine proof producers; security reviewers own independent testing/T32; environment owner supplies isolated staging; product/customer owners validate installation effort and commercial acceptance. No employee-free live provider onboarding or universal SaaS protection is claimed.

Focused engineering checks are `tests/connectors.test.ts`, `tests/connectors.e2e.test.ts`, `tests/connector-conformance.test.ts` and `tests/connector-conformance.e2e.test.ts`. Run the same SQL tests against the isolated local PostgreSQL harness via `CG_TEST_DATABASE_URL`; local test identities/provider responses remain synthetic.
