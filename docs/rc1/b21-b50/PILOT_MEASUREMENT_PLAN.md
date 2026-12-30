# Controlled pilot measurement package

**B73 preparation only. External pilot, live enforcement and production remain NO-GO.** The [B70 staging report](../../B51-B60_HOSTED_CERTIFICATION_REPORT.md) records a protected Preview and scoped synthetic operations. Full hosted qualification, human T28 execution and independent T32 acceptance remain open. The [implementation register](../../B01-B20_IMPLEMENTATION_REGISTER.md) and [owner action center](../EXTERNAL_BLOCKERS.md) track release decisions and dependencies.

## B73 synthetic rehearsal

Use the [synthetic worksheet](../b51-b75/PILOT_REHEARSAL.example.json) to rehearse the [monitor-only procedure](../RC09_MONITOR_ONLY_PILOT.md) before any external decision. All identifiers, revisions, dates, costs, effort, responses, terms and thresholds in this fixture are invented. None describes a participant, deployment, approved offer or service commitment. Keep records for real people outside this tool and repository.

From the repository root, run the example or pass a synthetic copy through standard input.

```powershell
node scripts/pilot-rehearsal.mjs
Get-Content -Raw docs/rc1/b51-b75/PILOT_REHEARSAL.example.json | node scripts/pilot-rehearsal.mjs --stdin
npm exec -- vitest run tests/pilot-rehearsal.test.ts
```

The [offline command](../../../scripts/pilot-rehearsal.mjs) writes a JSON report to standard output. Exit 0 means a well-formed rehearsal, including held or failed scenarios. Exit 1 indicates invalid input. Only the default example or a synthetic worksheet of at most 32 KiB on standard input is supported. The command has no database, provider, signing, notification or billing operation.

