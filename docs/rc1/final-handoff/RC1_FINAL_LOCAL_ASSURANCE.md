# RC1 final local assurance and release handoff

Starting evidence commit: `fd001fe9cac22b224a62b9926d4100ec64019c08`. Corrected compatible application pair: **Cybergents `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`**. The prior implementation `e30e6114a66a3c6f88adffa13e4e43a504911042` and evidence package remain immutable historical support. The new application candidate changes only Git checkout policy: SQL migrations must be LF on Windows. All42 committed SQL blobs, application authorization/control code, SDK0.3.0 and wire3 are unchanged. The final descendant handoff commit also contains a separately hashed read-only preflight utility and these documents; old CI is never substituted for that new tooling head.

## Actual local work and confirmed defect

A fresh detached Windows clone at e30 installed both lockfiles and passed SDK provenance, then failed database bootstrap with `admission freshness extension marker missing`: Git had written42 SQL files with CRLF, and the function-definition patch marker requires LF. Protocol tests passed5; two SQL-dependent suites failed setup and24 tests were skipped. This is a confirmed clean-checkout portability/reproducibility defect, not evidence of an authorization bypass or an invalid earlier Linux/LF run. The failed [report](evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-before-lf.json) and log are retained.

The `.gitattributes` correction enforces `supabase/migrations/*.sql text eol=lf`, without editing published SQL. A **new** isolated clone with explicit `core.autocrlf=true`, separate lockfile installation and no shared node_modules produced42 LF SQL files. All29 focused protocol/SQL/actual I-WAY boundary tests passed on PGlite and real PostgreSQL; all42 migrations and42 named database checks passed on both. [Actual reproduction receipt](evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-reproduction.json). These backend repeats overlap the existing320 and are not58 additional tests.

Corrected-source [CI49463941382](https://github.com/olu3242/Cybergent/actions/runs/49463941382) passed at the exact new pair:315 default passes+5 PG-only skips,320/320 PostgreSQL,801/801 I-WAY,42 migrations/42 checks, SDK/type/lint/build and five-file artifact upload. [Actual CI receipt](evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/source-ci.json). Full unchanged local suites were not repeated solely for reporting. Unique baseline composition remains99 unit,198 database/workflow,15 cross-application,3 performance and5 controlled AI tests.

## Real Auth, people and execution limits

The [15-item Auth/MFA matrix](../gap-closure/AUTH_MFA_ASSURANCE.md) separates controlled fixtures, actual local provider, hosted provider, actual human UAT, blocked and untested results. No approved healthy local Auth/PostgREST/TOTP/mail environment was demonstrated at inspected contexts/configurations/loopback ports. Installed executables or a test PostgreSQL listener are not Auth. The new read-only preflight reports actual source/SDK checks and names-only configuration/listener observations, then **exit2/BLOCKED** for unperformed provider/human evidence. It starts no service, reads no populated secret file and performs no login/MFA action. Help and invalid-input behavior were executed; no provider/human result is invented.

The prepared [T28 sandbox](../gap-closure/T28_LOCAL_SANDBOX.md) has one ordered startup procedure,17 workflow steps, separate business-owner/operator runbooks, reset/cleanup/troubleshooting and unsigned acceptance forms. Actual participants, role-separated provider subjects, independent authenticators and sign-off remain required. No reviewer/customer was contacted and no infrastructure, hosted test, paid service, merge or live enforcement was activated. The local PostgreSQL instance used for verification was stopped afterward.

The [T32 kit](../gap-closure/T32_PREDICATE_REVIEW.md) includes exact source/wire/SDK assumptions, diagrams, threat model, pinned source lines, synthetic inputs, commands, expected/actual results, predicate matrix and unsigned reviewer/acceptance forms. A successful engineering reproduction is not an independent review. T32 remains PARTIAL/UNACCEPTED and release-blocking.

## Control review

| Check | Local result and cited boundary | Remaining owner dependency |
|---|---|---|
| Identity | Pass: source-paired binding/workload proof and distinct agents in retained T32 receipt; fixture Auth explicitly labeled | Unknown actual external identity/provider assurance; identity owner |
| Scope | Pass: exact command/tenant/resource and governed delegation boundaries in clean fencing tests | Application/route conformance in approved hosted target; integration owner |
| Consent | Pass: existing scoped consent and budget controls preserved, with no SQL/control-code edits | Actual business applicability and pilot consent; business owner |
| Approval | Pass for controlled independent-principal/MFA/proposal fixtures; no fixture is a real person | Gap: actual provider/TOTP/independent human execution; security/business owners |
| Enforcement | Pass: clean actual I-WAY mutation prevention, final admission and mandatory outage refusal; checkout bootstrap fixed | Hosted I-WAY runtime/enforcement remains blocked; platform owner |
| Outcome | Pass: actual SQLite receipts/reads and unknown-outcome reconciliation; runtime claims remain reported | Actual human/provider/business evidence; operator and reviewer |
| Revocation | Pass: pending/acknowledged containment and committed-versus-unconsumed ordering retained | External provider revocation behavior unverified; issuer owner |
| Untrusted input | Pass: signed scope, replay and exact-command tests retain fail-closed semantics | No new authority source is introduced |
| Containment | Pass locally: durable authenticated ACK, monotonic hold, restore quarantine, unaffected-binding isolation | Unknown independent/formal T32 acceptance; independent reviewer and owner |
| Traceability | Pass:24 active requirements, inactive R22,37 original criteria and all historical evidence preserved | Actual human/independent sign-off remains external; release owner |

## Current decisions and owner handoff

The [single authoritative release register](../../B01-B20_IMPLEMENTATION_REGISTER.md) owns every status. Original cases remain33 LOCAL_PASS,0 UNMET,1 PARTIAL(T32),3 NOT RUN(T24/T28/T30). Approved T24/T30 RC1 deferrals preserve their original requirements and NOT RUN, never N/A or passed. T04/T20 e30 receipts remain immutable; they are not relabeled as new-candidate captures.

All independently executable preparation and targeted remediation are complete. Remaining work requires the actual dependencies in the [single owner action center](../EXTERNAL_BLOCKERS.md#consolidated-owner-action-center--final-rc1-handoff): isolated staging/runtime and credentials custody, independent reviewer/acceptance authority, real people and Auth/MFA, approved identity/AI providers and budget, coordinated PR authorization, consenting SMB and residual-risk/release acceptance. Known delivered limits are explicit: no dedicated dependency-readiness endpoint, live AI Analyzer not activated by a key alone, no automatic unhold ceremony, no app human-account/password-recovery administration workflow. No new feature batch is authorized to fill these under the freeze.

Both PRs remain draft/unmerged with their observed bases main and ui-opt-001-010; the latter is not an inferred production branch. Hosted staging/enforcement remain BLOCKED; actual human/independent review remain NOT RUN/PENDING; live customer enforcement, commercial release and production remain NO-GO. Stop at these genuine external gates.
