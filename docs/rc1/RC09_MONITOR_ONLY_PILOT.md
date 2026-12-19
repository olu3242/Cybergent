# RC09 consenting SMB monitor-only pilot preparation

**Preparation only. No customer has been selected/contacted, no consent has been obtained, no pilot has started and no customer protection is claimed.** The owner has confirmed that the historical Cybergents Supabase project is inaccessible and will provide a dedicated target later. Do not reuse I-WAY UAT, create infrastructure or incur costs. Target/access, consenting business, responsible people, data handling and communication authorization are tracked only in [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md).

This package evaluates the three existing services: **Internal Agent Defense**, **External Agent Security**, and **Cybersecurity Audit-as-a-Service**. It does not add a connector marketplace, a new intelligence feed, autonomous customer remediation or paid billing. Existing mandatory customer controls must not be downgraded. The [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns pilot and release decisions.


The current installation subject is selected only through the exact [manifest](RC04_RELEASE_MANIFEST.json) and [canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md). B51–B75 starts from handoff2fb2cc6, implementationd8d7b20 / I-WAY9e5b44d; ending deployment and source evidence must be read there before any installation. Protected preview availability is separately authorized; actual customer observation, backend operation and pilot participation remain gated. The earlier prepared pair `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3` and [CI49448869162](https://github.com/olu3242/Cybergent/actions/runs/49448869162) are historical. None establishes an actual SMB installation, consent, acceptable effort, customer value or willingness to pay. Use the [current T register](RC03_T_CASE_ACCEPTANCE.md), [case receipts](evidence/cases/), [Evidence_Log](../../kit/Evidence_Log.csv), [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and [receipt-driven finalizer](../../scripts/finalize-rc1-case-evidence.mjs). The finalizer records evidence; it does not approve an external case or release.

## Pilot charter to approve before installation

| Item | Reviewable proposed boundary | Actual approval/evidence |
|---|---|---|
| Participant | One consenting SMB and its authorized business/IT representatives | NOT SELECTED; root external register |
| Environment | Dedicated authorized Cybergents nonproduction target and dedicated pilot workspace; one explicitly inventoried application/source | BLOCKED pending dedicated target/access |
| Mode | Observer/telemetry only; no business mutation callback, no mandatory gate replacement, no autonomous customer containment | NOT INSTALLED; owner approval required |
| Data | Synthetic validation first; only explicitly approved minimized operational metadata afterward | NOT AUTHORIZED; privacy/data owner review pending |
| Duration/sample | Proposed bounded 10-business-day observation, with agreed sources, observation windows and labeled synthetic negatives | Proposal, not an agreed customer commitment |
| Spend | No paid provider activation or charge; existing approved capacity only. Any proposed spend needs a separate owner cap/authorization | No spend authorized by this package |
| Exit | Stop collection, revoke dedicated observer access, preserve approved evidence, confirm safe offboarding | NOT EXECUTED |
| Enforcement | Zero active customer enforcement. Inventory describes configured/untested coverage; only isolated synthetic conformance probes may measure gating | No customer enforcement authorized |

Before GO, replace every proposed/unknown item with the customer's actual written scope and owner approval, attach the exact [RC04 source pair](RC04_RELEASE_MANIFEST.json), close applicable hosted/security/UAT prerequisites and accept the documented residual risks. A monitoring pilot is not a production or commercial release.

## Customer onboarding and compatibility checklist

1. Confirm the business representative's authority and explicit consent to this limited evaluation, its evidence retention and any observation access. Record the exact application/source, environment, operation set, permitted metadata and excluded systems. Do not collect real driver/customer/carrier records under the synthetic-only preparation authorization.
2. Inventory the runtime/agent principal, version, deploy environment, source identity, tenant mapping, observation/read path, configured permissions/tools, source ordering/deduplication, clock quality and owner. Record actual capabilities separately: observe, verify, gate, cancel, status read and independent outcome evidence. An unavailable capability is a limitation, not an inferred feature.
3. Inspect each enabled mutation route, generic admin path, batch/extension path, restart behavior and credential boundary. The pilot only observes; existing mandatory protection remains in place. Any later active enforcement needs its own route inventory/conformance, independent review, hosted evidence, customer consent and release authorization.
4. Check network/TLS connectivity, supported telemetry schema and payload limits, source cadence, least-scope credentials, separate nonproduction key custody, retention/access rules, callback/provider restrictions and a reversible removal route. Test installation with synthetic records first.
5. Have the customer and integration administrator agree the human baseline and success measures below before observations start. Record every unsupported permission, unknown source, missing heartbeat and unobserved operation. Do not estimate total discovery coverage without a separately reconciled denominator.
6. Assign actual business, security, integration, support and privacy/data contacts through the root external register. Verify the escalation path before collection. No contact is made by preparing this checklist.

## Bounded installation guide

1. Confirm the approved isolated target, compatible deployed pair, migration manifest, Auth/MFA and readiness checks from RC05/RC06. A healthy preview with the gateway disabled is not an installed security service.
2. Create the authorized **dedicated pilot workspace**, with a new dedicated observation source and discovery capability. Set enforcement capability false for this new source. Automatic response policy is workspace-wide in the current schema, so keep it disabled in this dedicated pilot workspace; there is no connection-specific response-policy switch. Do not disable an existing tenant-wide mandatory response policy to add an observer, and do not convert an existing mandatory enforcing connection to advisory. This is a pilot configuration to be independently checked, not an already executed setup.
3. Issue a connection-bound key with `discovery:write` only. Keep the key in the approved customer secret store, outside model prompts, task metadata, source control and evidence. Record only opaque key/source references. A separate approved verifier/issuer configuration is needed for external identity experiments; the observer key cannot administer issuers or confer authority.
4. Use the existing [telemetry client](../../lib/integrations/installation.ts) to publish source-attributed inventory observations from the approved runtime. Do not install the mutation-execution adapter or pass a business mutation callback. The observer reports metadata; the customer application retains its existing authentication, authorization and operational controls.
5. Send a synthetic observation; inspect its source receipt, deduplication, inventory confidence/freshness and explicitly limited identity assurance. Replay it identically, then send an intentionally conflicting synthetic event to verify refusal. Independently check that no application write or security response occurred.
6. Inspect only available approved identity, permission exposure, posture and policy evidence. A signed external identity without authority remains restricted in the isolated conformance test. Do not promote the customer observer into protected execution.
7. Export a minimized audit for review; validate signature integrity with separately pinned public keys and label monitoring gaps. Record the measured installation effort and every support intervention. Customer acceptance is pending until actual authorized participants sign the result.

References: [installation/service specification](../W08_INSTALLATION_COMMERCIAL.md), [bound-key controls](../../supabase/migrations/20261214174000_connection_bound_keys.sql), [telemetry/discovery](../../app/api/v1/discovery/events/route.ts), [safe service transitions](../../tests/commercial.e2e.test.ts). These implemented controls do not establish installation success for an untested customer stack.

## Data handling and responsibility boundary

| Area | Proposed minimum rule before customer approval | Responsible party/evidence |
|---|---|---|
| Permitted metadata | Opaque tenant/source/agent references, approved owner reference, tool/permission names, version, timestamps, confidence and minimized finding category | Customer data owner approves exact fields; inspect synthetic payload/export first |
| Exclusions | No passwords, tokens, private keys, TOTP seeds, raw task/model transcripts, driver/customer/carrier records or unrestricted descriptions. Unknown fields are not silently accepted as safe. | Integration owner checks collector and redaction; preserve refusal proof without the forbidden value |
| Identity/organization | Customer-submitted ownership is reported until the required independent evidence is reviewed; passport validity is separate from claim assurance | Security administrator and actual evidence reviewer |
| Access | Current tenant membership; managed service access only explicit owner-granted analyst/auditor roles; expiring redacted audit shares | Owner grants/revokes; reviewer validates cross-tenant refusal/access logs |
| Credentials | Dedicated least-scope observer key; separate approved custody/transfer/rotation; never commit secret values | Customer integration administrator |
| Retention | Agree observation/evidence duration, holds, export rights and an approved offboarding disposition before collection | Data owner/privacy reviewer; no automatic physical purge is promised |
| Location/subprocessors | Record actual hosting/project and any approved identity/model/notification provider before sending data | Owner/provider review through external register; unknowns block those transfers |
| Evidence | Redacted originals, source time/receipt time, confidence and limitations; signed package does not prove pre-export privileged history | Audit reviewer and restricted evidence custodian |
| Incident handling | Stop observation if it violates scope or discloses data; preserve approved minimal incident evidence and use approved contacts | Named customer security contact + support owner; actual identities pending |

This is a proposed technical handling boundary for review, not a legal/compliance opinion or completed agreement. Applicable customer/legal/privacy determinations remain with the authorized reviewers. No customer dataset is accessed by this document.

## Support and escalation procedure

For each issue record actual start/end, source, impact, severity, affected tenant, evidence reference and support minutes. A security/privacy incident or unexpected business effect stops the pilot immediately; isolate the observer credential and preserve the approved evidence. A collection outage pauses interpretation of coverage and marks freshness missing. A model/notification failure remains explicit; it cannot silently change mandatory security behavior. No automated destructive remediation or provider revocation is enabled for the customer observation scope.

Use the approved contact matrix in the external register; do not invent a staffed response window or SLA. Record acknowledgment/escalation time separately from notification queue creation and actual delivered notice. Any external message, reviewer engagement or customer action requires its already approved communication scope.

## Safe offboarding checklist

1. Obtain the actual customer/owner stop decision and inventory active observation sources, unresolved incidents, shares and provider access. Preserve existing mandatory gates on any previously protected operation.
2. Stop the approved observer collector; revoke the dedicated source keys, disable that observation connection and revoke explicitly granted managed-reviewer/share access. Confirm old credentials fail and no new observations arrive. Record provider-side credential status separately where applicable.
3. Reconcile any accidentally in-flight work before claiming closure; monitoring must have created no protected business operations. If an unknown effect exists, preserve its operation identity and hand it to the customer owner without blind retry.
4. Give the authorized customer its minimized export and coverage limitations; retain evidence under the agreed policy/holds. Physical archive deletion requires the approved manual disposition; do not promise an unimplemented purge or delete immutable evidence ad hoc.
5. Have the actual integration owner verify the customer application still follows its original business controls and no mandatory gate has become advisory. Record exit date, unresolved risks, access refusals, data disposition and signed customer acknowledgment. All fields are currently PENDING.

## Measurement framework

All values are **NOT MEASURED for a customer**. Baseline and target must be agreed before the pilot; a target is not an established production SLO. Use medians and p95 only with recorded sample size/window and the exact start/end definitions.

| Measure | Definition / denominator | Evidence and decision boundary |
|---|---|---|
| Installation elapsed time | First authorized setup action → first accepted authenticated observation and reviewed inventory | Timestamped checklist; separate waiting for external access |
| Customer effort | Sum actual customer person-minutes by role | Participant-approved time log; exclude agent estimates |
| Support effort | Support person-minutes and interventions per installation/week | Actual issue/time records; staffing availability remains separate |
| Discovery coverage | Matched observed agents / independently reconciled in-scope runtime inventory | Customer IT baseline and source receipts; unknown denominator = unknown, not 100% |
| Permission visibility | Agents with reviewed permission/tool metadata / observed in-scope agents | Source confidence and explicit missing fields |
| Identity verification | Independently supported identity checks / applicable observed identities | Separate signature validity, organization assurance and delegated authority |
| Posture currency | Agents with unexpired source-supported assessment / applicable observed agents | Assessment source/revision/expiry; missing = not assessed, not safe |
| Enforcement coverage | Inventory of independently tested gated routes / enabled routes | **Zero active customer enforcement in this pilot**. Synthetic conformance is separately labeled; monitoring never counts as a gate |
| False positives | Adjudicated benign labeled events flagged / all labeled benign test events | Human-reviewed synthetic/authorized labels; record unknown adjudications separately |
| False negatives | Adjudicated malicious labeled test events missed / all labeled malicious test events | Controlled authorized test set only; never claim unknown live attacks were measured |
| Decision latency | Receipt of isolated shadow request → deterministic/API response | Synthetic evaluation only, no mutation callback; note network/database inclusion |
| Observation delay | Source occurrence → durable receipt → visible inventory | Store both clocks and explain source clock uncertainty |
| Incident detection time | Approved synthetic stimulus → attributed incident recorded | Controlled isolated test; customer automatic response remains disabled |
| Containment time | Policy-authorized synthetic incident → independently checked local hold | Isolated test environment only; no customer containment claim |
| Notification delay | Queue creation → provider acknowledgment → independently observed delivery | Three separate clocks; missing provider receipt stays unknown |
| Audit preparation time | Approved audit request → usable independently verified export | Actual reviewer task/time compared with agreed manual baseline |
| Infrastructure cost | Actual approved usage × provider rate plus allocated fixed costs | Approved invoice/usage source; no rate, spend or saving is invented |
| AI cost | Actual tokens/requests × approved model price | No live provider/price/credentials = not measured, not zero-cost AI |
| Cost per useful workflow | Actual total attributable infrastructure + AI + support cost / human-adjudicated useful workflows | Preserve exclusions and denominator; do not add overlapping calls as independent value |
| Customer value | Change in agreed audit/investigation/onboarding effort and useful risk visibility | Before/after human task baseline; record harms/false alarms alongside gains |
| Willingness to pay | Actual authorized buyer's stated amount/unit/conditions or stronger attributable procurement evidence | Human evidence required; see BV-12 below |

Proposed exit review: complete one repeatable installation and offboarding; show attributable inventory with explicit unknown coverage; independently verify an audit; record zero unexpected protected mutations/data disclosures; adjudicate every labeled synthetic case; measure actual effort/cost; and obtain the real customer's scoped feedback. Numeric success thresholds and an acceptable effort/cost range must be selected by the customer/owner before execution, not retrofitted after results.

## BV-12 willingness-to-pay record

The commercial hypothesis in the historical BRD is unverified and is not an approved price. Before asking a customer, the owner must approve the research/communication scope and what counts as a sufficiently strong WTP signal. Capture the actual authorized decision-maker and consent, demonstrated service/scope/limitations, amount/currency/pricing unit, decision timeframe, purchase conditions, procurement authority, objections and an authentic timestamped reference. Distinguish curiosity, a nonbinding statement, a priced commitment and an actual separately authorized purchase. Retain negative responses and uncertainty.

An internal opinion, generated testimonial, plan row, signed billing fixture, model output, free trial or automated test cannot close BV-12. No quote is sent, invoice issued, card charged or service activated here. Current result: **NO ACTUAL CUSTOMER EVIDENCE; NOT SATISFIED**. The owner reviews the real evidence against the pre-agreed criterion; this is separate from technical installation and release approval.

## Residual risks for the actual pilot review

The following are scoped preparation risks, not a second authoritative security findings register: untested customer/runtime compatibility; incomplete discovery denominator; inaccurate/self-reported metadata; limited manual intelligence coverage; stale sources; no demonstrated live IdP/model/provider finality; false positives/negatives outside a labeled set; privileged platform/database trust; missing independent pre-export anchoring; untested hosted recovery; human operational error; and absent customer effort/WTP evidence. Each requires an actual owner, mitigation/evidence and disposition before pilot GO. Technical findings resolve through [RC01 findings](RC01_FINDINGS_REGISTER.csv), external access/decisions through [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md), and readiness only through [the canonical register](../B01-B20_IMPLEMENTATION_REGISTER.md).
