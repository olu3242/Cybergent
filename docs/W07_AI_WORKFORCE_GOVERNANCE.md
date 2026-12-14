# W07 AI workforce governance

SENTINEL, VERITAS, GUARDIAN, TRACE, AUDITOR and ORACLE have persistent, tenant-specific identities, responsibilities and advisory read scopes. They run on the existing Workflow OS. The agent inventory and Automations screen expose their lifecycle and execution history.

An authorized reviewer selects 1–50 evidence records from their workspace. Execution is limited to ten active jobs and 100 requests per rolling day per tenant. Context, requester membership, lifecycle, scope revision and lease are checked again before storing output. Pausing or retiring an identity fences queued work; retirement cannot reactivate the same identity.

Structured recommendations must cite supplied evidence IDs. Untrusted content cannot create tools or extend authority. Specialists cannot cast votes, approve themselves, revoke credentials, change policy, execute protected actions or delete forensic evidence. Deterministic controls retain those decisions.

The configured mode is a functional **deterministic fallback**. No live AI provider is configured or evaluated. Injected analyzer fixtures test output validation, prompt-injection requests, fabricated references and provider failure; these are controlled evaluations, not evidence of live AI quality or security. AI failure does not disable core enforcement.

Outputs preserve specialist identity, human requester, evidence attribution, mode and failure/fallback classification. Review each original evidence source before relying on an interpretation. Provider or model activation requires separately configured credentials, appropriate information-sharing authorization, actual live security evaluation and human oversight. Hosted validation and human UAT remain pending release gates.

See [the implementation specification](CONTINUOUS_SECURITY_AND_AUTHORIZATION.md) and `tests/workforce.test.ts` / `tests/workforce.e2e.test.ts` for exact contracts and local evidence. No independent cybersecurity certification is claimed.
