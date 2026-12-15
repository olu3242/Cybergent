# RC05 isolated staging configuration and migration package

Owner-facing date: 2026-12-14, America/Chicago. **HOSTED VALIDATION BLOCKED by explicit owner decision.** No project, database, secret or deployment configuration has been changed. This package is reviewable preparation; it is not deployment authorization. The [authoritative release register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns gate status.

## Observed environment

The [names-only configuration inventory](RC05_ENVIRONMENT_INVENTORY.csv) and [sanitized observation](evidence/environment-observation.json) contain actual connected-tool metadata. Cybergents Vercel project `cybergents-staging`, team `team_zNHlJbJHa4YZFwN4p9lcHzEH`, has a READY preview for `08d0c4f`; `/api/health` returned 200 with `mode:live` and `gatewayApi:false`. Only the three public site/Supabase variable names are configured. That health result proves neither the database target nor Auth/MFA, RLS, signing, scheduler or enforcement readiness.

Historical Cybergents project `fnihmhirznwmvdvbmkbe` was absent from all four connected Supabase accounts. The owner explicitly left validation blocked and will provide a dedicated project/account separately. I-WAY-UAT `zolwjyhbfsxbdwyiwkbt` is preserved independently. Its metadata shows PostgreSQL17 and ten historical migrations; no business rows were read. The local Cybergents verification target is separately created PostgreSQL18 on loopback55439.

I-WAY project `iway-auth-staging` has a READY `9ed3a76` preview. `/api/health` returned404 although the source Node server defines that route; the checked-in Vercel contract publishes static `site/public`. The local Operations server and its authoritative SQLite engine are not thereby demonstrated as running in that preview. `server/operations-postgres.mjs` explicitly reports domain `engineIntegration:BLOCKED`. Neither an auth preview nor a healthy database supplies missing Operations runtime conformance. Deployment protection is configured differently between the two projects; approved staging access and data isolation require owner review.

## Required inputs and preflight

1. Owner supplies the isolated Cybergents project/account and confirms synthetic-only scope, authentication population and nonproduction status. Confirm ownership, region, PostgreSQL major, current schemas, migration ledger, exposed Data API schemas, RLS/policies and privileges. Do not infer isolation from a project name.
2. Review the exact [compatible source manifest](RC04_RELEASE_MANIFEST.json), [compatibility/sequence report](RC04_COMPATIBILITY_AND_SEQUENCE.md), open findings and RC02-L01. Confirm the intended I-WAY target branch; PR28 currently targets `ui-opt-001-010`, while its `main` is distinct. No merge is authorized.
3. Populate existing variable names through the approved secret manager and preview-specific platform configuration. Generate separate pepper, service-role access, ES256 keyring, scheduler credentials and connection-bound application credentials. Retain retired public signing keys for verification. The audit and Passport use the existing keyring with separate document types/audiences. No populated `.env` or private key belongs in evidence.
4. Configure actual independent tester accounts and TOTP/MFA. Configure an approved notification sender/recipient and scheduler route. Select issuer/provider accounts and cost limits separately. Never copy I-WAY production identity/model credentials into Cybergents.
5. Approve an actual persistent I-WAY Operations runtime with durable storage and the reviewed atomic gate; current PostgreSQL async contract is not engine parity. Preserve existing business authentication, CSRF, permissions, version and eligibility checks. Do not expose the loopback-only local server as a public service by merely changing its host headers.

## Migration execution sequence — held until authorization

Use the installed CLI's help and current documentation to confirm commands/flags before execution. Relevant references: [Supabase environments](https://supabase.com/docs/guides/deployment/managing-environments), [Data API security](https://supabase.com/docs/guides/api/securing-your-api), and [migration workflow](https://supabase.com/docs/guides/deployment/database-migrations).

1. Record project ref, operator, approval, exact source pair, PostgreSQL version and migration checksums. Verify the target is the selected staging environment and the service role belongs to it.
2. Take and verify an isolated staging backup with a consistent snapshot, application evidence and a separately controlled key-custody record. Confirm restoration destination is new and disconnected. Existing local rehearsal is evidence of its synthetic scope only.
3. Compare the remote ledger with every ordered migration and digest in the release manifest. Stop for missing, divergent or manually edited applied versions. The test harness bootstrap/auth helpers are not deployable migrations.
4. Run the migration plan against a disposable instance matching the selected hosted PostgreSQL major first. Local PG18 evidence does not silently certify a different selected platform version. Check grants, SECURITY DEFINER boundaries, RLS and actual Auth/JWT behavior.
5. Apply the reviewed additive migration chain only to the confirmed staging ref; retain complete output and ledger. No production migration, linked-database reset, evidence deletion or blanket grant is permitted by this preparation.
6. Deploy the compatible Cybergents server revision with existing controls enabled, then the compatible I-WAY engine/SDK revision behind a mandatory gate. An old incompatible connector must fail closed rather than fall back to an initial decision. Configure human-reviewed deployments/assignments/runs and narrowly scoped bindings explicitly.
7. Verify health, real authenticated APIs, key and tenant isolation, signing/public JWKS, fresh MFA, actual scheduler recovery and notification acknowledgment. Local report rows predating server provenance must remain immutable and require regeneration for application distribution; record old share refusal as an expected security upgrade.
8. Execute the held [RC06 hosted scenarios](RC06_HOSTED_VERIFICATION.md) and capture actual business state, not generated fixture receipts. The owner authorizes any subsequent pilot/release separately.

## Rollback and recovery

Suspend new protected admissions and retain mandatory gates first. Classify already issued/in-flight attempts separately, preserve their reservations and reconcile actual system-of-record outcomes. Do not replay business commands after a lost response or restore. RC02-L01 describes the bounded already-issued capability limitation.

Prefer a compatible forward repair. Do not drop new authorization columns, reduce monotone generations, restore previously revoked credentials, delete evidence, remove a gate or deploy an older executable that bypasses the corrected mutator/provenance controls. Roll back an application only to a reviewed compatible pair that retains those security fixes. Revoke/rotate affected connection credentials as approved and retain signing public history.

If backup recovery is needed, restore into a new disconnected target, independently compare/recompute evidence, verify tenant isolation and fence agents, credentials, connections, assignments, runs, deployments and pending requests. I-WAY restore now suspends its installation and burns old grants; the same startup installation configuration cannot clear that hold. Reconcile external/in-flight effects independently. Fresh owner review, verified bindings and credentials are required before any reactivation. Actual recovery/operator/provider evidence and a new release decision are mandatory.

## What remains unexecuted

No selected dedicated Cybergents hosted target, hosted migration/restore, real MFA, operational cross-application mutation, notification delivery, approved external issuer, live model call, human sign-off or production release is claimed. All missing inputs have one owner/action in [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md).


Contract3 configuration supplement: provision dedicated connection-scoped control secrets through the approved secret manager into Cybergents `CG_FENCING_CONNECTORS` and the isolated persistent I-WAY Operations runtime `CG_FENCING_CONTROL_KEYS`. Keep gateway/outcome credentials separate. Both ends must agree on key ID/secret, canonical signed control contract and approved HTTPS endpoint `/api/ops/security/fence`; static/auth previews do not provide this runtime. Missing mandatory configuration refuses new final admissions/actions; an absent or invalid authenticated acknowledgment leaves containment pending. Disable admissions while rotating these paired keys and verify actual binding hold readback before any governed resumption. Preserve legacy uncertainty and restore holds; do not roll back to an adapter without final admission. This package authorizes no hosted configuration write.
