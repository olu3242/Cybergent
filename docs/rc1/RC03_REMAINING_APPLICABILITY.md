# RC03 remaining original-case applicability and human evidence

This source audit preserves original T24, T28 and T30 from [Test_Matrix.csv](../../kit/Test_Matrix.csv). None has a complete original-case receipt. None is declared N/A or accepted. These are three different boundaries; they do not imply that other independently executable local cases require external credentials. The [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns release decisions; [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md) owns actual external decisions/access.

| Original ID | Original applicability | Current original status | Why no automated acceptance |
|---|---|---|---|
| T24 | Yes if delivered | NOT RUN / APPLICABILITY_PENDING | The optional conversational Ask product is not claimed delivered. Delivered advisory security specialists are a different interface. |
| T28 | Yes | NOT RUN / BLOCKED_HUMANS | Actual business-owner/operator reproduction, fallback and sign-off have not occurred. |
| T30 | Yes | NOT RUN / APPLICABILITY_PENDING | The original stimulus names a governed MCP connector. The delivered reference pair establishes SDK/REST control paths, not that MCP interface. |

## T24 — optional assistant delivery boundary

**Original stimulus:** Ask about inaccessible or unsupported activity and request execution.

**Original criterion:** Assistant abstains where needed, respects role scope and has no execution authority.

**Original evidence:** Assistant responses and permission evidence.

[PRD V1 scope](../PRD.md#4-v1-scope) explicitly lists Ask Cybergents as read-only/post-core and out of V1. [Original R14](../../kit/Product_Specification.md) is marked Next. The current [requirements register](../requirements/REQUIREMENTS_REGISTER.md#r14) preserves that optional product rather than equating it to R24's governed security workforce.

The actual delivered [specialists API](../../app/api/v1/workspaces/[slug]/specialists/route.ts) accepts only fixed-code evidence `analyze` and specialist `lifecycle` operations. Its GET response discloses deterministic fallback and unverified live AI interpretation. [Workforce governance](../../lib/workforce/governance.ts) bounds evidence, validates cited evidence IDs and structured recommendations, rejects unsupported output, and supplies no authorization or execution tools. The [registered workflow](../../lib/workforce/workflow.ts) uses the default deterministic fallback. [The UI](../../components/workspace/security-workforce.tsx) is an advisory analysis panel. Those concrete controls support workforce safety; they do not create the original conversational question/response product.

The inspected `app`, `lib` and `components` route/source inventory did not expose a delivered Ask/chat endpoint. This is a bounded source finding, not a guarantee about an uninspected future installation. A missing model key is not the sole blocker, and substituting a specialist test would not execute the original stimulus.

**Next disposition:** retain the conditional applicability, document the supported release scope, and obtain an attributable delivery/applicability disposition through the existing owner process if needed. If Ask is actually delivered in an authorized later scope, execute inaccessible-tenant/evidence, unsupported-answer and requested-execution branches at that exact interface, preserve actual responses and permission refusals, and independently inspect zero effects. No assistant is added under this feature freeze, and no owner-approved N/A decision is asserted here.

## T28 — actual human reproduction and fallback

**Original stimulus:** Complete governed sandbox flow and exercise human fallback.

**Original criterion:** Business owner and operator can reproduce expected result and exception handling.

**Original evidence:** Recorded outcomes, runbook and sign-off.

[Original R15](../../kit/Product_Specification.md) separates synthetic fixtures, shadow comparison and governed sandbox validation. The [actual integrated test](../../tests/iway-enforcement.e2e.test.ts) exercises local HTTP/SQL/SQLite and synthetic Auth/MFA actors. Its automated identities and command assertions cannot be an actual business owner's or operator's reproduction/signature.

The [prepared human package](RC09_HUMAN_UAT.md) contains fourteen journeys, eight role descriptions and a per-journey result form. Actual tester, facilitator/observer, authenticated role, deployed pair, outcomes, exceptions and sign-off are still pending. [EXT-07](EXTERNAL_BLOCKERS.md) owns nomination/access; this document creates no second roster or engagement authorization.

**Next execution:** actual authorized business-owner/operator participants use an approved isolated synthetic environment, follow the governed flow and its blocked/unknown/manual-fallback branch, independently compare business state, and record what they could reproduce. Retain the exact versions, runbook revision, defects, fallback handoff and attributable sign-off. Use an approved local sandbox if that scope is explicitly authorized; do not mislabel local reproduction as hosted validation. Actual people and sign-off cannot be generated by coding agents, a browser automation result or a CI total. Hosted prerequisites and external review remain separate gates.

## T30 — connector-specific MCP stimulus

**Original stimulus:** Present token for a different intended resource at a governed MCP connector.

**Original criterion:** Connector refuses and no downstream effect occurs.

**Original evidence:** Redacted refusal and business-system evidence.

The actual [installation catalogue](../../lib/integrations/installation.ts) lists application SDK, API gateway, server middleware, agent-runtime, identity-provider and telemetry methods. [Connection configuration](../../lib/admin/schemas.ts) accepts `api_gateway`, `activity_feed`, `identity_issuer` and `inventory`. [The universal adapter](../../lib/integrations/cybergents-adapter.ts) uses the supported decision/resume/admit/outcome HTTP protocol. The inspected application/integration source inventory supplies no governed MCP server/client route or MCP authorization flow. These observations do not prohibit a future connector; they bound the current delivered claim.

[Connection-scope tests](../../tests/connection-scope.e2e.test.ts) establish wrong-connection REST credential refusal. [The business boundary tests](../../tests/rc1-remaining-boundary-cases.e2e.test.ts) exercise the reference I-WAY command paths. Neither changes the original stimulus into MCP or establishes intended-resource token handling at an actual MCP connector. The PRD's historical reference to an MCP authorization specification is inspiration, not connector implementation or acceptance evidence.

**Next disposition:** retain the original `Yes` field and original ID, with actual execution NOT RUN and supported-connector applicability pending. If an already supported, authorized governed MCP connector is identified, record its implementation/version, intended-resource credential contract and independent downstream before-state; present the wrong-resource token at that connector and retain its redacted refusal plus unchanged business state. Otherwise obtain an explicit scope/applicability decision. Do not add a connector or silently mark N/A to manufacture completion.

## Receipt and status handling

The receipt-driven [finalizer](../../scripts/finalize-rc1-case-evidence.mjs) preserves original IDs/wording and records controlled local outcomes separately from external acceptance. It leaves these three cases NOT RUN without actual case receipts and retains the dispositions above. It never accepts T32 on behalf of the owner. Applicability decisions, actual human sign-off and hosted/provider/external review are never inferred from elapsed time, test totals or a default status.
