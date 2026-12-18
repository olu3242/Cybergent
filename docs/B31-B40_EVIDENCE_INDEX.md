# B31–B40 verification evidence

### Development receipts

| Observation | Evidence and attribution |
| --- | --- |
| Existing protected app and requested project | [Sanitized deployment, HTTP health, environment key names and inventory](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/hosting-observation.json). OLU denied access to the supplied historical project. The CLI listed five entries with no match. |
| Pinned I-WAY regression | 807 passed, 0 failed, 0 skipped. [Native checkout transcript](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-iway.log) |
| Worker and posture | [Before correction](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-b40-notice-before.json) and [35 focused passes](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-b40-runtime-focused.json). Includes indeterminate recipient recovery and credential-limited posture. |
| Personal inbox | [Initial three passing cases](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-b40-inbox-final.json) and [37 passing authorization/visibility cases](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-b40-external-notice-final.json) after the same-tenant recipient privacy correction. |
| Gateway keys | [Preserved fixture failure](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b38-gateway-expiry-focused.json) and [42 focused passes](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b38-gateway-expiry-regression.json). |
| Support and settings | [Support and preview verifier, 14 focused passes](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-support-and-preview.json). [Desktop](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/settings-browser/desktop.json) and [mobile](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/settings-browser/mobile.json) settings receipts include synthetic owner and auditor UI operations. |
| Native PostgreSQL | [60-second workload](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/queue-benchmark.json), [successful physical restore](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/physical-recovery.json), and earlier [first](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-physical-01.log) and [second](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/development/b31-physical-02.log) failed rehearsal processes. The second restored data, then exited on a Windows cleanup error. The successful run verified scratch cleanup. |
| Intermediate CI at `1f847b2` | [Main suite](https://github.com/olu3242/Cybergent/actions/runs/50408566987) and [browser suite](https://github.com/olu3242/Cybergent/actions/runs/50408566972) failed on a missing expiry-filter operation in the SQL-backed test transport. Dependent browser cases lacked their business lifecycle checkpoint. |

Development observations were taken at different points in the working tree. The directory name identifies the starting baseline.

The starting revision is `53849451d09fcf5721f7acf9feb93a756536858c`. The compatible I-WAY revision is `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. The preceding local and hosted evidence retains its original source and environment. [B22 historical evidence](B22-B30_EVIDENCE_INDEX.md)

| Starting verification | Result |
| --- | --- |
| Windows default run | 781 passed, 0 failed, 8 native-only skipped. The chain checked SDK compatibility, TypeScript, migrations, 42 named DB checks and a production build. The concurrent working tree was used for the local command. Exact-source CI independently completed. [Reporter](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/baseline/regression-default.json) · [Transcript](rc1/b31-b40/evidence/53849451d09fcf5721f7acf9feb93a756536858c/baseline/verify-default.log) |
| Coordinated exact-SHA CI | Success. Includes the pinned I-WAY checkout, SDK/typecheck/build, default and native PostgreSQL suites, lint and artifact collection. [CI run](https://github.com/olu3242/Cybergent/actions/runs/50404417113) |
| Exact-SHA browser CI | Success. Includes controlled desktop/mobile and accessibility assurance. [Browser run](https://github.com/olu3242/Cybergent/actions/runs/50404417125) |
| Owner mandate provenance | Unified B22 SHA-256 `d0e88f77e21669b4ca941a5959ec2e960ee29ae17279db9394710a018448a385`. The byte-identical B31 copies have SHA-256 `06a7e320c465d65a920531429e648adbc4c812c62e531fb0de5a45f019032e77`. [B22 mandate](mandates/B22-B30_UNIFIED_FUNCTIONAL_PLATFORM.md) · [B31 mandate](mandates/B31-B40_OPERATIONAL_HARDENING.md) |

Use the [module/engine matrix](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md), [workflow matrix](B31-B40_WORKFLOW_AUTOMATION_MATRIX.md), [B40 hosted ledger](B31-B40_HOSTED_CERTIFICATION_REPORT.md) and [B22 local/hosted crosswalk](B22-B30_MODULE_ENGINE_E2E_CERTIFICATION_REPORT.md) to interpret individual results. Counts from focused tests, full suites and repeated CI runs overlap.
