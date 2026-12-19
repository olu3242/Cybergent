# Use-case intake worksheet

Duplicate for each candidate. Complete the inventory at the operation level. An unknown mandatory control blocks the proposed execution scope until resolved.

## Candidate

| Field | Response |
|---|---|
| Use-case ID, title, revision | |
| Business owner, agent owner, data owner, operator, validation owner | |
| Current human workflow and its baseline cost, time, error or rework rate | |
| Agent objective and business outcome | |
| Trigger, start, completion, and escalation conditions | |
| Intervention and recovery path | |
| Workspace, environment, agent ID, deployment ID, version ID | |
| Expected volume, peak rate, time limits and budget | |
| Human impact, sensitivity, and reversibility | |
| Requested operating mode and permitted action boundary | |

## Operation inventory

| Step | Agent or human | Operation and target | Read, write, or external effect | Data, purpose, and recipients | Required reviewers and consent | Enforcement route and alternate routes | Independent evidence | Safe stop and recovery |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Consent and approval worksheet

| Decision | Applies when | Subject, representative, or review role | Required scope and evidence | Expiry or timeout | Withdrawal, denial, or revision behavior |
|---|---|---|---|---|---|
| Consent | | | | | |
| Assignment approval | | | | | |
| Action approval | | | | | |
| Delegation approval if required | | | | | |

For each approval, specify ordering, quorum, prohibited combinations of roles, delegated authority, reminder and escalation targets, and the reviewed fields that trigger reapproval when changed. For consent, record applicable purpose, scope, recipient rules, evidence owner, and the downstream revocation path. Where policy finds consent inapplicable, record the determination and accountable owner.

## Connector readiness

| Connector + operation | Authenticated identity | Observe? | Verify? | Gate? | Cancel? | Provider deduplication or safe reconciliation | Failure mode and evidence reference |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Credential and recovery readiness

For every consequential connector, record credential ownership and isolation, supported revocation, measured acknowledgment time, blast radius, trusted diagnostic access, independently verified recovery state, manual fallback, and authorized resume reviewer.

## Candidate screen

- Name the people who can approve the workflow, consent where required, own incidents, and decide release readiness.
- Confirm the candidate can be tested with representative synthetic records and controlled downstream systems.
- Verify the identity mapping, governing execution path, independent source of truth, and isolation from live effects.
- Agree measurable business value and limits before testing. Include a clear operator fallback for denied, stalled, and ambiguous outcomes.
- Record unresolved dependencies with an owner, target date, and the stage they block.
