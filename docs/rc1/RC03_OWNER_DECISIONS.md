# RC03 owner decisions

Prepared for the unified RC1 mandate received 2026-12-14. **APPROVED by explicit session-user decision.** The owner approved five adoptions (R20/R21/R23/R24/R25) and R22 consolidation into R01/R16 with R05/R06 links. The [structured decision receipt](evidence/OWNER_DECISIONS.json) records the exact scope. There are now 24 active requirement IDs; the R22 anchor is retained inactive. Existing feature scope stays frozen.

## Approved requirement decisions

The full wording, duplication analysis, source/test references and rationale are preserved in [RC03 requirements governance](RC03_REQUIREMENTS_GOVERNANCE.md). Current adopted/consolidated definitions are [R20–R25](../requirements/REQUIREMENTS_REGISTER.md#owner-adopted-current-extensions). These are present-day documentation decisions about already approved W scope, not recovery of a historical 26-item list.

| Stable ID | Reviewed recommendation | Scope and rationale | Explicit owner disposition |
|---|---|---|---|
| R20 — Authenticated discovery/source inventory | **Adopt**, bounded to configured authenticated sources | R01/R08/R12 cover registry, history and connector coverage; explicitly discovering and reconciling unmanaged agents is a distinct operational requirement. No universal discovery claim. | APPROVED: adopt, 2026-12-14 session |
| R21 — Portable passport and organizational assurance | **Adopt** as one requirement with separate passport and evidence-review clauses | A portable verifiable artifact and reviewed organization/principal claims are not supplied by generic identity/audit wording. Neither signature validity nor customer submission proves organizational assurance. OV-3 remains unavailable without the separately approved process. | APPROVED: adopt, 2026-12-14 session |
| R22 — Governed external cryptographic trust and possession | **Consolidate** into normative acceptance criteria of R01 and R16, with R05/R06 cross-references | Issuer administration, JWKS/PoP/replay/rotation are security conditions for the existing identity/credential requirement. Keep the complete W02 criteria and tests; consolidation removes a parallel identity requirement without removing controls. The owner may instead retain R22 if external interoperability needs a separately owned requirement. | APPROVED: consolidate into R01/R16; preserve all W02 controls/tests |
| R23 — Continuous posture and attributed intelligence | **Adopt** | Evidence-based current cybersecurity assessment, vulnerability/provider evidence and authorization invalidation add an explicit security outcome beyond activity display. Manual authenticated evidence is supported; a live intelligence feed is not implied. | APPROVED: adopt, 2026-12-14 session |
| R24 — Governed persistent security workforce | **Adopt** | Six scoped security specialists and durable oversight differ from optional R14 Ask Cybergents. Preserve R14 separately and keep all AI outputs subordinate to deterministic controls. | APPROVED: adopt, 2026-12-14 session |
| R25 — Safe customer/service lifecycle | **Adopt**, with installation, commercial and managed-access clauses | Existing tenant/connector controls do not define trials, entitlements, billing authorization, explicit managed access or protection-preserving expiration/offboarding. Approval does not authorize pricing, charges, external contact or live enforcement. | APPROVED: adopt, 2026-12-14 session |

The approved set is five adoptions and one consolidation. This is not a target requirement count. The reviewed wording/bounds are applied to the existing requirements Markdown and traceability CSV; no second approval is required for that authorized documentation amendment. Original identifiers, wording and scenario mappings remain unchanged; R22 is a stable inactive cross-reference, not an extra active requirement.

## Owner response record

| Field | Record |
|---|---|
| Actual product-owner identity and authority | Explicit session user/product-owner approval; no named identity or signature supplied or invented |
| Governance decision preparation baseline | Cybergents `08d0c4f2b54e0f7f7d3c7d977d6f6b6704ed83cd`; implementation `8382cdd99580c3654844780b60a0a58433426859`; I-WAY `9ed3a76bc3ee2226bd87c07657a22734f08cba00`. This historical preparation pair identifies the documentation decision context, not current implementation acceptance. |
| Current tested RC1 pair | Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; [manifest](RC04_RELEASE_MANIFEST.json), [successful coordinated CI](https://github.com/olu3242/Cybergent/actions/runs/49448869162). The documentation adoption above remains separate from scenario/release acceptance. |
| R20 decision / rationale | APPROVED adoption with the reviewed existing-scope bounds above; [receipt](evidence/OWNER_DECISIONS.json) |
| R21 decision / rationale | APPROVED adoption with the reviewed existing-scope bounds above; [receipt](evidence/OWNER_DECISIONS.json) |
| R22 decision / rationale | APPROVED consolidation into normative R01/R16 criteria with R05/R06 links; all W02 controls/tests retained |
| R23 decision / rationale | APPROVED adoption with the reviewed existing-scope bounds above; [receipt](evidence/OWNER_DECISIONS.json) |
| R24 decision / rationale | APPROVED adoption with the reviewed existing-scope bounds above; [receipt](evidence/OWNER_DECISIONS.json) |
| R25 decision / rationale | APPROVED adoption with the reviewed existing-scope bounds above; [receipt](evidence/OWNER_DECISIONS.json) |
| Approval timestamp and immutable response/evidence reference | Receipt recorded `2026-12-15T00:35:00.135Z`; owner-facing date 2026-12-14; [explicit session decision](evidence/OWNER_DECISIONS.json). This is the receipt recording time, not an invented human signature time. |
| Authorized documentation amendment and reviewer | Applied by the documentation agent under the explicit session approval. No independent reviewer sign-off is inferred. |

The recorded owner response governs requirement documentation only; it does not sign off T/BV/GS acceptance, UAT, security review, pilot, commercial release or production.

## External choices remain in one register

The [root-owned external blocker register](EXTERNAL_BLOCKERS.md) is the single place for staging-project selection, actual UAT testers/sign-off authorities, independent reviewer selection/access, a consenting SMB, data-handling authorization, approved provider/cost limits and any external communications. This file does not create a second roster or blocker register. The [UAT package](RC09_HUMAN_UAT.md), [reviewer handoff](RC09_INDEPENDENT_REVIEW_HANDOFF.md) and [monitor-only pilot package](RC09_MONITOR_ONLY_PILOT.md) provide concrete scripts and scope for those decisions.

The owner separately confirmed hosted validation remains BLOCKED while local assurance continues: historical project `fnihmhirznwmvdvbmkbe` is inaccessible, a dedicated Cybergents project/account will be provided later, and I-WAY UAT/other application resources must not be repurposed. New infrastructure and additional costs are not authorized. No customer/reviewer contact, paid activation, actual pilot, live enforcement, merge or production action is authorized.

## Current controlled-local evidence

Current original T evidence covers **34 IDs with receipts: 31 LOCAL_PASS, two UNMET (T04/T20), one PARTIAL (T32), and three NOT RUN (T24/T28/T30)**. These are original-case dispositions, not unit-test counts. T32 remains **UNACCEPTED and an RC1 release blocker**. Controlled local success does not accept BV/GS variants, hosted behavior, actual human UAT or independent external review.

Use the [current T register](RC03_T_CASE_ACCEPTANCE.md), [actual case receipts](evidence/cases/), [Evidence_Log](../../kit/Evidence_Log.csv), [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and [receipt-driven finalizer](../../scripts/finalize-rc1-case-evidence.mjs). The finalizer records evidence; it does not approve an external case or release.
