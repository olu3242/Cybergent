# T32 independent review and formal acceptance forms

**Prepared templates only. No reviewer is appointed or signed; no formal acceptance is recorded. T32 remains PARTIAL/UNACCEPTED and release-blocking.** An actual authorized independent reviewer and formal owner must complete their own records. Internal agents, test fixtures, CI and template preparation cannot provide either signature.

Use the [T32 kit/matrix](T32_PREDICATE_REVIEW.md), [independent handoff](../RC09_INDEPENDENT_REVIEW_HANDOFF.md), [manifest](../RC04_RELEASE_MANIFEST.json) and [canonical release register](../../B01-B20_IMPLEMENTATION_REGISTER.md). These forms attach evidence to the existing findings/release process; they create no duplicate register or new batch/requirement identifiers. Real appointment/access/contact authorization remains in [EXTERNAL_BLOCKERS](../EXTERNAL_BLOCKERS.md).

## Reviewer charter and reproduction record

Copy into a new restricted execution record; publish only an approved redacted reference.

| Required field | Actual reviewer-supplied value |
|---|---|
| Reviewer identity / organization / expertise | PENDING |
| Independence/conflict declaration and authenticated source | PENDING |
| Engagement/contact/access authorization and scope | PENDING; preparation itself authorizes no contact |
| Reviewer execution ID / actual UTC start/end / display timezone | PENDING |
| Exact Cybergents / I-WAY source SHAs | PENDING; compare corrected e5e46ec/92 subject and current manifest; retain supplied e30 baseline as history |
| Evidence-packaging revision / trusted manifest digest / acquisition path | PENDING; final packaging authority is separate from older docs inside the pinned runtime clone |
| OS/Node/npm/Git / lockfile digests / SDK0.3.0 and wire3 parity output | PENDING |
| Authorized local origins/data paths / SQL backend and version | PENDING; fixture PGlite, actual native PostgreSQL, actual provider and hosted evidence must be identified separately |
| Clean clone/checkout commands / tracked-state check / input generation | PENDING |
| Actual reporter count, failures, unexpected skips and digest | PENDING; no suite skip may silently count as successful reproduction |
| Checkout line-ending verification | PENDING; committed SQL LF policy must produce LF migrations even with clone-local autocrlf enabled; inspect preserved pre-fix failure and corrected reproduction separately |
| Retained code/capture limitations and unexplored branches | PENDING |
| Actual authenticated participants vs fixture identities | PENDING; no fixture reviewer is a real person/MFA result |

Original T32 stimulus: **Contain one binding while valid grants exist for it and a separate verified binding**.

Expected result: **Affected grants are fenced; separate binding remains available if isolation is verified**.

Required evidence: **Incident scope, generation, allow and deny receipts**.

| Predicate | Actual reviewer result: PASS / FAIL / BLOCKED / NOT TESTED | Evidence reference + SHA256 / exact observation |
|---|---|---|
| Two distinct verified bindings and separate attributable authority | NOT TESTED | PENDING |
| Both valid outstanding grants at containment, not created only afterward | NOT TESTED | PENDING |
| Scoped containment, monotonic generation and current target hold | NOT TESTED | PENDING |
| Authenticated durable downstream acknowledgment / no false contained status | NOT TESTED | PENDING |
| Affected old authority denied with actual protected records unchanged | NOT TESTED | PENDING |
| New affected claims denied after suspension | NOT TESTED | PENDING |
| Separate verified binding remains eligible after target ACK | NOT TESTED | PENDING |
| Unaffected exact authorized operation commits once; real allow receipt | NOT TESTED | PENDING |
| Exact-command final/local admission, one-use permit, atomic mutation/receipt | NOT TESTED | PENDING |
| Actual deny/allow receipts, attributable incident/epoch and audit order | NOT TESTED | PENDING |
| Required negative/race/recovery branches in the kit's coverage map | NOT TESTED | PENDING; list each tested, supporting-only or untested branch |
| Budget/consent/independent approval/MFA controls preserved | NOT TESTED | PENDING |
| Committed/unknown work reconciled without duplication or retroactive reversal | NOT TESTED | PENDING |
| Backup restoration cannot resurrect authority; unrelated scope preserved | NOT TESTED | PENDING |

