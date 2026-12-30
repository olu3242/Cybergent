# Same-candidate B21–B50 local verification runbook

Prepared 2026-12-15 America/Chicago. This is an execution package, not a completion receipt. Do not execute full verification until the root agent freezes the golden helpers and both application sources. Full commands below have not been run by this reviewer for the ending candidate.

## Actual baseline and evidence boundaries

- Starting handoff: Cybergents `ae83d0145a012f1e9c03dc5dd1576e2165212e70`; historical compatible application source `807621f376164b2bf61c737dd5b3625edd43f321` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`.
- `.verification/b21-b50/baseline-verify.log` actually reports55 passing files/2 skipped files,353 passing tests/6 skipped tests,359 total;42 named database checks. The initial rerun included two then-empty additive scaffolds, so it is not a pristine44-migration execution.
- Preserved historical reporter JSON: `.verification/regression-default.json`353 passed/6 pending/359 total; `.verification/regression-postgresql.json`359 passed/0 pending/359 total. They must be copied or source-indexed before an ending run overwrites those working receipts.
- Historical frozen register reports801/801 I-WAY and44 migrations, type/lint/SDK/build pass; CI49590474522 is a historical reference. The current ending candidate needs its own actual counts and exact-source CI. Do not extrapolate final totals from added files or sum focused/backend repetitions.
- Original37 cases remain33 LOCAL_PASS,1 PARTIAL(T32),3 NOT RUN(T24/T28/T30) in the preserved baseline. T32 remains UNACCEPTED and release-blocking; T24/T30 retain approved deferrals; T28 requires actual people. Hosted BLOCKED; customer/pilot/live/production NO-GO.

## Freeze and source pins

Root first completes/reviews all source and test-helper changes, commits the paired I-WAY change, updates Cybergents' exact I-WAY CI pin and vendor provenance, then freezes the Cybergents implementation commit. No merge or deployment is part of this runbook. Preserve unrelated user files; do not clean a workspace automatically.

From `C:\Cdev\Cybergents TBD\cybergents`:

```powershell
$cgRoot = (Get-Location).Path
$iwayRoot = (Resolve-Path -LiteralPath '..\iway-integration').Path
$cgCandidate = (git rev-parse HEAD).Trim()
$iwayCandidate = (git -C $iwayRoot rev-parse HEAD).Trim()
git status --short
git -C $iwayRoot status --short
git diff --exit-code -- app components lib scripts tests supabase sdk package.json package-lock.json .github
git -C $iwayRoot diff --exit-code -- server scripts tests sdk package.json package-lock.json .github
node --version
npm --version
```

Stop if any functional/test-harness change is absent from those pins. Record both full SHAs, source status, Node/npm/PostgreSQL/Chrome versions and UTC start/end in the ending run manifest. Current `.github/workflows/ci.yml` still needs its I-WAY fetch/check SHA to equal the newly selected exact I-WAY candidate; a historical92 pin cannot certify later receiver/recovery code. Do not replace a failed pin check with a branch-name assertion.

Use a new run directory, never overwrite an immutable published evidence directory. The browser writer uses exclusive creation. If a capture partially fails, preserve it and choose run-02 or another fresh directory for the complete replacement run.

```powershell
$runDirectory = Join-Path '.verification\b21-b50' ($cgCandidate + '-run-01')
New-Item -ItemType Directory -Path $runDirectory
$env:CG_IWAY_INTEGRATION_PATH = $iwayRoot
```

## Sequential full checks

Use the existing root-owned isolated PostgreSQL listener only; do not create cloud projects, enable a paid provider or target an application/UAT database. Existing scripts reject non-loopback and non-admin database targets. Let other agents finish focused DB/browser runners before these full passes; record genuine failures and their remediation/replay source.

1. Paired I-WAY complete verification:

```powershell
Push-Location -LiteralPath $iwayRoot
npm run verify *> (Join-Path $cgRoot (Join-Path $runDirectory 'iway-verify.log'))
if ($LASTEXITCODE -ne 0) { throw 'I-WAY verification failed; preserve the log' }
Pop-Location
```

2. Cybergents lint and requested full default verification. Default verification must run with `CG_TEST_DATABASE_URL` absent, so the default backend and PG-only skips remain distinguishable:

```powershell
Remove-Item Env:CG_TEST_DATABASE_URL -ErrorAction SilentlyContinue
npm run lint *> (Join-Path $runDirectory 'lint.log')
if ($LASTEXITCODE -ne 0) { throw 'Lint failed' }
npm run verify *> (Join-Path $runDirectory 'verify-default.log')
if ($LASTEXITCODE -ne 0) { throw 'Default verification failed' }
Copy-Item -LiteralPath '.verification\regression-default.json' -Destination (Join-Path $runDirectory 'regression-default.json')
```

`npm run verify` currently runs baseline kit/tokens, checked SDK provenance, typecheck, full Vitest, all PGlite migrations/named DB checks and production Next build. Report the actual migration count and named checks from this run. The Vitest configuration's own worker limit applies; do not silently change it during a candidate run.

3. Full PostgreSQL verification of that same source:

```powershell
$env:CG_TEST_DATABASE_URL = 'postgresql://cybergents_test@127.0.0.1:55439/postgres'
npm run test:pg *> (Join-Path $runDirectory 'verify-postgresql.log')
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL verification failed' }
Copy-Item -LiteralPath '.verification\regression-postgresql.json' -Destination (Join-Path $runDirectory 'regression-postgresql.json')
```

The harness creates separate `cg_test_<uuid>` databases. It must not silently fall back to PGlite. Confirm actual total/pass/fail/pending independently for both reporters and inspect all skipped names. New feature and focused reports overlap the full suite.

4. Physical native backup/restore plus owner-only quarantine:

```powershell
npm run test:recovery *> (Join-Path $runDirectory 'backup-restore.log')
if ($LASTEXITCODE -ne 0) { throw 'Native backup/restore failed' }
Copy-Item -LiteralPath '.verification\backup-recovery-report.json' -Destination (Join-Path $runDirectory 'backup-recovery-report.json')
```

The revised rehearsal exports a live PostgreSQL snapshot/custom archive, restores to a fresh generated `cg_restore_<uuid>` database and invokes only private owner-only `app.quarantine_restored_database(expected_database,archive_sha256,reason)`. Keep ingress, schedulers and outbound transports offline until that atomic call and readback complete. Public/authenticated/service roles have no execute grant. Do not alter the original archive.

Required readbacks: old API/agent credentials/delegations and assignment/deployment authority fenced; all old scheduled/leased steps cancelled and raw leases unusable; invitations revoked; domain grants superseded; profile revision changes old activation/proposal qualification; workforce/provider/advisory/customer controls disabled/expired; connector installations and conformance requests invalidated; remediation validation and recovery review authority expired; unfinished runtime ticks interrupted. Historical evidence, reports, proof/approval/activation rows, business receipts and completed runtime receipts remain intact. Ambiguous provider reservations become uncertain and retain worst-case budgets until separately authorized reconciliation. No paid call is repeated.

This local quarantine advances archived local epochs; it cannot infer the current epoch/generation of an external receiver. Actual authenticated downstream hold/readback, pending-committed operation reconciliation and fresh separately reviewed recovery remain required before any activation. Local elapsed time and one deliberate post-snapshot probe are observations, not production RTO/RPO guarantees.

## Integrated golden and browser proof

After root confirms all golden/recovery helpers ready, use the same frozen pair and freshly built CSS/fonts. Run the actual HTTP golden with optional source-paired evidence capture:

```powershell
$env:CG_CAPTURE_B21_B50 = '1'
$env:CG_B21_B50_EVIDENCE_ROOT = "docs/rc1/b21-b50/evidence/$cgCandidate/run-01"
npx vitest run tests/b21-b50-service.e2e.test.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile=.verification/b21-b50-golden-final.json *> (Join-Path $runDirectory 'golden-browser.log')
if ($LASTEXITCODE -ne 0) { throw 'Integrated golden/browser capture failed' }
Remove-Item Env:CG_CAPTURE_B21_B50
Remove-Item Env:CG_B21_B50_EVIDENCE_ROOT
```

Inspect the new `synthetic-smb-service.json`, actual persisted I-WAY and reference-ledger mutations/immutable receipts, signed initial audit/public JWKS verification, containment ACK/reconciliation, unauthorized mutation negatives, recovery inspection/release/readiness and unrelated-operation preservation. Only authenticated loopback scheduler HTTP dispatches workers in this golden; do not replace a failed phase with a manual drain.

B49 captures must show actual scoped SQL-backed server components at desktop and390px, bundled fonts, no unexpected horizontal overflow, expected labels/status and reported accessibility findings. Record that this is fixture Auth/MFA and static SSR Chromium transport without hydrated controls or real human login. Sample screenshots do not satisfy these actual scoped captures. If `scripts/verify-local-browser.mjs` is also run with a separate loopback Next server on3100, preserve its sample-vs-actual limitations and do not substitute it for B49.

## Totals, final pin check and CI

```powershell
node scripts/summarize-verification.mjs --output=.verification/b21-b50/ending-verification-summary.json
git rev-parse HEAD
git -C $iwayRoot rev-parse HEAD
git diff --exit-code -- app components lib scripts tests supabase sdk package.json package-lock.json .github
git -C $iwayRoot diff --exit-code -- server scripts tests sdk package.json package-lock.json .github
```

Use reporter fields `success`, `numTotalTests`, `numPassedTests`, `numFailedTests`, `numPendingTests`; read TAP counts from the actual I-WAY log. Do not add backend/focused repetitions as unique coverage. Save raw logs/JSON, archive SHA256, artifact inventory/digests, migration filenames/count and both exact source pins in the new versioned evidence package.

Root may then publish the authorized source branches and inspect coordinated GitHub CI. Require CI `head_sha` exactly equal the Cybergents candidate, exact pinned I-WAY fetch/check SHA, successful I-WAY verify and Cybergents lint/default/PG/SDK/build steps, and retained artifacts from that run. A green historical run or another head is not current evidence. CI is internal automated assurance, not independent cybersecurity review or human acceptance.

If a code/helper change is necessary, preserve the failed receipt, create a new candidate pin and rerun all affected full-pair checks before claiming the ending candidate verified. Final canonical source/CI/scenario/release updates are root-owned. Hosted/live/production and original acceptance decisions remain unchanged by these local runs.
