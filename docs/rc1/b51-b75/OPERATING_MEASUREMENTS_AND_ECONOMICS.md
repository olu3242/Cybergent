# Operating measurement, service objectives and economics

Prepared December 15, 2026 (America/Chicago) for B62/B71. The [single implementation register](../../B01-B20_IMPLEMENTATION_REGISTER.md) owns current completion/release decisions and [the owner action center](../EXTERNAL_BLOCKERS.md) owns unavailable infrastructure, providers and people. This package adds an offline analysis tool over the existing receipts. It creates no execution queue, customer charge, plan, entitlement or authority.

## B71 synthetic workspace economics

The [synthetic SMB journey](../../../tests/b21-b50-service.e2e.test.ts) now reads one aggregate SQL snapshot after the scheduler stops. The snapshot covers one disposable workspace from creation through the observation time. It contains the following operational counts. The [offline calculator](../../../scripts/operating-assurance.mjs) keeps measured values in `observations.metrics.tenantUsage` and monthly assumptions in `economics.variableCosts`. A dirty application checkout and an uncommitted analysis tool have separate indicators. Historical traces without these counters remain unmetered.

| Cost category | Recorded for one workspace | Assumed monthly basis in the [example scenario](B71_SYNTHETIC_SCENARIO.json) |
| --- | --- | --- |
| Infrastructure | Decision usage rows, including the protected subset | 1,000 samples of decision volume at $0.01 per decision. Actual compute allocation is unknown. |
| Storage | Logical JSON bytes for agents, events, evidence, workflow runs and steps | An average retained footprint of 30 sample equivalents at $0.001 per MiB-month. Indexes, shared overhead, backups and provider allocation are excluded. |
| AI | Fixture and provider call records, reported tokens and cost, unresolved calls and held budget | 1 million assumed tokens at $0.000010 each. A reservation is a budget hold. No provider bill is inferred. |
| Scheduling | Step claim records, including retries, and distinct ticks with claims | 1,000 samples of claim volume at $0.001 per claim. Idle ticks are outside this proxy. |
| Connectors | Configured connections and sync receipts | Maintain the observed connection count for a month at $15 per connection. Syncs cannot establish provider request volume. |
| Notifications | Delivery rows with accepted status and provider ID in the loopback fixture | 1,000 samples of acceptance volume at $0.01 per acceptance. Actual customer delivery remains unverified. |
| Support | Cases opened | 90 assumed staff minutes at $1.50 per minute. The case count does not establish elapsed staff effort. |

