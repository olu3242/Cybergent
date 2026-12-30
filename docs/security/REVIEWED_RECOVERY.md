# Acknowledged containment and reviewed recovery

December 15, 2026 · controlled local implementation. Production, live enforcement and independent pilot remain **NO-GO**. Hosted validation is **BLOCKED**; original T32 remains **PARTIAL / UNACCEPTED**. Internal agent reviews do not supply independent acceptance.

Suspension closes new claims immediately. Contract 3 still requires a reserved claim, fresh one-use final admission and atomic downstream consumption. Containment succeeds only after the authenticated receiver commits its hold and returns matching signed readback. Previously committed effects retain immutable receipts and reconcile without repetition.

Recovery adds control protocol 1 in SDK 0.4. Execution and fencing remain contract 3. Recovery messages never authorize a business operation.

```mermaid
stateDiagram-v2
    [*] --> Held: Local suspension
    Held --> Contained: Signed downstream hold acknowledgment
    Contained --> Review: Rotate material, refresh source, validate held readiness
    Review --> Pending: Two independent exact fresh MFA reviews
    Pending --> Pending: Missing acknowledgment; admission closed
    Pending --> Reassessment: Exact authenticated release readback
    Reassessment --> Protected: Fresh posture and new action authority
    Reassessment --> Held: Risk or source failure
```

Readiness is assessed while the agent remains suspended. Only expected lifecycle/incident findings are permitted; other risk, uncertain outcomes, stale source, missing identity or disconnected mandatory coverage block recovery. Rotation copies one prior unexpired root delegation without expansion and revokes other credentials. Test evidence must postdate the selected credential and bind its exact ID and current security revision. The optional durable validation job authenticates a held receiver inspection. Its limited scope does not establish provider remediation, independent certification or successful future execution.

Two different current owner/security administrators review the exact scope hash with fresh MFA. One person cannot fill both slots. The window is bounded by both MFA timestamps and proposal expiry. Role removal/change, verified MFA revocation, account identity/confirmation changes, banning or deletion irreversibly expire pending authority. Regranting roles or reenrolling factors does not revive old reviews.

Release reserves an epoch greater than the local epoch and authenticated remote floor while retaining the local hold. Its signed command binds the complete sorted tenant/actor/receiver-generation set. Missing, additional or changed bindings, stale generations, conflicting replay and wrong epochs fail closed. I-WAY and the reference ledger rotate receiver generations on database open, preventing an old release from matching a restored historical epoch. Raw I-WAY restoration registers a deny-only SQL guard and retains holds.

Only final completion's private backend/transaction/proposal/agent/epoch guard can clear the local sticky hold. Ordinary SQL and session settings cannot enable it. Completion rechecks the current lease, facts, accounts, roles, reviews and exact fresh acknowledgment. Downstream release burns old grants and clears old assignment/deployment references. Fresh normal assessment and new scoped assignment, consent, budget, approvals and admission remain necessary.

There is no distributed transaction. Downstream release can commit while its response is lost or local completion is rejected. The proposal remains `pending_ack`; the UI treats earlier containment timestamps as historical and reports the current downstream hold as unconfirmed. Local admission stays closed. Exact retries return current readback only while the release remains unsuperseded. Changed holds, generations or authority require reconciliation and, where necessary, a new acknowledged hold and fresh review. Committed receipts are never undone or duplicated.

All jobs use the existing PostgreSQL workflow queue. Only server configuration selects workspace/connection endpoints and separate control keys. HTTPS or controlled local loopback, fixed paths, bounded bodies, no redirects and short timeouts constrain dispatch. Missing configuration retries without claiming success. Reusable secrets do not enter client props or evidence.

Implementation: `20261215165310_b34_conformance_recovery.sql`, `lib/workflows/agent-recovery.ts`, `lib/integrations/operations-protocol.ts`, `lib/integrations/recovery-dispatch.ts`, scoped recovery API/console, I-WAY recovery receiver and `examples/reference-ledger.ts`. Exact source pins and receipts belong to the [single register](../B01-B20_IMPLEMENTATION_REGISTER.md) and [RC10 index](../rc1/RC10_EVIDENCE_INDEX.md).
