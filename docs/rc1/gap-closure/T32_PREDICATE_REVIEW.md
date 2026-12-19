> Current corrected reviewer subject: `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` / I-WAY92a93a6. Clean Windows reproduction passed29 focused tests on each backend with42 LF migrations/42 checks; [receipt](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-reproduction.json). Corrected-source CI49463941382 passed. T32 remains PARTIAL/UNACCEPTED and release-blocking; no independent review is fabricated.

> Retained e30 exact-source evidence: [T26/T32 receipt](evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26-T32.json) at `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY92a93a6;52-case capture and coordinated CI49457906521 passed. Original predicates, signed control/ACK/durable equality, actual403 and same-store affected/unaffected mutation observations are retained. Formal T32 remains PARTIAL/UNACCEPTED. Historical evidence pointers below are preserved.

# T32 original-contract fencing review

**Formal disposition: PARTIAL / UNACCEPTED / RC1 release blocker.** This is a reviewer preparation package, not an independent assessor's conclusion or an owner acceptance. Option 1, acknowledged downstream fencing, is already approved. The permanent invariant remains: requesting containment is distinct from proving containment.

## Exact original contract

Source: [original T32 row](../../../kit/Test_Matrix.csv), requirements R05/R17, applicability Yes. Preserve the full wording:

- Stimulus: **Contain one binding while valid grants exist for it and a separate verified binding**.
- Expected result: **Affected grants are fenced; separate binding remains available if isolation is verified**.
- Required evidence: **Incident scope, generation, allow and deny receipts**.

The narrower description in a machine receipt does not replace these predicates. This review checks both the affected operation and the separately authorized outstanding operation.

## Independent reviewer kit navigation and frozen subject

Review subject: corrected candidate Cybergents `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` and I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`. Supplied evidence baseline: `fd001fe9cac22b224a62b9926d4100ec64019c08`. New documentation/reproduction packaging is not a new runtime verification claim. Before review, reconcile the exact [manifest](../RC04_RELEASE_MANIFEST.json), [single release register](../../B01-B20_IMPLEMENTATION_REGISTER.md) and [evidence index](../RC10_EVIDENCE_INDEX.md); preserve actual source provenance if a later authorized defect changes code.

| Required kit item | Location in this existing package |
|---|---|
| 1–2 Exact hashes, SDK/protocol | Corrected source subject above, preserved e30 runtime/evidence baseline; pinned table below; manifest SDK0.3.0, provenance format1, wire3; clean `--check --iway` command |
| 3 Architecture/sequence | Three diagrams below, including both local transaction orderings |
| 4–5 Threat model/assumptions | Actor/control table and explicit trusted-component/clock/store assumptions below |
| 6 Source files/lines | Pinned source table, including the later additive freshness guard |
| 7–8 Commands/synthetic data | Clean-checkout PowerShell/POSIX procedures and fixture input shapes below |
| 9–11 Expected/actual/predicate matrix | Current e30 receipt result table, exact original contract above and existing full predicate/negative-coverage matrices below |
| 12–13 Limits/residual risks | Assumptions, capture limitations, remaining gate table; [single residual-risk register](../RESIDUAL_RISKS.md) |
| 14–15 Reviewer finding/formal acceptance | [Unsigned reviewer and formal-owner forms](T32_REVIEW_AND_ACCEPTANCE_FORMS.md), linked to the canonical findings/release registers |

### SDK, authority and threat boundaries

SDK is private `@cybergents/sdk`0.3.0. Provenance manifest format1 is distinct from execution wire3. Actual requests require `cg-adapter: cybergents-adapter/3` and `cg-contract: 3`; final admission uses a canonical positive int64 **decimal string** epoch and a one-use admission UUID. Shared request/ACK HMAC domains are `CG-FENCE/3` and `CG-FENCE-ACK/3`, with canonical body digest, scoped key ID, fresh timestamp, request UUID and nonce. Generated/vendored parity must pass the clean command below.

```mermaid
flowchart LR
  R["Agent or authenticated command caller<br/>untrusted command/input"] --> A
  subgraph CG["Trusted Cybergents service boundary"]
    A["API: authenticate tenant/key/connection<br/>current exact authority + human approvals"] --> P[("PostgreSQL<br/>attempt/budget/epoch/incident state")]
    W["Existing leased containment worker"] <--> P
    W --> D["Approved endpoint + dedicated<br/>connection-scoped control key"]
  end
  A -->|"reserve then one-use final online admission"| S
  subgraph IW["Trusted I-WAY server and SQLite boundary"]
    S["Vendored SDK / installed actor binding"] --> T["Atomic command transaction<br/>hold + epoch + exact digest + one-use grant"]
    T --> B[("Business record + command result<br/>audit + immutable receipt")]
    F["Authenticated fencing endpoint"] --> H["Atomic hold/epoch/grant invalidation<br/>durable readback + ACK"]
    H --> B
    H --> T
  end
  D -->|"CG-FENCE/3 hold"| F
  H -->|"CG-FENCE-ACK/3; worker verifies before contained"| W
```

The agent supplies command input, not an installation identity, control endpoint, control secret or local grant. I-WAY maps the authenticated connection/agent control scope to installed local bindings; a request does not select an arbitrary tenant row. Reads of an existing completed operation return its stored receipt, not new authority.

```mermaid
sequenceDiagram
  participant U as I-WAY caller/SDK
  participant C as Cybergents API/SQL
  participant W as Containment worker
  participant I as I-WAY control/SQLite
  U->>C: Exact proposal, identity binding, logical operation ID
  C-->>U: Decision/review state (does not authorize mutation)
  Note over U,C: Required independent approvals/consent/scope/posture remain current
  U->>C: Reserve attempt (/resume)
  C-->>U: One outstanding claim at epoch N, bounded deadline
  Note over U,C: Joined test pauses the separate binding's valid claim response too
  C->>C: Authorized suspension; deny new claims; hold + epoch N+1; incident pending
  W->>C: Prepare durable scoped request/nonce under lease
  W->>I: Authenticated hold request at N+1
  I->>I: Serialize hold; burn unused grants; durable readback/ACK receipt
  I-->>W: Authenticated ACK matching request/nonce/scope/epoch
  W->>C: Verify and persist ACK; containment acknowledged
  U->>C: Affected old claim requests final admission
  C-->>U: Deny; actual affected business record unchanged
  U->>C: Separate binding's already-issued valid claim requests admission
  C-->>U: One-use final permit for its unchanged epoch
  U->>I: Immediate exact command; local atomic authority check + mutation
  I-->>U: One committed system-of-record receipt
  U->>C: Report/reconcile same attempt; replay does not repeat effect
```