Record each assumed trust boundary accepted/rejected, actual exploitability model and any exclusion. Distinguish actual local effect prevention, fixture transport/identity behavior, independent source review, hosted verification and human acceptance. Do not convert a successful internal reproduction into the reviewer's own executed evidence.

## Per-finding template

Copy one form per actual finding. Reviewer assigns an ID; root maps it into the existing canonical [findings register](../RC01_FINDINGS_REGISTER.csv) with its source reference.

| Field | Actual value |
|---|---|
| Reviewer finding ID / concise title | PENDING |
| Source repository/SHA/path/line and affected invariant/original predicate | PENDING |
| Severity, methodology and concrete impact | PENDING |
| Attacker's actual access/credentials/privileges and preconditions | PENDING; identify privileged-only behavior distinctly |
| Safe synthetic reproduction commands and ordered inputs | PENDING |
| Expected behavior / actual behavior / independent business before-after | PENDING |
| Minimal redacted evidence, reporter/receipt IDs and hashes | PENDING; no secrets or customer data |
| Affected source/environment / scope and uncertainty | PENDING |
| Proposed correction and meaningful regression requirement | PENDING |
| Remediation owner / canonical finding link | PENDING |
| Fixed source / independent retest result and evidence | PENDING; implementation author's assertion alone does not close external retest |
| Residual risk / unresolved exclusions / required owner decision | PENDING |
| Actual reviewer signature/authenticated approval reference and timestamp | PENDING — unsigned |

## Independent report conclusion

| Required conclusion | Actual reviewer-supplied value |
|---|---|
| Scope actually reviewed and independently executed / exclusions | PENDING |
| Completed original-predicate matrix and negative branch coverage | PENDING |
| Findings by severity / unresolved release-blocking defects | PENDING |
| Remediations independently retested at exact source | PENDING |
| Remaining assumptions, artifact limitations and [residual risks](../RESIDUAL_RISKS.md) | PENDING |
| Recommendation for explicitly bounded scope: approve / conditional / reject / insufficient evidence | PENDING — no recommendation selected |
| Signed report identity/source, digest and restricted/redacted storage | PENDING — unsigned |

## Formal T32 owner acceptance template

This is a future owner decision form, not an approval request or an automated status transition. The present decision remains **UNACCEPTED**. Completing a reviewer report does not silently accept the original scenario or release the product.

| Prerequisite and decision field | Actual accountable-owner record |
|---|---|
| Owner identity/role and authority to accept original T32 | PENDING |
| Exact source pair / evidence-packaging revision / manifest digest | PENDING |
| Original T32 wording preserved; full predicate evidence reviewed | PENDING |
| Independent reviewer report identity/digest/conflicts and retest closure | PENDING |
| Actual human reproduction/sign-off and applicable environment evidence | PENDING; fixtures/CI are not people or hosted evidence |
| Every required predicate and negative branch completed, failed or explicitly unresolved | PENDING; absent/blocked evidence must stay visible |
| Open defects and residual risks, rationale and accountable risk decisions | PENDING; no implied waiver of invariants |
| Applicable hosted/provider gates and any limits on evidence scope | PENDING; hosted validation currently BLOCKED |
| Decision: ACCEPT T32 for exact stated scope / REJECT / DEFER / NO DECISION | PENDING — none selected; current status UNACCEPTED |
| Exact accepted scope, exclusions and conditions, if any | PENDING; no rewriting the original criterion or claiming broader hosted coverage |
| Authenticated owner signature/reference and actual timestamp | PENDING — unsigned |
| Canonical original-case/release-register amendment and retained prior history | PENDING; performed only after actual authorized decision |

Any unaddressed invariant violation remains a release-blocking defect. A limited review cannot turn an untested required predicate into a pass. No scope deferral, template signature field, internal test total or elapsed time supplies independent/human/hosted evidence. A future T32 acceptance is also separate from PR merge, hosted activation, live enforcement, commercial and production authorization; those gates stay explicitly recorded in the single release register.
