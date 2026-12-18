# B51–B60 evidence index

This edition uses the same candidate and durable evidence collection as B31–B40. The numerical acceptance targets in the mandate require separate denominators. The [canonical execution index](B31-B40_EVIDENCE_INDEX.md) supplies the exact candidate, native I-WAY pin, CI and test counts. The [B60 hosted report](B51-B60_HOSTED_CERTIFICATION_REPORT.md) retains the new scenario ordering.

| Evidence | Actual scope and provenance |
| --- | --- |
| Staging access | User-supplied `fnihmhirznwmvdvbmkbe` matches historical Cybergents staging. Four connector inventories and one CLI inventory had no matching entry. Direct OLU project lookup returned permission denied. The protected app health probe separately identifies the earlier deployed SHA. |
| Module and workflow accounting | Inventory includes 20/20 modules, 9/9 domains, 3/3 OS layers, 6/6 identities and 12/12 duties. Selected authorization tests represent all 8 personas. Whole-module implementation and local acceptance require every documented operation. [Module criteria](B51-B60_MODULE_ENGINE_CERTIFICATION_MATRIX.md) · [Automation and configuration criteria](B51-B60_WORKFLOW_AUTOMATION_MATRIX.md) |
| Local workload | Three concurrent native PostgreSQL connections, 96/24/8 arrivals per round, four claims per batch and a 60-second target. The sequence checks unique completion, terminal receipts and each tenant’s count. [Security and reliability](B31-B40_SECURITY_RELIABILITY_REPORT.md) |
| Recovery | The archive and restored copy undergo manifest verification. A new data directory boots, quarantines the restored database and verifies tenant ACLs, preserved case and fenced workflow. The logical rehearsal checks the evidence chain and stale authority separately. [Recovery operations](B31-B40_STAGING_OPERATIONS_RUNBOOK.md) |
| Human and provider evidence | Actual hosted model calls, downstream provider mutations, T28 participants and formal T32 acceptance have no new receipts. Billing and provider tests use synthetic inputs. Real account charges and production capacity remain unmeasured. |

The release owner needs authenticated infrastructure access, a staged migration and recovery rehearsal, an exact-source deployment and actual scenario receipts before reconsidering hosted execution. An approved project connection is a prerequisite to that sequence. [Staging handoff](B51-B60_STAGING_OPERATIONS_RUNBOOK.md)
