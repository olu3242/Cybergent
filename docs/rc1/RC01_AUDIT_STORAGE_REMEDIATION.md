# RC01-ID-003: Trusted audit package storage

Status: **Verified locally with synthetic fixtures**. Production deployment, hosted Supabase behavior and external recipient delivery remain **Untested**. This change has not been deployed.

The original `audit_reports` policy and table grants allowed owners, security administrators and auditors to insert report rows directly as authenticated users. Such a row could contain a caller-selected payload, redaction flag and invalid signature. An owner could then create an application share for it because sharing checked the redaction flag and expiry, without establishing that the application had generated the row. This was an application storage and distribution integrity/privacy failure. It did not establish cryptographic signature forgery or an auditor obtaining owner authority. A correct independent package verifier still rejected an invalid signature.

## Change

The additive CLI-created migration `20261215004015_rc1_audit_report_provenance.sql` removes the authenticated insert policy and revokes direct report insertion, including from `service_role`. It introduces `store_generated_audit_report`, with execution granted only to `service_role`. The function uses a fixed empty search path, validates the server-supplied actor against the requested workspace's current owner/security_admin/auditor membership under a row lock, and atomically inserts both the report and its `export` evidence access log. A log failure rolls the report insertion back. The existing reviewer SELECT policy remains in place.

The application route continues to authenticate with `getUser()`, read tenant membership and collect source data with the user's scoped client, apply redaction when requested, and sign on the server. Only persistence uses the service client. The actor argument comes from the authenticated user, never from request JSON. Authorized owners, security administrators and auditors retain export access. Generation requires the existing server service-role configuration in addition to signing keys; missing service configuration fails closed with HTTP 503.

Request parsing now uses the shared `boundedJson` and `safeOperationalMetadata` guards. The guard bounds actual streamed bytes even without a correct Content-Length and rejects reusable credentials in metadata before mutation.

## Legacy compatibility

The new nullable `provenance` column has no default and is not backfilled. Existing immutable report rows retain their exact payloads, hashes, signatures, authors and timestamps. Their provenance is NULL. The immutable trigger remains enabled, including for attempted provenance updates. Existing share rows also remain stored unchanged.

New rows inserted by the trusted storage function receive `provenance = 'server_generated_v1'`. This marker records which storage path created a row; it is not a database claim that cryptographic verification has occurred. The signing key remains outside the database. A privileged database operator remains within the previously documented trust limitation.

Application JSON/PDF distribution refuses legacy rows with HTTP 409 and an instruction to regenerate. The report list includes only rows with trusted server provenance. Both share creation and service-only share reading require the same marker, so existing bearer shares for legacy reports fail closed. Existing share metadata can remain visible to the roles already allowed to view it, without disclosing report content. Regeneration creates a new signed report; an owner must create a new share if sharing is needed. Legacy rows are never promoted in place.

Authorized reviewer database reads of retained legacy records remain available under the original SELECT policy. Previously downloaded, correctly signed packages can still be verified offline with the trusted public key; the independent verifier has not changed. A legacy invalid signature remains invalid.

## Local verification

The focused suite ran with two workers against both PGlite and the dedicated loopback PostgreSQL fixture at `127.0.0.1:55439`. Each SQL harness creates a separate synthetic database. No hosted database was written.

| Check | Result |
| --- | --- |
| Existing `tests/audit-package.test.ts` | **Verified:** all 8 tests pass; SQL fixtures now use the trusted service storage RPC and remain explicitly non-cryptographic signature fixtures. |
| New `tests/audit-storage-regression.test.ts` | **Verified:** all 5 tests pass on both engines. Covers direct insert/RPC privilege refusal for owner/security_admin/auditor/analyst/outsider/anonymous callers; service raw insert refusal; authorized reviewer storage and scoped reads; current membership and tenant checks; duplicate refusal; exact pre/post-migration legacy preservation and offline verification; old/new legacy share refusal; immutable provenance; atomic log failure rollback. |
| New `tests/audit-route.test.ts` | **Verified:** all 10 isolated route tests pass. Uses a mocked collector with actual redaction and signing with a synthetic key; covers all three reviewer roles, trusted persistence arguments, fail-closed storage, legacy JSON/PDF refusal before logging/rendering, trusted list filtering, user-scoped reads and metadata/body guards. Source collection against migrated SQL is covered by the existing package suite. |
| TypeScript and focused ESLint | **Verified:** pass. |
| Dedicated PostgreSQL catalog check | **Verified:** `authenticated` report INSERT false, `service_role` report INSERT false, service storage RPC EXECUTE true. |
| Supabase security advisor CLI | **Untested:** attempted only against the isolated loopback fixture; CLI could not connect. Direct PostgreSQL privilege checks and both SQL test runs succeeded. No hosted advisor was invoked. |

Focused result: **23/23 tests pass on each database backend**. The PostgreSQL JSON result is `.verification/rc01-audit-focused-postgresql.json`. The optional, test-only `beforeMigration` hook in `scripts/db-harness.mjs` seeds real legacy reports and shares under the prior policy immediately before applying the new migration; its default behavior is unchanged.

Supabase CLI used: `2.109.1`; migration created with `supabase migration new rc1_audit_report_provenance`. The current [Supabase changelog](https://supabase.com/changelog.md), [database function guidance](https://supabase.com/docs/guides/database/functions) and [API grants/RLS guidance](https://supabase.com/docs/guides/api/securing-your-api) were consulted. Function privileges are revoked explicitly from PUBLIC/anonymous/authenticated roles rather than relying on default grants.
