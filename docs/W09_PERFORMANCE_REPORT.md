# W09 controlled performance and recovery observations

The executable measurement is `tests/performance.e2e.test.ts`. Run it against actual isolated PostgreSQL with:

```powershell
$env:CG_TEST_DATABASE_URL='postgresql://cybergents_test@127.0.0.1:55439/postgres'
npx vitest run tests/performance.e2e.test.ts
```

The test writes `.verification/performance-postgresql.json`; the final-schema run is preserved in [the PostgreSQL performance report](evidence/performance-postgresql.json). The PGlite backend writes a separately named report and is never presented as hosted PostgreSQL performance. Three checks passed against local PostgreSQL 18 on 2026-12-14, including a rerun after assignment and provider-dependency source freeze. Results are observations, not service objectives.

The pure deterministic engine measures 10,000 alternating allowed and denied protected load assignments after 500 excluded warm-up calls. Exactly 5,000 allowed and 5,000 blocked outcomes are asserted. This isolates the existing engine and excludes HTTP transport, cryptographic identity verification, database acquisition and provider execution.

The workflow measurement uses actual migrated security-assessment and containment functions through the existing lease-based Workflow OS runtime. A critical permission finding invalidates posture, queues reassessment, creates an incident, applies an explicitly authorized Category B response, suspends the agent, revokes its local credential and creates the durable notification. The timer ends only after actual lifecycle/credential enforcement state is verified. MFA claims are controlled fixtures; no live identity-provider validation is implied.

Notification timing stops at the durable outbox. External delivery is unmeasured without provider credentials. The interrupted-job measurement claims a real assessment lease, forces its expiry to avoid a two-minute test wait, recovers the durable step and proves the abandoned lease is fenced. Its elapsed time excludes the configured lease timeout.

Use the JSON report for the exact current observations. A single process, one agent and a tiny synthetic database cannot establish queue capacity, noisy-neighbor isolation, tail latency under load, production revocation bounds or availability. Before setting service objectives, run a representative multi-tenant workload with network failures, provider response distributions, realistic database size, configured connection-pool limits, independent delivery confirmation and repeated recovery exercises.
