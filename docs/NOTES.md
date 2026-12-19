# Cybergents — Notes

## Kit inventory (supplied `Cybergents_Product_Design_and_Validation_Kit.zip`)
9 files (kit v0.2), copied unchanged into `kit/`: README, Containment_and_Recovery, Product_Specification, Technical_Contracts, Policy_Matrix (P01–P11), Test_Matrix (T01–T37), Use_Case_Intake, Validation_Runbook, Evidence_Log. Requirement IDs R01–R18, policy IDs P01–P11 and test IDs T01–T37 are preserved.

## Update log
- v0.2 kit received (adds `Containment_and_Recovery.md`, R16–R18, P09–P11, T30–T37) with `Cybergents_Circular_Workflow.png`. Both integrated. The synthetic load ID now follows the kit (`LW-1042`).
- ID collision resolved: my earlier R16 (untrusted input) moved to R19 because the kit's R16 is credential binding.
- Kit cites external sources (CUES session, a public profile, an MCP authorization spec page). Not independently verified here.
- Diagram palette (dark navy, mint, amber) differs from the light app palette; added as separate diagram tokens, sampled approximately from the PNG.

## Gaps found in the kit (resolved here as reversible assumptions)
| # | Gap | Resolution in this package |
|---|---|---|
| 1 | No requirement for untrusted input or tool output extending authority (T29 exists with no R) | Added R19 in the PRD (R16–R18 are now the kit's connector-credential requirements) |
| 2 | No named execution attempt ID in the record table | `attempt_id` added to the identifier list in the PRD |
| 3 | Consent applicability for internal use not defined | I-WAY workflow records "consent inapplicable" with policy basis and accountable owner; separate consent-required variant |
| 4 | No coverage for a delegate rate-quote action | Added A4 with P05 |
| 5 | Kit has no requirement-to-policy-to-screen trace | Not yet built; see "Not done" |

## Assumptions (all reversible)
- Buyer and budget owner are Operations leadership; IT owns integration.
- GUARDIAN reassignment needs two independent approvers (dispatch supervisor, finance).
- Dispatch system exposes a readable change record usable as independent evidence. **Unverified.**
- Short-lived grants expire in minutes, not hours. Exact value is a design default to tune.

## Not done in this pass
- Competitor and market claims were not checked against primary sources.
- The full ten-file specification set from the original prompt was not produced. This package contains the requested PRD, BRD, brand, architecture and design, plus the kit as baseline.
- No requirements-to-tests-to-screens trace CSV, no integration capability matrix, no I-WAY scenario-by-scenario walkthrough.
- No tests executed. All 37 test rows are **NOT RUN**; the verify scripts only check that every R01–R18 has a test row.

## Decisions that need your input
1. Does the I-WAY dispatch path allow a pre-execution gate, or only observation?
2. Which system holds approval records?
3. Pricing unit (per agent, per governed action, per workspace)?
4. Which competitors to verify first?
