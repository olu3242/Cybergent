# W07 AI workforce governance

SENTINEL, VERITAS, GUARDIAN, TRACE, AUDITOR and ORACLE have persistent, tenant-specific identities, responsibilities and advisory read scopes. They run on the existing Workflow OS. The agent inventory and Automations screen expose their lifecycle and execution history.

An authorized reviewer selects 1–50 evidence records from their workspace. Execution is limited to ten active jobs and 100 requests per rolling day per tenant. Context, requester membership, lifecycle, scope revision and lease are checked again before storing output. Pausing or retiring an identity fences queued work; retirement cannot reactivate the same identity.

Structured recommendations must cite supplied evidence IDs. Untrusted content cannot create tools or extend authority. Specialists cannot cast votes, approve themselves, revoke credentials, change policy, execute protected actions or delete forensic evidence. Deterministic controls retain those decisions.

The configured mode is a functional **deterministic fallback**. No live AI provider is configured or evaluated. Injected analyzer fixtures test output validation, prompt-injection requests, fabricated references and provider failure; these are controlled evaluations, not evidence of live AI quality or security. AI failure does not disable core enforcement.

Outputs preserve specialist identity, human requester, evidence attribution, mode and failure/fallback classification. Review each original evidence source before relying on an interpretation. Provider or model activation requires separately configured credentials, appropriate information-sharing authorization, actual live security evaluation and human oversight. Hosted validation and human UAT remain pending release gates.

See [the implementation specification](CONTINUOUS_SECURITY_AND_AUTHORIZATION.md) and `tests/workforce.test.ts` / `tests/workforce.e2e.test.ts` for exact contracts and local evidence. No independent cybersecurity certification is claimed.

B54 provider reservations use the existing private budget ledger and queue. The service-only reservation RPC returns a finite `authority_until` no later than the exact current lease, owner-approved workforce-control expiry and, for automatic origins, advisory-policy expiry. Current specialist context, actor membership and banned/deleted account state are checked when reserving. The existing configuration approval uses fresh MFA and a finite owner grant; it does not create a new ongoing ten-minute approval. No new provider or model is enabled.

The worker waits at most eight seconds for reservation. A lost, delayed, malformed or expired reply never starts an invocation or refunds an unrecorded reservation. A valid invocation is bounded to the smaller of the remaining authority and the configured timeout (at most ten seconds), with checks at entry and return. Missing output or late work retains worst-case token/cost holds until authorized reconciliation. Supporting tests are `tests/workforce-provider.test.ts` and `tests/workforce-program.e2e.test.ts`.

Reservation is an ordered authorization decision. A role, policy or account may change after that transaction and before or during an already ordered provider call; the current provider seam has no synchronous downstream fencing acknowledgment. The remaining client window is bounded as above, but abort does not prove a remote provider stopped or incurred no cost. Final analysis publication still rechecks current policy and lease. Live activation requires explicit review of this limitation and actual provider controls; these local bounds do not establish external revocation, live-model assurance or release acceptance.
