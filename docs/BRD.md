# Cybergents — Business Requirements Document (BRD)

Version 0.1 · All market figures are **planning hypotheses**, not verified.

## 1. Business objective
Let a U.S. midmarket logistics or wholesale operator run consequential agent workflows across more than one system with provable authority, execution-time control and independently verified outcomes.

## 2. Buyer and ownership (assumptions to confirm)
| Role | Likely owner |
|---|---|
| Champion | Operations or automation owner |
| Budget | VP/Director of Operations (confirm) |
| Integration | Platform / IT engineering |
| Policy | Dispatch Ops Director with risk/compliance input |
| Release decision | Business owner + control owner + platform owner (signed decision record) |

## 3. Market hypotheses (UNVERIFIED)
| Item | Value | Status |
|---|---|---|
| TAM | $3.37B | Hypothesis |
| U.S. SAM | $130M | Hypothesis |
| Initial segment | $58M | Hypothesis |
| Launch pricing | $24K–$36K per year | Hypothesis |

Validate through buyer interviews and pilot willingness-to-pay before use in any external material.

## 4. Testable buyer proposition
For an operator already piloting agents on a multi-system workflow, Cybergents shows who authorized each consequential action, that the authority was still valid when the action began, and what the downstream system actually recorded.

**Test:** in a governed sandbox, can the buyer's operator and approver reproduce the full decision chain for a load reassignment within an agreed time, and does an expired or changed approval fail closed?

## 5. Competitive comparison (UNVERIFIED — no primary-source research was done in this pass)
| Alternative | Hypothesized focus | Gap Cybergents tests | Status |
|---|---|---|---|
| ServiceNow | Enterprise workflow and AI governance | Cross-runtime execution-time gate, verified outcomes | Unverified |
| Microsoft Agent 365 and separate Agent Governance Toolkit | Agent management, Microsoft ecosystem | Vendor-neutral coverage | Unverified |
| OneTrust | Privacy, consent, AI governance | Per-action enforcement, outcome verification | Unverified |
| Credo AI | AI risk and governance | Runtime enforcement | Unverified |
| Arcjet / Permit.io | Application authorization | Agent lifecycle, consent, timeline | Unverified |
| Workato | Integration and automation | Independent verification, authority lineage | Unverified |

Classify each cell as Documented, Announced or Unverified against primary sources before external use.

## 6. Business requirements
| ID | Requirement | Maps to |
|---|---|---|
| BR1 | An operator can answer the six mission questions for any run | R01–R10 |
| BR2 | No consequential action executes without valid, exact-action authority | R04, R05 |
| BR3 | Operators can suspend work and account for what is in flight | R10 |
| BR4 | History can be reconstructed as of a time, including late events | R08, R13 |
| BR5 | Validation evidence supports a signed GO / LIMITED GO / NO-GO | R15 |
| BR6 | Value is measured against a human baseline agreed at intake | Runbook measures |
| BR7 | A suspected connector or deployment compromise can be contained, reconciled and resumed only after trusted review | R16–R18 |

## 7. Risks and decisions needing your input
1. Does I-WAY's dispatch path support a pre-execution gate? (integration unknown)
2. Which system is the approval workflow's system of record?
3. Confirm buyer, budget owner and pricing unit.
4. Choose which competitor claims to verify first.