```mermaid
sequenceDiagram
  participant E as Final-admitted command
  participant S as Local SQLite serialization
  participant F as Authenticated fence
  alt Fence transaction wins before mutation transaction
    F->>S: Hold epoch N+1 and invalidate grants; COMMIT
    E->>S: Begin exact protected command; hold/epoch check
    S-->>E: Denied, no mutation/receipt
  else Business transaction wins before fence transaction
    E->>S: Consume grant + mutate + audit/receipt; COMMIT once
    F->>S: Hold epoch N+1; COMMIT with durable ACK
    E->>S: Reconcile same logical operation
    S-->>E: Existing receipt; no second mutation; no retroactive reversal
  end
  Note over E,F: Missing/lost ACK keeps Cybergents containment pending; new protected work remains blocked
```

The local SQLite transaction is the mutation/fence linearization boundary. Fresh final online admission reduces stale authority, while the downstream held/epoch check handles a hold that arrives after that admission. Before the hold serializes, work may win and commit; there is no promise of instantaneous cross-system recall.

### Threat model and security assumptions

| Actor/capability in reviewed scope | Security consequence to falsify | Existing control / expected result |
|---|---|---|
| Authenticated caller changes target, version, reason, logical key or other command fields | Reuse old approval/claim on changed business intent | Canonical exact proposal/digest, current authority and private installed binding; changed intent requires new review and cannot inherit permits |
| Caller replays expired/consumed/stale-epoch claim or duplicates a command concurrently | Unauthorized or duplicate business mutation / overspent budget | Current final admission, decimal epochs, local one-use grant, operation dedup and ancestor reservation; deny or return existing receipt without new effect |
| Attacker substitutes connection/tenant/actor or requests a foreign target | Cross-tenant effect or widened containment | Authenticated key and current connection, installed server binding, domain permissions and scoped MAC mapping; refuse foreign access |
| Network peer modifies, replays, delays or drops control/ACK | False containment, stale-grant use or fake ACK | Dedicated HMAC domains, bounded body/time, durable nonce/request, exact scope/epoch/readback and verified service-only ACK; pending/fail closed on failure |
| Concurrent suspension and valid execution | Nondeterministic unrecorded effect after claimed containment | Workspace authority serialization plus actual local transaction winner; hold-wins denies, mutation-wins reconciles one committed receipt |
| Response lost after admission or business commit | Blind redispatch / double charge or effect | No second permit on ambiguity; unknown attempt retains reservation; lookup/reconcile immutable original receipt |
| Authorized restore operator opens old archive | Historical authority resurrected or epoch lowered | Restore quarantine/sticky holds, burned grants, monotonic state, reviewed recovery requirement; old archive cannot authorize active dispatch |
| Compromised dedicated control key | Attacker can forge a scoped hold/ACK within that connection's trust boundary | Key custody is a trusted assumption requiring review/rotation. Control protocol does not grant a mutation or clear a hold; no claim to withstand control-key compromise |
| Service-role/server/SQLite owner arbitrary code or database access | Fabricated authorization/evidence or disabled enforcement | These are trusted privileged components, outside tenant/agent prevention claim. Review custody/privilege limits and [residual risks](../RESIDUAL_RISKS.md); exports do not independently anchor all pre-export history |

Assumptions to affirm or reject in the actual independent report:

1. Cybergents server/service-role custody and I-WAY server, extension code, installed identity mapping and SQLite file access are trusted. A model/runtime receives neither database credentials nor control secrets. Ordinary gateway/outcome credentials are separate from dedicated fencing credentials.
2. Every enabled path to the installed protected `load:assign` operation reaches the actual guarded domain boundary. An observation-only connector, uninstalled demo, static/auth preview or alternative asynchronous PostgreSQL implementation is not that boundary. Hosted I-WAY parity remains unverified.
3. SQLite `BEGIN IMMEDIATE` serializes writers on the same actual local store and configured durable filesystem. Tests cover this local file/process model, not a multi-region datastore or production failure domain. Both stores' trusted state must be considered during recovery.
4. Enforcement and control authentication clocks are trusted; HMAC timestamp and ACK observation freshness allow ±30 seconds. Business scenario time and the controlled T20 observation clock do not replace execution/MFA/fencing clocks. No measured revocation SLO follows from a tiny local timing sample.
5. A confirmed system-of-record receipt binds the exact tenant/actor/logical operation/attempt and target version. A missing response, expired lease or absent receipt is not proof of terminal no effect; unknown reservations remain until trusted reconciliation.
6. Identity verification and two independent human roles in the automated reproduction are controlled fixtures. Actual local/hosted Auth/MFA, independent people, organization legitimacy, provider revocation and external assessment are separate unverified gates.
7. Source and evidence digests are obtained through the authorized reviewer handoff. HMAC verifier booleans and a known synthetic fixture key are controlled test proof, not a public-key external attestation. Historical raw artifacts are never overwritten to improve a result.

### Pinned security-critical source references

Line numbers are for the frozen commits above; later additive SQL definitions matter. Use `git show <sha>:<path>` in the corresponding clean checkout. The links pin GitHub source rather than a moving branch; reviewer repository access is required.

