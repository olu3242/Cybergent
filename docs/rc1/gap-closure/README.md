# RC1 acceptance-gap review package

Prepared for the unified acceptance-gap mandate dated December 14, 2026 (America/Chicago). This package supports the [single release register](../../B01-B20_IMPLEMENTATION_REGISTER.md); it does not create a second acceptance register.

| Deliverable | Purpose | Current decision |
|---|---|---|
| [T32 predicate review](T32_PREDICATE_REVIEW.md) | Compare the original contract with the retained joined fencing proof and identify reviewer limitations | PARTIAL; UNACCEPTED; RC1 release blocker |
| [T24/T30 scope proposals](T24_T30_SCOPE_DECISIONS.md) | Concrete owner decisions for optional Ask and governed MCP | Owner approved both RC1 deferrals; both NOT RUN, original requirements preserved |
| [T28 local sandbox](T28_LOCAL_SANDBOX.md) | Installation, real Auth/MFA preflight, source compatibility and synthetic setup | Prepared; real Auth environment and actual participants pending |
| [Business-owner runbook](T28_BUSINESS_OWNER_RUNBOOK.md) | Accountable scope, independent approvals, fallback and acceptance review | NOT RUN by actual people |
| [Operator runbook](T28_OPERATOR_RUNBOOK.md) | Actual allowed/denied effects, containment, reconciliation and recovery | NOT RUN by actual people |
| [Human result and sign-off form](T28_SIGNOFF_TEMPLATE.md) | Attributable step results, evidence and exceptions | Empty template; no sign-off supplied |

The T32 review explicitly names its historical source pair: Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` and I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`, packaged at evidence commit `1ae469a8d3e4140787bd1159d20dbf45324b7254`. That source-paired proof is preserved. T04/T20 remediation must have its own final source revision and new evidence; historical receipts are not silently relabeled as results for changed source.

Before a future human run, take the compatible source pair, migration inventory and SDK digests from the finalized [release manifest](../RC04_RELEASE_MANIFEST.json). Record the actual checked-out and running revisions in the sign-off form. An evidence-only commit may descend from the implementation candidate; compare manifest source digests and verify SDK provenance instead of treating an evidence commit as a new implementation proof.

The [original scenario register](../RC03_T_CASE_ACCEPTANCE.md), [requirements register](../../requirements/REQUIREMENTS_REGISTER.md), [external blocker register](../EXTERNAL_BLOCKERS.md), [independent handoff](../RC09_INDEPENDENT_REVIEW_HANDOFF.md) and [fourteen-journey UAT package](../RC09_HUMAN_UAT.md) retain their authority. Local Auth availability and human appointment belong to those existing blocker owners, not a new competing roster.

Hosted validation remains BLOCKED. T32 formal acceptance, independent review, human UAT, future scope decisions, live providers, SMB pilot, commercial readiness and production remain separate gates. Neither this prepared package nor a regression total authorizes merging, hosted testing, live enforcement or production.

The owner subsequently approved the two prepared RC1 scope deferrals; [attributable decision receipt](OWNER_SCOPE_DECISIONS.json). This resolves the scope question, not scenario acceptance or an N/A disposition.

Final candidate `e30e6114a66a3c6f88adffa13e4e43a504911042` pairs with I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`. Current source-paired evidence, all20 deliverables and separate readiness gates are mapped in [RC10](../RC10_EVIDENCE_INDEX.md). Current T04/T20 receipts and9 browser captures passed52 assertions; [provenance](evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/scenario-provenance.json) retains initial dispositions. All70 baseline artifacts and intermediate passed/failed captures remain immutable. The label/assertion follow-up leaves control/database code at8815 unchanged.
