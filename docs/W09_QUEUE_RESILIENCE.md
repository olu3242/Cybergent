# W09 workflow admission and resilience

Current implementation and local/CI/hosted/UAT evidence: [authoritative B01–B20 register](B01-B20_IMPLEMENTATION_REGISTER.md).

Migration `20261214172000_workflow_queue_fairness.sql` extends the existing `claim_workflow_steps` function. It introduces no second scheduler, queue service or orchestration runtime. Existing handlers, durable steps, retry limits, lease tokens and completion fencing remain authoritative.

The claimant still fills up to the requested batch, bounded at the existing 50-step maximum, and recovers at most 100 expired leases per call. It does not impose a hard per-tenant cap that leaves capacity unused when only one tenant has work. Per-workspace ranks distribute a batch across ready tenants before taking another round from a flooded tenant. Persisted claim timestamps rotate equal-priority one-item batches across tenants.

Within a tenant's turn, priority derives from actual registered workflow and database facts: critical incident containment, expiring approval/emergency deadlines, other containment, security reassessment, then ordinary work. Caller-supplied task text cannot set priority or expand authorization. Work waiting at least five minutes receives a starvation-prevention turn when its workspace has not been served in the last 30 seconds. Serving that workspace resets the promotion, so an old background backlog cannot permanently outrank newly arrived containment.

These time thresholds are local scheduling defaults, not production response-time objectives. Queue depth, tenant count, worker capacity, database contention and handler duration still determine elapsed processing time. Production service objectives require measured hosted workloads and owner acceptance.

Expired-lease recovery also uses workspace rounds. A retry receives a fresh lease and retains its attempt history. Exhausted attempts fail the step and settle the existing run. `FOR UPDATE SKIP LOCKED` remains on the actual step rows; independent workers cannot reserve the same step. Completion still requires the matching, unexpired lease token, and interrupted work cannot use a superseded token to modify state.

`tests/workflow-fairness.e2e.test.ts` verifies a flooded tenant cannot monopolize a batch, full batch capacity remains available, small batches rotate tenants, actual critical/deadline work receives priority, aging does not starve containment, and expired leases recover with fencing. A separate two-session PostgreSQL case verifies concurrent workers claim disjoint steps while both serve an independent tenant. PGlite alone does not count as this concurrent-worker evidence.