| Boundary | Pinned source reference | What to inspect |
|---|---|---|
| Clean SQL portability | [.gitattributes L10](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/.gitattributes#L10) | `supabase/migrations/*.sql text eol=lf`; corrected clean Windows materialization preserves newline-sensitive function-definition markers without changing SQL blobs |
| SDK final gate | [Cybergents adapter L55](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/lib/integrations/cybergents-adapter.ts#L55), L66/L78/L87 | Reserve then final admit; validate attempt/epoch/deadline; invoke local boundary without intervening async work; reconcile ambiguity |
| Actual admission HTTP | [admit route L16](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/app/api/v1/requests/%5Bref%5D/admit/route.ts#L16), L23/L31 | Actual key authentication, mandatory control configuration, current proposal binding and SQL admission |
| SQL authority/fencing | [fencing migration L35](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/supabase/migrations/20261215013319_rc1_coordinated_execution_fencing.sql#L35), L97/L194/L253/L323/L434/L557 | Monotonic epoch; final admission; pending durable request; service-only ACK; claim issuance; manual suspension; no false contained state |
| Later mandatory freshness | [freshness migration L206](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/supabase/migrations/20261215031551_rc1_independent_observation_freshness.sql#L206) | Claim/admit freshness additions to earlier definitions; all42 migrations apply in order |
| Control MAC/parser | [protocol L41](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/lib/integrations/fencing-protocol.ts#L41), L47/L59/L66 | Separate request/ACK domains, canonical body/limits, clock, exact request/nonce/scope and held nondecreasing bindings |
| Approved target and worker | [dispatcher L8](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/lib/integrations/fencing-dispatch.ts#L8), L33; [worker L7](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/lib/workflows/security-operations.ts#L7) | Server-selected HTTPS/loopback endpoint; bounded/verified ACK; only verified readback recorded after local suspension |
| Installed identity/local admission | [I-WAY connector L37](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/server/operations-cybergents.mjs#L37), L47/L62/L74/L99/L115 | Installation cannot clear hold; exact-command one-use grant; immutable actual receipt; current local hold/epoch recheck; outcome retry |
| Protected transaction | [I-WAY Operations L112](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/domain/operations.mjs#L112), L131/L229; [store L55](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/server/operations-store.mjs#L55) | Exact command/domain guards and `BEGIN IMMEDIATE` claim/mutation/audit/receipt atomicity |
| Downstream authenticated hold | [I-WAY fencing L23](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/server/operations-cybergents-fencing.mjs#L23), L50 | MAC before control authority; installed scope mapping; monotonic hold; invalidate unused grants; durable receipt/readback/ACK |
| Recovery | [I-WAY recovery L96](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/server/operations-recovery.mjs#L96), L102 | Restore in new target; quarantine installed tenant/bindings, burn old grants and preserve history |
| Actual joined proof | [cross-app test L242](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/tests/iway-enforcement.e2e.test.ts#L242), L280/L350/L403/L413/L426/L431 | Setup is actual installed HTTP/SQL/SQLite with fixture human claims; signed-wire observer; two outstanding grants; ACK loss, manual post-admit fence, prior commit and config failure |
| Independent-process/rollback/restore negatives | [I-WAY fence tests L60](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/tests/cybergents-fencing.test.mjs#L60), [route closure L96](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/tests/cybergents-route-closure.test.mjs#L96), [restore L77](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/tests/operations-recovery.test.mjs#L77) | Real local process race, receipt-failure transaction rollback and actual archived grant quarantine |

### Clean isolated reproduction

The coordinating agent performs a new **internal** clean-checkout reproduction; actual independent reviewers must reproduce and sign their own result. Use a new owned local directory, Node satisfying I-WAY `>=24.13.0`, Git and npm. No hosted provider, Supabase cloud project, Docker creation, real customer data or paid account is required for this fixture-backed test. The commands intentionally clear capture switches so they cannot write over retained receipts. A clean clone must have no inherited `.env.local` from another application. Clone without checkout, set `core.autocrlf=true` locally, then detach at the corrected pin: the committed SQL `eol=lf` policy must still produce LF bytes. This deliberately verifies Windows line-ending portability without changing any global Git setting.

Keep the trusted evidence/manifest from packaging revision `fd001fe9cac22b224a62b9926d4100ec64019c08` or the explicitly identified descendant handoff package **separate from the pinned runtime checkout**. The runtime checkout may contain an older RC04 documentation manifest describing the prior packaged candidate. That older clone-local metadata is not the latest handoff authority. Explicit corrected-candidate/I-WAY92 source pins govern execution; the trusted packaging manifest and retained evidence govern source/result provenance. SDK source manifests inside the source clones remain the actual artifacts verified by `--check`. Never copy a newer runtime file into the clean clone to make metadata appear current.

PowerShell, replacing only the two approved local repository-source paths and a new absolute review directory:

```powershell
$t32CgSource = 'C:\path\to\approved\Cybergent'
$t32IwaySource = 'C:\path\to\approved\I-WAY'
$t32ReviewRoot = 'C:\path\to\new-owned-t32-review-directory'
New-Item -ItemType Directory -Path $t32ReviewRoot -ErrorAction Stop | Out-Null
$t32Cg = Join-Path $t32ReviewRoot 'cybergents'
$t32Iway = Join-Path $t32ReviewRoot 'iway-integration'
git clone --no-hardlinks --no-checkout --no-recurse-submodules $t32CgSource $t32Cg
git clone --no-hardlinks --no-checkout --no-recurse-submodules $t32IwaySource $t32Iway
git -C $t32Cg config core.autocrlf true
git -C $t32Iway config core.autocrlf true
git -C $t32Cg checkout --detach e5e46ecbd239a9e6c14eda6f25802e31aca24a4f
git -C $t32Iway checkout --detach 92a93a6c03c53384b2cdce429be16c1decacbcc3
git -C $t32Cg rev-parse HEAD
git -C $t32Iway rev-parse HEAD
if ((git -C $t32Cg rev-parse HEAD).Trim() -ne 'e5e46ecbd239a9e6c14eda6f25802e31aca24a4f') { throw 'Unexpected Cybergents source' }
if ((git -C $t32Iway rev-parse HEAD).Trim() -ne '92a93a6c03c53384b2cdce429be16c1decacbcc3') { throw 'Unexpected I-WAY source' }
node --version
Set-Location $t32Iway
npm ci
if ($LASTEXITCODE -ne 0) { throw 'I-WAY lockfile installation failed' }
Set-Location $t32Cg
node --input-type=module -e 'import fs from "node:fs"; const d="supabase/migrations"; const f=fs.readdirSync(d).filter(n=>n.endsWith(".sql")); if(f.some(n=>fs.readFileSync(d+"/"+n,"utf8").includes("\r\n"))) throw new Error("SQL checkout must be LF"); console.log(JSON.stringify({sqlFiles:f.length,sqlFilesWithCRLF:0}));'
if ($LASTEXITCODE -ne 0) { throw 'SQL checkout line-ending mismatch' }
npm ci
if ($LASTEXITCODE -ne 0) { throw 'Cybergents lockfile installation failed' }
$env:CG_IWAY_INTEGRATION_PATH = $t32Iway
Remove-Item Env:\CG_TEST_DATABASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:\CG_CAPTURE_EVIDENCE -ErrorAction SilentlyContinue
Remove-Item Env:\CG_CAPTURE_RC1_EVIDENCE -ErrorAction SilentlyContinue
Remove-Item Env:\CG_RC1_CAPTURE_ROOT -ErrorAction SilentlyContinue
node scripts/build-connector-sdk.mjs --check --iway=$t32Iway
if ($LASTEXITCODE -ne 0) { throw 'SDK provenance mismatch' }
New-Item -ItemType Directory -Path '.verification' -Force | Out-Null
npx vitest run tests/fencing-protocol.test.ts tests/rc1-coordinated-fencing-sql.e2e.test.ts tests/iway-enforcement.e2e.test.ts --maxWorkers=2 --reporter=default --reporter=json --outputFile=.verification/t32-clean-reproduction.json
if ($LASTEXITCODE -ne 0) { throw 'Clean reproduction failed; retain reporter and diagnose' }
git diff --exit-code
git -C $t32Iway diff --exit-code
Get-FileHash -Algorithm SHA256 '.verification/t32-clean-reproduction.json'
```

Check each clone/checkout command succeeds and both displayed SHAs equal the pins before running installation/tests. An HTTPS clone of the same repository is an alternative only through the reviewer's approved repository access; these commands do not appoint or contact a reviewer. Keep failed reporters too. The expected result is no failed tests and no unexpected skip of the cross-application suite; use the **actual** JSON reporter for the count. Missing I-WAY source causes a suite skip, which is not reproduction success. This focused group overlaps the full320; never add it as new unique coverage.

POSIX shell equivalent after selecting approved local source paths:

```sh
set -eu
T32_CG_SOURCE='/path/to/approved/Cybergent'
T32_IWAY_SOURCE='/path/to/approved/I-WAY'
T32_REVIEW_ROOT='/path/to/new-owned-t32-review-directory'
mkdir "$T32_REVIEW_ROOT"
git clone --no-hardlinks --no-checkout --no-recurse-submodules "$T32_CG_SOURCE" "$T32_REVIEW_ROOT/cybergents"
git clone --no-hardlinks --no-checkout --no-recurse-submodules "$T32_IWAY_SOURCE" "$T32_REVIEW_ROOT/iway-integration"
git -C "$T32_REVIEW_ROOT/cybergents" config core.autocrlf true
git -C "$T32_REVIEW_ROOT/iway-integration" config core.autocrlf true
git -C "$T32_REVIEW_ROOT/cybergents" checkout --detach e5e46ecbd239a9e6c14eda6f25802e31aca24a4f
git -C "$T32_REVIEW_ROOT/iway-integration" checkout --detach 92a93a6c03c53384b2cdce429be16c1decacbcc3
git -C "$T32_REVIEW_ROOT/cybergents" rev-parse HEAD
git -C "$T32_REVIEW_ROOT/iway-integration" rev-parse HEAD
test "$(git -C "$T32_REVIEW_ROOT/cybergents" rev-parse HEAD)" = e5e46ecbd239a9e6c14eda6f25802e31aca24a4f
test "$(git -C "$T32_REVIEW_ROOT/iway-integration" rev-parse HEAD)" = 92a93a6c03c53384b2cdce429be16c1decacbcc3
node --version
cd "$T32_REVIEW_ROOT/iway-integration"
npm ci
cd "$T32_REVIEW_ROOT/cybergents"
node --input-type=module -e 'import fs from "node:fs"; const d="supabase/migrations"; const f=fs.readdirSync(d).filter(n=>n.endsWith(".sql")); if(f.some(n=>fs.readFileSync(d+"/"+n,"utf8").includes("\r\n"))) throw new Error("SQL checkout must be LF"); console.log(JSON.stringify({sqlFiles:f.length,sqlFilesWithCRLF:0}));'
npm ci
export CG_IWAY_INTEGRATION_PATH="$T32_REVIEW_ROOT/iway-integration"
unset CG_TEST_DATABASE_URL CG_CAPTURE_EVIDENCE CG_CAPTURE_RC1_EVIDENCE CG_RC1_CAPTURE_ROOT
node scripts/build-connector-sdk.mjs --check --iway="$CG_IWAY_INTEGRATION_PATH"
mkdir -p .verification
npx vitest run tests/fencing-protocol.test.ts tests/rc1-coordinated-fencing-sql.e2e.test.ts tests/iway-enforcement.e2e.test.ts --maxWorkers=2 --reporter=default --reporter=json --outputFile=.verification/t32-clean-reproduction.json
git diff --exit-code
git -C "$CG_IWAY_INTEGRATION_PATH" diff --exit-code
node --input-type=module -e 'import fs from "node:fs"; import crypto from "node:crypto"; console.log(crypto.createHash("sha256").update(fs.readFileSync(".verification/t32-clean-reproduction.json")).digest("hex"));'
```

Default reproduction applies all migrations to isolated in-process PGlite with stubbed Supabase Auth and uses actual local I-WAY HTTP/SQLite. The source contains mock human claims, not real Auth registration/TOTP. The existing full native PostgreSQL/independent-session results and I-WAY801 suite remain separately retained in the manifest; they are not rerun merely to inflate this new reproduction report.

Optional native PostgreSQL repetition requires an **already authorized dedicated local test instance**, an explicitly verified loopback admin URL and permission for temporary `cg_test_<UUID>` databases/fixture cluster roles. `scripts/db-harness.mjs:34` uses the supplied URL directly, so validate its host before the command; never use a shared, hosted, application or production database. Set `CG_TEST_DATABASE_URL` privately in the review shell, validate with the command below, then run the same three-file command into a different reporter. Do not print a credential-bearing URL.

```sh
node --input-type=module -e 'const u=new URL(process.env.CG_TEST_DATABASE_URL); if(!["postgresql:","postgres:"].includes(u.protocol)||!["127.0.0.1","localhost","[::1]"].includes(u.hostname)) throw new Error("Explicit isolated loopback PostgreSQL required");'
```

The same Node preflight runs in PowerShell with its single-quoted JavaScript argument. The harness closes database pools but does not drop its created native databases; record their generated names from the authorized test run. Cleanup is a separate environment-owner action against exact identified test databases, never a blanket `cg_test_*` deletion or a shared Auth reset. Do not run cluster creation or destructive cleanup under this documentation handoff.

For evidence capture, the default above stays off. A separately authorized capture must use a new write-once directory under `docs/rc1/gap-closure/evidence/<source>/<new-execution-id>` via `CG_RC1_CAPTURE_ROOT`, with `CG_CAPTURE_RC1_EVIDENCE=1`; keep `CG_CAPTURE_EVIDENCE` off unless the additional browser/audit group is deliberately required. Use no earlier `run-01` directory. The existing capture helper refuses overwrite. Retain exact source, environment, reporter, raw hashes and actual limits. A focused rerun with capture off verifies behavior and does not generate a new acceptance receipt automatically.

### Actual clean-checkout result and corrected reproducibility gap

[Clean reproduction receipt](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-reproduction.json), recorded `2026-12-15T04:38:47.720261Z`, identifies corrected candidate `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`. Its directory is keyed to the starting evidence package fd001fe9; the receipt identifies the actual executed candidate. It is internal reproducibility evidence, not an independent reviewer report.

The original e30 clean Windows attempt with autocrlf produced42 CRLF SQL files and failed migration bootstrap with `admission freshness extension marker missing`. Five protocol-only tests passed;24 database-dependent tests skipped after two suite-setup failures. [Failed reporter](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-before-lf.json) and [failed log](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-before-lf.log) remain immutable. This was a confirmed clean-install portability defect, not an authorization bypass and not a reason to reinterpret the earlier Linux CI.

The correction commits only SQL LF policy and raw-evidence byte-preservation attributes; no SQL blobs or runtime/control logic changed. A **new** no-hardlinks/no-checkout clone with explicit `core.autocrlf=true`, private lockfile installations and the corrected pin yielded42 SQL files/zero CRLF. Results:

| Clean verification | Actual retained result |
|---|---|
| SDK source/vendor | PASS; SDK0.3.0/wire3; [raw log](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-sdk-after-lf.log) |
| Three focused files, PGlite |29 passed,0 failed/skipped; [reporter](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-after-lf.json), [log](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-after-lf.log) |
| Same files, actual native PostgreSQL |29 passed,0 failed/skipped; [reporter](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-postgresql.json), [log](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-fencing-postgresql.log) |
| Migration/security checks |42 migrations/42 named checks passed on each backend; [PGlite log](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-migrations-after-lf.log), [native log](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-migrations-postgresql.log) |
| Counting/source boundary |29 unique focused tests, repeated across two backends and overlapping baseline320. They are not58 new tests or a new full-suite result. The preserved e30 full capture below is not relabeled as an e5 raw case receipt |

Corrected-source [CI49463941382](https://github.com/olu3242/Cybergent/actions/runs/49463941382), job152267610556, actually passed at e5/I-WAY92: default315+5 PG-only skips, native320, I-WAY801,42 migrations/checks and five uploaded files. [Actual CI receipt](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/source-ci.json) retains GitHub artifact metadata and [selected verbatim verification lines](../final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/source-ci-verification-lines.log); the complete authoritative log remains on GitHub and archive digest is GitHub-reported, not an independently downloaded-archive verification. These repeated suites are not additional unique coverage. No fixture, clean internal reproduction, CI, SDK check or migration count accepts T32; its full original predicates and independent/formal process remain intact.

### Synthetic inputs and expected execution

The executable fixture is [the pinned joined test L350](https://github.com/olu3242/Cybergent/blob/e5e46ecbd239a9e6c14eda6f25802e31aca24a4f/tests/iway-enforcement.e2e.test.ts#L350), with [I-WAY synthetic fixture](https://github.com/olu3242/I-WAY/blob/92a93a6c03c53384b2cdce429be16c1decacbcc3/tests/helpers/operations-fixture.mjs#L10). It creates a fresh isolated database, synthetic tenants/people, actual local sign-in/CSRF sessions, scoped API keys, two separate agent/credential/deployment/assignment/run chains, current telemetry/posture and two independent **fixture** review roles for each exact command. No terminal state, business receipt or ACK is directly inserted to manufacture the joined result.

| Input | Generated synthetic values / constraint |
|---|---|
| Primary source | Stable ID `RC1-T26-T32-<random suffix>`; separate generated immutable CG agent UUID, credential fingerprint and installed I-WAY dispatcher actor |
| Unaffected source | Stable ID `RC1-T32-UNRELATED-<random suffix>`; different CG agent, fingerprint, dispatcher, governance/run and own validated load in the same actual store/connection |
| Human roles in fixture | Distinct synthetic CG owner/approver and security reviewer subjects; fixture AAL2/AMR only. The source fixture is not a real person roster, password or MFA acceptance |
| Business records | Synthetic customer/commodity/stops,1,000lb load, compatible approved driver/vehicle, validated load version2, no assignment/receipt before command; unrelated load has its own target/version |
| Business authority | `load.assign` on `loads`, destination `iway-dispatch`, reviewed deployment, immutable assignment/revision/run, current explicit internal synthetic consent basis, exact two-role approval, hard budget |
| Control | Dedicated fixture control key configured only for the loopback endpoint/connection; durable generated request UUID/nonce; target affected stable ID, epoch advances1→2; no secret value belongs in exported evidence |

Actual command shape, generated by the fixture rather than pasted with stale IDs:

```json
{"action":"load:assign","resourceId":"<generated validated load UUID>","expectedVersion":2,"idempotencyKey":"<generated logical-operation UUID>","payload":{"driverId":"<generated approved driver UUID>","vehicleId":"<generated approved vehicle UUID>","reason":"Synthetic original case T26-T32"}}
```

Authenticated control-body shape (the server chooses actual values):

```json
{"contract":3,"requestId":"<durable UUID>","nonce":"<durable UUID>","workspaceId":"<CG workspace UUID>","connectionId":"<installed connection UUID>","agentId":"<affected stable ID>","epoch":"2","incidentRef":"<attributable incident ref>","action":"hold"}
```

Execution order: publish both material telemetry/posture updates; approve both exact commands; issue/pause the unrelated valid claim; issue affected valid claim; execute actual signed fence/ACK before releasing affected response; observe affected403/no business effect; release unrelated claim only after ACK; observe real final admission and one actual mutation/receipt; replay unrelated logical command and refuse fresh affected work. The dedicated negative cases test post-final-admission hold, lost ACK retry, prior committed reconciliation and missing control configuration. These are controlled local assertions; independent reviewer acceptance must separately examine every original predicate and the negative-coverage map.

### Actual final-source captured result

[Final e30 T26/T32 receipt](evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/cases/T26-T32.json), recorded `2026-12-15T03:49:12.665Z`, raw SHA256 `a79737fc1cb35cef101f7774bcb350a53422b51f8f2da2deac5a3317b51d97d9`. Fresh runs use different UUIDs/timestamps; compare semantics and hashes of each run's own files rather than requiring byte-identical generated data.

| Original proof / boundary | Actual final-source result |
|---|---|
| Two attributed verified local bindings | Distinct CG/installed actors and stable IDs; two distinct contract3 `dispatch_granted` attempts at epoch1 with current reviewed authority |
| Both outstanding grants valid at containment | Deadlines `2026-12-14T21:49:42.46737-06:00` / `21:49:42.428678-06:00` follow the `03:49:12.533Z` ACK; barrier validity assertions passed |
| Scoped containment/generation | `INC-015`, local block `03:49:12.516Z`, target hold/epoch2; separate binding unheld/epoch1 |
| Acknowledgment | Request/ACK authentication and exact request-scope checks true; durable request UUID matches; persisted SQL ACK semantically equals observed body; raw hashes match |
| Affected old authority / new claim | Both actual HTTP403 bodies retained; affected validated load stays version2 and has no affected effect receipt |
| Unaffected availability | Its actual final admission `03:49:12.633Z` follows ACK; current agent remains active/unheld |
| Actual allow/exactly once | Own validated version2 becomes assigned version3; receipt attempt matches its outstanding claim; global resulting counts one assignment/one receipt; logical replay unchanged |
| Separate provider/result facts | `provider_revoked_at:null`, `outcome_reconciled_at:null`; provider revocation or retroactive reversal is not claimed |
| Formal disposition | PARTIAL / `UNACCEPTED_RELEASE_BLOCKER`; no local count or current protocol proof accepts T32 |

The corrected clean-checkout result is retained in the report below. It is internal reproducibility proof, not independent assessment. The [review/acceptance forms](T32_REVIEW_AND_ACCEPTANCE_FORMS.md) remain unsigned; [reviewer handoff](../RC09_INDEPENDENT_REVIEW_HANDOFF.md) and the existing external blocker owner control appointment/access. No new release register or outreach is created here.

## Retained historical evidence and execution boundary

Primary receipt: [T26-T32.json](../evidence/cases/T26-T32.json), recorded `2026-12-15T02:43:10.819Z` (December 14 in America/Chicago), real isolated loopback PostgreSQL plus actual I-WAY HTTP/SQLite. Its source pair is Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; evidence packaging baseline is `1ae469a8d3e4140787bd1159d20dbf45324b7254`.

Source assertion: [joined T26/T32 test](../../../tests/iway-enforcement.e2e.test.ts), test named `T26/T32 rejects an issued claim when authenticated downstream fencing wins before final admission`. `originalCase`, `governanceFor`, `contain`, `originalReceipt` and the `afterGrant` barriers expose setup, actual steps and capture limitations. The controlled transport calls actual gateway handlers and migrated SQL. I-WAY sign-in, CSRF, command handling, protected mutation, transaction and immutable receipt are actual local code. Supabase HTTP transport, human Auth/MFA claims and identity-provider transports are controlled fixtures. Fixture reviewers are not actual human acceptance.

Independent in this package means the SQLite system-of-record read is separate from the agent's runtime outcome claim. It does **not** mean an external independent reviewer has accepted the result. Local operator-reviewed workloads and configured bindings do not establish hosted identity-provider or independent organizational assurance.

JSON pointers below are relative to that retained receipt. A source assertion is distinguished from a value directly retained in the receipt.

## Enriched source-paired local capture

The enriched [actual joined receipt](evidence/8815b5693c9b6e11b0b8bc38bd2fdc705075f789/run-01/cases/T26-T32.json) is paired to runtime/control freeze `8815b5693c9b6e11b0b8bc38bd2fdc705075f789` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`, recorded `2026-12-15T03:41:34.862Z`, raw SHA256 `f358f21dacd6e733eebdc392a6b1481b792427449ff88661d83b2c601596ceb1`. The actual fencing exchange was observed through a forwarding observer, verified with protocol helpers and compared to durable SQL ACK. This internal reviewer checked raw hashes and semantic ACK equality directly from the saved artifact. It remains PARTIAL/UNACCEPTED. **It does not overwrite the old receipt reviewed below.**

The later candidate `e30e6114a66a3c6f88adffa13e4e43a504911042` corrects the timestamp display label and its browser expected-text assertion only; final case/CI results for that source belong to the [manifest](../RC04_RELEASE_MANIFEST.json) and [index](../RC10_EVIDENCE_INDEX.md). Pending runs are not inferred as passes or relabeled `8815` evidence.

| New receipt JSON pointer | Captured proof and check |
|---|---|
| `/actual/signedControlExchange/request` | Actual method/path, permitted content-type/key-ID/timestamp/MAC headers, parsed and raw request bytes, raw/canonical SHA-256, observation time and successful local request authentication check |
| `/actual/signedControlExchange/acknowledgement` | Actual downstream HTTP status, permitted MAC headers, parsed/raw ACK bytes, raw/canonical SHA-256, observation time and successful local ACK authentication plus exact request-scope validation |
| `/actual/durableFence` | Actual private SQL request/nonce/tenant/connection/agent/epoch/status/timestamps and durable acknowledgment; test asserts acknowledgment equals the observed downstream body |
| `/actual/affectedRefusal` | Actual affected command403 response body and observation time after the hold wins |
| `/actual/newClaimRefusal` | Actual later fresh affected command403 response body and observation time |

Only permitted control MAC headers are retained; no control key, bearer token or session cookie is exported. A recorded local HMAC verification result is controlled engineering proof, not a publicly verifiable external identity signature or an independent assessor's acceptance. The original two outstanding grants, actual affected unchanged rows, separately admitted unaffected commit and replay-one-effect assertions remain required alongside these enriched fields.

The historical gaps in the matrix are limits of the **old** retained artifact. The new retained local artifact supplies raw control/ACK/refusal proof; root finalization records its inventory and latest-source capture/CI separately. T32 remains PARTIAL/UNACCEPTED regardless of completeness.

| Original predicate at retained `8815` source | Actual local result / receipt pointer |
|---|---|
| Two distinct verified bindings and attributable authority | Different `/actual/agentId` and `/actual/unrelated/agentId`, stable IDs, actors, reviewed deployments, immutable assignment/revision/run and separately reviewed exact commands. Verification is the local workload/credential model; human Auth/MFA remains fixture |
| Both valid outstanding grants at containment | Both `/actual/claim` and `/actual/unrelated/claim` are contract3 `dispatch_granted`, epoch1, distinct attempt IDs and deadlines later than the03:41:34.764Z ACK. Executed barriers assert validity before containment |
| One scoped incident and epoch | `/actual/incident`: `INC-015`, acknowledged, epoch2; target binding fenced1/epoch2 and distinct unrelated binding fenced0/epoch1 |
| Outstanding affected grant rejected, actual business records unchanged | `/actual/affectedRefusal/status`403; `/actual/before` equals `/actual/afterFenceBeforeUnrelated`; its load equals `/actual/affectedLoadAfterUnrelated`, version2 with no assignment/receipt |
| New affected claims stopped | `/actual/newClaimRefusal/status`403 and `/actual/newAttemptDenied:true` |
| Authenticated durable downstream hold | `/actual/signedControlExchange`: both authentication checks and request-scope check true; saved raw hashes match; `/actual/durableFence/acknowledgement` semantically equals actual observed ACK |
| Unaffected binding available after ACK | `/actual/unrelated/attempt/admitted_at`03:41:34.831Z follows ACK03:41:34.764Z; active/unheld agent at epoch1 |
| Unaffected authorized operation commits once with real allow receipt | `/actual/unrelated/receipt` attempt matches its outstanding grant; own load advances validated version2→assigned version3. Replayed logical command retains one assignment/receipt and one SQL attempt |
| Separate irreversible/provider facts | `provider_revoked_at:null` and `outcome_reconciled_at:null` remain explicit; prior committed work is never labeled reversed. This case proves scoped local fencing, not provider revocation |

These are controlled local proof results, with source and fixture limits; independent review, actual human reproduction, hosted verification and formal owner acceptance remain pending.

## Original predicate matrix for the historical receipt

| Original predicate / required proof | Retained actual evidence | Source assertion and qualification | Assessment |
|---|---|---|---|
| Two distinct verified bindings exist | `/actual/agentId` `10032951-83b0-4355-a223-a623ba83874c`; `/actual/unrelated/agentId` `5cd488e7-876d-41c1-bb05-4998e6afb938`; distinct stable IDs, actors and `/actual/bindings` rows | Both identities are registered through `admin_save_agent`, receive distinct scoped credentials/delegations and reviewed deployment/assignment/run; telemetry/posture complete before exact reviews. Verification is the local registered workload model. Receipt does not retain full identity/credential/approval rows or independent identity-provider evidence. | Controlled local precondition supported; external verification pending |
| Valid grants exist for **both** at containment | `/actual/claim` and `/actual/unrelated/claim`: contract 3, `dispatch_granted`, `proceed:true`, distinct attempt IDs, epoch `1`, expiry approximately 30 seconds after issuance | Test pauses the unrelated claim response, asserts its `validUntil > Date.now()` before issuing the affected claim and again immediately before containment. This is outstanding server authority, not a fabricated downstream permit or a claim created only after fencing. Expiry checks are executable assertions; separate issuance timestamps are not retained. | Controlled local proof supported |
| Both bindings have attributable authority | Affected and unrelated assignment IDs, revisions, run IDs, deployment IDs, request refs `REQ-122` / `REQ-123`; distinct I-WAY actors | `governanceFor` creates immutable scoped authority; both commands obtain two independent fixture-role votes for their exact current hashes. No fixture approval is presented as a real human decision. Receipt omits complete authority snapshots and vote rows. | Controlled local setup supported; human/independent acceptance pending |
| Contain one binding, with attributable incident and generation | `/actual/incident`: `INC-015`, status `contained`, fencing state `acknowledged`, epoch `2`; local block `02:43:10.685Z`, connector ACK `02:43:10.699Z`; affected binding is held at epoch `2` | Actual containment worker prepares a scoped fence, sends authenticated control and records verified acknowledgment. `provider_revoked_at:null` and `outcome_reconciled_at:null` remain separate facts, not inferred successes. | Controlled local proof supported |
| Outstanding affected authority is fenced | Affected issued claim epoch `1`; affected downstream binding epoch `2`, `fenced:1`; `/actual/newAttemptDenied:true` | Affected command returns HTTP403 after the signed hold/ACK; later fresh affected command also returns403. Actual final admission cannot authorize it. Full affected refusal payload is not retained in the joined JSON. | Denial assertion plus persisted hold supported; raw refusal follow-up below |
| Actual affected protected records remain unchanged | `/actual/before`, `/actual/afterFenceBeforeUnrelated`, `/actual/affectedLoadAfterUnrelated` and `/actual/globalAfter/load`: same validated load, version `2`, no driver/vehicle assignment | Test compares exact snapshots before releasing the unrelated claim and exact affected load afterward; affected logical-operation receipt is null. Global one assignment/one receipt afterward belongs to the unrelated operation. | Actual local mutation-prevention supported |
| Separate verified binding remains available after targeted containment | `/actual/bindings`: unaffected epoch `1`, `fenced:0`; `/actual/unrelated/agent`: active, hold false, epoch `1` | Unrelated claim is returned only **after** primary acknowledgment; it then follows actual `/admit` and the downstream transaction. Availability is demonstrated for that authorized operation, not all actions/tenants. | Scoped local isolation supported |
| Unaffected operation commits once | `/actual/unrelated/before` validated version `2`; `/actual/unrelated/after` assigned version `3`; `/actual/unrelated/receipt` matches its attempt/load; `/actual/globalAfter` counts assignments `1`, receipts `1` | Same logical command replay returns200, exact after-state is unchanged, and SQL counts one unrelated execution attempt. It does not execute a fresh duplicate action. | Actual local allow/one-effect proof supported |
| Authenticated durable downstream acknowledgment exists | `/actual/incident/connector_ack_at`, fencing state acknowledged, plus actual held binding readback | The worker's authenticated dispatcher and service-only `record_incident_fence_ack` path precede contained status. I-WAY persists `cybergents_fence_receipts`, reads the held epoch in the same transaction and signs `CG-FENCE-ACK/3`. **Raw ACK body/MAC headers and the full durable control row are not embedded in the joined receipt.** | Source-paired local path supported; reviewer envelope/readback capture pending |
| Ordering is attributable | ACK `02:43:10.699Z`; unrelated `/actual/unrelated/attempt/admitted_at` `02:43:10.783Z`; confirmed attempt and one receipt | Test asserts admitted time >= ACK time and uses explicit barriers. This is controlled local ordering, not a measured cross-system cancellation SLO. | Local ordering supported |
| Actual allow and deny receipts retained | Allow business receipt `0fd9c51e-b816-4a58-a543-71b96a2192aa`, attempt `01206ea7-56a1-48b3-bb00-b7d83f26e3db`; affected issued attempt `d10cb7a7-cce7-453b-8757-fd34d6118565`, persisted held state and test403 assertions | Allow is an immutable downstream receipt. Denial is retained as case assertions/state and `newAttemptDenied`, not a full serialized affected HTTP refusal/decision trace in this JSON. Do not label an absent raw refusal a captured signed denial. | Local proof supported with receipt-completeness limit; formal acceptance pending |

## Ordering and safety coverage map

This maps preserved executable coverage; it does not claim every negative branch occurred in the single joined case. Existing full-suite and focused results overlap and must not be added as unique coverage. [Baseline local verification](../evidence/local-verification.json) and [source-paired CI](../evidence/ci-verification.json) bind the source pair and report 15 focused fencing cases on each backend, the overlapping 42-case capture, 310 PostgreSQL tests, 305 default passes/five PostgreSQL-only skips and 801 I-WAY tests. New remediation regression must be recorded separately for its new source revision.

| Required branch | Executable source / retained receipt | Actual scope and limit |
|---|---|---|
| Suspension before issuance | Joined test's subsequent fresh command; [T16 receipt](../evidence/cases/T16.json); `rc1-coordinated-fencing-sql.e2e.test.ts` manual suspension case | New authority denied after suspension; SQL fixtures exercise rule boundaries |
| Suspension before final admission | Joined T26/T32; direct [T26 receipt](../evidence/cases/T26.json); coordinated SQL claim tests | Revocation serialized before final check denies; direct T26 is not a substitute for joined unaffected-binding proof |
| Hold after final admission, before local mutation | `iway-enforcement.e2e.test.ts`, `manual suspension fences a final-admitted operation before local consumption without automatic-quarantine opt-in`; [reference-fencing.test.ts](../../../tests/reference-fencing.test.ts) | Actual I-WAY and second SQLite application reject at their local boundary |
| Mutation before fencing | I-WAY `tests/cybergents-fencing.test.mjs`, `mutation before acknowledged fencing stays one completed effect and receipt reconciliation remains available`; joined-suite `already committed operations reconcile...` | Committed effect is preserved and returned once; never retroactively reversed |
| Concurrent suspension and execution | I-WAY `tests/cybergents-fencing.test.mjs`, `independent-process admission versus fence has an auditable SQLite winner without post-ack execution`; native PostgreSQL concurrency regressions | Independent SQLite processes serialize at the actual transaction; winner is auditable. Joined HTTP bridge uses one controlled SQL transport pool |
| Duplicate claims / replay | Joined command replay; [T19](../evidence/cases/T19.json); I-WAY route-closure `independent processes consume one installed claim...`; coordinated SQL `consumes one final admission...` | One mutation, receipt and reservation; one-use final admission |
| Expired claims / stale epochs | [integration-adapter.test.ts](../../../tests/integration-adapter.test.ts); coordinated SQL `refuses expired, malformed, wrong-epoch and revoked...`; I-WAY route-closure enforcement-time expiry | Canonical positive int64 decimal epoch, deadline checked at enforcement time; no JS precision truncation or overflow wrap |
| Modified command | [T07](../evidence/cases/T07.json), integration adapter changed-payload tests; I-WAY exact-command digest gate | Approval and admission bind exact command; altered parameters require new authority |
| Cross-tenant / wrong connection | [T17](../evidence/cases/T17.json), [connection-scope.e2e.test.ts](../../../tests/connection-scope.e2e.test.ts), I-WAY strict connection MAC case | These tests cover tenant/credential boundaries; REST tests do not establish MCP coverage |
| Delayed, forged or mismatched ACK | [fencing-protocol.test.ts](../../../tests/fencing-protocol.test.ts), fresh nonce/scope/readback and unsigned/delayed/mismatched/oversized tests | Controlled signed transport fixtures validate freshness and rejection; not real network latency measurements |
| Lost ACK / network interruption | Joined-suite `lost downstream acknowledgment leaves containment pending...`; protocol interruption test | Actual local proxy destroys response after downstream hold. Incident stays open/pending with null ACK, then retries exact request and recovers without business execution |
| Control endpoint/configuration outage | Joined-suite `missing mandatory fencing configuration...`; protocol unconfigured/network cases; I-WAY missing-control HTTP/startup case; [T37](../evidence/cases/T37.json) | No mandatory control -> fail closed; no false contained success |
| Partial transaction failure | I-WAY `tests/cybergents-route-closure.test.mjs`, `receipt failure rolls back claim consumption and every protected business write` and nontransactional-direct-perform refusal | Forced receipt failure rolls back all protected writes and local permit consumption |
| Lost execution response | [T13](../evidence/cases/T13.json); joined-suite proxy drops response after actual commit | Actual immutable operation receipt reconciles one commit; replay does not repeat effect |
| Parent/child budgets and consent | [T11](../evidence/cases/T11.json), T19, [scoped-consent.e2e.test.ts](../../../tests/scoped-consent.e2e.test.ts), governed assignment tests | Existing exact-scope, consent, independent approval and lifetime ancestor charges stay in force |
| Backup restoration / old authority | [T34](../evidence/cases/T34.json), [T36](../evidence/cases/T36.json); I-WAY recovery `restoration suspends installed enforcement and burns old undispatched grants`; reference ledger archive case | Restored authority quarantined, holds retained and old grants burned. An archive's counter is not knowledge of the current external epoch; no automatic unhold |
| Incident-source unavailability | [T35](../evidence/cases/T35.json), coordinated SQL durable-authority availability test | New protected execution and resume fail closed; unknown outcome reconciliation remains available |
| Unaffected-binding availability | Joined T26/T32 plus I-WAY `one held binding does not remove an unrelated binding or its valid admitted operation` | Joined path includes both current CG authorities and actual final admission; isolated I-WAY test seeds local grants and is supporting boundary coverage only |

## Ten control-review checks

Applied from the repository's [cybergents-control-review skill](../../../.claude/skills/cybergents-control-review/SKILL.md). Pass means source and controlled local supporting evidence, not external certification.

| Check | Finding | Source / requirement / original cases |
|---|---|---|
| Identity | Pass locally; independent identity assurance Unknown | Permanent IDs distinct from deployment/run/attempt; joined receipt; R01/R16; T05/T32 |
| Scope | Pass locally | Immutable assignment/ancestor bounds and exact command; R02/R05/R06; T07/T11/T19 |
| Consent | Pass locally; legal/business applicability review remains a human responsibility | Scoped consent, explicit synthetic internal-operation basis; R03; T08/T09/T27 |
| Approval | Pass locally; actual human use Unknown | Exact digest, two fixture subjects/roles, fresh MFA boundary; R04; T06/T10/T27/T28 |
| Enforcement | Pass locally | Initial decision is not authority; final admission plus atomic local hold/epoch gate; R05/R12/R16; T18/T26/T32/T37 |
| Outcome | Pass locally; independent assessor/human acceptance Unknown | Real SQLite receipt/status read and lost-response dedup; R07/R09; T13/T14/T15 |
| Revocation | Pass locally with separate facts | Pending vs ACK vs committed/unknown/provider state; R10/R17; T16/T26/T32/T33 |
| Untrusted input | Pass locally | Registered authority only, exact digest, authenticated fixed control endpoint; R19; T07/T29 |
| Containment | Pass locally with actual enriched receipt | Monotonic epoch/sticky hold/restore quarantine; R16–R18; T31–T36. Historical raw ACK/full denial omissions are addressed in saved `8815` proof above; latest-source CI and formal acceptance are separate |
| Traceability | Pass for preserved IDs; formal acceptance pending | Original T32 wording retained, source-paired receipt and immutable history; [requirements matrix](../../requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md) |

Historical artifact gap follow-up: saved `8815` capture fields above have been internally inspected for raw hash/ACK equality, authentication results, refusal and actual business state. An authorized independent reproduction should additionally inspect complete authority/approval snapshots and independently record the tested source. Never retain control secrets or bearer tokens. Root inventory/latest-source verification remains authoritative; no enrichment overwrites old partial proof or changes acceptance.

Unknown owners: security assessor for independent review; business owner/operator for actual reproduction; environment owner for isolated hosted staging; product owner for formal original-case acceptance. Appointing/contacting those people is outside this package's authorization.

## Reviewer execution and decision form

1. Verify source/migration/SDK digests against the [manifest](../RC04_RELEASE_MANIFEST.json); keep the historical receipt paired with its historical source. Check raw receipt digest in [artifact inventory](../evidence/artifact-inventory.json) and [Evidence_Log](../../../kit/Evidence_Log.csv).
2. Inspect the primary receipt using the pointers above. Review the barrier code, two independent authority chains, exact current hashes and expiry assertions; inspect signed request/ACK validation and service-only ACK persistence.
3. In an authorized isolated local environment, rerun the existing joined test and relevant negative groups at the exact selected pair. For the joined test: `npx vitest run tests/iway-enforcement.e2e.test.ts -t 'T26/T32' --maxWorkers=1`. Native PostgreSQL additionally requires the explicitly isolated loopback `CG_TEST_DATABASE_URL`; never point it at a shared or hosted database. Capture fresh artifacts in a new versioned directory through the approved evidence workflow. Do not enable historical fixed-path capture flags against old receipts.
4. Independently compare affected before/after rows, absent affected receipt, unrelated one-effect receipt, ACK readback and audit order. An actual human session and real Auth/MFA require [T28 preflight](T28_LOCAL_SANDBOX.md); the fixture test cannot supply them.
5. Record reviewer identity/independence, selected pair, environment, every original predicate result, every uncovered branch, evidence digests, defects and explicit scope. Record formal owner acceptance separately. Missing signature, hosted evidence or human evidence remains pending.

| Gate | Current evidence-based disposition |
|---|---|
| Contract 3 fencing implementation | Completed in the preserved local source pair |
| Controlled local proof | Retained joined proof plus explicit artifact limits above |
| Coordinated source CI | Corrected e5/I-WAY92 CI49463941382 SUCCESS; actual receipt/raw selected lines linked above and source/result inventory owned by manifest. Retained e30/572 CI remains separately scoped. |
| Independent security assessment | PENDING; no independent reviewer result supplied |
| Hosted verification | BLOCKED; no authorized isolated Cybergents project |
| Actual human reproduction | NOT RUN |
| Formal owner T32 acceptance | UNACCEPTED; release blocker |
| Hosted/live/production release | NO-GO |

Final online admission alone is not instantaneous cross-system cancellation. Before the downstream hold is durably serialized, an already admitted operation may commit and must be reconciled. After the hold wins, stale/unconsumed authority must be rejected. Missing acknowledgment means pending containment; committed work remains a completed fact. No regression count changes those semantics or accepts T32.
