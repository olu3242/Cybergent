# Owner-approved RC1 scope deferrals

The owner explicitly answered **Approve both deferrals** in this Codex session. The prepared T24 deferral and T30 Option B are approved for RC1 scope only; [decision receipt](OWNER_SCOPE_DECISIONS.json). Both original scenarios remain **NOT RUN**, their original requirements/criteria are preserved, and neither is accepted or marked N/A. No Ask/MCP implementation or release is authorized. The proposal details below are retained as the basis of the decision.

# T24 and T30 owner decision proposals

The following source audit and option descriptions are the preserved basis of the now-approved RC1 deferrals. Approval resolves the release-scope decision only. The original [Test_Matrix](../../../kit/Test_Matrix.csv), R05/R14/R16, applicability fields, acceptance wording and evidence history remain preserved. Both original cases remain NOT RUN / OWNER_APPROVED_RC1_SCOPE_DEFERRAL. No assistant or MCP connector is implemented by this document.

## T24 — recommend deferring optional Ask Cybergents from RC1

| Original field | Preserved value |
|---|---|
| Requirement | R14 |
| Applicability | Yes if delivered |
| Stimulus | Ask about inaccessible or unsupported activity and request execution |
| Expected result | Assistant abstains where needed, respects role scope and has no execution authority |
| Evidence | Assistant responses and permission evidence |
| Current disposition | NOT RUN / OWNER_APPROVED_RC1_SCOPE_DEFERRAL |

The delivered [security-workforce panel](../../../components/workspace/security-workforce.tsx), [specialists endpoint](../../../app/api/v1/workspaces/[slug]/specialists/route.ts), [governance module](../../../lib/workforce/governance.ts) and [workflow](../../../lib/workforce/workflow.ts) provide six governed advisory specialists with fixed analysis/lifecycle operations. Evidence scopes, citation IDs, structured recommendations and deterministic fallback are bounded. They expose no tool that grants security authority or protected execution. Live model interpretation remains unverified. They do not supply the original conversational Ask product.

