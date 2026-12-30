# W04 internal execution-boundary review

Current implementation and local/CI/hosted/UAT evidence: [authoritative B01–B20 register](B01-B20_IMPLEMENTATION_REGISTER.md).

Date: 2026-12-14. Review baseline: Cybergents working changes from `2b585a3` and the isolated I-WAY integration branch. This is an internal peer review by a separate implementation agent, not an independent external security assessment or certification. Final commit identifiers and regression results belong in the unified register.

Reviewed the universal adapter, I-WAY proposal contract, decision/resume/outcome routes, execution-grant/receipt migrations, I-WAY connector, domain `Operations.execute/perform/change`, SQLite store, HTTP operations/admin routes, intelligence capacity extension and local startup/recovery wiring.

| Finding | Implemented correction inspected |
|---|---|
| A crash between local grant persistence and outbox insertion could orphan recovery state | I-WAY now writes grant and durable outcome reservation in one SQLite transaction before business execution |
| Any successful JSON outcome response was accepted as acknowledged delivery | SDK now requires the expected `executed` or `outcome_unknown` status; malformed acknowledgements keep recovery pending |
| Proposal/command objects could change during awaited authorization | Universal SDK and I-WAY connector now snapshot/freeze inputs; the exported I-WAY convenience wrapper also freezes its separate assignment object |
| An undefined callback result was treated as confirmed execution | SDK coerces nullish results to unknown and requires a nonempty `receipt_id` for a confirmed receipt |
| The convenience receipt type used a different field contract from the actual outcome API | I-WAY SDK type now uses `receipt_id` |
| Grant expiry depended on an injectable business clock | Authoritative I-WAY admission now uses enforcement wall-clock time |
| Approval membership/delegation could change between final review and dispatch reservation | Approval-current checking now locks participating memberships/authority rows; authority expiry bounds the grant and revocation takes the same admission lock |

The final adapter reserves each execution claim once and refuses expired or malformed grants. Database claims lock tenant admission, request, policy/workspace, connection, agent, credential and delegation state. Fresh approval eligibility is distinct from the original approval record. Outcome submission is source reported; a gateway claim alone cannot become independently verified business evidence.

Actual alternative-route conformance was executed with `node --test tests/cybergents-route-closure.test.mjs` in the I-WAY integration checkout: **five tests passed**. Each test uses actual local domain/HTTP behavior and SQLite records with synthetic business data:

1. Direct `Operations.execute` and `Operations.perform` cannot assign a load without a mandatory claim.
2. An installed tenant remains blocked after HTTP startup without connector credentials.
3. `/api/ops/admin/items` refuses a load-record patch. A permitted metadata-only object configuration neither changes the real load nor grants assignment authority.
4. A separately human-approved `capacity:apply` extension recursively encounters the protected assignment gate and cannot bypass it.
5. An expired persisted grant is refused even when the business clock is frozen in the past.

The tests independently read real load, assignment and receipt records after each refusal. Ordinary configurable-object administration writes `organization_admin` metadata, not the protected `resources` load table. Existing unrelated I-WAY authentication, CSRF, tenant checks, roles, eligibility and business rules remain authoritative.

Follow-up hardening adds immutable connection-bound gateway credentials, positive and negative route tests, and source-specific authenticated telemetry freshness. Broad workspace credentials remain explicitly labeled compatibility administration; they are not the installer default. General activity cannot refresh discovery coverage or suppress newer material telemetry.

Review boundaries remain explicit: the application server and its datastore writers are trusted enforcement components; a compromised application/database administrator can write business storage directly. Networked customer deployment, alternate hosted runtimes, commercial identity providers, full tenant route inventories, operational reviewer acceptance and independent external review remain separate release gates. No test here changes production or establishes complete hosted coverage.

## Assignment review corrections

Separate internal review identified and corrected four additional boundaries before the final passing suites: every ancestor assignment/deployment deadline caps the grant; expired grants alone cannot release budget without authenticated, separately reviewed, exact-attempt durable terminal no-effect proof; ancestor monotone lifecycle generations invalidate old child authority; bounded assignment/finality ingress and direct RPCs reject known credential formats before persistence. The earlier intermediate migration retains budget conservatively until the authenticated finality migration is installed. The final focused PostgreSQL group passed 37 tests, followed by the full 218-test PostgreSQL suite. Controlled verifier fixtures are not evidence that a live provider implements final fencing.