The example uses the lower end of the [BRD price hypothesis](../../BRD.md#3-market-hypotheses-unverified) divided by 12, or $2,000 per tenant per month. Ten active tenants, $12,000 in monthly shared overhead and every variable rate and multiplier above are illustrative assumptions. None establishes commercial viability or pricing approval. The fixed overhead excludes the modeled variable costs.

To reproduce the calculation, use a new `synthetic-smb-service.json` containing `measurements.tenantUsage` and choose an unused output path inside the repository.

```text
node scripts/operating-assurance.mjs --golden=<captured-journey> --assumptions=docs/rc1/b51-b75/B71_SYNTHETIC_SCENARIO.json --output=<new-analysis-file>
```

Each projected line requires `basis: "assumption"`, `monthlyQuantity: null` and a positive integer `assumedSamplesPerMonth`. The calculator requires the matching unit for each category. It checks the workspace and observation time against the footprint, requires all five tables for storage projections and rejects inconsistent counters. The storage calculation divides logical bytes by 1,048,576 and rounds the projected MiB-month quantity upward to six decimal places. The unchanged [unpriced template](OPERATING_ASSUMPTIONS.example.json) continues to preserve unavailable inputs.

The [deterministic arithmetic test](../../../tests/operating-assurance.test.ts) uses an invented fixture of ten decisions, one MiB, 96 claims, two connections and seven accepted notices. Under the declared assumptions, variable cost is $441.03 per tenant, contribution is $1,558.97 and break-even is eight tenants. A captured run uses its own counters, so its output can differ. Reconcile measured compute, retained storage, AI, provider, scheduler and notification charges, staffed minutes and paid revenue against owner-approved records for the same month before any commercial decision. Live charges, customer effort and willingness to pay remain unverified.

## Historical B51–B75 observations

The [sealed ending report](evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-operating-02/operating-assurance.json) was generated at `2026-12-16T03:25:19.589Z` using the committed analysis tool at **`23a27e9901580d629ee40ab1354feaee58429a4a`**. Its application observations and physical restore both belong to **`e14e50c9925e95936a37967dd20f9fa81c3d8acf`**, paired with I-WAY **`9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`**. This is later offline analysis of retained records, not an application rerun at the tool commit. Input paths, raw byte counts and hashes are recorded in the report; its own raw bytes are listed in the [write-once inventory](evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-operating-02/artifact-inventory.json).

| Actual PostgreSQL/loopback observation at e14 | Eligible sample and exclusions | Result and boundary |
| --- | --- | --- |
| Scheduler HTTP | 35 requests: 33 HTTP 200, 1 HTTP 401 and 1 HTTP 503; 34 authenticated receipts include the degraded 503 response | Authenticated latency median 39.323ms, p95 98.289ms; neither authentication nor availability success is inferred for all 35 requests |
| Runtime completion acknowledgments | 93 acknowledgments over the explicitly measured 2,835.466ms monotonic journey | Observed 32.799 acknowledgments/s includes rescheduling semantics; not business transactions, production throughput or capacity |
| Protected decision HTTP | 14 eligible observations; 0 deliberately held decision barriers excluded | Median 10.090ms, p95 44.261ms; local fixture identities and transport |
| Queue lag | 94 input rows; 92 eligible; 2 rescheduled rows excluded because their current due time follows the earlier claim | Median 124.575ms, p95 770.145ms; the two negative old-claim comparisons are not eligible latency samples |
| Claim execution | 94 input rows; 92 eligible; 2 lack both a value and required timestamp | Median 18.898ms, p95 62.670ms; the two missing observations remain unmeasured |
| Containment acknowledgment | 2 input rows; 1 eligible; 1 lacks acknowledgment timing | The one observed acknowledgment took 15.015ms; the missing acknowledgment stays unmeasured and cannot establish successful containment or T32 acceptance |
| Notification queue to fixture acceptance | 6 eligible observations | Median 42.5ms, p95 82ms; loopback sink acceptance, not customer delivery |
| Final queue snapshot | 7 scheduled rows; 0 due, leased, expired leases, retries, dead letters or approval-waiting rows | One final observed state; not a claim that future work or all failures are absent |
| Synthetic onboarding milestones | Monitoring 1,210ms; reviewed protection 3,086ms; signed audit 3,055ms | Harness milestones; actual customer effort remains null and no real integration-effort or onboarding SLO is inferred |
| Workspace-filtered footprint | 10 agents; 337 events; 98 evidence rows; 95 workflow runs; 111 workflow steps | Five-table logical JSON payload totals 536,958 bytes; not allocated database size, monthly growth or billed storage |
| Native physical restore | One 1,550,431-byte archive; 68 evidence rows recovered | Backup 1,963.019ms; restore to fenced review 8,223.888ms; one synthetic local rehearsal, not a hosted RTO/RPO guarantee |

The [raw synthetic journey](evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/synthetic-smb-service.json) and [archived physical restore receipt](evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-local-01/backup-recovery-report.json) retain the underlying evidence. The archive SHA256 is `883c00ae22ab487c58ffae3067bb8f773f3570351a9776649a3139fc29afa400`. Restore evidence also records 9 unconsumed and 1 already consumed archived claims denied, unresolved budgets/provider intent held, and Microsoft 365 optional permission observations cleared before reviewed recovery. These are controlled local assertions, not independent acceptance.

The ending economics calculation has **17 missing inputs**: revenue, active tenants, fixed overhead, and quantity/rate pairs for all seven variable cost categories. Provider-charged cost and actual customer-effort minutes are also unmeasured. Price, contribution, margin, allocated cost, break-even tenants and operating profit remain null; unknown values are not zero. No infrastructure allocation, invoice, paid model usage, support-time record, customer willingness to pay or commercial viability was established. Pilot, live enforcement and production remain **NO-GO**; hosted, actual human and independent-security acceptance are not inferred from this report.

## Reproducible measurements

`node scripts/operating-assurance.mjs` reads bounded JSON inside the repository, hashes each input and writes a new output exclusively. It records its actual tool hash, working head and whether the tool bytes belong to that head. A development invocation is not presented as frozen-source execution. An existing output is never overwritten. The tool aggregates supplied observations; it does not independently authenticate transport, signatures or business effects.

For an ending synthetic-SMB receipt, provide its actual path using `--golden=...`. For the physical restore report also provide `--restore=...` and its **actual execution source** using `--restore-source=<full SHA>`. Never substitute the current head for an older restore run. The full command shape is:

```text
node scripts/operating-assurance.mjs --golden=<actual-source-paired-JSON> --restore=<actual-restore-JSON> --restore-source=<actual-restore-execution-SHA> --assumptions=docs/rc1/b51-b75/OPERATING_ASSUMPTIONS.example.json --output=<new-versioned-output-JSON>
```

The optional golden measurement fields are `startedAt`, `completedAt`, actual monotonic `durationMs`, `onboardingStartedAt`, `monitoringReadyAt`, `protectionReadyAt`, `auditCompletedAt`, `stepTimings`, `containmentTimings`, `notificationTimings` and `finalQueue`. The existing `ticks` and `gatewayReceipts` supply actual HTTP durations and recorded runtime completion counts. Missing fields produce null/unrecorded metrics, not healthy zero values.

An actual `tenantFootprint` snapshot may supply workspace-filtered row counts and `octet_length(to_jsonb(row)::text)` totals for agents, events, evidence, workflow runs and workflow steps. The tool records each table and only totals all five when the complete set is present. These are logical JSON payload bytes; indexes, shared pages, TOAST allocation, Auth and billed storage remain excluded. A whole-database backup size or this five-table sample cannot be presented as actual per-tenant infrastructure allocation or a monthly storage bill.

Median uses the middle value or average of the two middle values. P95 uses nearest rank `ceil(0.95 × n)`. Every statistic records its sample count. Authentication-rejected probes are excluded from the authenticated-tick latency sample. Deliberate decision barriers are excluded from ordinary decision latency and counted separately. The observed runtime completion rate requires complete completion counters and an explicitly measured monotonic journey duration, including human waits and faults. SQL/source clocks and HTTP observation clocks are not mixed to manufacture that denominator. Runtime rescheduling acknowledgments are not business transactions. Repeated/backend/CI samples overlap and must not be combined as unique coverage.

| Source-qualified retained observation | Actual result | Interpretation |
| --- | --- | --- |
| 807621f / I-WAY92 flagship | 23 authenticated tick receipts; median83.83ms, p95531.42ms | Accelerated25ms harness and tiny synthetic workload; historical source only |
| Same807 trace | 68 completed/skipped claim observations; queue-lag median199.66ms, p951800.05ms | Claim observations, not unique business workflows or production queue capacity |
| Same807 trace | 7 protected decision HTTP observations; median36.56ms, p95411.77ms | Fixture identities, local HTTP/SQL; no live provider latency |
| ce0514c physical restore retained in the B21–B50 run-02 package | 1,483,163-byte archive; backup3675.05ms; restore to fenced review10205.20ms;66 evidence rows | Source is ce0514c, not the later capture-only d8d7b20 revision; no production RTO/RPO guarantee |

Sources: [807 raw trace](../three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/unattended-flagship.json), [historical numerical observations](../three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/operational-measurements.json), [ce0514c restore report](../b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/raw/restore.json), [source-chain proof](../b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/source-equivalence.json). New B51–B75 observations must keep their own actual source/window/environment and appear in the ending evidence index; these historical numbers are not a new run.

## Limits and proposed validation objectives

Existing enforced limits are capacity guards, not throughput promises: runtime dispatch clamps to50 claims and10 workers; default45 seconds, maximum55 seconds, cooperative dispatch budget; current reliability endpoint requests20 claims/5 workers with45 seconds remaining-stage budget and `maxDuration=60`; SQL workflow leases last two minutes. The prepared scheduler template is one minute. SDK request timeout8 seconds and protected capability maximum30 seconds stay security constraints, not availability guarantees. Sources: [runtime](../../../lib/workflows/runtime.ts), [reliability route](../../../app/api/internal/reliability/route.ts), [fair claim/lease SQL](../../../supabase/migrations/20261214172000_workflow_queue_fairness.sql), [staging scheduler template](../../../supabase/staging/scheduler.sql).

| Proposed objective for separately approved staging validation | Evidence basis / denominator | Approval and current status |
| --- | --- | --- |
| Decision HTTP p95≤1s over at least200 eligible ordinary requests at a declared tenant/concurrency mix | The historical seven-request p95 was411.77ms;1s is an engineering headroom proposal, not an inferred production percentile | Platform/security owner selects representative load, hardware and exclusions; NOT ESTABLISHED |
| Due-step p95 begins within two configured scheduler intervals under the same declared load; report maximum and all expired leases separately | Two intervals is a proposed one-missed-invocation tolerance. The accelerated25ms local harness cannot validate a hosted60s schedule | Platform owner; no hosted throughput or availability SLO established |
| Zero false “contained” or “recovered” outcomes when mandatory ACK/fresh authority is unavailable | Deterministic security invariant; count every tested refusal and ambiguous operation, rather than turning a missing receipt into success | Security owner/reviewer; T32 acceptance remains separate |
| Every provider invocation has current bounded authority and reserved worst-case token/cost capacity; uncertain calls keep capacity held | Count actual dispatched/reserved/uncertain/settled calls by provider policy version; fixture reservations are not paid usage | Model/finance owners approve live provider, rates and budget; UNVERIFIED LIVE |
| Restore remains fenced until quarantine/readback and separately reviewed recovery finish; report elapsed observations without an RTO guarantee | Physical synthetic rehearsal plus independent native-store replay checks | Platform/recovery owner chooses production RTO/RPO only after representative hosted rehearsal |

These are proposed validation criteria, not customer terms, an enabled hosted schedule, a staffed SLA or an accepted risk. A service tier must be constrained by the measured workload and actual provider quotas before any commitment.

## Explicit-input operating model

[The assumptions template](OPERATING_ASSUMPTIONS.example.json) deliberately contains null revenue, active tenant count and rates/quantities for infrastructure, storage, AI, scheduling, connectors, notifications and support. Unknown cost is never zero. Actual provider bills, infrastructure allocations, charged AI usage, human support minutes and customer price/WTP have not been supplied. Fill a separate approved scenario file; do not edit a retained evidence input.

All monetary inputs are integer currency micros in one stated currency. Quantities are nonnegative decimal strings with at most six fractional digits. Each input carries an opaque source reference and an explicit basis (`assumption`, `reported_invoice`, `reported_contract`, `reported_measurement` or `unavailable`). These are operator assertions, not authenticated invoices. Fixed platform overhead must be separated from per-tenant variable usage to avoid double counting. Billing, subscription and provider-budget state remain authoritative in their existing modules.

For monthly price `P`, seven declared per-tenant variable lines summing to `V`, fixed overhead `F`, and declared active tenants `N`:

- Contribution per tenant = `P − V`; contribution margin = `(P − V) / P` when `P > 0`.
- Break-even tenants = `ceil(F / (P − V))` only when contribution is positive.
- Allocated monthly cost per tenant = `V + ceil(F / N)`; operating profit = `N × (P − V) − F`.

Variable lines and fixed allocation round upward to whole currency micros. Missing required inputs leave affected results null; non-positive contribution has no finite break-even result. Safe integer/range checks reject silent overflow. Taxes, financing, acquisition, refunds and other unlisted obligations are excluded assumptions that the owner must add to its business case before commercial decisions. No result publishes a price, creates an invoice, charges a card, grants protection or validates BV-12.

## Ten-control review

| Control / requirement | Local implementation boundary | Remaining owner gap |
| --- | --- | --- |
| Identity — R01/R21 | Actual source and I-WAY pins and raw input hashes remain distinct from tenant/agent identity | Actual provider/organization assurance: identity owner |
| Scope — R02/R06 | Offline bounded input/output paths and seven explicit cost categories; no transport or worker authority | Real rate/usage allocation: platform/finance owners |
| Consent — R03 | No customer access or consent inferred from metrics/calculations | Actual pilot consent: customer/business owner |
| Approval — R04 | No price publication, invoice, proposal approval or recovery operation occurs | Actual service terms and separate release approval: owner |
| Enforcement — R05/R12 | Existing SDK/SQL/native gates unchanged; SLO targets cannot bypass deadlines | Hosted route conformance: platform/reviewer |
| Outcome — R08/R09 | Observed counts and missing values stay distinct; no positive effect inferred from a counter | Independent customer/provider results: operators/reviewer |
| Revocation — R16/R17 | Pending/uncertain outcomes are not averaged into successful containment | Real provider revocation: provider owner |
| Untrusted input — R06/R24 | Explicit decimal/integer validation, provenance and overflow checks; no code execution from inputs | Live model quality: model owner |
| Containment — R16–R18 | Read-only analysis creates no credential, grant or hold-clearance capability | T32 independent acceptance: reviewer/owner |
| Traceability — R08/R25 | Source-qualified input hashes, unchanged original scenarios and meaningful unit tests | Ending hosted/human/commercial evidence: named owners in the existing action center |
