> Current RC1 gap closure: original T04/T20 local predicates now have versioned exact-source receipts. Owner approved RC1 deferral of optional Ask(T24) and governed MCP(T30); both stay NOT RUN, requirements preserved, never N/A or accepted.24 active IDs and inactive consolidated R22 remain unchanged. See the [single release register](../B01-B20_IMPLEMENTATION_REGISTER.md) and [approved scope receipt](../rc1/gap-closure/OWNER_SCOPE_DECISIONS.json).

# Requirements reconciliation

Date: 2026-12-14. This is a requirements/source reconciliation, not a second implementation-status register. [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns actual local, CI, hosted and UAT dispositions and ending commit evidence. [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv) remains the single detailed requirement-to-code traceability table. Production remains NO-GO until functional release gates, independent external review, UAT and explicit owner approval are satisfied. Historical count discrepancies do not stop independently executable engineering.

Owner documentation decision, 2026-12-14: **24 active requirement IDs** — original R01–R19 plus adopted R20, R21, R23, R24 and R25. R22 is an inactive consolidation cross-reference; its W02 criteria are normative under R01/R16 with R05/R06 links. See [session approval and governance](../rc1/RC03_OWNER_DECISIONS.md). This documentation approval does not close original T/BV/GS acceptance, hosted validation or UAT.

## Recovered source ledger

Owner-supplied reconciliation instruction received 2026-12-14; exact recovered wording is preserved below. Local source transcription: `.verification/owner-recovered-inventory.md`.

| Inventory | Source disposition | Count interpretation |
|---|---|---|
| R01–R19 | Authoritative local product specification/PRD |19 original requirement IDs |
| T01–T37 | Original test matrix; original case status remains NOT RUN until case receipts exist |37 original tests/scenarios, not the current unit-test count |
| BV-01–BV-12 | Exact owner-supplied wording recovered |12 business scenarios; BV-12 needs real customer WTP |
| GS-19–GS-30 | Exact owner-supplied advanced wording recovered |12 recovered advanced golden scenarios |
| GS-01–GS-18 | Original wording not recovered |18 historical slots, no invented reconstruction or pass status |
| Historical 26 baseline total | Not established from sources |Not a reason to fabricate IDs or block continued engineering |
| CYB-REQ labels through 024 | Owner recalls historical use; complete list/mapping not recovered |No automatic equivalence with R01–R19 or current adopted IDs |
| R20/R21/R23/R24/R25 | Owner-adopted current additions, 2026-12-14 |Five new active IDs; 24 active requirements total |
| R22 | Owner-approved consolidation into R01/R16 with R05/R06 links |Stable inactive cross-reference; no control removed |
| Seven layers/thirteen threats/twenty engines/fourteen MVP groups/forty-three feature areas | Complete original enumerations not recovered in this checkout |Retain existing architecture; do not invent historical labels or numerical closure |

## Repository-history search evidence

On 2026-12-14, 19 reachable commits were inspected through local tracked-content history and commit-message searches. Observed refs were `b01-consolidated` at `2b585a3c051f6b853344fa738c37cdd17c3088af`, `main`, `origin/main`, `origin/HEAD`, `origin/claude/vibrant-mendel-wam7l0` and `pull/1`. Content searches covered Markdown, CSV, text and JSON revisions using CYB-REQ and GS01–18 spelling variants; working-tree document searches were also performed. No original CYB-REQ inventory or GS01–18 definitions were recovered. Current matches were owner/reconciliation notes rather than the historical lists.

This is a bounded negative finding about available reachable local refs, not proof that the material never existed in an unavailable, deleted or unfetched source. The user authorizes continued engineering despite the numerical discrepancy. Future recovered sources must be reconciled by meaning and provenance; do not rename R/T IDs or silently turn reconstructed descriptions into historical wording.

## Thirty owner-supplied capability areas

These 30 names are copied from the owner's clarification. The semantic class describes coverage by the **existing baseline wording**, independently of whether code/tests are complete. The owner-adopted extensions and R22 consolidation address current approved scope but do not retroactively change this historical R01–R19 semantic classification. Actual implementation, local, CI, hosted and UAT status resolves through [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) and [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv).

| # | Owner capability area | Semantic class | Existing R mapping | Current adopted/consolidated coverage | Reason / boundary |
|---|---|---|---|---|---|
|1|Agent discovery/inventory|Partially covered|R01 R08 R12|R20|Registry/activity/capability records do not explicitly require authenticated discovery or shadow-agent reconciliation.|
|2|Agent identity/unique identifiers|Fully covered by existing requirement|R01|Acceptance detail under existing R|Stable identity, ownership, deployment/version references and lifecycle are explicit; implementation acceptance is separate.|
|3|Internal agent defense|Fully covered by existing requirement|R05 R10 R16 R17|Acceptance detail under existing R|Current authority, credentials, stop and containment requirements apply to internal workloads.|
|4|External agent security|Partially covered|R01 R05 R11 R16|R01/R16 W02 criteria (R22 consolidated)|General identity/access controls exist; external open-issuer trust establishment is not explicit.|
|5|Agent Security Passport|Missing requirement|R01 R09|R21|No baseline wording requires a portable independently verifiable passport/history.|
|6|Organizational assurance|Missing requirement|R01 R09 R11|R21|Ownership/audit does not specify independent organization/representative review or OV classifications.|
|7|Delegated authority|Fully covered by existing requirement|R06|Acceptance detail under existing R|Restrictions, budget, depth and revocation are explicit. R06 is implemented and controlled local verification is recorded in the canonical register; original T acceptance, hosted validation and UAT remain open.|
|8|Open cryptographic verification|Partially covered|R01 R16|R01/R16 W02 criteria (R22 consolidated)|Authenticated deployment/credential requirements do not enumerate governed external issuer/JWKS/PoP trust.|
|9|Agent-to-agent authorization|Fully covered by existing requirement|R05 R06 R19|Acceptance detail under existing R|Parent/child delegation and untrusted-input restrictions supply the authority model, with original R06 acceptance still open despite controlled local verification.|
|10|Continuous zero trust|Partially covered|R05 R10 R16|R23|Fresh authority/credential checks exist semantically; current cybersecurity posture and intelligence invalidation require explicit coverage.|
|11|Security posture assessment|Missing requirement|R08|R23|Displaying activity/freshness is not a versioned evidence-based cybersecurity assessment requirement.|
|12|Threat intelligence|Missing requirement|R08 R13|R23|No baseline wording requires attributed expiring threat-intelligence ingestion/correlation.|
|13|Supply-chain cybersecurity|Missing requirement|R12 R16|R23|Connector/credential coverage does not specify dependency inventory or advisory/provider risk evidence.|
|14|Policy enforcement|Fully covered by existing requirement|R04 R05|Acceptance detail under existing R|Exact-action current policy and mandatory execution checks are explicit.|
|15|Actual business mutation prevention|Fully covered by existing requirement|R05 R07 R12|Acceptance detail under existing R|Controlled mutation entry, safe retry and all enabled routes are explicit acceptance obligations.|
|16|Human authorization|Fully covered by existing requirement|R04|Acceptance detail under existing R|Independent role/proposal-bound human decisions are explicit.|
|17|MFA|Partially covered|R04|Acceptance detail under existing R|Fresh MFA is an explicit W04 acceptance extension; it is not equivalent to multi-person approval.|
|18|Layered independent approvals|Fully covered by existing requirement|R04|Acceptance detail under existing R|Sequential/parallel, delegated and separation-of-duty approval requirements are explicit.|
|19|Emergency authorization|Requires clarification|R04 R17|Acceptance detail under existing R|Baseline product excludes emergency permission expansion. W04 authorizes restricted emergency review without overriding controls; preserve this distinction.|
|20|Credential/token lifecycle|Fully covered by existing requirement|R01 R10 R16|Acceptance detail under existing R|Binding, expiry/refusal, rotation and compromise/revocation are semantically covered; provider validation remains separate.|
|21|Autonomous incident containment|Partially covered|R10 R13 R17|Acceptance detail under existing R|Containment/recovery and durable workflow authority exist; policy-limited A/B/C autonomous response is an explicit W05 acceptance extension.|
|22|Notifications/escalation|Partially covered|R04 R08 R13|Acceptance detail under existing R|Alerts and workflow decisions exist; delivery acknowledgment, external verified stakeholders and provider failure need W05/W09 detail.|
|23|Cybersecurity audit|Partially covered|R09 R11|Acceptance detail under existing R|Audit/access requirements exist; versioned assessments, control catalogue, signed packages, reporting and sharing add W06 detail.|
|24|Forensic accountability|Fully covered by existing requirement|R09 R13|Acceptance detail under existing R|Attribution, independent evidence, durable receipt and uncertain outcome reconstruction are explicit.|
|25|Governed AI security workforce|Partially covered|R14 R19|R24|An optional read-only assistant and input boundary do not specify six persistent governed specialists.|
|26|SMB installation|Requires external validation|R12 R15 R16|R25|Technical conformance is covered; actual acceptable customer effort/onboarding acceptance requires observed customer use.|
|27|Commercial entitlements|Missing requirement|R11 R16|R25|No baseline requirement defines subscription/usage/billing transitions or mandatory-protection continuity.|
|28|Managed security services|Partially covered|R11|R25|Tenant/role isolation applies, but provider service enrollment/entitlement/explicit tenant grants are not defined.|
|29|Platform resilience|Partially covered|R07 R13 R18|Acceptance detail under existing R|Retry/durability/recovery exist; fair workload admission, backpressure, measurement and service objectives require W09 acceptance detail.|
|30|Backup/recovery|Partially covered|R18|Acceptance detail under existing R|Authority-safe restoration is explicit; backup procedures, restoration measurement and disaster recovery need W09 acceptance detail.|

| Semantic class | Areas |
|---|---|
|Fully covered by existing requirement|10|
|Partially covered|12|
|Missing requirement|6|
|Duplicate requirement|0|
|Requires clarification|1|
|Requires external validation|1|

No area was forced into “Duplicate requirement”: overlapping controls are not automatically duplicate business needs. These class counts do not establish a historical requirement total.

## Non-numerical release decisions

Missing historical numbering is recorded as historically unverified, not treated as an engineering stop. Functional gaps still matter: R01/R02/R06/R08 are implemented and controlled local verification is recorded in the canonical register; original T acceptance, hosted validation and UAT remain open; hosted authentication/enforcement, actual customer installation effort, commercial WTP, independent external review and UAT need their own evidence. Consent, approval, MFA, execution authorization and verified outcomes remain separate controls. Production release still requires all substantive mandatory gates and explicit owner approval.
