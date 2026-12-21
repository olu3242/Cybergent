# W03 continuous posture and W05 containment operations

Local implementation and synthetic PostgreSQL verification exist. Hosted provider enforcement, delivered notifications and required human UAT remain separate release gates. See [the implementation specification](CONTINUOUS_SECURITY_AND_AUTHORIZATION.md) for contracts and test references.

The existing Workflow OS owns assessment and incident-containment jobs. Configure its authenticated reliability scheduler; inspect workflow failures, recovered leases and notification-delivery status in the existing Automations and Notifications screens. A queued notice is not proof of delivery.

Assess: ingest authenticated source evidence, inspect the agent profile's independent identity/authority/posture/confidence classifications, and request reassessment when needed. Material security changes invalidate the current revision immediately. Expired or insufficient assessments block protected execution. A low observed risk result describes bounded evidence, not verified safety.

Contain: an owner/security administrator must first authorize a bounded response policy with fresh MFA, severity threshold and explicit expiry. The worker then suspends the actual agent and revokes its local credentials atomically. Read the resulting evidence and denied subsequent access; an incident status by itself is insufficient. Without current response authority, the worker escalates to people. Provider revocation and connector acknowledgement remain independently unverified until their own evidence exists.

Recover: investigate the original finding, reconcile all in-flight/unknown business outcomes, remediate the cause, rotate affected credentials, and independently verify the intended connection/scope. Preserve old credential revocations and execution-attempt records. Submit remediation/recovery evidence; do not restore old grants or silently clear unknown outcomes.

Close: incident closure requires linked verified remediation and recovery evidence. Resolve findings through the reviewed finding workflow. An authorized administrator may then reactivate only the validated scope with new credentials. Reactivation queues a fresh assessment; subsequent protected work still requires current identity, delegation, policy, approvals, posture and a new one-use claim. Automatic reactivation is unavailable.

Supply-chain/provider observations remain source-attributed evidence. Missing or expired configured evidence is a visibility limitation. Independent provider reputation, security certification and actual external credential revocation are not inferred from internal tests.
