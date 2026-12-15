# T28 reproducible local human sandbox

**Prepared, not executed by actual testers. T28 remains NOT RUN.** A local human run is authorized preparation scope; hosted testing, infrastructure creation, paid providers, live customer records and production remain prohibited. This recipe creates no Supabase cloud project and does not authorize starting new infrastructure under the current NO-GO. An environment owner must supply an approved isolated local Auth stack before the human steps can run.

## Original acceptance contract and present preflight

From [T28](../../../kit/Test_Matrix.csv), R15, applicability Yes:

- Stimulus: **Complete governed sandbox flow and exercise human fallback**.
- Expected result: **Business owner and operator can reproduce expected result and exception handling**.
- Evidence: **Recorded outcomes, runbook and sign-off**.

Read-only local observation on December 14, 2026 (America/Chicago): Docker and Supabase executables are installed; repository `supabase/config.toml` is absent and the conventional local Docker engine pipe `\\.\pipe\docker_engine` is absent. Those observations do not prove that no alternative Docker context exists. A healthy real local Auth/PostgREST/TOTP stack has not been demonstrated. The loopback PostgreSQL test service alone is not Supabase Auth. The existing test harness substitutes Supabase transport and human Auth/MFA claims; it cannot satisfy these prerequisites.

No real tester is appointed, no MFA enrollment has been completed for this case, no human result/signature exists, and no local Auth infrastructure was created by preparing these instructions. Track the real environment and participant dependencies through [EXTERNAL_BLOCKERS](../EXTERNAL_BLOCKERS.md), especially the existing human nomination/access owner. Historical Cybergents project `fnihmhirznwmvdvbmkbe` remains inaccessible; I-WAY-UAT and other applications remain separate.

## Compatible versions and installation

The retained reference proof pair is Cybergents `572a50ca3d80f2371165d9785782645bf1d07fdc` and I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; evidence commit `1ae469a8d3e4140787bd1159d20dbf45324b7254`. T04/T20 remediation changes the current candidate. **For a new human execution, use the final current [RC04 manifest](../RC04_RELEASE_MANIFEST.json), not a guessed newer revision or a silently relabeled historical receipt.**

An environment owner prepares isolated detached checkouts under a new local sandbox directory and records both actual source SHAs. Keep the original `C:\Cdev\Dec iWAY\I-WAY` working directory untouched. Do not merge PR2 or PR28. I-WAY's observed PR target is `ui-opt-001-010`; that observation does not identify a production branch.

In each selected checkout, install pinned dependencies using `npm ci`. Use Node satisfying both repositories (I-WAY declares `>=24.13.0`; record actual version). In the Cybergents checkout verify source/vendor compatibility before any human action:

```powershell
git rev-parse HEAD
node --version
node scripts/build-connector-sdk.mjs --check --iway='../iway-integration'
```

Set `--iway` to the **actual isolated compatible checkout**, not an unrelated application path. Capture the SDK verification output, selected manifest digest and source/migration digests; SDK version must remain `0.3.0`, execution wire version `3`, headers `cg-contract: 3` and `cg-adapter: cybergents-adapter/3`. Human results at an unverified pair are not portable to another revision.

## Real local Auth environment handoff

This is a prepared environment recipe, not evidence that it has run. The current missing local Auth environment is an explicit blocker. A facilitator must not replace it with fake JWTs, patched `getUser`, SQL-set `auth.uid`, injected `aal2`, a fixture transport or sample `/w/demo` UI.

| Preflight item | Required check and evidence | Stop condition |
|---|---|---|
| Existing isolated local stack | Environment owner identifies local work directory, Docker context, container set, loopback service ports and local-only credentials; obtain healthy CLI status | No running approved stack, ambiguous ownership or non-loopback endpoint |
| Configuration | Local CLI project config has a unique local project ID; Auth site URL/redirects point only to the selected Cybergents loopback origin; local email capture is available; TOTP enrollment and verification enabled | Hosted project/ref or another application's credential appears |
| Database | The selected stack has the exact manifest migration list/digests, real `auth.users`, PostgREST and RLS; record applied versions | PostgreSQL-only harness, missing migration or shared database |
| Browser Auth | Real people receive a local magic link through the local mail UI, sign in and reach their actual tenant | Sample data, test JWT, bypassed Auth or another tenant |
| TOTP | Each real approving account enrolls its own authenticator and completes challenge; record redacted subject/method/time and successful server boundary | Shared seed/account, fake MFA claims, seed/code captured in evidence |
| Network/control | CG and I-WAY origins/ports fixed; dedicated fencing key and connection UUID match both server configs | Missing/unmatched control configuration or untrusted endpoint |
| Worker | Authenticated `POST /api/internal/reliability` works, with notifications disabled unless separately approved | Worker unavailable or external provider activation required |
| Synthetic-only isolation | Owner checks selected DB/storage paths, source pair, participants and synthetic records | Live/customer records, production endpoint or unapproved hosted target |

