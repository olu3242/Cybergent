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

The repository maps 20/20 modules and 9/9 engine domains. Authenticated hosted certification remains 0/20 modules and 0/9 domains. For family 18, an isolated restore of the staging logical backup matched row counts and content for all 65 captured tables, the seven application migration records, the three managed-service migration histories, ordinary triggers, constraints and RLS policies. No hosted application scenario earned a pass from these checks. Deployment, physical recovery and independent human acceptance retain their own evidence requirements. [Logical recovery receipt](rc1/b51-b75/evidence/b5429566ebaa7ac130bb34aa68e84692d4731a10/staging/target-derived-logical-recovery.json) · [Current implementation register](B51-B60_IMPLEMENTATION_REGISTER.md) · [Original E2E report](B22-B30_MODULE_ENGINE_E2E_CERTIFICATION_REPORT.md)