1. **Freeze the charter.** In a copy, choose opaque `sim:` references, synthetic source revisions, a UTC observation window, retention, measurable targets and a commercial criterion. Scope stays synthetic inventory, monitor-only, with `discovery:write`. For a new exercise set the six fields outside the charter for decisions, terms, observations and buyer response to `null`. Run once to obtain `charterSha256`. A changed source, recipient, target, offer or term requires fresh decisions and observations. A matching digest checks worksheet consistency only.
2. **Rehearse intake.** Use separate simulated records for observation consent, owner review and all seven terms in the table below. Each must bind the charter, predate or coincide with the start, and remain valid through the window. Give research and retention of feedback their own consent. Try a withdrawal, a rejected review and a missing incident term. Each blocks the relevant assessment. No record authorizes execution.
3. **Replay the outcome.** Enter only declared synthetic values. Use `null` for unknowns. Any business write, disclosure or unresolved effect produces `STOP`, even after consent withdrawal. Follow the [incident procedure](../RC09_MONITOR_ONLY_PILOT.md#support-and-escalation-procedure). Incomplete safety facts withhold scoring. The remaining checks require completed installation, an independently checked audit, observer revocation and reviewed exit.
4. **Compare service results.** Customer and support person-minutes each have a ceiling. Service cost uses USD micros for the whole exercise. Audit minutes saved equal the frozen manual baseline less measured audit minutes. Coverage compares matched agents with the independently reconciled inventory. Each basis point is 0.01 percentage points. Labeled cases require 100% adjudication. Unknown or empty denominators stay incomplete. The sample meets the invented targets with 9 of 10 agents, 6 of 6 adjudications and 20 minutes saved.
5. **Review the buyer signal separately.** A completed service assessment can miss its targets and still yield feedback. The example preserves a refusal. Missing consent withholds analysis, silence remains `NO_RESPONSE`, and curiosity or an undecided answer remains below criterion. A stated amount cannot satisfy a priced-commitment criterion. Both signal strength and the minimum amount in USD micros per workspace per month must match. Even `MEETS_FIXTURE_CRITERION` leaves [BV-11 and BV-12](../../requirements/BUSINESS_VALIDATION_SCENARIOS.md#bv-11) open.

### Evidence required before external participation

| Checkpoint | Evidence owner and release condition |
| --- | --- |
| Before outreach | The product owner authorizes the exact communication scope and responsible researcher. Approve the offer, demonstrated limitations, commercial criterion, evidence retention and withdrawal path before requesting feedback. |
| Before observation | The business and data owners document representative authority, scope, recipients, retention and revocation. The integration owner verifies the isolated source, dedicated observer, preserved mandatory controls, terms, support contacts and stop procedure. Record the approved source pair and actual hosted, human T28, independent review and T32 evidence. Obtain separate pilot authorization. |
| During observation | The operator records outages and unresolved outcomes separately. Stop on scope change, withdrawal, exposure or unexpected effect. Reconcile the affected work and obtain fresh review before resuming. |
| At exit | The customer reviews installation effort, coverage, audit and removal receipts. The commercial owner evaluates authorized buyer evidence, including conditions, objections, timeline and decision authority, under the [BV-12 protocol](../RC09_MONITOR_ONLY_PILOT.md#bv-12-willingness-to-pay-record). Preserve negative results and open issues. |

The [rehearsal tests](../../../tests/pilot-rehearsal.test.ts) check these calculations and the fixed external NO-GO decision. Actual consent, staffed support, installation effort, observer removal, buyer feedback and independent acceptance remain untested with a customer. Original T-case dispositions stay unchanged.

## Entry evidence

Before scheduling an actual pilot, record the consenting business, accountable sponsor, actual operators and reviewers, isolated environment/account/project, allowed systems/actions/data, retention/export scope, required human approvals, incident contact and approved stop/recovery procedure. Attach the exact compatible commits, configured manifest versions, scoped credentials/custody, conformance results, independent findings and applicable human acceptance. Ask Cybergents and governed MCP retain their approved RC1 deferrals and must be disclosed as unavailable. Production approval is a separate decision.

Installation and observation authorization do not authorize business mutation. Promotion to protection needs exact independent human review and current route-specific proof. Provider observations authenticate only their declared read capabilities. QuickBooks/Salesforce connectivity is not transaction protection; M365 structural workload inventory does not establish complete application-grant coverage.

## Measures and denominators

| Measure | Required actual evidence | Current interpretation |
|---|---|---|
| Onboarding effort | Actual customer start/finish, active operator minutes, interruptions, support minutes and required human decisions | Synthetic harness duration is not customer effort or acceptance |
| Installed coverage | Count of configured, enabled, current and conformant connections; declared protected routes and independently tested routes as separate denominators | Seven local recipes include two native execution integrations, two workload candidate readers, two connectivity readers and one runtime telemetry recipe; this is not universal coverage |
| Mutation prevention | Exact request/identity/policy/consent/approval/admission, native before/after state and immutable business receipt or verified no-effect proof | Local fixture evidence supports only its source/environment/route |
| Response | Attributable detection, local stop, signed receiver acknowledgment, notification acceptance, confirmed remediation and reviewed recovery timestamps | Provider revocation, finality and current hold remain separate facts |
| Reliability | Actual due/claim/start/finish clocks, retries, queue lag, unavailable dependencies, interrupted responses and restore checks | Repeated backend runs overlap; do not sum them as unique coverage |
| AI quality and cost | Approved model/provider/version, task evidence/citations, independent quality labels, actual usage/price receipts, human review and failure rates | Fixture evaluation and worst-case reservations are not paid-provider usage or market quality |
| Service cost | Actual infrastructure invoice, provider bill, support minutes, third-party fees, incident handling and measured customer scale | Unconfigured provider cost is unknown, not zero |
| Commercial interest | Named consenting decision-maker, offer/version, willingness-to-pay conversation and attributable accepted commitment or payment evidence | Automated billing fixtures and internal price configuration do not satisfy BV-12 |
| Customer outcome | Customer-defined baseline and target, observed business/security result, exceptions, acceptance and independent reviewer notes | No actual customer outcome or satisfaction result currently exists |

No aggregate readiness percentage is defined. Any later percentage must identify its exact denominator, measured criteria, excluded/blocked items, source and date. The historical milestone percentages in the mandate are planning estimates.

## Pilot record

- Business, sponsor, operators and dates: **not supplied**.
- Approved isolated environment and exact source pair: **awaiting authorized selection and final verification receipts**.
- Permitted observation and mutation scopes, data and notices: **not approved for a real customer**.
- Customer success criteria and acceptable effort: **not established**.
- Offer, trial length, service commitments, usage limits, cancellation/export terms and incident responsibilities: **owner proposal required; no commercial commitment created here**.
- Actual onboarding/support/cost/usage/prevention measurements: **not measured with a customer**.
- Independent findings, human scenario acceptance and residual-risk owner: **not signed off**.
- Actual willingness to pay/BV-12: **UNVERIFIED**.
- Pilot/live/production decision: **NO-GO**.

The local synthetic SMB journey, scoped source/receipt packages and operator runbooks can prepare these decisions. They cannot replace the missing business, people, consent, independent review or hosted evidence.

## B64/B73 repeatable execution and proposed service terms

This extends the same pilot protocol for B51–B75; it does not start a second pilot or authorize outreach. The [operating model](../b51-b75/OPERATING_MEASUREMENTS_AND_ECONOMICS.md) accepts explicit, source-labeled assumptions and actual measurements; its null values are not free services or zero costs. The [existing monitor-only SOP](../RC09_MONITOR_ONLY_PILOT.md) remains the permitted proposed customer mode until a separate applicable decision authorizes more.

1. **Before contact/installation:** owner records the consenting business, representative authority, approved outreach, exact scope/data, contact/escalation matrix, isolated environment, approved source pair and named independent reviewers. Capture real written consent and permitted observation route. Status is PENDING until actual records exist.
2. **Install and verify:** follow the connector manifest's actual capabilities and credential-custody reference. Run synthetic authenticated telemetry/duplicate/conflict/expiry tests first. Record customer active minutes, support minutes and access-wait time separately. Preserve unknown coverage and every unsupported route/provider permission. Source configuration is not protection activation.
3. **Operate within consent:** record actual discovery/posture freshness, minimal incidents, delivered service reports and support cases. A provider acceptance receipt is not observed mailbox delivery. Monitoring does not authorize provider writes, containment clearance, additional scopes, billing or customer mutation.
4. **Handle incidents/interruption:** preserve actual attempted/committed/unknown operation IDs and reservations. Request local stop/credential isolation within approved authority, then obtain the required downstream/provider proof separately. Escalate through actual approved contacts. Resume only through the reviewed current-authority recovery procedure; never blindly retry an ambiguous effect.
5. **Measure and review:** compare agreed baseline and target using actual timestamps, person-minutes, labeled security outcomes, source/route denominators and invoice/usage records. Capture exceptions and negative feedback. The customer/reviewer assesses acceptable effort and evidence; an automated score cannot decide consent or acceptance.
6. **Renew, cancel and offboard:** present the exact owner-approved offer/version and terms before any subscription or charge. Retain mandatory protection and evidence export through payment failure/cancellation. Stop optional collection, revoke its dedicated credentials, reconcile unresolved work, provide the approved export and obtain actual exit acknowledgment. Physical disposal follows approved retention/holds; no automatic purge is promised.

| Service term to agree before a real pilot | Proposed review boundary | Actual state |
| --- | --- | --- |
| Scope, term and price | Exact observer/service capabilities, exclusions, duration, currency/unit, approved offer version and any spend cap | NOT AGREED; no approved customer price |
| Usage/AI/connector limits | Actual approved provider scope/quotas, bounded current authority and conservative uncertainty accounting | Real provider configuration/budget pending |
| Protection disclosure | Only the inventoried integrated routes have the declared assurance; connectivity/monitoring are separate from a mutation gate; T24/T30 deferrals disclosed | No customer protection claim |
| Support and service objectives | Named staffing/response windows and owner-approved measured objectives; no synthetic percentile becomes a contractual SLA | NOT AGREED; no staffed SLA inferred |
| Data, retention and export | Approved fields, access/custody, location/subprocessors, retention/holds and safe offboarding | Actual data-owner/legal review pending |
| Incident and recovery responsibilities | Named customer/platform/provider contacts, explicit stop/approval/reconciliation authority and notification path | Actual contacts/communication authority pending |
| Acceptance and exit | Customer-defined success/effort thresholds, independent results, cancellation/export and genuine willingness-to-pay evidence | BV-11/BV-12 external evidence absent |

These are technical/commercial preparation fields for authorized owner/customer review, not an executed agreement or legal opinion. The only authoritative owner/release decisions remain in the existing register and action center.
