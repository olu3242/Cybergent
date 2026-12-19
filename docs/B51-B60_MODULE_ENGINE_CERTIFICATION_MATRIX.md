# B51–B60 module and engine certification matrix

B51–B60 uses the [canonical 16-column module and engine matrix](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md#module-matrix). Its 20 module rows and nine logical domains retain their identifiers. Each row specifies the actual interface and backing data, configuration, trigger, workflow ownership, authorization, local and hosted E2E status, recovery evidence and outstanding work. [Engine domain criteria](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md#engine-domains-and-execution-boundaries) · [Source-specific changes](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md#continuation-changes)

## How B60 scenarios use the canonical rows

| Module group | Canonical rows | B60 families exercising the group |
| --- | --- | --- |
| Security overview, setup, billing, support, settings | M01–M05 | 1 lifecycle, 2 module/engine certification, 3 roles, 15 commercial, 20 browser/gates |
| Registry, external verification, passports, posture | M06–M09 | 2 modules/engines, 8 identity, 9 enforcement, 12 connectors |
| Policies, approval inbox, automations, workforce | M10–M13 | 2 modules/engines, 4 three OS layers, 5 specialists, 6 approvals, 7 scheduler, 9 policy, 14 live advisory, 19 workload |
| Activity, incidents, notifications | M14–M16 | 2 modules/engines, 6 approvals, 11 receipts, 13 recovery, 17 audit, 20 browser |
| Evidence, integrations, gateway keys, people/security | M17–M20 | 2 modules/engines, 3 IAM, 10 native I-WAY, 11 receipts, 12 connectors, 16 keys, 17 exports, 18 restore |

The B60 denominator is 20 complete hosted families. B60 family 2 alone requires all 20 modules and nine domains. Workflow OS, Runtime OS and Flow Orchestration OS share PostgreSQL and are traced separately under B60 families 4–7. One family may exercise multiple rows. Count a family once after all of its required predicates have evidence. [B60 acceptance ledger](B51-B60_HOSTED_CERTIFICATION_REPORT.md) · [Separate implementation, automation, local, hosted and human denominators](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md#coverage-and-denominators-at-handoff)

The repository maps 20/20 modules and 9/9 engine domains. Whole-module authenticated hosted certification remains **0/20**, whole-domain certification **0/9**, and complete B60 hosted families **0/20**. At corrected candidate `399a0bd9`, 13/13 direct Auth/PostgREST checks passed across two synthetic workspaces. They cover persisted setup (M02), idempotent support case creation and readback (M04), and owner membership and cross-tenant denial (M20). End-to-end UI operations, eight-persona coverage and the remaining module workflows still require their own receipts. [Hosted execution receipt](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-execution.json) · [Current implementation register](B51-B60_IMPLEMENTATION_REGISTER.md)

The post-deployment pass exercised each canonical module entry with an authenticated staging tenant. Empty lists are observed results on that fixture. More extensive acceptance still requires protected UI interactions, applicable mutations, engine execution and recovery for each row. The receipt identifies the actor, workspace, request IDs and observation for each operation. [Per-module hosted evidence](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-module-read-evidence.json)

Against the complete module criteria, documented implementation is 0/20 (0%), whole-module local E2E is 0/20 (0%), whole-module hosted E2E is 0/20 (0%) and designated human acceptance is 0/20 (0%). Complete configuration automation is 0/11 (0%). Against the narrower inventory criteria, routes and data paths are mapped for 20/20 modules and 9/9 domains (100% each). [Criteria and denominators](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md#coverage-and-denominators-at-handoff)

| Module | Observed hosted backend result | Module | Observed hosted backend result |
| --- | --- | --- | --- |
| M01 Security overview | Scoped overview rows | M11 Approval inbox | Empty pending queue |
| M02 Workspace setup | Onboarding state | M12 Automations | 17 definitions, 16 active, runtime state |
| M03 Billing and entitlements | Commercial report | M13 Security workforce | Six specialists and workforce state |
| M04 Support | Synthetic case persisted, routed, reviewed and resolved with history | M14 Activity timeline | Tenant events |
| M05 Workspace settings | Settings revision 1 | M15 Incidents and containment | Empty incident list |
| M06 Agent registry | Scoped agent records | M16 Notifications | Inbox and preference update, readback and restoration |
| M07 External verification | Empty issuer and handshake lists | M17 Audit and evidence | Empty evidence list |
| M08 Security Passports | Agent selection and empty export list | M18 Integrations and coverage | Empty connection list |
| M09 Continuous posture | Selected agent posture | M19 Gateway keys | Empty key list |
| M10 Policies and guardrails | Active policy version 1 | M20 People, roles and security | Owner membership, synthetic MFA, bounded auditor grant and revocation |

For family 18, the initial target-derived logical restore matched row counts and content for 65 tables and the seven historical application migration records. After the atomic 7-to-65 hosted migration, readback accounted for all eight originally populated tables and six sequences. Physical hosted recovery and independent human acceptance remain open. [Logical backup and isolated restore](rc1/b51-b75/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/staging/target-derived-logical-recovery.json) · [Hosted data readback](rc1/b51-b75/evidence/399a0bd9b65d0a51b2eee53d62bd188cf726fa86/staging/hosted-execution.json)