For an **already approved local stack directory**, the installed CLI exposes `supabase status -o json --workdir <directory>`. Capture its output in a private variable and inspect only status/origins in redacted evidence: the status JSON contains keys and must not be pasted into the evidence package. Configuration and lifecycle commands are held for the environment owner; never use `supabase link`, hosted `db push`, another project's credentials or a blanket reset to make this case work.

If a local stack must later be prepared under separately authorized infrastructure scope, the concrete recipe is: initialize a **new dedicated local directory** with `supabase init`; copy the exact selected checkout's complete `supabase/migrations` directory there; review local project ID, ports, `auth.site_url`, `auth.additional_redirect_urls`, local email capture and `[auth.mfa.totp]` enrollment/verification settings; start the local containers and apply only the selected local migrations. Record CLI/configuration/image versions and migration output. Do not overwrite another local config or reset an existing database. These setup operations have not been executed or certified here.

## Server configuration, without secret-bearing evidence

Populate the selected Cybergents checkout's private `.env.local` from [.env.example](../../../.env.example). It must refer only to the approved local Auth stack. Public browser variables are local site URL, local Supabase URL and local anonymous/publishable key. Server-only values are service role key, a fresh random hashing pepper, offline ES256 Passport/audit keyring, reliability secret and fencing config. Keep billing/model/email provider values unset. Never commit a populated file or capture it in a screenshot.

Configure a unique connection UUID through the actual Integrations UI. For that UUID:

```text
Cybergents CG_FENCING_CONNECTORS:
{"<connection-uuid>":{"endpoint":"http://127.0.0.1:4180/api/ops/security/fence","keyId":"t28-local-control-1","secret":"<dedicated 32+ byte random secret>"}}

I-WAY CG_FENCING_CONTROL_KEYS:
{"<same-connection-uuid>":{"keyId":"t28-local-control-1","secret":"<same dedicated secret>"}}
```

The placeholders are documentation, not runnable credentials. Match key ID/secret privately; do not reuse gateway/outcome keys or expose them to the browser. The actual dispatcher accepts explicit loopback control URLs; all other deployments need the approved HTTPS endpoint. Control authentication permits a hold, never an execution or unhold.

Start Cybergents with `npm run dev -- --hostname 127.0.0.1 --port 3000`, using the selected private local environment. Verify `/api/health`, then actual `/login` and `/w/<slug>`; a health response alone does not validate Auth or enforcement.

Use a new private I-WAY database path such as `<sandbox-root>\iway-data\operations.sqlite`; set `IWAY_OPS_DB` and `IWAY_OPS_PORT=4180`. Bootstrap its initial actual human carrier account with:

```powershell
npm run ops:init -- '<actual-owner-local-login>' '<actual-owner-name>' 'T28 synthetic carrier' 'America/Chicago'
```

The script reads a 12+ character local account password through standard input. Supply it privately; do not put it in a command argument, transcript or evidence. Start first without a CG installation only for **unprotected synthetic setup**, before any governed scenario step. Open `http://127.0.0.1:4180/app` and sign in. The start command can load a private environment file explicitly:

```powershell
node --env-file=.env.t28.local scripts/operations-start.mjs
```

The script binds loopback and does not automatically load `.env.local`. Protect the private file and record only variable names. Final governed configuration requires `CG_BASE_URL`, separately scoped `CG_DECISIONS_KEY`, `CG_OUTCOMES_KEY`, `CG_DISCOVERY_KEY`, `CG_INSTALL=1`, `CG_TENANT_ID`, `CG_ACTOR_ID`, `CG_CONNECTION_ID`, `CG_AGENT_ID`, `CG_FINGERPRINT`, `CG_ASSIGNMENT_ID`, `CG_ASSIGNMENT_REVISION`, `CG_ASSIGNMENT_RUN_ID`, `CG_DEPLOYMENT_ID` and `CG_FENCING_CONTROL_KEYS`. Values must come from the actual setup below. Missing mandatory fencing keys must block startup; this is an expected guard, not a reason to disable enforcement.

