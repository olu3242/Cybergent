# Cybergents engine design upgrade
Version 0.2 · Connector credential containment and verified recovery

## What informed the design

Jeff Liford's CUES recovery session emphasizes isolated credentials, recovery drills, and validating trust after an incident. His public LinkedIn material also emphasizes identity hardening, segmentation, tested backups, and minimum viable operations. Those principles motivated this upgrade. The specific grant fencing and restart protocol below are Cybergents design decisions. [CUES session](https://www.cues.org/professional-development-and-events/virtual-classroom-disaster-no-one-planned-cu-recovery-times) · [Jeff Liford public profile](https://www.linkedin.com/in/jeff-liford-67002770)

The MCP authorization design uses resource-bound credentials, verifies the intended audience, and keeps authorization for downstream calls separate. [MCP authorization security considerations](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/basic/authorization/security-considerations.mdx)

## Three layers of authority

| Layer | Identity and credential | Enforcement requirement |
|---|---|---|
| Agent to Cybergents | Authenticated workload identity bound to one deployment | Resolve agent, environment and assignment server-side. Verify current deployment status and operation scope. |
| Cybergents to tool adapter | Short-lived grant bound to the deployment, exact action, adapter audience, environment and current revocation generations | Recheck fresh policy, consent, approvals and current generations before reserving a logical operation. A grant may never expand credential or assignment scope. |
| Tool adapter to provider | Separate connector identity scoped to a workspace, environment, integration and permitted operations | The adapter obtains provider credentials outside the agent runtime. Use short-lived credentials where the provider supports them. Never put credentials in model context, event payloads or approval records. |

Registry additions per connector operation include owning team, credential type and opaque key reference, rotation status, last verified time, provider revocation capability, observed revocation delay, read and write coverage, and independent evidence source. Use provider-supported identity and audience checks for remote MCP connectors. Reject tokens issued for a different resource. Acquire a separate downstream credential for downstream operations.

For long-lived provider credentials, require an isolated account with restricted permissions, an explicit rotation owner and interval, and a tested way to revoke or disable the credential. If the critical operation cannot meet the required containment coverage, allow only a narrower operating scope permitted by policy, such as ingestion from a separately trusted read-only source.

## Containment and restart state machine

| State | Admission rule | Required evidence |
|---|---|---|
| **Normal** | Current authority and coverage required for each governed action | Grant, policy and action receipt |
| **Contained** | Block new actions in the affected scope and increment its revocation generation | Incident ID, scope, operator, timestamp and generation change |
| **Recovering** | Keep governed actions blocked. Allow only independently authorized diagnostic access from trusted identities | Connector acknowledgments, provider credential status, reconciliation queue |
| **Ready for review** | Stay blocked pending authorized review | Verified credential replacement or revalidation, consistent policy and decision records, classified in-flight outcomes, successful control checks, reviewable gaps |
| **Resumed** | Re-admit the reviewed scope with fresh grants and current decisions under a new activation generation | Reviewer, scope, release conditions and new generation |

Contain at the smallest scope supported by verified topology, such as one connector binding, deployment, or workspace. Broaden the scope when shared credentials or unclear dependencies prevent reliable isolation. Fence grants with current generations for the applicable deployment and connector scopes. Keep the incident hold and generations in an independently verified control record. A restored authorization database can never clear the hold or lower a generation. If fresh authoritative state cannot be verified, governed execution stays blocked. The final check and reservation serialize against containment at the enforcement boundary. An operation that already crossed that boundary can still commit downstream.

Stop and recovery acknowledgments record four distinct facts: local admission is blocked, the connector acknowledged, the provider credential was independently verified revoked or disabled, and the downstream outcome was reconciled. A missing provider acknowledgment remains unresolved even if the local admission block succeeded. Reconcile unknown operations by stable logical operation ID before retry. On resume, reassess current consent, approval, policy and scope. Repeat approvals or consent when policy, validity, integrity, or scope requires it.

During containment, show status and evidence from independently trusted read-only sources where available. Mark unavailable or untrusted feeds and show the last verified time. Provide a named manual handoff for affected work with operational urgency. Log the decision and reconcile any manually completed changes before allowing related agent retries.

## Synthetic I-WAY exercise

GUARDIAN has an approved reassignment for synthetic load LW-1042. The dispatch adapter reports a suspected credential compromise after an update may have been sent but before the dispatch response arrives.

1. Contain the dispatch credential binding. Block fresh governed updates using that binding and retain operator access to trusted evidence.
2. Record the original write as unknown. Resolve it through a trusted dispatch record using its logical operation ID.
3. Replace or independently verify the dispatch identity, confirm provider-side revocation where available, and verify the restored control state. Attempt admission using an old grant and require an explicit refusal.
4. Have the authorized reviewer reopen only the validated scope. Issue a fresh grant only for eligible work. Verify that there is one downstream effect if the original update committed, and zero duplicate effects.

This scenario and tests T30–T37 are design fixtures. No runtime execution has been performed.
