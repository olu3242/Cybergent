# Operating measurement, service objectives and economics

Prepared December 15, 2026 (America/Chicago) for B62/B71. The [single implementation register](../../B01-B20_IMPLEMENTATION_REGISTER.md) owns current completion/release decisions and [the owner action center](../EXTERNAL_BLOCKERS.md) owns unavailable infrastructure, providers and people. This package adds an offline analysis tool over the existing receipts. It creates no execution queue, customer charge, plan, entitlement or authority.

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