## Real identities, roles and synthetic records

Appoint actual people before scheduling execution. Record names/subjects only in restricted evidence; publish redacted references. Minimum independent roles are: business owner/accountable owner, operator/requester, human business approver and distinct human security approver. A person may perform administrative setup and observe, but one person switching accounts cannot satisfy two-person approval independence. The operator cannot approve its own command; the owner does not automatically fill every approval slot.

1. Each person uses real local magic-link sign-in. Owner creates `t28-synthetic-<unique-suffix>` through `/onboarding`. Capture tenant UUID/slug, actual Auth subjects and `/people` roles. The delivered People page displays roles; it does not expose an invitation/role editor. A trusted environment facilitator provisions memberships only for these verified real Auth subject UUIDs in this isolated tenant and retains an owner-approved access record. Do not seed fake `auth.users`, votes, terminal run state or execution receipts. The schema is `public.memberships(workspace_id,user_id,role,display_name)`; valid roles are defined in the core migration. Suggested roles: owner for business owner; analyst for operator's investigative console; approver for business reviewer; security_admin for distinct security reviewer; integration_admin only for the integration facilitator. Membership provisioning is setup, not evidence that any human approved an operation.
2. In I-WAY, the actual carrier owner creates distinct local accounts for operator/dispatcher (only `load:view`, `load:dispatch`, `load:validate`), synthetic driver and any separate observer. Create a synthetic vehicle. Carrier approves driver/vehicle readiness and a future synthetic driver expiry; use no real driver/customer record. Record actual account/tenant/resource IDs, never passwords.
3. Create three synthetic validated loads assigned to the dispatcher: `T28-ALLOW-<suffix>`, `T28-DENY-<suffix>`, `T28-CONTAIN-<suffix>`. Use synthetic pickup/delivery names and future times, 1,000 lb, a compatible approved vehicle, synthetic customer, and no third-party personal data. Record all load versions and before-state. No load is preassigned to manufacture success.
4. Owner/security administrator registers a unique internal agent in CG Agents, with runtime binding `iway-local-server/v1` and the selected connection. Add a short-lived scoped credential fingerprint and delegation for `load.assign` / `loads`; record who reviewed the internal operator/workload relationship. Do not label this an independent external identity assurance.
5. In the actual agent's `Governed assignments and runs` panel, record a reviewed deployment whose immutable version is the selected I-WAY implementation digest/ref and environment `test`. Create an immutable assignment: action `load.assign`, resource `loads`, destination `iway-dispatch`, local destination false, required actions `load.assign`, no delegation, explicit expiry and hard action limit sufficient for the three separately reviewed journeys. Name the accountable owner. That real owner authorizes the exact revision with fresh MFA and starts a governed run. Record assignment/revision/deployment/run IDs from the connector-binding panel.
6. Owner records consent applicability for the exact synthetic internal operation/destination with the actual documented basis and accountable owner. This is a reviewed test-data decision, not a legal conclusion; required-consent variants require genuine scoped consent and cannot be bypassed.
7. Owner/security administrator publishes an actual policy draft for `load.assign` on `loads`: response review, two slots `approver` and `security_admin`, short explicit window, no self-approval. Record published policy version/digest. Review any default higher-priority rule; never weaken an existing control just to permit the scenario.
8. Issue three connection-bound keys with only decisions, outcomes and discovery scopes respectively from `/keys`. Configure I-WAY privately with the recorded binding/governance IDs. Stop the uninstalled setup process, then start the installed governed process once. Its real connector publishes authenticated telemetry on its worker cycle; run the authenticated CG reliability worker to process actual posture. Read the real agent's observations/posture and gateway readiness before submitting a protected command. Do not invent freshness by making unrelated decisions.
9. Each human reviewer triggers the actual MFA panel: `Continue to verification` → `Set up an authenticator` if needed → independently scan/enroll → `Verify code`. After success inspect the exact proposal again and vote. Enrollment and challenge secrets must remain out of evidence; record actual server-accepted MFA timestamp and redacted subject/role.

