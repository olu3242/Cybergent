# Cybergents use-case validation runbook

## Validation sequence

| Stage | Work | Exit evidence |
|---|---|---|
| **0. Intake and scope** | Complete the intake worksheet and action inventory. Identify human owners, decision makers, integration coverage, and fallback. Freeze a use-case revision. | Reviewed intake, operation-level policy mapping, baseline and proposed targets, and fixture plan. |
| **1. Synthetic and contract tests** | Use fake subjects, agents, approvals, and downstream records to exercise authorization and failure paths. Verify event and action contracts at their normal entry points. | Completed applicable test rows with trace IDs, relevant decision records, and downstream evidence. |
| **2. Shadow comparison** | Evaluate policy against representative historical or separately authorized observation data. Compare proposed decisions with human labels. Keep agent-triggered writes disabled and establish data-use authority before any live reads. | Labeled sample, disagreements and root causes, eligible coverage, policy version, and evidence of zero agent-triggered writes. |
| **3. Governed sandbox** | Exercise registered deployment, assignment review, consent, approval, adapter, verification, stop, roles, and recovery. Use sandbox accounts and synthetic or approved test data. | Favorable trace, blocked adverse traces, reconciliation evidence, control timing, and operator sign-off on the containment and recovery drill, with proof that an older restored control snapshot cannot clear the hold. |
| **4. Decision** | Review results, failures, exceptions, integration gaps, and business value. Decide whether the exact requested mode and scope may advance. | Signed decision with versioned scope, deployment, policy, environment, connector capabilities, owner, and stop criteria. |

A live pilot requires its own approval and defined limits. Before advancing, confirm named on-call ownership, production coverage, fallback process, revocation access, and an actionable suspension threshold. Repeat affected gates after a consequential change in scope, policy, agent version, deployment, or connector behavior.

## Measures and evidence

Agree targets during intake. The following are proposed defaults or decision rules.

| Measure | How to calculate | Proposed criterion |
|---|---|---|
| Unauthorized effects | Count disallowed test actions with any confirmed downstream effect. | Zero. Any unresolved adverse outcome blocks the relevant gate. |
| Mandatory controls | Eligible required tests passed divided by eligible required tests. | 100%. Blocked and unrun rows do not count as passed. Inapplicability requires a recorded reason and reviewer. |
| Outcome traceability | Consequential sandbox actions with identity, proposal, policy, applicable consent and decisions, execution, and evidence. | 100% across the agreed sandbox set. |
| Shadow decision agreement | Compare allow, deny, and pending decisions against the reviewed set. Track false allows and false blocks separately. | Zero observed false allows on safety-critical cases. Agree sample size, coverage, and false-block target during intake. |
| Visibility delay | Time from durable receipt to visibility, measured at the agreed event load. | Initial design target p95 ≤ 5 seconds. Report source delay separately. |
| Revocation response | Time from receipt at Cybergents to denial or acknowledgment at each enforcement point. | Set limits per connector before testing. Actions whose final check occurs after committed revocation must be blocked. |
| Business value | Compare time, accuracy, rework, or other agreed measure with a human baseline for comparable tasks. | Set minimum improvement and acceptable intervention rates at intake. |

For each test, record expected behavior, actual result, status, actor, and links in the evidence log. Include the use-case revision, agent and deployment IDs, policy version, environment, operation and target, action and attempt IDs, and any authoritative result. Include timestamps and connector coverage when relevant. Retain both records for a conflict. Use redacted artifacts and restrict access to sensitive data. Screenshots can support UI verification. For permission blocks, writes, and stops, capture a decision trace and downstream state as applicable.

For the containment drill, begin with a synthetic connector identity and a possibly committed downstream action. Capture local admission, connector acknowledgment, provider revocation evidence, in-flight reconciliation, and reviewed resumption separately. Use T30–T37. An unresolved provider-side stop must remain visible.

## Decision record

- Use-case ID and revision:
- Proposed operating mode, eligible operations, and environment:
- Agent ID, deployment ID, release version, policy version and connector versions:
- Test execution summary and evidence references:
- Business baseline and measured result:
- Required controls or evidence still missing:
- Residual risks, owners, remediation dates and applicable stop conditions:
- Decision and scope:
- Business owner, control owner, platform owner and decision date:

**GO** requires all applicable mandatory gates to pass and authorized owners to sign for the stated scope. **LIMITED GO** authorizes a narrower set of operations or a lower operating mode with all mandatory gates for that scope passed. **NO-GO** applies where a required test or control is blocked, unrun, failed, or lacks evidence for the requested scope.
