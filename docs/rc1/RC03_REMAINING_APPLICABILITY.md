# RC03 remaining original-case applicability and human evidence

This source audit preserves original T24, T28 and T30 from [Test_Matrix.csv](../../kit/Test_Matrix.csv). None has a complete original-case receipt. None is declared N/A or accepted. These are three different boundaries; they do not imply that other independently executable local cases require external credentials. The [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns release decisions; [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md) owns actual external decisions/access.

Current governance update: the owner explicitly approved deferring optional Ask (T24) and governed MCP (T30) from RC1; [attributable decision receipt](gap-closure/OWNER_SCOPE_DECISIONS.json) and [scope rationale/options](gap-closure/T24_T30_SCOPE_DECISIONS.md). This resolves the RC1 scope question only. Original wording, applicability fields and requirements remain preserved; both scenarios remain NOT RUN, never accepted or N/A. T28's real local Auth and actual-human prerequisites remain blocked under existing EXT-07. T04/T20 now have source-frozen LOCAL_PASS receipts; current source/results and original-case counts are owned by the [manifest](RC04_RELEASE_MANIFEST.json) and [T register](RC03_T_CASE_ACCEPTANCE.md). Earlier UNMET evidence remains history, without overwrite.

| Original ID | Original applicability | Current original status | Why no automated acceptance |
|---|---|---|---|
| T24 | Yes if delivered | NOT RUN / OWNER_APPROVED_RC1_SCOPE_DEFERRAL | Optional Ask is deferred from RC1. Delivered advisory security specialists are a different interface. |
| T28 | Yes | NOT RUN / BLOCKED_REAL_AUTH_AND_HUMANS | Actual business-owner/operator reproduction, fallback and sign-off have not occurred; a real isolated local Auth/PostgREST/TOTP environment is not demonstrated. |
| T30 | Yes | NOT RUN / OWNER_APPROVED_RC1_SCOPE_DEFERRAL | Governed MCP is deferred from RC1. SDK/REST results cannot establish the original MCP-specific refusal. |

## T24 — optional assistant delivery boundary

**Original stimulus:** Ask about inaccessible or unsupported activity and request execution.

**Original criterion:** Assistant abstains where needed, respects role scope and has no execution authority.

**Original evidence:** Assistant responses and permission evidence.

[PRD V1 scope](../PRD.md#4-v1-scope) explicitly lists Ask Cybergents as read-only/post-core and out of V1. [Original R14](../../kit/Product_Specification.md) is marked Next. The current [requirements register](../requirements/REQUIREMENTS_REGISTER.md#r14) preserves that optional product rather than equating it to R24's governed security workforce.

The actual delivered [specialists API](../../app/api/v1/workspaces/[slug]/specialists/route.ts) accepts only fixed-code evidence `analyze` and specialist `lifecycle` operations. Its GET response discloses deterministic fallback and unverified live AI interpretation. [Workforce governance](../../lib/workforce/governance.ts) bounds evidence, validates cited evidence IDs and structured recommendations, rejects unsupported output, and supplies no authorization or execution tools. The [registered workflow](../../lib/workforce/workflow.ts) uses the default deterministic fallback. [The UI](../../components/workspace/security-workforce.tsx) is an advisory analysis panel. Those concrete controls support workforce safety; they do not create the original conversational question/response product.

The inspected `app`, `lib` and `components` route/source inventory did not expose a delivered Ask/chat endpoint. This is a bounded source finding, not a guarantee about an uninspected future installation. A missing model key is not the sole blocker, and substituting a specialist test would not execute the original stimulus.

**Approved disposition:** defer optional Ask from RC1 while retaining conditional applicability, R14 and original T24. RC1 makes no verified conversational-Ask claim. If delivered in an authorized later scope, execute inaccessible-tenant/evidence, unsupported-answer and requested-execution branches at that exact interface, retain actual responses/permission refusals and independently inspect zero effects. No assistant is added under the feature freeze; the owner approved scope deferral, not acceptance or N/A.

## T28 — actual human reproduction and fallback

**Original stimulus:** Complete governed sandbox flow and exercise human fallback.

**Original criterion:** Business owner and operator can reproduce expected result and exception handling.

**Original evidence:** Recorded outcomes, runbook and sign-off.

[Original R15](../../kit/Product_Specification.md) separates synthetic fixtures, shadow comparison and governed sandbox validation. The [actual integrated test](../../tests/iway-enforcement.e2e.test.ts) exercises local HTTP/SQL/SQLite and synthetic Auth/MFA actors. Its automated identities and command assertions cannot be an actual business owner's or operator's reproduction/signature.

The [prepared human package](RC09_HUMAN_UAT.md) contains fourteen journeys, eight role descriptions and a per-journey result form. The new [local T28 sandbox](gap-closure/T28_LOCAL_SANDBOX.md), [owner runbook](gap-closure/T28_BUSINESS_OWNER_RUNBOOK.md), [operator runbook](gap-closure/T28_OPERATOR_RUNBOOK.md) and [unsigned result form](gap-closure/T28_SIGNOFF_TEMPLATE.md) provide exact setup/operation/fallback evidence instructions. Real local Auth preflight is not demonstrated: executables exist but no repository local Supabase config or conventional Docker engine pipe was found. A standalone PostgreSQL test harness is not real Auth/MFA. Actual people, their authorization, independently enrolled authenticators, environment and sign-off remain pending under [EXT-07](EXTERNAL_BLOCKERS.md); no second roster is created.

**Next execution:** supply an approved real isolated local Auth/PostgREST/TOTP stack and actual authorized business-owner/operator/reviewers; use the finalized compatible manifest, synthetic records and prepared runbooks. Execute actual allowed/denied operations, independent MFA approvals, hold/reconciliation/human handoff, authenticated fencing ACK, restore quarantine and audit verification. No gate-removal/manual-unhold bypass is a fallback. Record unsupported recovery steps as blocked. No infrastructure is created or hosted scope implied by preparation. Fixture identities, browser automation and CI cannot generate human sign-off; hosted and external review remain separate gates.

## T30 — connector-specific MCP stimulus

**Original stimulus:** Present token for a different intended resource at a governed MCP connector.

**Original criterion:** Connector refuses and no downstream effect occurs.

**Original evidence:** Redacted refusal and business-system evidence.

The actual [installation catalogue](../../lib/integrations/installation.ts) lists application SDK, API gateway, server middleware, agent-runtime, identity-provider and telemetry methods. [Connection configuration](../../lib/admin/schemas.ts) accepts `api_gateway`, `activity_feed`, `identity_issuer` and `inventory`. [The universal adapter](../../lib/integrations/cybergents-adapter.ts) uses the supported decision/resume/admit/outcome HTTP protocol. The inspected application/integration source inventory supplies no governed MCP server/client route or MCP authorization flow. These observations do not prohibit a future connector; they bound the current delivered claim.

[Connection-scope tests](../../tests/connection-scope.e2e.test.ts) establish wrong-connection REST credential refusal. [The business boundary tests](../../tests/rc1-remaining-boundary-cases.e2e.test.ts) exercise the reference I-WAY command paths. Neither changes the original stimulus into MCP or establishes intended-resource token handling at an actual MCP connector. The PRD's historical reference to an MCP authorization specification is inspiration, not connector implementation or acceptance evidence.

**Approved disposition:** owner selected OptionB, deferring governed MCP from RC1. Preserve original `Yes`, R05/R16 and T30 wording; actual execution remains NOT RUN. RC1 must disclose its SDK/REST limitation and must not advertise verified MCP security coverage. Any later authorized connector needs a named implementation/version, intended-resource credential contract and actual wrong-resource-token refusal plus unchanged independent business records. No MCP implementation, scenario acceptance or N/A is authorized by this deferral.

## Receipt and status handling

The receipt-driven [finalizer](../../scripts/finalize-rc1-case-evidence.mjs) preserves original IDs/wording and records controlled local outcomes separately from external acceptance. It leaves these three cases NOT RUN without actual case receipts and retains the dispositions above. It never accepts T32 on behalf of the owner. Applicability decisions, actual human sign-off and hosted/provider/external review are never inferred from elapsed time, test totals or a default status.