All setup outcomes and support effort are still NOT RUN. If a field, role operation or actual app step is unavailable at the selected revision, record the concrete installation gap instead of patching the acceptance state in SQL.

## Preserve an actual logical command across human review

Repeated UI clicks can generate new logical operation IDs. The operator must keep the original ID and exact payload while humans review it. The following optional browser-console helper calls the **actual** local I-WAY boundary under the operator's already authenticated session; it creates no fixture identity, fake permit or approval. Use only on the selected `http://127.0.0.1:4180/app` tab. Replace placeholders with actual synthetic IDs and the recorded current version before first submission:

```javascript
var t28Command = Object.freeze({
  action: "load:assign",
  resourceId: "<actual-synthetic-load-uuid>",
  expectedVersion: 2, // replace with the actual recorded version
  idempotencyKey: crypto.randomUUID(),
  payload: Object.freeze({
    driverId: "<actual-approved-synthetic-driver-uuid>",
    vehicleId: "<actual-approved-synthetic-vehicle-uuid>",
    reason: "T28 actual human sandbox legitimate operation"
  })
});
var t28Send = async function () {
  const stateResponse = await fetch("/api/ops/state", {credentials: "same-origin"});
  if (!stateResponse.ok) throw new Error("Actual operator sign-in required");
  const state = await stateResponse.json();
  const response = await fetch("/api/ops/commands", {
    method: "POST", credentials: "same-origin",
    headers: {"content-type": "application/json", "x-csrf-token": state.csrf},
    body: JSON.stringify(t28Command)
  });
  return {status: response.status, result: await response.json()};
};
await t28Send();
```

Repeat only `await t28Send()` for the first-vote, quorum and safe-replay steps; do not regenerate the command, key or expected version during those steps. The same-origin browser supplies Origin and its HttpOnly session cookie; the helper reads current CSRF without printing it. Retain the nonsecret command/operation ID and redacted response; do not screenshot request cookies or the full state/CSRF response. Review all decisions/approvals in the real CG UI. Use a **separate** saved command/key and the actual independent target/version for denied, exception and containment checks. An unauthorized or changed command does not inherit prior votes.

## Worker, evidence and handoff

The operator's private session can invoke the existing local scheduler without exposing its secret:

```powershell
$t28WorkerHeaders = @{ Authorization = 'Bearer ' + $env:CG_RELIABILITY_SECRET }
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:3000/api/internal/reliability' -Headers $t28WorkerHeaders
```

The environment variable must already be loaded privately in this shell. Record the redacted response and workflow IDs, not headers. Repeat bounded ticks until required steps complete or expose a retry/failure; do not directly write ACK or workflow-success rows. Notifications may remain queued/disabled because live email is not activated.

Proceed using the separate [owner](T28_BUSINESS_OWNER_RUNBOOK.md) and [operator](T28_OPERATOR_RUNBOOK.md) instructions and empty [sign-off form](T28_SIGNOFF_TEMPLATE.md). Required evidence per step includes actual tester/observer, selected pair, tenant/binding/assignment/request/attempt/incident references, UTC timestamps plus display timezone, screenshots, actual before/after business records and opaque receipt IDs. Save a new execution directory; preserve old local case receipts, including failures. Hash each finalized redacted file with `Get-FileHash -Algorithm SHA256` and retain the manifest digest in restricted signed results.

Export a fresh audit from the actual evidence page. Obtain the trusted public JWKS through a separately pinned local configuration/owner channel; a key embedded only in the received package is not an independent trust anchor. Verify before expiry:

```powershell
node scripts/verify-audit.mjs '<execution-directory>/audit.json' '<execution-directory>/trusted-public-jwks.json' 'http://127.0.0.1:3000'
```

Use the actual configured issuer if it differs; mismatched issuer/key or modified payload must fail. Capture the verifier's output and inspect the generated PDF. This validates the exported snapshot signature and internal evidence chain within its stated limits; it does not independently anchor all pre-export database history.

Human fallback is a controlled **hold, reconciliation and handoff**, not deletion of the installed gate or a carrier bypass. Restored stores remain quarantined and held. No supported automatic unhold/recovery approval flow is claimed. If a human requires actual resumption to complete the acceptance, record that unsatisfied step and keep the case incomplete. Existing engineering recovery tests are supporting evidence, not a human signature.