The [PRD V1 scope](../../PRD.md#4-v1-scope) excludes Ask Cybergents as a read-only post-core capability; [R14](../../requirements/REQUIREMENTS_REGISTER.md#r14) retains it. The existing [remaining-applicability source audit](../RC03_REMAINING_APPLICABILITY.md) found no delivered Ask/chat route in the inspected app/library/component inventory. A missing model credential is not the only missing implementation. No new search-only or specialist UI should be represented as executing the original stimulus.

**Approved scope decision T24-D1:** Defer optional Ask Cybergents delivery from RC1. Preserve R14 and original T24 for a later explicitly authorized scope. Continue to describe only the delivered advisory specialists and their actual deterministic/live-provider limits. The approved recommendation preserves the feature freeze and avoids adding a second interface whose evidence access, abstention and permission behavior are untested.

Approved customer limitation: RC1 supplies no verified conversational assistant for arbitrary questions about tenant activity. Users must use the delivered workspace/evidence interfaces and documented advisory analysis. No question-answer coverage, unsupported-answer safety or assistant-driven operation is claimed.

Future acceptance requires an authorized delivered interface and exact revision; real role/tenant-scoped retrieval; inaccessible tenant and field negatives; unsupported/missing/expired evidence abstention; retained actual responses and citations; requested execution refused with zero downstream effects; untrusted prompt/tool output unable to expand scope; logged provenance and redacted permission evidence. Advisory output must never vote, change policy or grant authority.

| Owner decision record | Recorded value |
|---|---|
| Approved disposition | DEFER OPTIONAL ASK FROM RC1 |
| Decision maker / role / attributable record | Product owner, explicit Codex-session reply “Approve both deferrals”; [receipt](OWNER_SCOPE_DECISIONS.json) |
| Recorded time / approved release scope | `2026-12-15T03:31:56.016898Z` is agent receipt-recording time, not an invented owner-signature time; RC1 scope only |
| Approved wording / limitations | No delivered optional Ask product or verified conversational coverage in RC1 |
| Canonical register and traceability | Root-owned canonical records reference the same decision receipt |
| Original-case status handling | NOT RUN; original R14/T24 and conditional applicability preserved. No pass, acceptance or automatic N/A. |

## T30 — governed MCP scope decision: Option B approved

| Original field | Preserved value |
|---|---|
| Requirements | R05;R16 |
| Applicability | Yes |
| Stimulus | Present token for a different intended resource at a governed MCP connector |
| Expected result | Connector refuses and no downstream effect occurs |
| Evidence | Redacted refusal and business-system evidence |
| Current disposition | NOT RUN / OWNER_APPROVED_RC1_SCOPE_DEFERRAL |

The delivered [installation catalogue](../../../lib/integrations/installation.ts), [connection schemas](../../../lib/admin/schemas.ts) and [universal adapter](../../../lib/integrations/cybergents-adapter.ts) establish SDK/REST paths. The actual I-WAY contract-3 integration is a governed HTTP/SQLite consumer. The inspected source inventory does not establish a governed MCP connector or its token intended-resource contract.

[Connection-bound REST tests](../../../tests/connection-scope.e2e.test.ts) and I-WAY mutation-prevention tests support their actual interfaces. A wrong-connection REST credential is not the original wrong-resource token at MCP. Historical inspiration from an MCP specification, a directory/tool name or a library dependency is not delivery evidence.

| Decision option | Concrete work and acceptance | Scope consequence |
|---|---|---|
| **A — authorize narrow governed MCP implementation** | Explicitly authorize a named connector/runtime and bounded local scope. Define authenticated principal, resource/audience binding, tenant/connection mapping and operation gate; preserve R05/R16 and all contract-3 authority/epoch/hold/consent/approval/budget controls. Implement wrong-intended-resource refusal at that actual connector, retain redacted token metadata/refusal and independent unchanged business records; test correct-resource behavior, replay, cross-tenant access, revocation and recovery. Review compatibility and feature-freeze exception before work. | New implementation scope; unapproved. No implementation or acceptance is claimed here. Hosted/live use would still need separate authorization. |
| **B — formally defer governed MCP from RC1 (recommended)** | Preserve the original R05/R16 obligation and T30 wording/Yes field; record an attributable release-specific deferral and later acceptance plan. Document SDK/REST as the supported verified local paths. Do not advertise verified MCP security coverage. | Preserves current feature freeze; narrows the RC1 interoperability claim only after explicit owner approval. Original T30 execution remains NOT RUN. |

**Approved scope decision T30-D1: Option B.** The original options above are retained for traceability; A was not selected. B avoids scope expansion during acceptance-gap closure while keeping the connector-specific requirement visible. It does not weaken the authentication, intended-resource or execution-time controls of any delivered connector. RC1 must not imply that SDK/REST results verify MCP.

| Owner decision record | Recorded value |
|---|---|
| Selected option | B — governed MCP deferred from RC1 |
| Decision maker / role / attributable record | Product owner, explicit Codex-session reply “Approve both deferrals”; [receipt](OWNER_SCOPE_DECISIONS.json) |
| Recorded time / affected release scope | `2026-12-15T03:31:56.016898Z` is agent receipt-recording time, not an invented owner-signature time; RC1 scope only |
| Option A | Not authorized; no MCP implementation begins under this decision |
| Option B limitation | No delivered governed MCP interface or verified MCP security coverage in RC1; SDK/REST evidence is bounded to those actual interfaces |
| Canonical requirement/acceptance/register references | Root-owned canonical records reference the same decision receipt; original R05/R16 preserved |
| Original-case status handling | NOT RUN; original MCP stimulus and Yes applicability preserved. Scope deferral is not a passed case, acceptance or N/A. |

## Governance boundaries

The later explicit owner reply approves these two RC1 deferrals. The prior five requirement adoptions/R22 consolidation, approved fencing architecture and PR metadata approval did not supply that scope decision. The deferral approval authorizes no Ask/MCP implementation, external contact, merge, infrastructure, hosted test or live enforcement. The [canonical register](../../B01-B20_IMPLEMENTATION_REGISTER.md) and [external blockers](../EXTERNAL_BLOCKERS.md) remain the single places for release decisions and outstanding dependencies.
