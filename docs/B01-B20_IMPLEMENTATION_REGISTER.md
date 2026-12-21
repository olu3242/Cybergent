# Cybergents implementation and release register

## December 21 · B71–B80

**Protected Preview is READY at [`244acef`](https://cybergents-staging-18i7nts5e-eduradiusllc.vercel.app).** The [health readback](rc1/b51-b75/evidence/244acef42002432643789bafe441f0a2e7a020b1/run-b80-local-01/deployment.json) matched the candidate. The backend remains `configured_unverified`. Production, live enforcement and the external pilot remain NO-GO.

Work began at `c2b8422622bf60de69c23b8028f97a413e89317e` on `b01-consolidated`. Application and test source is `244acef42002432643789bafe441f0a2e7a020b1` with I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. The [evidence index](B71-B80_EVIDENCE_INDEX.md) records execution by source and environment. The [owner action center](rc1/EXTERNAL_BLOCKERS.md) lists remaining decisions.

The [consolidated mandate](mandates/B51-B75_FINAL_PRODUCT_COMPLETION_MANDATE.md) defines B71–B75. B76–B80 are working labels for the five follow-ups below. They add no requirement IDs or acceptance exceptions. The B61–B70 continuation used a different grouping from the consolidated roadmap. The [B70 ledger](B51-B60_IMPLEMENTATION_REGISTER.md) preserves its original numbering and the [B40 index](B31-B40_EVIDENCE_INDEX.md) preserves the earlier baseline.

| Batch and trace | Implemented or observed | Acceptance limit |
| --- | --- | --- |
| B71 · economics · R08, R25 | The [SMB journey](../tests/b21-b50-service.e2e.test.ts) reads one tenant's usage after the worker stops. The [model](rc1/b51-b75/OPERATING_MEASUREMENTS_AND_ECONOMICS.md) prices seven categories from declared inputs and calculates contribution and break-even. | Partial. Usage is synthetic. Provider invoices, paid revenue and customer effort remain unmeasured. |
| B72 · service lifecycle · R07, R11, R13, R25 | [Ordered billing and support](W08_INSTALLATION_COMMERCIAL.md) checks workspace, plan, event and response identity. An owner can cancel renewal during suspension. The [SQL trace](../tests/commercial-operations.e2e.test.ts) follows trial, activation, renewal, monitoring, escalation, failure, recovery, cancellation and offboarding through export. | Partial. Signed fixture events do not establish real settlement or staffed support. Local offboarding leaves downstream containment unverified. |
| B73 · pilot · R15, R25 | [Monitor-only protocol](rc1/RC09_MONITOR_ONLY_PILOT.md) and [synthetic rehearsal](../scripts/pilot-rehearsal.mjs) distinguish consent to observation, research consent, terms, service results and buyer response. | Preparation complete for an internal rehearsal. External execution is blocked. BV-11 and BV-12 remain unaccepted. |
| B74 · readiness · R09, R15, R18 | [Offline comparison](../scripts/release-readiness.mjs) checks the B70 Preview receipt and migration tree against the checkout. New local physical and logical restores exercised quarantine. | Partial. The [baseline health response](rc1/b51-b75/evidence/2254da5afb23963766fa0d0cf52857a335abb77c/staging/b76-protected-reads.json) could not verify database operation. Hosted recovery and rollback still need owner evidence. |
| B75 · reconciliation · R01–R25 | The [requirements register](requirements/REQUIREMENTS_REGISTER.md) has 24 active IDs. The verifier checks 37 original scenario IDs and all 135 historical receipt references against their files. [Case dispositions](rc1/b51-b75/evidence/244acef42002432643789bafe441f0a2e7a020b1/run-b80-local-01/readiness.json) preserve T24/T30 deferrals, T28 NOT RUN and T32 PARTIAL. | Local trace check complete. R22 stays consolidated. Human and independent release decisions remain open. |
| B76 · protected Preview · R15 | [Verifier](../scripts/verify-protected-preview.mjs) supports an explicit read-only configured backend contract. Disabled mode still checks both disabled mutation routes. Vercel returned application health and four page responses. | Scoped application readback. A deployment session does not sign a user into a workspace. |
| B77 · scheduler · R08, R13 | [Runtime observation](../lib/data/automation-state.ts) rejects inconsistent worker and queue counts. [SQL catalogue regression](../tests/escalation.e2e.test.ts) compares every active step with the actual handler registry. | Local mechanism verified. The last hosted database sample had no recorded application ticks. |
| B78 · operator reporting · R08, R09 | [Automations](../components/workspace/automation-operations.tsx) surfaces missing ticks, stale evidence, due work, delivery issues, expired leases and failed steps. Freshness expires on an open page. | Read-only. No hidden rerun, approval or release authority. |
| B79 · browser · R08, R15 | [Desktop and mobile regression](../tests/workspace-settings-browser.e2e.test.ts) crosses both clock boundaries without reloading. Scoped SSR and hydrated journeys have separate receipts. | Automated checks cover named states only. Manual accessibility and real operator acceptance remain open. |
| B80 · harmonization · R09, R15 | Reconciled the canonical register, [requirements trace](REQUIREMENTS_TRACEABILITY.csv), evidence links, [module map](B51-B60_MODULE_ENGINE_CERTIFICATION_MATRIX.md) and [workflow ledger](B51-B60_WORKFLOW_AUTOMATION_MATRIX.md). | Engineering evidence and release decisions remain separate. No completion percentage is inferred. |

### Earlier batches by consolidated mandate

| Batches | Evidence carried forward | Remaining acceptance |
| --- | --- | --- |
| B01–B10, B11–B20 | [Baseline](B01-B10_IMPLEMENTATION_REGISTER.md) and grouped historical W/H mappings below. | Partial. Detailed original B11–B20 wording was unavailable. |
| B21–B30 | [Onboarding, activation, IAM and workforce](B22-B30_IMPLEMENTATION_REGISTER.md) | Partial. Hosted full-path activation, real user approval and bounded model operation. |
| B31–B40 | [Incident, recovery, audit and integration controls](B31-B40_MODULE_ENGINE_CERTIFICATION_MATRIX.md) | Partial. Hosted provider effects, revocation and recovery evidence. |
| B41–B50 | [Infrastructure and commercial scope](mandates/B21-B50_CONSOLIDATED_IMPLEMENTATION_MANDATE.md) and the B21–B50 implementation cards below. | Partial. Existing staging later became available. Independent downstream qualification and customer acceptance remain blocked. |
| B51–B60 | [Staging operations](B51-B60_HOSTED_CERTIFICATION_REPORT.md) cover protected deployment, database rehearsal, synthetic Auth, support and module reads. | Partial. Complete hosted module acceptance remains 0/20. |
| B61–B70 | [Qualification record](B51-B60_EVIDENCE_INDEX.md) includes registration replay, passport changes, tick counters, configuration and regression. | Partial. No complete hosted circular journey. T28 and T32 still need independent participants. |

### Decisions

| Decision | Scope |
| --- | --- |
| Local engineering | GO for controlled development and synthetic verification. |
| Autonomous operation | Local fixtures only. No acceptance of unattended hosted operation or downstream production effects. |
| Hosting | GO for isolated protected Preview. Full hosted certification remains blocked. |
| Human acceptance | T28 NOT RUN. Distinct designated operators and attributable Auth/MFA are required. |
| Independent security | T32 PARTIAL and unaccepted. External review remains open. |
| Commercial | NO-GO for live charges or service commitments. |
| External pilot | NO-GO pending authorization, consent and mandatory acceptance. |
| Live enforcement and production | NO-GO. Neither draft PR is a release approval. |

## Historical register through B70

The dated sections below describe their own commits. Use the December 21 section for the current handoff.

At the B40 checkpoint, `b5429566ebaa7ac130bb34aa68e84692d4731a10` and I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1` passed the 63-migration baseline on both backends. The staging app then served `4faa37e` with its backend disabled. [B40 verification and receipts](B31-B40_EVIDENCE_INDEX.md#verified-application-candidate)

The [B51–B60 hosted execution register](B51-B60_IMPLEMENTATION_REGISTER.md) records the owner-supplied historical project reference, the current access check, and the requirement to configure the dedicated database before deploying the candidate.

The current [B31–B40 implementation register](B31-B40_IMPLEMENTATION_REGISTER.md) records this continuation of the two consolidated mandates. The earlier entries below retain their historical source and acceptance decisions.

## December 18 local authorization continuation

Continuation from `da07181669c124efeb446478403bcccfcc1c6891`, implemented/pushed as `c66c997aa524dc7bd866a7a93c80a0bce8d63719`, closes direct authenticated membership writes that could avoid the existing invitation/managed-access checks. The additive 57th migration retains governed provisioning, reads, service authority and revocation triggers. The [persona authorization note](B30_PERSONA_AUTHORIZATION_CONTINUATION.md) records 14 selected RPC operations across eight personas, core RLS reads and migration/rollback limits. Full local verification passed781+8 skips/default and789/789/native,57 migrations/42 named checks, SDK/types/lint/build; [actual source-qualified receipts](B22-B30_EVIDENCE_INDEX.md#december-18-local-persona-continuation) preserve earlier failures and invocation/source limits. This is representative local coverage, not acceptance of every persona permission or hosted family #2.

Exact-c66 [CI50402682247](https://github.com/olu3242/Cybergent/actions/runs/50402682247) and [browser50402682120](https://github.com/olu3242/Cybergent/actions/runs/50402682120) passed, including I-WAY807 at its compatible pin. The 4fa application, CI, browser, restore and semantic-coverage receipts below remain the prior release freeze. They do not verify the new SQL candidate; RC04v7/T28 source matching must be reviewed again before a later acceptance run. Hosted backend acceptance remains BLOCKED; T28 NOT RUN; T32 PARTIAL/UNACCEPTED; pilot/live/production NO-GO.

## Current December 17 B22–B30 super batch

The [December17 owner mandate and scope-specific criteria](B22-B30_IMPLEMENTATION_REGISTER.md) continue from local43ac8ed, reconciled to remote781bc3b with its Direction C interface preserved. This instruction reuses B22–B30 labels; the new view uses SB22–SB30 criterion IDs without renumbering historical packages, R IDs or T contracts. [Workflow/automation matrix](B22-B30_WORKFLOW_AUTOMATION_MATRIX.md), [actual evidence](B22-B30_EVIDENCE_INDEX.md), [hosted report](B22-B30_HOSTED_CERTIFICATION_REPORT.md) and [operations runbook](B22-B30_STAGING_OPERATIONS_RUNBOOK.md) are views of this same release authority. Existing B51–B75 source/results below retain their historical execution pins and do not describe later changed application bytes.

Starting verification at781bc3b passed560 default tests+6 PostgreSQL-only skips,54 migrations/42 checks, SDK/typecheck/build. Independent local remediation adds bounded scheduler database/handler waits, truthful retry exhaustion, finite invitation/terminal offboard controls, immutable workforce input authority and continuous credential expiry checks; focused tests and actual killed-worker replacement passed. Ending full verification, source/CI/deployment and coverage remain source-qualified in the new index. No definition/trigger count is reported as autonomous E2E success.

**Ending application/deployment source:** `4faa37e50e57996528208f29f88d9e537628aba8`; compatible I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. The later handoff commit contains documentation/evidence only and is reported at delivery. [Exact CI50218355361](https://github.com/olu3242/Cybergent/actions/runs/50218355361) and [browserCI50218355352](https://github.com/olu3242/Cybergent/actions/runs/50218355352) passed:617 default+8 PostgreSQL-only skips/625 PostgreSQL, I-WAY807,56 migrations/42 named checks, SDK/types/lint/build. Actual native local625 and current-source physical restore passed. Actual Windows default617+8 remains at b0c4a0e; the later four-line keyboard-harness correction changes no application/UI/SQL/SDK Git blobs. Failed b0 keyboard evidence remains immutable.

Controlled-local predicate audit at exact4fa qualifies **16/16 implemented workflows and19/19 implemented bindings**, supported by70 passed assertion proofs, not inferred from counts. The catalog has17 definitions:16 handler-backed(94.12%) plus planned credential hygiene without handler. Eight scoped persona connection-administration/cross-tenant cases passed; these are not every role/action combination or real human Auth/MFA. Full hosted-family acceptance remains **0/20**; no product-completion percentage is established. The [sealed78-artifact primary package](rc1/b22-b30/evidence/4faa37e50e57996528208f29f88d9e537628aba8/run-01/artifact-inventory.json) includes the semantic ledger and source/evidence qualification. Manifestv7 binds465 text sources,6 binary assets and56 migrations; the read-only T28 preflight matched465/465 and56/56 while correctly returning BLOCKED/NOT RUN.

The [protected preview](https://cybergents-staging-6ev314x1q-eduradiusllc.vercel.app), deployment `dpl_H9shXe6y1Nd9KFCAAB8ushTGnPze`, is READY at exact4fa. Actual deployed5views/10scans, CI18scoped/36scans+4public/8scans+DirectionC27views/54scans, eight appearance choices and native selector/Tab checks passed with zero recorded axe violations/overflow. Manual axe-incomplete limits remain23scoped/2public/5deployed; DirectionC incomplete aggregate is unrecorded. Health200 explicitly says backend disabled/unverified, gatewayApi:false and release NO-GO; both mutation probes503. SSO/root aliases preserved, configured Node22.x unchanged and actual hosted runtime version unexposed. Tiny synthetic restore retained68 evidence rows, refused9unconsumed+1consumed archived claims and kept unknown effects/budgets held; no hosted RTO/RPO guarantee. Fresh operating extraction retains17 unknown economic inputs and no actual WTP/customer-effort/paid-model evidence.

**Decisions:** GO for authorized development/local synthetic verification and protected application preview. Hosted backend staging acceptance BLOCKED; B21 hosted closure unproven. Actual live AI UNVERIFIED; provider coverage PARTIAL; actual-human T28 NOT RUN; T32 PARTIAL/UNACCEPTED/release blocker; T24/T30 approved deferrals NOT RUN. Independent commercial pilot, live customer enforcement and production NO-GO. Fresh four-account inspection found no identified approved Cybergents backend; I-WAY-UAT and other applications remain independent. Draft PR2/PR28 remain unmerged. [One owner action center](rc1/EXTERNAL_BLOCKERS.md) retains all access/acceptance dependencies.

<!-- B51_B75_CURRENT_START -->
## Earlier B51–B75 implementation and separate assurance decisions

Mandate: [byte-preserved owner instruction](mandates/B51-B75_FINAL_PRODUCT_COMPLETION_MANDATE.md), SHA-256 `2e5e4982673a359a1f09a4a5fca0c5b4320afbfc5d9133439aba64f6e764d9ce`. Owner-facing date: December 15, 2026, America/Chicago; evidence uses actual UTC execution timestamps. Starting handoff: `2fb2cc626cadf228e674d81ff5d0e480b018d8ef`; earlier implementation: `d8d7b203eccc83a27544fc6523fcd74a45794741`; compatible I-WAY: `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. Earlier sections retain historical execution pins and their then-current language. This section owns the later program disposition; the [RC04 manifest](rc1/RC04_RELEASE_MANIFEST.json) and [RC10 index](rc1/RC10_EVIDENCE_INDEX.md) resolve actual final source, verification and deployment receipts.

<!-- B51_B75_ENDING_STATUS_START -->
**Implementation and deployed source:** `e14e50c9925e95936a37967dd20f9fa81c3d8acf`; compatible I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. Starting handoff remains2fb2cc6; the later documentation/evidence handoff SHA will be reported at delivery. Results below preserve their actual execution source. Backend/CI/focused repetitions overlap and are never summed as unique test coverage.

| Actual check | Recorded result and source limit |
| --- | --- |
| Exact-source coordinated CI | [CI49704392572](https://github.com/olu3242/Cybergent/actions/runs/49704392572) **SUCCESS** at e14e50c:549 default passes+6 PG-only skips,555 native PostgreSQL passes; lint/typecheck/SDK/build,54 additive migrations and42 named database checks passed |
| Verification-tooling descendant CI | [CI49709667021](https://github.com/olu3242/Cybergent/actions/runs/49709667021) **SUCCESS** at `23a27e9901580d629ee40ab1354feaee58429a4a`:559 default passes+6 PG-only skips/565PG, compatible I-WAY807, lint/typecheck/SDK/build. [BrowserCI49709667253](https://github.com/olu3242/Cybergent/actions/runs/49709667253) SUCCESS. Exact seven-file verifier/offline-analysis changes plus documentation preserve byte-identical application/UI/SQL/SDK/build settings from e14; these are separate overlapping descendant executions, not e14 suite results |
| Exact-head browser CI | [CI49704392627](https://github.com/olu3242/Cybergent/actions/runs/49704392627) **SUCCESS**, sourceDirty:false;18 scoped SSR views/36 desktop-mobile scans and4 actual hydrated public loopback views/8 scans; fonts loaded,0 axe violations/overflow; owned browser/Next cleanup and expected-cancellation probe passed |
| Accessibility limit | Automated checks leave30 scoped and6 public axe-incomplete instances for manual assessment; these are disclosed, not converted to zero or a complete accessibility certification. Fixture workspace Auth/static SSR is distinct from public hydration and real human Auth/MFA |
| Actual synthetic business receipt | [Golden DTO](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/synthetic-smb-service.json), bound by [browser-result](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/browser-result.json), SHA-256 `b10aafdec285e53cb364b557466e3b6faf53da05f375c50f7eef3a9710112c56`; exact e14 source and pinned native I-WAY/reference application; synthetic identities/provider boundaries remain explicit |
| Windows full default verification | `npm run verify` passed542+6 skips at **9dc9725057d4a7dc31eea53bdf999efde12c3dfb**, not e14. Its raw receipt is retained; no later execution is inferred |
| Windows exact-e14 native suite | **555/555 passed locally at exact e14**,0 failures; CI555 remains a separate overlapping execution |
| Windows exact-e14 lint / compatible I-WAY | Lint exited0; I-WAY807 passed at9e5b44d. No hosted I-WAY operation is implied |
| Native physical restore | **PASSED at4fa9ca4788fd1df1629185fb8fa0a846e47f015d**:68 evidence rows retained,9 unconsumed+1 consumed archived leases refused, M365 option cleared, provider uncertainty/holds retained. Exact-e14 repeat **PASSED**:1,550,431-byte archive,68 evidence rows,9 unconsumed+1 consumed archived leases denied; immutable history/unknown intent and budgets retained, optional Microsoft permission-read authorization cleared locally without invoking provider transport. Backup1963.02ms; restore to fenced review8223.89ms; small synthetic dataset, no production RTO/RPO |
| Dependency advisory snapshot | Both repositories reported0 known vulnerabilities at2026-12-16T02:38 UTC, source596b768f3caf296e8b988fb988fcec2bc581560f; lockfiles unchanged. Point-in-time advisory result, not independent certification |
| Protected application deployment | **READY**, exact e14 source, [protected preview](https://cybergents-staging-9el6lkwtl-eduradiusllc.vercel.app), deployment `dpl_BQM7PGkZnUG4N7Gyyw8TD3E694Db`, preview target:null; existing project/team; configured project Node22 unchanged (actual runtime version not exposed by connected metadata) |
| Actual authenticated deployed health | GET /api/health200: source e14, application available, mode protected_preview, backend disabled/verified:false, gatewayApi:false, hostedCertification UNVERIFIED, release NO-GO. Recent runtime error/fatal query returned no matching records; this is a bounded observation window |
| Deployment protection / aliases | SSO protection remains enabled, all_except_custom_domains; only preview branch alias assigned. Two existing root aliases remain at dpl_DVePC4q6LrmaBSH2EEmAuxAbWft7 (December4 update); no production alias/promotion write |
| Deployed responsive/browser verification | **PASS**, actual protected e14 deployment:5 views/10 desktop-mobile scans,0 axe violations/overflow, fonts loaded,9 axe-incomplete instances disclosed for manual assessment; [actual source-qualified report](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-hosted-02/hosted-preview/protected-preview-result.json). Unauthenticated workspace redirected to/login; both mutation POSTs503; owned browser exit observed |
| Hosted verifier/source boundary | Expected deployed source e14e50c9925e95936a37967dd20f9fa81c3d8acf; actual verifier source67d4a3aee93eb64b4b96a7b1930cfe52a08b70cb, sourceDirty:false, applicationRuntimeByteIdentical:true. Strict Git review allowed four verifier files plus documentation only:302 SSO assertion fix, no application redeploy. Later verifier/offline-measurement descendants require their own pins/checks; e14 CI555/549+6 is not relabeled as a descendant-suite execution |
| Actual protection and network probe | Anonymous302 verified the exact https://vercel.com/sso-api redirect and expected deployment target origin; private sharing-cookie access200. Sharing is not application authentication/MFA. Browser network isolation blocked7 vercel.live requests; backend remained disabled/unverified and release NO-GO |
| Economics | [Ending offline operating report](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-operating-02/operating-assurance.json) **RECORDED** from exact-e14 golden/physical-restore inputs by tool source23a27e9, with hashes and eligible/excluded sample counts.17 actual rate/usage/commercial inputs remain unknown, never zero; margin and break-even remain null. No live cost, customer WTP or production SLO claim |

Browser raw files: [immutable artifact inventory](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/artifact-inventory.json), [actual scoped result](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/browser-result.json), [hydrated public result](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/public-browser/public-browser-result.json) and [exact-head run state](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-49704392627-1/github-run-state.json). The [source-specific run-local-01 inventory](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-local-01/artifact-inventory.json) is sealed with39 raw artifacts plus its self-excluded inventory; RC04 version6 records401 matching reviewed-source entries and54 matching migrations. RC10 indexes these distinct executions; the final documentation/evidence handoff commit is reported at delivery. Historical447 raw entries and new preserved generations are checked separately; failed captures remain retained evidence.

**Separate decisions:** GO for authorized engineering, controlled synthetic local/CI verification and the observed protected application preview. Local synthetic autonomous lifecycle and exact-source automated browser checks PASS within their fixture/transport/manual-review limits. Hosted backend operation BLOCKED; actual-human T28 NOT RUN; T32 PARTIAL/UNACCEPTED and release-blocking; T24/T30 approved RC1 deferrals NOT RUN. Live AI UNVERIFIED; provider coverage PARTIAL; independent security acceptance and actual customer/commercial validation NOT RUN. Independent commercial pilot, live enforcement and production remain NO-GO. No PR merge, production promotion/alias, protection disable, unauthorized hosted migration, paid activation or external outreach occurred/is authorized by these results.
<!-- B51_B75_ENDING_STATUS_END -->

### B01–B75 disposition by preserved package range

“Completed local mechanism” describes engineering inside its cited boundary; it does not accept the complete package. Ending checks and external acceptance remain separate. No product-completion percentage is established.

| Preserved packages | Implemented/completed local mechanism | Partial, pending or blocked scope |
| --- | --- | --- |
| B01–B10 | Existing W01–W10 discovery, identity, governance, native enforcement, audit, workforce, service and recovery mechanisms | Exact e14 coordinated CI passed; hosted/provider/human/independent/customer acceptance remains open |
| B11–B20 | Preserved grouped W/H mapping and controlled local mechanisms | Detailed original historical wording not fully recovered; no invented historical closure |
| B21–B25 | Durable confirmed registration/install/baseline, independent activation and initial audit | Real organization/provider/Auth/customer installation effort unverified |
| B26–B30 | Six identities/12 duties, current scoped tasks/handoffs, structured recommendations, quota and fallback | Exact e14 provider/deadline engineering tests passed in CI; live provider wiring/quality/usage/cost UNVERIFIED |
| B31–B35 | Fresh inventory/posture/incidents/native ACK/reviewed recovery/reassessment | Provider remediation PARTIAL; T32 UNACCEPTED |
| B36–B40 | SDK0.4/execution3/fencing3/control1, two native gates, bounded installation and conformance | M365/Google candidates and QBO/Salesforce connectivity remain bounded; actual provider transport unverified; MCP deferred |
| B41–B45 | Hosting/rollout/rollback/human/reviewer packages prepared | Dedicated backend/I-WAY runtime, T28 people/Auth and independent review BLOCKED |
| B46–B50 | Safe commercial/in-app support, scoped workspace and synthetic circular lifecycle | Actual scoped/public CI browser checks passed under B51/52/65; live billing/customer/WTP unverified |
| B51–B53 | Bounded owned-browser cleanup, exact-head isolated CI, scoped/public journey harness and reconciliation | Exact e14 CI browser PASS18 scoped+4 hydrated public views; axe-incomplete manual review disclosed; actual hosted app Chrome5views/10scans PASS with9 manual incomplete instances |
| B54–B56 | Model deadline/fallback and reservation authority, optional owner-authorized M365 permission reads and reviewed one-intent Google revocation | 54 migrations/42 checks and provider authority/deadline negatives passed in exact e14 CI; live model/provider operation UNVERIFIED; rotation/provider coverage PARTIAL |
| B57–B60 | Fail-closed preview/readiness and T28/T32 engineering/reviewer packages | Protected app preview READY at exact e14; backend/scheduler/I-WAY hosted BLOCKED; actual people/independent acceptance NOT RUN |
| B61–B65 | Threat review navigation, bounded offline measurements/economics, safe commercial and pilot preparation | Exact e14 full CI/browser and local555-native/physical restore PASS; offline operating extraction recorded by tool23a27e9; actual costs/customer evidence absent |
| B66–B70 | Current traceability, circular/resilience harnesses, transport deadlines and independent handoff | Exact e14 synthetic circular/CI/browser outcomes PASS; actual provider/Auth/backend/independent assurance open |
| B71–B75 | Explicit cost model, commercial fixtures, consent/terms/pilot/production prerequisites and handoff format | Protected preview READY; offline operating report recorded with17 unknown cost inputs; deployed app Chrome PASS; actual WTP/pilot absent; live/production NO-GO |

### Requirements and three-OS traceability

There remain **24 active requirements**: R01–R19 plus adopted R20/R21/R23/R24/R25. R22 remains an inactive consolidation cross-reference under R01/R16. The [requirements register](requirements/REQUIREMENTS_REGISTER.md), [single detailed traceability CSV](REQUIREMENTS_TRACEABILITY.csv) and unchanged [original37-case matrix](../kit/Test_Matrix.csv) retain normative criteria and database/API/UI/workflow/integration references. Original dispositions remain **33 LOCAL_PASS / 1 PARTIAL / 3 NOT RUN**, with actual historical case provenance; no new acceptance is added.

| Active ID | Current capability / B51–B75 linkage | Source/test navigation and limit |
| --- | --- | --- |
| R01 | Stable identity/external issuer; B55/B59/B68 | Identity/handshake/assignment; provider candidate is not verified agent identity |
| R02 | Versioned current assignment; B54/B59/B68 | Binding/assignment/budget; observations never widen scope |
| R03 | Independent purpose/recipient consent; B60/B64/B67/B73 | scoped-consent; actual legal/customer proof remains human-owned |
| R04 | Exact independent approval/MFA; B55/B56/B60/B67 | approval-freshness/layered authorization/provider SQL; real-human approval NOT RUN |
| R05 | Execution-time native gate; B57/B59/B68 | iway-enforcement/reference-fencing/transport-deadlines/deployment-mode; T32 unaccepted |
| R06 | Restricted delegation/tool scope; B54/B61/B68 | governance-ingress/handshake/workforce-provider; model output creates no authority |
| R07 | Idempotency/reconciliation/concurrency; B56/B58/B59/B69 | provider-revocation/runtime-worker/concurrency; no blind retry after unknown effect |
| R08 | Actual scoped state/freshness/monitoring; B51/B52/B62/B71 | Scoped SSR/operational readers/operating-assurance; demonstration and unknown metrics labeled |
| R09 | Attributable outcomes/audit; B56/B59/B67/B70 | Audit/provider receipts/native ACK; internal tests are not independent review |
| R10 | Suspension/in-flight/ACK distinction; B56/B59/B69 | Coordinated fencing/native denial; provider absence separate from native/local hold |
| R11 | Tenant/role/minimized data; B51/B55/B56/B57/B61 | Escalation/RLS/provider routes/deployment-mode; no secret values in evidence |
| R12 | Route inventory/conformance; B55/B57/B59/B74 | Connector/SDK/native probes; connectivity is not enforcement |
| R13 | Durable ingestion/projection/failures; B58/B62/B69 | Connector/runtime/freshness; configured schedule alone is not observed work |
| R14 | Optional Ask assistant | T24 approved RC1 deferral, NOT RUN; specialists do not substitute for original Ask stimulus |
| R15 | Sandbox/shadow/human validation; B51/B60/B65/B73 | B50/three-OS/shadow; original actual-human T28 NOT RUN |
| R16 | Resource-bound scoped credentials; B55/B56/B59/B69 | Connector/handshake/native controls; actual provider rotation beyond supported scope unverified |
| R17 | Independent fencing/provider distinction; B56/B59/B68 | Provider/coordinated ACK; T32 PARTIAL/UNACCEPTED |
| R18 | Reviewed recovery/anti-resurrection; B55/B56/B59/B69 | Restore/review/native archive; external Auth/anchor remains separate |
| R19 | Untrusted input cannot extend authority; B54/B55/B61 | Metadata/governance/workforce; permission candidate cannot approve work |
| R20 | Telemetry discovery/inventory; B55/B67/B68 | Discovery/connectors/permission fixtures; source telemetry is not identity proof |
| R21 | Passport/organizational assurance; B55/B67/B68 | Passport/onboarding/domain; actual legitimacy/customer authority external |
| R23 | Continuous posture/threat/supply-chain; B55/B68 | Posture/advisory/freshness; no live licensed feed supplied |
| R24 | Governed workforce/recommendation/budget; B54/B61 | Workforce/provider/deadline/evaluation; live model UNVERIFIED |
| R25 | Safe service/commercial lifecycle; B57/B63/B64/B67/B71–B75 | Onboarding/commercial/customer-success/economics; no charge or WTP inference |

| Shared ownership | Current implementation / extension | Verification boundary |
| --- | --- | --- |
| Workflow OS (OS02/OS06) | Existing versioned run/step/checkpoint/approval pauses; provider_revocation added to same registry/queue | Persisted transition/effect/receipt required; registration alone is insufficient |
| Runtime OS (OS03/OS05/OS08) | Existing authenticated ticks/leases/budgets/fairness/retry/dead letter/health; hard exchange and owned-capture bounds | Local HTTP/native SQL; hosted schedule not configured/verified |
| Flow Orchestration OS (OS04) | Existing trusted causation/dependency/branch/fan-out/handoff; no new execution engine | Completed predecessor/current authority; no AI-generated compensation authority |
| Governance/Evidence (OS01/OS07/OS09/OS10) | Six specialists/12 duties; deterministic consent/authorization; native/provider/unknown/source evidence separation | Actual effects/receipts required; customer/human/independent acceptance separate |

Existing [granular three-OS matrices](#workflow-runtime-and-flow-orchestration-capability-details), [A–J effect matrix](#integrated-aj-trigger-effect-and-recovery-matrix), automation catalogue and B/H/W mappings below remain source history and engineering navigation, not competing ending registers.

### B51–B75 automation acceptance cards

Each of25 cards below records the17 requested fields. This is documentation coverage only. Referenced tests map to actual exact-source CI receipts above; source-qualified local repeats, actual hosted application Chrome and recorded offline operating extraction remain explicitly separate. Common runtime terms always refer to the existing PostgreSQL queue and business state. No live transport, real-human or independent acceptance is established unless actual evidence says so.

### B51 — Bounded isolated browser assurance

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B51; R08 R11 R15; OS08–OS10 |
| Implementation | Bounded owned cleanup, fresh contexts and exact-head isolated Chromium CI implemented and actually passed; EXT-14 engineering blocker resolved. |
| Configuration | Isolated managed Chromium CI and actual production styles/fonts; one browser/test worker. |
| Enablement | Explicit optional capture; normal test and production security deadlines unchanged. |
| Trigger | PR head/workflow_dispatch and explicit capture mode. |
| Handler/specialist | tests/rc1-browser.ts; b21-b50-service.e2e; browser-assurance.yml. |
| Workflow states | Launch → per-view navigation/font/axe/overflow → receipt → confirmed owned-process cleanup; failure emits diagnostic. |
| Runtime controls | Bounded navigation/font/axe/cleanup, fresh context per view, owned BrowserServer kill fallback and exact clean-source check. |
| Orchestration dependencies | Build CSS/fonts, managed Chromium, PG18 and pinned I-WAY9e5b44d. |
| Authority/consent | Synthetic workspace Auth only; hydrated public interaction is labeled sample-only, no customer/provider action. |
| Actual business effect | Actual rendered scoped pages, desktop/mobile axe/fonts/overflow and process-exit observations. |
| Receipt | Actual exact-source per-view JSON/PNG, cleanup and browser result linked to business DTO; raw run-49704392627-1 above. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-e14 browserCI49704392627 SUCCESS:18 scoped SSR views/36 scans,4 hydrated public loopback views/8 scans; sourceDirty:false, cleanup/cancellation passed. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-14 RESOLVED by actual isolated CI.30 scoped/6 public axe-incomplete instances require manual review; real-human/backend acceptance unchanged. |

### B52 — Desktop/mobile journey and public experience

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B52; R08 R11 R15 R25 |
| Implementation | Full scoped WorkspaceLayout and actual hydrated public/error-state runner passed at exact e14; responsive overflow/accessibility fixes retained keyboard access and branding. |
| Configuration | Isolated managed Chromium CI and actual production styles/fonts; one browser/test worker. |
| Enablement | Explicit optional capture; normal test and production security deadlines unchanged. |
| Trigger | Synthetic business fixture and separate production Next loopback browser runner. |
| Handler/specialist | b21-b50-service.e2e; scripts/verify-b51-public-browser.mjs; components/persona.tsx. |
| Workflow states | Launch → per-view navigation/font/axe/overflow → receipt → confirmed owned-process cleanup; failure emits diagnostic. |
| Runtime controls | Bounded navigation/font/axe/cleanup, fresh context per view, owned BrowserServer kill fallback and exact clean-source check. |
| Orchestration dependencies | B51, scoped SQL/RLS readers, generated actual styles and bundled fonts. |
| Authority/consent | Synthetic workspace Auth only; hydrated public interaction is labeled sample-only, no customer/provider action. |
| Actual business effect | Sixteen scoped workspace surfaces plus operational/error views; actual public sample selector interaction only. |
| Receipt | 36 scoped+8 public actual scans, hydration/readiness/503 checks;30 scoped+6 public axe-incomplete instances disclosed for manual assessment. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | 18 scoped views desktop/mobile and4 actual hydrated loopback public/error views passed in exact e14 browser CI;0 axe violations/overflow, fonts loaded. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Actual Auth/human journey and hosted backend remain separate unresolved gates. |

### B53 — B01–B50 functional and architecture reconciliation

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B53; All24 active IDs; preserved B/H/W/OS/T identifiers |
| Implementation | One canonical register extended; existing original criteria, queues, engines and historical evidence preserved. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Preparation/documentation only; no operational or acceptance authority enabled. |
| Trigger | Source/evidence review against archived mandate and normative registers. |
| Handler/specialist | This register; REQUIREMENTS_TRACEABILITY.csv; requirements register; original Test_Matrix. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | No queue, external transport, charge, invitation or security grant created by preparation. |
| Orchestration dependencies | Actual ending source/CI/raw evidence and supplied owner decisions. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Reviewable capability gaps and owners; no new requirement or acceptance invented. |
| Receipt | B01–B75 disposition,24-ID map, preserved traceability and source-specific ending RC04/RC10. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Current documentation/source review and exact-source CI completed; RC04v6/source inventory and39-artifact local package sealed. The final documentation/evidence handoff commit is reported at delivery. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Detailed historical B11–B20 and CYB-REQ/GS01–18 completeness unverified; external acceptance unchanged. |

### B54 — Governed model readiness and deterministic fallback

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B54; R06 R19 R24; P01/P06; T03/T21/T29 |
| Implementation | Existing six identities/12 duties, tasks/handoffs/provenance/quotas and structured recommendations; analyzer hard deadline added. |
| Configuration | Existing Analyzer seam and deterministic fallback; no actual model adapter/account/budget configured. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Current explicitly enabled expiring advisory policy, trusted event or scoped specialist request. |
| Handler/specialist | lib/workforce/governance.ts; existing workforce workflow/provider; same queue. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Hard10s analyzer, bounded reservation/receipt RPC8s and finite invocation/grant authority; monotonic late-permit refusal, worst-case reservation/unknown state retained. |
| Orchestration dependencies | Current policy/version, scoped evidence, lease, optional approved provider/account/model/data/budget. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Observations/recommendations only; no policy override, grant, execution tool or hold clearance. |
| Receipt | Attributable task/evaluation/reservation/evidence records and controlled deadline tests. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Whole exact-e14 CI555PG/549default+6skip includes provider reservation/expiry/deadline adversarial tests; controlled model fixtures only. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-06 actual model selection/custody/budget/adapter/quality/usage/cost; default fallback is not live AI. |

### B55 — Bounded discovery and optional Microsoft permission inventory

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B55; R11 R12 R16 R20 R23; P01/P09; T31/T37 limits |
| Implementation | M365 optional GET permission observations added; Google candidates, QBO/Salesforce connectivity, custom/native SDK retained. |
| Configuration | Default M365 manifest unchanged; explicit finite target list and preapproved delegated scope only. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Fresh owner MFA exact-revision finite opt-in, then existing connector_sync scheduling. |
| Handler/specialist | microsoft365-permissions.ts; contracts/providers/workflow; connector API/UI; additive migration53. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Pinned GET hosts/paths, bounded pages/body/items;8s header+body and20s provider session; atomic current revision/owner check. |
| Orchestration dependencies | Authorized installation/tenant/scoped resolver; up to5 fresh observed principals; delegated reads require separately preapproved Directory.Read.All. |
| Authority/consent | Separate owner-only fresh MFA opt-in; config/role/factor/account/restore revision changes invalidate old option permanently. |
| Actual business effect | Permission candidates for approved targets only; incomplete/403/tenant/paging failures never prove complete permission coverage. |
| Receipt | Atomic sync receipt binds exact policy/revision; provider candidate never becomes agent identity/business authority. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | M365 opt-in/current-actor/receipt/restore fencing fixtures and existing connectors passed within exact-e14 coordinated CI555PG/549default+6skip. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-13 live accounts/OAuth/custody/transport; default option OFF; no universal SaaS enforcement; MCP T30 deferred NOT RUN. |

### B56 — Reviewed Google grant revocation and readback

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B56; R04 R07 R09 R16–R18; P04/P07–P11; T31/T33/T36 |
| Implementation | One durable exact user/client DELETE intent after two independent reviews; retries inspect only. |
| Configuration | Separate approved Google write credential reference/scopes; default resolver unavailable; local/native holds unchanged. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Authenticated proposal → exact hash reviews → existing provider_revocation queue; explicit reconcile reads only. |
| Handler/specialist | provider-revocation.ts; provider-actions API/UI; additive migration52; existing runtime. |
| Workflow states | Pending review → queued → one durable write intent → pending_readback/absence_observed/unavailable/expired. |
| Runtime controls | Current lease/authority and late-permit checks; one durable DELETE intent;8s exchange/20s provider session. |
| Orchestration dependencies | Observed grant, exact customer/user/client/scopes, separate scoped write credential and current installation/reviewers. |
| Authority/consent | Two distinct eligible owner/security reviewers, fresh MFA, exact target hash and5min authority; current role/account/install rechecked. |
| Actual business effect | Controlled fixtures exercise one DELETE and customer/user/specificGET404/authenticated-list absence checks; actual Google mutation remains unverified. |
| Receipt | Immutable action/votes/receipt/readback digest; controlled_fixture/provider_transport distinction; local/native hold unchanged. |
| Retry/recovery | Lost DELETE response/regrant never repeats DELETE; explicit authenticated readback only; uncertainty remains visible. |
| Local E2E | Whole exact-e14 coordinated CI includes provider unit/API/native SQL negatives; [exact-e14 physical restore](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-local-01/backup-recovery-report.json) PASSED with provider uncertainty/holds retained;4fa receipt remains earlier history. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-13 actual Google authority/readback; no secret/password rotation or arbitrary provider write supported. |

### B57 — Isolated staging and protected application preview

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B57; R11 R12 R16 R25; P06/P09 |
| Implementation | Existing team/project/protection confirmed; exact-e14 protected preview deployed READY with fail-closed backend mode/readiness. |
| Configuration | Existing protected cybergents-staging/EduRadius LLC; preview-only mode flags and empty backend public overrides; global/production scopes preserved. |
| Enablement | Protected app preview authorized; backend SDK/API mutations disabled even if inherited backend values exist. |
| Trigger | Manual exact verified branch/SHA preview after CI/build; automatic branch Git deployment disabled. |
| Handler/specialist | deployment-mode.ts; middleware/Supabase factories; health route; vercel.json. |
| Workflow states | Application available ≠ backend configured ≠ backend verified; invalid mode also fails closed. |
| Runtime controls | Mode checked before SDK/cookies; restricted APIs503; non-demo workspace/Auth gates; no production alias/protection changes. |
| Orchestration dependencies | EduRadius LLC cybergents-staging protection, exact source, preview flags/empty backend overrides; no approved backend. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Public/labeled demonstration app only; no Auth, scheduler, AI, payment, notification or enforcement activated. |
| Receipt | dpl_BQM7PGkZnUG4N7Gyyw8TD3E694Db / exact e14 / protected URL above; actual health200/backend disabled; scoped protection/alias/runtime observations. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-source CI protected-mode tests passed; actual authenticated deployed health observed; actual protected-deployment Chrome5views/10scans PASS;9 incomplete axe instances remain manual. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-01/02/04 isolated backend/key custody/persistent I-WAY; application preview is not backend certification. |

### B58 — Hosted unattended scheduler certification

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B58; R07 R08 R13 R25; OS03–OS06 |
| Implementation | Existing authenticated HTTP stages/tick/step receipts, dependencies/retries/health and schedule template retained. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Hosted schedule NOT ENABLED; protected preview scheduler returns503. |
| Trigger | Approved authenticated schedule; local harness actually invokes reliability HTTP route. |
| Handler/specialist | reliability route; workflows/runtime; existing tick/lease SQL; Automations readers. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | EXT-01/02/04 isolated database, keys, notification/provider custody and installed native boundaries. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Local persisted ticks/transitions/native effects; actual hosted effects NOT RUN. |
| Receipt | Durable local tick/claim/effect receipts and ending golden DTO; schedule definition alone proves no execution. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-e14 whole coordinated CI and actual loopback synthetic HTTP scheduler/golden phase passed; no actual hosted scheduler activation. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Hosted schedule NOT ENABLED; protected preview deliberately503; no hosted throughput/availability claim. |

### B59 — T32 engineering hardening and acceptance preparation

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B59; R05 R07 R10 R16–R18; P07–P11; T26/T32–T37 |
| Implementation | Current final online admission/epoch/atomic holds/receipts/ACK retained; fence/recovery header+body hard8s bound added. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Authorized suspension/incident, current execution attempt, scoped ACK, reconciliation or reviewed recovery. |
| Handler/specialist | fencing-dispatch/recovery-dispatch; native I-WAY/reference gates; existing admission/recovery SQL. |
| Workflow states | Requested/pending containment, authenticated ACK, unknown/already committed effect and reviewed recovery remain distinct. |
| Runtime controls | Fresh final admission/current epoch+hold atomic mutation; exact scoped MAC/nonce/fresh ACK; hard8s headers+body; late result cannot succeed. |
| Orchestration dependencies | Installed gate on every enabled mutation route; authoritative current incident/identity and scoped control keys. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Local denied/no-effect or original committed receipt reconciled once; committed operation never described as reversed. |
| Receipt | Before/after native state, signed binding/nonce/MAC/freshness envelope/readback and durable SQL. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-e14 coordinated CI passed native concurrency/fencing/recovery and whole-exchange/uncertain-receipt regressions; T32 acceptance remains separate. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | T32 PARTIAL/UNACCEPTED release blocker; original-predicate independent review and external proof required. |

### B60 — Actual human Auth/MFA and T28 preparation

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B60; R04 R11 R15; P04/P11; T28 |
| Implementation | Owner/operator runbooks, real-Auth preflight, exact journeys and unsigned forms prepared. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Preparation/documentation only; no operational or acceptance authority enabled. |
| Trigger | Named actual participants use approved isolated Auth/PostgREST/TOTP and reproduce original governed sandbox/fallback. |
| Handler/specialist | Existing T28_LOCAL_SANDBOX, BUSINESS_OWNER/OPERATOR_RUNBOOK and SIGNOFF_TEMPLATE. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | No queue, external transport, charge, invitation or security grant created by preparation. |
| Orchestration dependencies | EXT-07 real people/subjects/roles/Auth/delivery/recovery and approved test access. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Actual human reproduction/fallback NOT RUN; preparation creates no accepted business effect. |
| Receipt | Unsigned forms until attributable outcomes/exceptions/signatures exist. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Preparation/source inspection only; actual Auth/MFA/human original case NOT RUN. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-07; SQL fixtures, screenshot, build or coding-agent signature cannot accept T28. |

### B61 — Adversarial security assurance and residual risk

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B61; R01–R19 R23 R24; original negative cases |
| Implementation | Existing isolation/role/replay/injection/SSRF/secret/alternate-route/concurrency coverage retained; new provider/preview/deadline negatives added. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Controlled synthetic threat/fault probes on exact frozen compatible pair. |
| Handler/specialist | Escalation, handshake-fetch, metadata-security, governance-ingress, provider/fencing/concurrency suites. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Isolated fixtures/native stores, exact source inventory, known failures and distinct independent reviewer. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Compare actual forbidden rows/native effects; no customer or external security target contacted. |
| Receipt | Exact-e14 coordinated CI raw reporters and browser/golden receipts; existing findings and residual risks retained. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Controlled full exact-e14 coordinated CI555PG/549default+6skip passed; independent review NOT RUN. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-08 independent review and actual provider/backend proof; internal review is not certification. |

### B62 — Operational measurements and proposed objectives

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B62; R07 R08 R13 R25; OS08 |
| Implementation | Read-only bounded operating-assurance tool records hashes/sample counts/monotonic duration and unknown observations. |
| Configuration | Actual receipt paths/source and explicit null/declared assumptions; unknown costs never zero. |
| Enablement | Read-only offline analysis; no price/SLA publication, charge or authority. |
| Trigger | Explicit offline golden/restore path and actual restore-source plus separate assumptions file. |
| Handler/specialist | scripts/operating-assurance.mjs; OPERATING_MEASUREMENTS_AND_ECONOMICS. |
| Workflow states | Validated recorded observation/assumption/unknown → exclusive source-qualified report. |
| Runtime controls | Bounded repository input/output, exclusive new file, safe integer/decimal/range/overflow checks. |
| Orchestration dependencies | Actual timing/tick/decision/step/containment/notification/restore samples; missing fields unknown. |
| Authority/consent | Product/finance/platform owners own assumptions; analysis creates no spending/security authority. |
| Actual business effect | Local timing/throughput/logical JSON footprint only; no cloud allocation/billed cost/production SLO inferred. |
| Receipt | [Source-qualified operating report](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-operating-02/operating-assurance.json) recorded from exact-e14 golden/restore inputs by committed tool23a27e9; input hashes, eligibility/exclusion counts and missing values retained. |
| Retry/recovery | New source/input-specific output; preserve unknowns and prior evidence, never overwrite. |
| Local E2E | Operating-assurance tests passed in exact-e14 CI; subsequent sampling/negative/missing-value corrections passed separate23a27e9 CI565PG/559default+6skip. Ending offline extraction recorded;17 actual economic inputs remain unknown. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Representative hosted load/provider usage and owner-approved limits unavailable; proposed objectives are not SLA/terms. |

### B63 — Safe subscription, billing and support lifecycle

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B63; R11 R25; BV-11/BV-12 limits |
| Implementation | Existing trial/server entitlements/signed ordered billing/invoices/renewal/cancel/safe offboard/support retained. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Current owner exact intent, ordered signed billing fixture or existing customer_success schedule. |
| Handler/specialist | Existing lib/commercial, billing/support routes and customer_success. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Current account/tenant/plan revision and valid idempotent events; separately approved outbound custody later. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Persisted commercial/support state in fixtures; mandatory protection/audit/export retained through optional-service suspension. |
| Receipt | Immutable event/invoice/support/evidence; no actual charge or customer result. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Commercial/B50 controlled tests passed within exact-e14 coordinated CI; no real processor/charge/customer evidence. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Real processor/account/price/terms/customer validation absent; provider closeout before full offboard or separate provider admin. |

### B64 — Repeatable installation and consenting pilot package

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B64; R12 R15 R25; BV-11/BV-12 |
| Implementation | Existing recipes/monitor-only package and pilot plan extended with consent/terms/support/incident metrics/disclosures. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Preparation/documentation only; no operational or acceptance authority enabled. |
| Trigger | Future explicit pilot permission after mandatory gates and actual customer consent. |
| Handler/specialist | CONNECTOR_INSTALLATION_GUIDE; RC09_MONITOR_ONLY_PILOT; PILOT_MEASUREMENT_PLAN. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | No queue, external transport, charge, invitation or security grant created by preparation. |
| Orchestration dependencies | EXT-01/02/04/07/08/09/13, approved data handling and staffed support. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Reviewable repeatable package only; real installation effort/success/WTP unverified. |
| Receipt | Unsigned consent/terms/measurement/SOP records until actual customer evidence exists. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Preparation/source review; real customer pilot and BV-12 NOT RUN. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-09 plus mandatory human/security/backend gates; no customer outreach authorized. |

### B65 — Ending regression, browser, SDK and physical restore

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B65; R07 R09 R11 R12 R15 R18; OS10 |
| Implementation | Separate exact-head Chromium CI beside coordinated verification; fresh native restore and full suites required. |
| Configuration | Exact implementation e14e50c / I-WAY9e5b44d;54 additive migrations/42 checks passed in coordinated CI. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Coherent source freeze; verify/lint/test:pg/test:recovery/SDK and pinned I-WAY verification. |
| Handler/specialist | Existing npm scripts, ci.yml and bounded browser assurance workflow. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Current additive migration chain, generated/vendored SDK, pinned I-WAY and owned isolated PG. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Actual regression/physical restore assertions; no inherited baseline relabeled as ending execution. |
| Receipt | MainCI49704392572 and browserCI49704392627 SUCCESS; [sealed exact-e14 local package](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-local-01/artifact-inventory.json),555-native reporter and actual physical archive/restore receipt;4fa archive remains history. Later tooling23a27e9 has its own CI49709667021/49709667253 receipts. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | CI exact e14:549default+6skip/555PG, lint/type/SDK/build54migrations42checks PASS; Windows exact-e14 native555/555, lint/I-WAY807 and physical restore PASS. Windows9dc npmverify542+6 remains historical; tooling23a27e9 CI559default+6skip/565PG is separate. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Automated exact-source CI/browser complete; local native/physical repeat and operating report separately source-qualified above; app-only deployed Chrome PASS. All actual external gates remain open. |

### B66 — Requirement and operational surface reconciliation

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B66; All24 active IDs;37 original T cases |
| Implementation | This same register adds current25-card contract/B01–75 dispositions; normative requirement CSV unchanged. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Preparation/documentation only; no operational or acceptance authority enabled. |
| Trigger | Ending source/evidence review and supplied owner dispositions. |
| Handler/specialist | This register, REQUIREMENTS_TRACEABILITY and requirements/GS/BV registers. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | No queue, external transport, charge, invitation or security grant created by preparation. |
| Orchestration dependencies | Exact final receipts and unchanged original test criteria/status; R22 inactive cross-reference. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Explicit effect/receipt/gap boundaries; no renumbering, new requirement or historical reconstruction invented. |
| Receipt | 24-active-ID/25×17-field mapping and observed e14 CI/browser/deployment pins; RC04v6 records source/migration digests and the39-artifact sealed local inventory. RC10 indexes separate tool23a27e9/hosted-verifier67d4a3a receipts; final handoff commit reported at delivery. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Source/documentation reconciliation complete;401/401 enumerated source entries and54/54 migrations matched RC04v6 read-only preflight. Final documentation/evidence handoff commit is reported at delivery; T28 remains BLOCKED/NOT RUN. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | External acceptance cannot be closed by counts or documentation coverage. |

### B67 — Confirmed onboarding through reviewed protection and audit

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B67; R03 R04 R09 R20 R21 R25; P01/P04; BV-11 |
| Implementation | Resumable confirmed registration/profile/install/baseline/activation/audit retained; duplicate/conflicting registration and scoped surfaces expanded. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Confirmed registration → current profile/install → actual baseline → independent activation → signed initial audit. |
| Handler/specialist | lib/onboarding; organization_onboarding/domain_control_check/onboarding_audit; B50 test. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Current account/domain/install terms and exact independent protection reviews; local signing fixture. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | One idempotent organization, resumable checkpoints, monitoring readiness, reviewed protected mode and initial signed audit. |
| Receipt | Actual registration201/duplicate200/conflict409, readiness/reviews/audit in exact-e14 golden DTO b10aafdec285e53cb364b557466e3b6faf53da05f375c50f7eef3a9710112c56. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-e14 synthetic circular business run and scoped browserCI passed; fixture Auth/provider/domain boundaries explicit. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Real organization/provider installation/Auth/MFA/business effort/human acceptance external. |

### B68 — Unattended circular security lifecycle

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B68; R01–R10 R12 R16–R18 R20 R21 R23 R24; T32 limit |
| Implementation | Existing HTTP/SQL/native discovery/posture/policy/threat/containment/ACK/reviewed recovery/audit/reassessment composed. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Trusted observations/events and authenticated ticks; exact mandatory human pauses remain. |
| Handler/specialist | Existing reliability/workflows/governance/evidence; six specialists; native I-WAY and reference app. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Fresh assignment/consent/policy/posture/delegation and installed native gate/current incident state. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Allowed synthetic native operations commit once; unknown/held/stale/replayed authority cannot mutate stores. |
| Receipt | Actual effect/deny state, durable ACK/audit and per-phase exact-e14 DTO linked to browser result; sourceDirty:false. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-e14 circular scenario/full coordinated CI and18 scoped/4 hydrated public Chromium views passed; no hosted/provider/human inference. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Hosted/native/provider/human/independent facts external; no scheduler/model can approve its recovery. |

### B69 — Fault resilience, whole-exchange bounds and quarantine

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B69; R07 R10 R13 R16–R18; P07–P11; T26/T33–T37 |
| Implementation | Fence/recovery/notifications hard header+body bounds; provider/vault session and analyzer bounds; durable recovery retained. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Interrupted worker/scheduler/provider/network, late stream, expired lease, duplicate event, lost receipt or restore. |
| Handler/specialist | transport-deadline; bounded-provider; notification-delivery; existing runtime/native restore scripts. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Hard8s relevant whole exchange including ignored abort/body,20s provider session,10s analyzer; current leases/epochs and owner-only quarantine. |
| Orchestration dependencies | Trusted current incident/generation, durable receipts/reservations and owner-only fresh-database quarantine. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Truthful hold/retry/unknown; stale grants/leases/reviews invalidated, evidence and ambiguous reservations preserved. |
| Receipt | Exact-e14 hard deadline/provider/workforce/native CI passed; [actual exact-e14 physical restore](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-local-01/backup-recovery-report.json) PASSED:68 evidence rows preserved,9 unconsumed+1 consumed archived leases denied, provider uncertainty/budgets/holds retained and optional M365 permission-read authorization cleared locally without provider transport. Prior4fa receipt retained as history. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Full exact-e14 coordinated CI includes ignored abort/late authority/network/lost receipt/concurrency/restore tests; Windows physical e14 restore PASSED using a 1,550,431-byte synthetic archive. Small rehearsal does not establish production RTO/RPO or external anti-rollback-anchor operation. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Actual external Auth/session/signing invalidation/provider finality/anti-rollback anchor/hosted recovery unverified. |

### B70 — Independent and human security handoff

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B70; R05 R09 R15 R17 R18; original T28/T32 |
| Implementation | Exact predicate/reproduction/forms, internal threat navigation and residual risks consolidated. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Preparation/documentation only; no operational or acceptance authority enabled. |
| Trigger | Separately appointed independent professional and actual participants reproduce exact pair. |
| Handler/specialist | RC09 reviewer handoff; T32_PREDICATE_REVIEW/forms; T28 runbooks; SECURITY_RESILIENCE_REVIEW. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | No queue, external transport, charge, invitation or security grant created by preparation. |
| Orchestration dependencies | EXT-07/08/11, exact routes/source and approved available isolated environment. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Reviewable packet only; no new accepted original scenario. |
| Receipt | Engineering receipts when complete; actual independent/human report/signature NOT RUN. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Internal source/threat review/preparation; independent security acceptance NOT RUN. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | T32 PARTIAL/UNACCEPTED; T28 NOT RUN; T24/T30 deferrals NOT RUN; coding agent never self-approves. |

### B71 — Explicit-input operating economics

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B71; R08 R25; BV-12 external limit |
| Implementation | Read-only exact-microcurrency model for infrastructure/storage/AI/scheduling/connectors/notifications/support. |
| Configuration | Actual receipt paths/source and explicit null/declared assumptions; unknown costs never zero. |
| Enablement | Read-only offline analysis; no price/SLA publication, charge or authority. |
| Trigger | Explicit separate approved assumptions file plus actual bounded observation inputs. |
| Handler/specialist | operating-assurance.mjs; OPERATING_ASSUMPTIONS.example.json; economics report. |
| Workflow states | Validated recorded observation/assumption/unknown → exclusive source-qualified report. |
| Runtime controls | Bounded repository input/output, exclusive new file, safe integer/decimal/range/overflow checks. |
| Orchestration dependencies | Actual rates/usage/price/active tenant denominator/fixed overhead; example inputs intentionally null. |
| Authority/consent | Product/finance/platform owners own assumptions; analysis creates no spending/security authority. |
| Actual business effect | Conditional contribution/margin/break-even/allocation only when inputs exist; unknown cost never zero. |
| Receipt | [Ending offline report](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-operating-02/operating-assurance.json) recorded from exact-e14 golden/restore inputs by tool23a27e9, with input hashes/sample exclusions.17 actual price/rate/usage inputs remain unknown; margin/break-even remain null. |
| Retry/recovery | New source/input-specific output; preserve unknowns and prior evidence, never overwrite. |
| Local E2E | Operating model/unknown/range/overflow validation passed exact-e14 CI; later sampling/negative/missing-value tests passed separate tooling23a27e9 CI. Offline report recorded; real invoices/usage/customer WTP absent. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | Finance/platform/provider invoices, real usage/support minutes and consenting price validation unavailable. |

### B72 — Commercial lifecycle and customer success certification

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B72; R08 R11 R25; BV-11/BV-12 |
| Implementation | Existing trial/renewal/payment failure/cancel/offboard/customer health/support paths retained in synthetic lifecycle. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Current owner intent, ordered authenticated event and trusted customer_success job. |
| Handler/specialist | Existing commercial SQL/API/readers/workflow and B50 golden journey. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Current terms/plan/entitlement/billing version; mandatory native security independent of billing. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | One valid invoice/subscription transition, preserved protection/evidence/export and persisted in-app escalation. |
| Receipt | Exact-e14 signed-event fixture/commercial history/success-support tick in passing golden/full CI; real provider/customer result absent. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Commercial/B50 fixtures passed at exact e14 in coordinated CI; no actual commercial acceptance. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | No actual charge/provider ACK/service staffing/customer journey or willingness to pay. |

### B73 — Consenting SMB pilot and willingness-to-pay preparation

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B73; R15 R25; BV-11/BV-12 |
| Implementation | Existing pilot plan prepares consent/scope/terms/support/incident success metrics and commercial questions. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Preparation/documentation only; no operational or acceptance authority enabled. |
| Trigger | Actual consenting business and separately authorized monitor-only pilot after required gates. |
| Handler/specialist | Existing monitor-only pilot/measurement plan; actual customer/product/support owners. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | No queue, external transport, charge, invitation or security grant created by preparation. |
| Orchestration dependencies | EXT-09 plus human/independent/backend gates, staffed response, approved data and service terms. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Prepared execution package only; real effort/value/success/price acceptance unknown. |
| Receipt | Unsigned until actual consent, attributable measurements and customer willingness to pay supplied. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Preparation only; BV-12 cannot be satisfied through software tests. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | External pilot/outreach/live enforcement NO-GO; no actual customer consent or commercial evidence. |

### B74 — Production prerequisites and preview boundaries

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B74; R09 R11 R12 R15–R18 R25 |
| Implementation | Migration/rollback/configuration/recovery packages retained; protected preview distinguishes app availability/disabled backend. |
| Configuration | Controlled synthetic fixtures and explicit loopback PostgreSQL; final source and receipts resolve through RC04/RC10. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Exact compatible source/environment preflight; production requires separate explicit approval. |
| Handler/specialist | RC04/RC05; health/deployment-mode/middleware; existing owner action center. |
| Workflow states | Existing queued/leased/retried/completed/skipped/failed; approval/hold/unknown outcomes remain distinct. |
| Runtime controls | Existing PostgreSQL queue/leases, current scope/revision, bounded retries/workers, idempotency and durable evidence. |
| Orchestration dependencies | Dedicated backend/migrations/Auth/MFA/keys/native runtime/scheduler/provider/backup/monitor/support/rollback. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Reviewable checklist and truthful readiness; app200/build/branch push never implies backend/release success. |
| Receipt | Exact-e14 protected deployment/build/health/protection/alias/runtime metadata observed; CI automated accessibility passed; actual app-only deployed Chrome PASS;9 incomplete axe instances remain manual. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Protected-mode tests/full coordinated CI passed; actual deployed health200/backend disabled observed; app-only deployed Chrome PASS; backend/Auth/human acceptance remains blocked. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | EXT-01/02/04/07/08/09/10/11/13; production/merge/aliases/promotion/protection disable prohibited. |

### B75 — Final source-paired handoff and separate decisions

| Acceptance field | Current control/evidence boundary |
| --- | --- |
| Requirement | B75; All24 active IDs;37 original T cases; B01–B75 |
| Implementation | One register/action center and exact source/evidence/CI/restore/deployment/economic handoff assembled. |
| Configuration | Starting2fb2cc6; implementation/deployed e14e50c9925e95936a37967dd20f9fa81c3d8acf; I-WAY9e5b44d. Descendant handoff SHA reported at delivery. |
| Enablement | Optional grants disabled unless current explicit authority exists; no live-provider/hosted activation inferred. |
| Trigger | Ending checks and actual preview observations finalized into new immutable evidence run. |
| Handler/specialist | Canonical register; RC04 manifest; RC10 index; existing owner action center. |
| Workflow states | Local/autonomous-fixture/protected-app/hosted-backend/human/independent/commercial/pilot/production decisions recorded separately. |
| Runtime controls | Exact pins, source equivalence, command exits; overlapping backend/CI counts never summed as unique coverage. |
| Orchestration dependencies | B51–74 ending proof and all disclosed actual external acceptance gates. |
| Authority/consent | Current tenant role, applicable consent, exact proposal and fresh MFA/independent approval where required; AI grants no authority. |
| Actual business effect | Reviewable exact-source handoff only; no accepted security/customer fact invented. |
| Receipt | Exact source/mainCI49704392572/browserCI49704392627/deployment dpl_BQM7PGkZnUG4N7Gyyw8TD3E694Db observed; [39-artifact ending local inventory](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-local-01/artifact-inventory.json) and [source-qualified operating report](rc1/b51-b75/evidence/e14e50c9925e95936a37967dd20f9fa81c3d8acf/run-operating-02/operating-assurance.json) sealed. RC04v6/RC10 separate deployed e14, tool23a27e9 and actual hosted verifier67d4a3a; final handoff commit reported at delivery. |
| Retry/recovery | Stale work fenced; unknown effects retain identity/reservations and readback/review; no blind redispatch. |
| Local E2E | Exact-e14 CI555PG/549default+6skip and browser PASS; Windows exact-e14 native555/555 and physical restore PASS; Windows9dc default receipt remains historical. Tool23a27e9 CI565PG/559default+6skip is separate; deployed app Chrome PASS; offline operating report recorded with17 unknown actual cost inputs. |
| Hosted E2E | Backend operations BLOCKED. Exact-e14 protected app preview READY; authenticated health200 reports backend disabled/unverified. App-only hosted Chrome PASS; source-qualified five-view receipt above. |
| Human acceptance | NOT ACCEPTED; fixtures/screenshots/internal review do not satisfy actual people or independent security acceptance. |
| Blocker | T28/T32, backend/provider/independent/commercial/pilot/production remain open; no completion percentage inferred. |



### Current ten-control review

Pass denotes the sampled implementation boundary, not accepted external assurance. Original policy IDs and scenarios remain unchanged. Ending execution is resolved through actual RC04/RC10 receipts.

| Check | Disposition / source and IDs | Remaining gap/unknown and owner |
| --- | --- | --- |
| Identity | Pass — permanent agent_id retained; candidate/action/attempt/receipt IDs distinct. R01/R20/R21; P01/P09; T01/T05/T31; connector/provider contracts | Unknown actual issuer/provider/organization assurance — identity/provider owners, EXT-05/13 |
| Scope | Pass — exact tenant/connection/user/client/revision/deadline; model/provider observations create no grant. R02/R06/R19; P01/P05/P06/P09; T03/T21/T29 | Unknown actual account scope/data approval — provider/security owners, EXT-06/13 |
| Consent | Pass — no customer consent inferred from metrics/configuration; existing purpose/recipient controls retained. R03; P02/P04; T02/T06/T27 | Gap actual customer/legal/subject proof — business/customer owners, EXT-07/09 |
| Approval | Pass — provider exact hash/two independent current reviews; M365 separate finite owner MFA grant; current material-bound activation/recovery. R04; P04/P11; T02/T07/T27 | Unknown real Auth/MFA and human acceptance — actual participants/identity owner, EXT-07 |
| Enforcement | Pass — supported native admission plus atomic epoch/hold/effect; restricted preview APIs fail closed. R05/R12; P06/P07; T12/T26/T32/T37 | Gap actual installed hosted/provider route proof; T32 unaccepted — integration/platform/reviewer, EXT-01/02/11/13 |
| Outcome | Pass — local stop/native ACK/provider absence/unknown/committed outcomes distinct; current readback/receipt checks. R07/R09; P08/P10; T13/T15/T33/T36 | Unknown actual provider finality/independent security — provider/reviewer, EXT-08/13 |
| Revocation | Pass — one durable Google DELETE intent and inspect-only retries, no repeated revocation after unknown/regrant. R10/R16/R17; P07/P08/P10; T26/T31/T33 | Gap unsupported provider rotation/write coverage/live transport — provider owner, EXT-13 |
| Untrusted input | Pass — structured/size/host/scope validation and hard response deadlines; deterministic authority only. R06/R19/R24; P06/P09; T21/T29 | Unknown actual model/provider adversarial behavior — model/provider owners, EXT-06/13 |
| Containment/recovery | Pass — current generation/holds, exact ACK/review and restored-grant invalidation; provider observation never clears native hold. R16–R18; P10/P11; T32–T37 | Gap independent T32, external Auth/anti-rollback and hosted recovery — security/platform/reviewer, EXT-04/08/11 |
| Traceability | Pass — stable24 active R/37 original T IDs,25 explicit17-field package cards and historical evidence retained. R08/R09/R25; all applicable P IDs | Exact e14 CI/browser and protected preview observed; local native/physical outcomes source-qualified above; hosted app Chrome PASS; offline operating report recorded by tool23a27e9 with17 actual cost inputs unknown; actual-human/independent/customer evidence absent — engineering and named acceptance owners |

<!-- B51_B75_CURRENT_END -->

## Historical B21–B50 source-specific package

The preserved section below reports the d8d7b20/ce0514c handoff and its then-current limits. Later B51–B75 status above takes precedence; historical commands/results retain their actual source.

<!-- B21_B50_FUNCTIONAL_START -->
## B21–B50 functional implementation and automation trace

Mandate source: [owner supplied B21–B50 source snapshot](mandates/B21-B50_CONSOLIDATED_IMPLEMENTATION_MANDATE.md), SHA-256 `01f5377a32fffdcf324657afd5a1d22372d72179a99148018662403af5e76a6b`. This archived instruction is provenance; this register owns current implementation and verification status.


December 15, 2026 (America/Chicago). This section covers the 24 implementation packages B21–B40/B46–B49; the six B41–B45/B50 assurance packages immediately below complete the explicit 30-package denominator. A package can have implemented local mechanisms and still have partial provider coverage or blocked external acceptance. No completion/readiness percentage is inferred. The historical ~80/85/89/93/96/98/100% figures are planning estimates, not measured readiness.

Current controlled-local candidate: `d8d7b203eccc83a27544fc6523fcd74a45794741`; compatible I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. Full local suites, lint/build and native PostgreSQL restore actually ran at `ce0514cd685142fd5b4d085c3f8f6109bf07db25`. The sole later source change is the optional capture-mode test allowance (300 seconds; normal mode remains120); all application, database and SDK bytes remain identical. [Source equivalence and exact diff](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/source-equivalence.json) preserve that boundary. Current full [CI49661506727](https://github.com/olu3242/Cybergent/actions/runs/49661506727) passed at PR merge `af343c8ffd1b697f664f78317da376136314b177`; its complete Git tree equals candidate d8d7b20 (`d63f3a767cf60a8760f17d37c3bc6f17d2dd0413`). No local receipt is relabeled as a later execution.

| Measured check | Result and source limit |
| --- | --- |
| Default full suite | 454 passed,6 PG-only skips,0 failed at ce0514c; same counts in current d8d7b20 CI |
| Native PostgreSQL full suite | 460/460 passed at ce0514c; same counts in current d8d7b20 CI |
| Compatible I-WAY | 807/807 passed at9e5b44d locally and in current coordinated CI |
| Migrations / named database checks | 51 additive migrations and42 named checks passed on both backends |
| SDK / wire protocols | SDK0.4.0; execution3/fencing3; additive conformance/recovery control1; generated vendor provenance matched |
| Lint / typecheck / production build | Passed locally at ce0514c and in current d8d7b20 CI |
| Current dependency advisory snapshot | Both npm audit commands exited0;0 known vulnerabilities reported; [raw source/lock/time receipts](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-03/artifact-inventory.json) |
| Native physical restore | Preserved66 evidence rows, immutable receipts and ambiguous budgets; denied8 archived live leases; owner-only quarantine; no automatic resume |
| Integrated SMB lifecycle | Full-suite B50 assertions passed on both backends locally and in current CI; actual HTTP scheduler and both local native applications; synthetic identities/transport boundaries remain explicit |
| New browser / phase-level golden package | **BLOCKED.** Capture attempts failed at120/300 seconds under observed workstation memory pressure. Partial files are diagnostics; no completed new nine-view, axe/font/overflow or phase-level golden package is claimed |
| Historical integrity | Four earlier collections remain hash-checked; source-specific receipts remain history |

[Current scope and raw receipts](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/verification-scope.json), [write-once artifact inventory](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/artifact-inventory.json), [source hashes](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/source-hashes.json), [historical integrity](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-02/historical-integrity.json), and the canonical [RC04 v5 manifest](rc1/RC04_RELEASE_MANIFEST.json) contain actual pins, command exits, CI provenance and limits. Backend/focused/CI repetitions overlap and are never added as unique tests. Failed ce0514c/d8d7b20 capture collections remain under their own run-01 inventories; EXT-14 remains a local engineering blocker, with no approved B49 deferral.

| Package group | Completed local mechanisms / remaining partial or blocked scope |
| --- | --- |
| B21–B25 | Confirmed onboarding, durable setup, baseline, reviewed activation and signed initial audit implemented/tested; real provider/OAuth/customer installation remains partial/unverified |
| B26–B30 | Twelve logical responsibilities on six existing identities, tasks/handoffs, provider budgets, supervision and controlled evaluation implemented/tested; live AI and real quality/cost evidence unverified |
| B31–B35 | Discovery, posture, response and reviewed native recovery implemented/tested; actual provider-side remediation remains partial; T32 unaccepted |
| B36–B40 | Versioned SDK and two native mutation boundaries plus seven installation recipes; M365/Google candidates, QBO/Salesforce connectivity and runtime telemetry are bounded partial coverage; governed MCP remains deferred |
| B41–B45 | Configuration, rollout/rollback and reviewer packages prepared; hosted, actual-human and independent acceptance BLOCKED |
| B46–B48 | Unpriced plans, ordered authenticated billing fixtures and in-app customer support/monitoring implemented/tested; live payment, outbound services and customer outcomes unverified |
| B49 | Actual scoped SSR workspace implemented/tested; completed new Chromium evidence BLOCKED by EXT-14 |
| B50 | Local verification/CI/restore and pilot measurement preparation completed; browser/phase-level package remains blocked; consenting SMB, economics and willingness-to-pay validation NOT RUN |

Measured documentation coverage is30/30 package cards (100%) and24/24 active requirement rows mapped (100% traceability). These denominators measure register/mapping completeness. A product functional-completion percentage is **not established**; partial provider coverage and external acceptance cannot be converted to completion by test counts. Original37 contracts remain33 LOCAL_PASS,1 PARTIAL(T32),3 NOT RUN(T24/T28/T30). No scenario acceptance is added.

**GO:** authorized development, controlled local verification when resources permit and stakeholder demonstrations with these limits. **NO-GO:** independent commercial pilot, live enforcement and production. Hosted remains BLOCKED; actual humans/Auth/MFA, independent security review, live AI and customer willingness to pay remain unverified. The starting handoff is ae83d0145a012f1e9c03dc5dd1576e2165212e70. The initial baseline rerun included two then-empty migration scaffolds and is a sanity probe rather than pristine44-migration evidence; the frozen historical CI remains authoritative for that earlier baseline.

Existing 24 active requirement IDs, inactive R22 cross-reference and original37 T identifiers/wording remain preserved. Original case dispositions remain33 LOCAL PASS /1 PARTIAL /3 NOT RUN. T32 is PARTIAL/UNACCEPTED; T28 NOT RUN; T24/T30 approved deferrals NOT RUN. Hosted BLOCKED; live AI UNVERIFIED; customer pilot/live enforcement/production NO-GO. No additional infrastructure, paid calls, reviewer outreach, PR metadata publication, merging or deployment is performed.

### B21 — Confirmed organization registration and accountable administrators

- **Requirement ID:** B21; R25 R21 R04 R10.
- **Feature:** Confirmed organization registration and accountable administrators.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Confirmed-account registration/profile or approved DNS challenge.
- **Responsible handler:** lib/onboarding; app/api/v1/onboarding; components/onboarding; organization_onboarding; domain_control_check.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** tenant_onboarding; onboarding_invitations; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current owner/security administrator; finite DNS grant and exact terms.
- **Actual effect:** Resumable checkpoints, one-use email-bound invitations and current DNS proof.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: onboarding.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Real organization/legal ownership, human Auth/UAT remain external.

### B22 — Scoped environment inventory and security objectives

- **Requirement ID:** B22; R20 R23 R25.
- **Feature:** Scoped environment inventory and security objectives.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Current approved application/environment profile.
- **Responsible handler:** lib/onboarding; components/onboarding; organization_onboarding.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** tenant_onboarding.profile; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Owner/security administrator; declared assets/actions do not grant execution.
- **Actual effect:** Versioned inventory/classification and evidence-derived setup blockers.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: onboarding.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Unconfigured environments remain explicit coverage gaps.

### B23 — Supported SDK/API/webhook installation and diagnostics

- **Requirement ID:** B23; R12 R16 R20 R25.
- **Feature:** Supported SDK/API/webhook installation and diagnostics.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Fresh-MFA scoped installation or reconnect.
- **Responsible handler:** lib/connectors; lib/integrations; examples/connectors; connector_sync; connector_conformance.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** connector_installations; connector_sync_receipts; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current owner/integration administrator; optional service entitlement.
- **Actual effect:** Versioned manifests, tenant-scoped credential references, actual bounded source reads.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors.e2e; connector-conformance.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** SaaS OAuth/account/custody activation remains EXT-13; no universal installation claim.

### B24 — Automatic baseline discovery, identity and posture evaluation

- **Requirement ID:** B24; R01 R20 R21 R23.
- **Feature:** Automatic baseline discovery, identity and posture evaluation.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Authenticated current-source observations.
- **Responsible handler:** lib/connectors; lib/onboarding; lib/workflows; connector_sync; security_assessment; organization_onboarding.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** connector_candidates; agents; security_assessments; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Existing source scopes; human identity evidence remains distinct.
- **Actual effect:** Candidate inventory, explicitly linked workload findings, Passport/posture and review recommendations.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors.e2e; onboarding.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Workload candidates are not verified AI identities; real provider evidence remains unverified.

### B25 — Independent activation review and automatic initial audit

- **Requirement ID:** B25; R04 R05 R09 R12 R16 R25.
- **Feature:** Independent activation review and automatic initial audit.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Two independent exact owner/security reviews.
- **Responsible handler:** lib/onboarding; lib/audit/onboarding-workflow; lib/connectors/conformance; organization_onboarding; onboarding_audit; connector_conformance.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** onboarding_activation_proposals/votes/activations; onboarding_initial_audits; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Fresh MFA, current scope, strict identity and current route-specific conformance for protection.
- **Actual effect:** Monitoring/protection checkpoint never grants per-action authority; signed redacted audit stored automatically.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: onboarding.e2e; connector-conformance.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Missing signer/conformance blocks success; hosted and human acceptance remain blocked.

### B26 — Twelve logical responsibilities on six governed identities

- **Requirement ID:** B26; R24.
- **Feature:** Twelve logical responsibilities on six governed identities.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Existing six specialists and enabled bounded workforce controls.
- **Responsible handler:** lib/workforce/responsibilities; components/workspace/security-workforce-program; specialist_analysis.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** workforce_responsibilities; security_specialists; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current owner/security administrator; advisory responsibilities only.
- **Actual effect:** ONBOARD through EVOLVE mapped without duplicate agents.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: workforce-program.e2e; workforce-provider; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No live provider operation or independent workforce quality certification.

### B27 — Structured provider boundary with conservative cost reservations

- **Requirement ID:** B27; R07 R11 R19 R24.
- **Feature:** Structured provider boundary with conservative cost reservations.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Current explicit provider policy and bounded task.
- **Responsible handler:** lib/workforce/provider; lib/workforce/governance; specialist_analysis.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** app.workforce_provider_calls; app.workforce_provider_health; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Scoped read-only tools, worst-case token/cost reservation, finite policy.
- **Actual effect:** Sanitized provenance/usage, circuit state and deterministic fallback.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: workforce-provider; workforce-program.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Paid calls disabled; live model availability/quality and actual costs unverified.

### B28 — Persistent bounded tasks and trusted handoffs

- **Requirement ID:** B28; R02 R06 R24.
- **Feature:** Persistent bounded tasks and trusted handoffs.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Authorized task request or bounded predecessor handoff.
- **Responsible handler:** lib/workforce/workflow; lib/workforce/data; specialist_analysis.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** workforce_tasks; app.workforce_handoffs; workflow_runs; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current parent scope, dependency, evidence set and maximum depth.
- **Actual effect:** Durable same-queue work and evidence-linked child execution.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: workforce-program.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Handoffs cannot confer human approval or publish policy.

### B29 — Workforce health, quotas and suspicious-output containment

- **Requirement ID:** B29; R10 R24.
- **Feature:** Workforce health, quotas and suspicious-output containment.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Validated output, failed invocation, quota or current lifecycle request.
- **Responsible handler:** lib/workforce/provider; lib/workforce/workflow; specialist_analysis.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** workforce_health; workforce_controls; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current expiring policy; fresh-MFA reinstatement.
- **Actual effect:** Quarantine, open circuit, persistent reservation and bounded recovery.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: workforce-provider; workforce-program.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Ambiguous paid usage stays reserved; no blind paid retry.

### B30 — Versioned evaluations and governed learning

- **Requirement ID:** B30; R19 R24.
- **Feature:** Versioned evaluations and governed learning.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Validated structured result or attributable feedback.
- **Responsible handler:** lib/workforce/governance; lib/workforce/provider; specialist_analysis.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** workforce_feedback; workforce_policy_proposals; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current scoped reviewer; evidence citations required.
- **Actual effect:** Injection/unsafe output rejection and review-only policy proposals.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: workforce-provider; workforce-program.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No autonomous publication or claim of real-world model quality.

### B31 — Continuous inventory and candidate freshness reconciliation

- **Requirement ID:** B31; R20 R23.
- **Feature:** Continuous inventory and candidate freshness reconciliation.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Configured due poll or authenticated source event.
- **Responsible handler:** lib/connectors/providers; lib/connectors/workflow; connector_sync; observation_freshness.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** connector_candidates; connector_sync_receipts; security_findings; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current installer role and optional source grant; bounded approved users/scopes.
- **Actual effect:** Shadow candidates, explicit ownership/linking and per-candidate expiry.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors.e2e; connectors; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Provider transport is fixture-backed until EXT-13; unknown candidates remain unverified.

### B32 — Current permission, credential, source and supply-chain risk

- **Requirement ID:** B32; R10 R16 R23.
- **Feature:** Current permission, credential, source and supply-chain risk.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Fresh source, permission drift, expiry or authenticated intelligence.
- **Responsible handler:** lib/connectors; lib/workflows/security-operations; connector_sync; security_assessment.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** security_findings; security_assessments; intelligence source tables; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Existing deterministic policy and current source controls.
- **Actual effect:** New high findings restrict affected mapped agent and queue reassessment.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors.e2e; security-operations.e2e; existing intelligence tests; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** M365 grant enumeration is not implemented; QBO/Salesforce are connectivity only.

### B33 — Automated incidents and acknowledged containment

- **Requirement ID:** B33; R05 R10 R16 R17.
- **Feature:** Automated incidents and acknowledged containment.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Current risk and approved automatic/manual containment policy.
- **Responsible handler:** lib/workflows/security-operations; lib/integrations/fencing-dispatch; security_assessment; incident_containment.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** incidents; app.binding_fence_requests; evidence; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Finite response grant; separate connector MAC; current mandatory gate.
- **Actual effect:** Local hold, monotonic epoch, signed downstream ACK, notification and evidence.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: rc1-coordinated-fencing-sql.e2e; b21-b50-service.e2e; I-WAY fencing; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** T32 remains PARTIAL/UNACCEPTED; provider revocation is a separate fact.

### B34 — Material-bound reviewed coordinated recovery

- **Requirement ID:** B34; R04 R07 R10 R17 R18.
- **Feature:** Material-bound reviewed coordinated recovery.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Current rotated material, fresh source and explicit recovery request.
- **Responsible handler:** lib/workflows/agent-recovery; lib/integrations/recovery-dispatch; recovery API/console; agent_remediation_validation; agent_recovery; security_assessment.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** agent_recovery_proposals/votes; app.agent_remediation_validations; evidence; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Two independent exact current fresh-MFA reviews; complete receiver generation set.
- **Actual effect:** Held readback validation, greater epoch, acknowledged release, new assignment and reassessment.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: reviewed-recovery.e2e; recovery-protocol; b21-b50-service.e2e; native I-WAY recovery; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Pending release remains unconfirmed; real remediation, hosted and T32 acceptance are external.

### B35 — Event-driven assessment and governed recommendations

- **Requirement ID:** B35; R09 R19 R23 R24.
- **Feature:** Event-driven assessment and governed recommendations.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** New attributable evidence or material security event.
- **Responsible handler:** lib/workforce/workflow; lib/workflows/security-operations; security_assessment; specialist_analysis.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** security_assessments; specialist_analyses; workforce_policy_proposals; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Existing read-only specialist grant; immutable evidence context.
- **Actual effect:** Reassessment, cited feedback and review-only policy proposals.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: workforce-program.e2e; three-os-service.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No self-published policy or escalation of agent authority.

### B36 — Versioned connector manifests and portable execution SDK

- **Requirement ID:** B36; R12 R16 R21 R25.
- **Feature:** Versioned connector manifests and portable execution SDK.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Reviewed installation manifest and scoped proof request.
- **Responsible handler:** lib/connectors/contracts; lib/integrations; sdk; connector_sync; connector_conformance.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** connector_manifests; connector_installations; connector_conformance_receipts; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current owner/integration role; separate proof/recovery/fence keys.
- **Actual effect:** SDK0.4 execution/fencing3 plus control1 and source digests.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors; connector-conformance; fencing-protocol; recovery-protocol; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Contract compliance is route/environment-specific; no provider-wide guarantee.

### B37 — Bounded mainstream provider connectivity

- **Requirement ID:** B37; R12 R20 R23 R25.
- **Feature:** Bounded mainstream provider connectivity.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Approved provider read configuration.
- **Responsible handler:** lib/connectors/catalogue; lib/connectors/providers; connector_sync.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** connector_manifests; connector_candidates; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Workspace+connection+reference-bound credentials and tenant/scopes/user list.
- **Actual effect:** M365/Google workload candidates; QBO/Salesforce authenticated resource connectivity.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors; connectors.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** PARTIAL: fixtures only; no live OAuth, broad M365 grants, SaaS mutations or governed MCP.

### B38 — Preserved external cryptographic trust and delegation

- **Requirement ID:** B38; R01 R02 R16 R21.
- **Feature:** Preserved external cryptographic trust and delegation.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Authenticated issuer/Passport interaction or scoped gateway action.
- **Responsible handler:** lib/identity/handshake; lib/identity/passport; lib/engine; Existing external lifecycle and gateway admission.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** trusted_identity_issuers; external_handshakes; delegations; passport_exports; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Pinned issuer/audience/algorithm, PoP/replay and signed constrained delegation.
- **Actual effect:** Preserved existing W02 trust, rotation, revocation and authority checks.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: handshake; handshake-fetch; handshake-db.e2e; handshake-route.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Cryptographic identity grants no business authority; hosted independent proof absent.

### B39 — Connector health, safe reconnect and offboarding

- **Requirement ID:** B39; R10 R12 R20 R23 R25.
- **Feature:** Connector health, safe reconnect and offboarding.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Current poll, source outage, scope expiry or explicit offboarding.
- **Responsible handler:** lib/connectors/workflow; connector API/console; connector_sync; observation_freshness.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** connector_installations; connector_sync_receipts; security_findings; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current role/optional entitlement; revoke-before-regrant semantics.
- **Actual effect:** Bounded retry, stale-source restriction and safe disable; mandatory gates preserved.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: connectors.e2e; connector-current-authority.e2e; commercial-operations.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** Real provider rate/outage/revocation remains EXT-13.

### B40 — Repeatable integration packages and native reference proof

- **Requirement ID:** B40; R12 R16 R25.
- **Feature:** Repeatable integration packages and native reference proof.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Approved local installation and declared test dataset.
- **Responsible handler:** docs/connectors/CONNECTOR_INSTALLATION_GUIDE; examples/connectors; sdk; Existing runtime and adapter callbacks.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** Installed native business stores and scoped connector records; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Existing customer scopes; separate application stores and credentials.
- **Actual effect:** I-WAY plus existing independent ReferenceLedger, scoped diagnostics and SOP.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: b21-b50-service.e2e; I-WAY native tests; reference-fencing; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No second ledger, new hosted project or unsupported interoperability claim.

### B46 — Versioned unpriced plans and protection-safe entitlements

- **Requirement ID:** B46; R25.
- **Feature:** Versioned unpriced plans and protection-safe entitlements.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Platform plan publication or exact owner plan request.
- **Responsible handler:** lib/commercial; components/admin/commercial-console; customer_success.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** service_plan_versions; tenant_subscriptions; service_usage; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Platform-admin fresh MFA publishes; tenant owner requests exact version.
- **Actual effect:** Pinned quota/trial transition; mandatory protection/evidence/export unaffected.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: commercial-operations.e2e; commercial.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No actual offer, charge, activation or willingness-to-pay evidence.

### B47 — Ordered authenticated billing and immutable invoice history

- **Requirement ID:** B47; R10 R11 R25.
- **Feature:** Ordered authenticated billing and immutable invoice history.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Signed version2 provider event with monotonic subscription sequence.
- **Responsible handler:** lib/commercial/billing; app/api/v1/billing/events; Existing authenticated inbound event handling.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** commercial_billing_receipts; customer_invoice_history; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current exact owner authorization, event identity and trusted webhook key.
- **Actual effect:** Idempotent order/gap/stale checks, no period shortening, sanitized invoice records.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: commercial-billing-route; commercial-operations.e2e; commercial.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No payment provider activation, charges or customer subscription creation.

### B48 — Scoped support and customer-success automation

- **Requirement ID:** B48; R25.
- **Feature:** Scoped support and customer-success automation.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Explicit finite controls or authorized enabled onboarding profile.
- **Responsible handler:** lib/commercial/workflow; service API/console; customer_success.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** customer_support_cases/history; customer_service_messages; customer_success_controls; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Current owner/security role, support role/SLA checks; in-app channel only.
- **Actual effect:** Deduped reminders, diagnostics, posture/incidents, education/renewals and SLA routing.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: commercial-operations.e2e; commercial.e2e; b21-b50-service.e2e; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** No external customer communications or actual SLA acceptance.

### B49 — Cohesive pure-black scoped customer workspace

- **Requirement ID:** B49; R08 R11 R25.
- **Feature:** Cohesive pure-black scoped customer workspace.
- **Implemented:** Implemented local mechanisms; coverage limits below.
- **Configured:** Controlled local PostgreSQL/SQLite and explicitly named synthetic fixtures only.
- **Enabled:** Optional grants disabled unless current finite authorization exists; mandatory protection retained.
- **Trigger:** Authenticated navigation and current scoped reader state.
- **Responsible handler:** lib/nav; tailwind.config; app/w; workspace/admin components; Existing workflow status readers; no extra execution engine.
- **States:** Durable queued/leased/retried/completed/skipped/failed; domain states in scoped API.
- **Runtime controls:** Existing PostgreSQL leases, current scope/revision checks, bounded retries, idempotency and atomic completion.
- **Dependencies:** Existing scoped readers and feature RPCs; existing Auth/RLS, signing keys and installed source runtime.
- **Authority / consent:** Tenant RLS, role-gated controls, explicit sample labels.
- **Actual effect:** Setup, integrations, registry, Passports, posture, approvals, activity, incidents, workforce, audit, billing/support/settings.
- **Receipt:** Existing immutable evidence/business receipts; source-bound full-suite/CI/native-restore records indexed above.
- **Retry / recovery:** Existing same-queue retry/fencing; ambiguous effects/budgets retained pending reconciliation.
- **Local E2E:** Focused tests: personas; b21-b50-service.e2e; actual scoped SSR assertions pass; Chromium B49 attempts FAILED; full local/CI results and their source chain are indexed above; new browser evidence remains blocked.
- **Hosted E2E:** BLOCKED; no hosted claim.
- **Human acceptance:** NOT ACCEPTED; actual humans/independent evidence remain separate.
- **Blocker:** SSR/browser fixture proof is not hydrated Auth, human UAT or hosted acceptance.

<!-- B21_B50_FUNCTIONAL_END -->


<!-- B21_B50_ASSURANCE_PREP_START -->
## B21–B50 development: external assurance and certification preparation

December 15, 2026 (America/Chicago). Development continues from `ae83d0145a012f1e9c03dc5dd1576e2165212e70` on `b01-consolidated`. The controlled-local candidate is frozen at d8d7b20 with full ce0514c local receipts and source-equivalent current full CI; completed new browser/phase-level evidence remains BLOCKED. This is not release acceptance. The exact807/I-WAY92 receipts below remain historical evidence for that source pair; they do not certify subsequent source, migrations, provider adapters or recovery controls. Actual pins, totals, CI checkout/equivalence and raw inventories are recorded in the verification table above. No completion percentage is inferred from implementation or overlapping test counts.

This section prepares B41–B45/B50 within this single register. It does not duplicate the [one external blocker register](rc1/EXTERNAL_BLOCKERS.md), create infrastructure, contact reviewers/customers, supply human signatures or authorize hosted work. The [connector installation guide](connectors/CONNECTOR_INSTALLATION_GUIDE.md) identifies actual provider capabilities, fixture transport, credential isolation, current source restrictions and the scoped trusted-proof boundary. The original 24 active requirement IDs and T01–T37 remain unchanged. T32 is PARTIAL/UNACCEPTED and a release blocker; T28 is NOT RUN; approved T24/T30 deferrals remain NOT RUN. Hosted validation is BLOCKED; independent pilot, live enforcement and production remain NO-GO.

### B41 — Isolated infrastructure package

- Requirement ID: R11/R16/R18/R25; B41.
- Feature: Dedicated Cybergents database/Auth/credentials plus a compatible persistent I-WAY Operations runtime; prepared configuration, migration and rollback procedure.
- Implemented: Local package/runbooks exist; no hosted project or account is provisioned by this work.
- Configured: Isolated loopback PostgreSQL and synthetic local fixtures only; historical `fnihmhirznwmvdvbmkbe` remains inaccessible.
- Enabled: No hosted activation; I-WAY-UAT and every other application's data/Auth remain independent.
- Trigger/subscription: Explicit owner environment selection and subsequent authorized operator action; never automatic project creation.
- Responsible handler/specialist: Platform/security owner; deterministic readiness checks. No AI infrastructure authority.
- Workflow states: Prepared → blocked on target/authorization → identified/held → separately authorized validation; these are runbook checkpoints, not proof of execution.
- Runtime controls: Exact source/migration ledger, isolated credentials, held admission, least privilege and fail-closed missing dependencies.
- Orchestration dependencies: EXT-01/EXT-02/EXT-04; compatible downstream runtime and key custody.
- Authority/consent: No staging write, deployment, project creation or costs authorized; supplied hosted-blocked decision persists.
- Actual effect: Repository preparation only; no hosted infrastructure changed.
- Receipt: [RC05 migration/rollback package](rc1/RC05_STAGING_MIGRATION_ROLLBACK.md), [names-only inventory](rc1/RC05_ENVIRONMENT_INVENTORY.csv); the51-migration frozen source ledger and actual local receipts indexed above.
- Retry/recovery: Preserve holds and evidence on partial rollout; approved forward repair or compatible rollback, never schema/epoch downgrade.
- Local E2E: Isolated migration/recovery checks can run independently; current final coordinated result must come from the ending-source reporters.
- Hosted E2E: BLOCKED.
- Human acceptance: NOT SIGNED OFF.
- Blocker: Dedicated project reference/account, approved persistent runtime, access/custody and explicit staging authorization.

### B42 — Hosted automation verification package

- Requirement ID: R13/R16/R18/R20/R23/R24/R25; B42.
- Feature: Existing authenticated HTTP scheduler and one PostgreSQL queue execute due source, assessment, workforce, incident, onboarding and service work.
- Implemented: Durable workflow/runtime controls and scoped source workers exist; hosted operation remains unverified.
- Configured: Per-tenant current fixture policies and opaque bindings in local tests; a definition/handler is not enabled customer service.
- Enabled: Explicit local test authority only; no hosted schedule, provider or mail activation.
- Trigger/subscription: Authenticated reliability POST and existing typed event/due-time hooks; actual persisted invocation/run evidence required.
- Responsible handler/specialist: Registered deterministic handlers; fixed specialists remain advisory and cannot mint authority.
- Workflow states: Scheduled/leased/done/skipped/retry/failed/cancelled with domain-specific holds, receipts and pending external outcomes.
- Runtime controls: Current lease, atomic completion, bounded concurrency/fairness, backoff, dead letters, expiry and stale-worker fencing.
- Orchestration dependencies: Current policy, approved configuration, dependency predecessor and live authority; EXT-01/EXT-02/EXT-04/EXT-06.
- Authority/consent: Source observation, advisory AI, containment, human approval and business execution retain separate authority.
- Actual effect: Local connector tests execute the authenticated scheduler route and persist sanitized dependency-failure/retry/exhaustion ticks; this does not prove hosted triggers or mail delivery.
- Receipt: `tests/connectors.e2e.test.ts`, existing `tests/runtime-operations.e2e.test.ts` and the final coordinated reporter to be indexed in RC10.
- Retry/recovery: Failed/unavailable dependencies report degraded HTTP503; interruption retains current queue history and requires fresh leases/current authority.
- Local E2E: Focused synthetic SQL/HTTP checks exist; ending-source full integrated verification remains a separate required checkpoint.
- Hosted E2E: BLOCKED.
- Human acceptance: NOT SIGNED OFF.
- Blocker: Actual isolated environment, enabled schedule, current provider credentials/authorization, approved recipients and observed unattended receipts.

### B43 — T32 coordinated enforcement and recovery review

- Requirement ID: R05/R10/R16–R18; B43; original T32 preserved.
- Feature: Contract3 one-use final admission, monotonic downstream fencing, authenticated ACK and governed reviewed recovery.
- Implemented: Existing coordinated mutation gates plus current recovery/conformance remediation; final source is under coordinated verification.
- Configured: Pinned synthetic local downstream identities/control keys in tests; no hosted target configured by this package.
- Enabled: Controlled local remediation only, under the approved Option1 decision.
- Trigger/subscription: Actual incident/manual suspension workflow; independent current human recovery reviews precede the service worker.
- Responsible handler/specialist: Deterministic containment/recovery handlers and installed I-WAY/reference gates; AI cannot approve or release a hold.
- Workflow states: Pending containment → authenticated acknowledged hold; committed/unknown effects reconcile separately; reviewed recovery remains pending until verified downstream release and fresh reassessment.
- Runtime controls: Current admission/lease, exact epochs/bindings, nonce/MAC, per-open receiver generation, replay protection and atomic business receipt.
- Orchestration dependencies: Remediation evidence, revoked old material, reconciled attempts/budgets, current rotated credential, independent reviews, exact inspected downstream set and current release authority.
- Authority/consent: Two distinct current eligible human reviewers with fresh MFA; exact proposal and short expiry; no stale reviews or autonomous AI authority.
- Actual effect: Local actual mutation/fencing history is retained; new recovery/restore adversarial results must be captured for the final compatible pair. Trusted MAC verification is not independent certification.
- Receipt: [original-predicate review kit](rc1/gap-closure/T32_PREDICATE_REVIEW.md), current recovery/protocol tests, native `tests/cybergents-recovery-adversarial.test.mjs` in I-WAY and ending-source reporter.
- Retry/recovery: Pending ACK never counts as success; stale restoration/release must fail closed; committed effects are never repeated or rewritten.
- Local E2E: Engineering tests supplement the original predicate package; exact-source current integrated execution is recorded separately.
- Hosted E2E: BLOCKED.
- Human acceptance: T32 UNACCEPTED; formal owner acceptance and independent review absent.
- Blocker: EXT-11/EXT-08 plus hosted/human dependencies; no internal test, signed fixture or conformance receipt accepts T32.

### B44 — Actual human Auth/MFA and T28 package

- Requirement ID: R08/R09/R11/R17; B44; original T28 preserved.
- Feature: Real independent participant roles, fresh MFA, layered approval journeys and attributable sign-off.
- Implemented: Existing real-Auth preflight, operator/owner runbooks and blank result forms; human execution is not automated away.
- Configured: Local SQL JWT/MFA claims remain explicit fixtures; no healthy real Auth stack/actual roster is inferred.
- Enabled: Preparation only; no account invitations or external communications sent.
- Trigger/subscription: Authorized real participant sign-in and exact approval proposal, followed by the existing durable workflow.
- Responsible handler/specialist: Actual business owner, security reviewer and authorized environment operator; AI supplies no signature.
- Workflow states: Preflight blocked/ready → actual attempted journeys → findings/retest → signed disposition.
- Runtime controls: Exact proposal binding, distinct users/roles, MFA freshness, expiry, role removal and current final admission.
- Orchestration dependencies: Existing T28 preflight and approved isolated Auth/PostgREST/TOTP stack; EXT-07.
- Authority/consent: Real tester consent, scoped access and independence declarations; no reuse of another application's accounts or credentials.
- Actual effect: Runbooks/forms prepared; no actual human scenario execution or approval fabricated.
- Receipt: [local sandbox](rc1/gap-closure/T28_LOCAL_SANDBOX.md), [owner runbook](rc1/gap-closure/T28_BUSINESS_OWNER_RUNBOOK.md), [operator runbook](rc1/gap-closure/T28_OPERATOR_RUNBOOK.md), [unsigned form](rc1/gap-closure/T28_SIGNOFF_TEMPLATE.md).
- Retry/recovery: Record actual failures, preserve unchanged original criteria, independently rerun corrections at the same exact candidate.
- Local E2E: Automated role/MFA fixtures are engineering support only; actual T28 remains NOT RUN.
- Hosted E2E: BLOCKED.
- Human acceptance: NOT RUN / NOT SIGNED OFF.
- Blocker: Real participants, working approved Auth stack, current role assignment and attributable signatures.

### B45 — Independent security review package

Current source-qualified [dependency advisory snapshot](rc1/b21-b50/evidence/d8d7b203eccc83a27544fc6523fcd74a45794741/run-03/dependency-review.json): both read-only npm audit commands exited0 and reported0 known vulnerabilities at their recorded times. Committed package/lock Git blobs are byte-identical to the prior baselines. Receipt hashes describe the actual scanned working copies: I-WAY’s CRLF lock hash `2d267000bcdd0df61cd49da48cdfbc6aa188860bdd80d085f69f214bcbd4907d` normalizes to Git’s LF hash `59042a057a24846326dba7032b3332eeabb05ffe9f644adfc4066737908de696`; parsed dependency content is identical. This is registry advisory coverage; independent security review remains unperformed.

- Requirement ID: R01–R21/R23–R25 as applicable; B45.
- Feature: Exact-source threat model, boundary tests, penetration-test scope, isolation/recovery/dependency evidence and residual-risk review.
- Implemented: [Existing reviewer handoff](rc1/RC09_INDEPENDENT_REVIEW_HANDOFF.md), findings register and unsigned charter; candidate-specific appendices require final freeze/evidence.
- Configured: No external reviewer engagement, account access or authorized target list supplied.
- Enabled: Internal local assurance only; no third-party probing/contact initiated.
- Trigger/subscription: Explicit owner-approved engagement and reviewer-controlled independent execution.
- Responsible handler/specialist: Actual independent cybersecurity professional; internal engineering/AI review remains separately attributed.
- Workflow states: Package prepared → reviewer/authorization blocked → independent execution → signed findings → remediation/retest → owner disposition.
- Runtime controls: Synthetic authorized scope, fixed target/rate window, evidence custody, redaction, version pins and stop contacts.
- Orchestration dependencies: Final compatible source/SDK/manifest, actual accessible targets, independent reviewer and evidence custody; EXT-08/EXT-11.
- Authority/consent: Engagement/contact and testing scope require explicit external authorization; none is inferred from this mandate.
- Actual effect: Local review exposes defects for remediation; no external report, reviewer identity or certification is manufactured.
- Receipt: [review handoff](rc1/RC09_INDEPENDENT_REVIEW_HANDOFF.md), [findings register](rc1/RC01_FINDINGS_REGISTER.csv), [residual risks](rc1/RESIDUAL_RISKS.md), final source/evidence index.
- Retry/recovery: Independently retest corrected findings against the exact frozen pair; retain failed evidence and exclusions.
- Local E2E: Internal adversarial/restore/tenant tests are supporting material, not independent assessment.
- Hosted E2E: BLOCKED.
- Human acceptance: Independent signed report NOT PROVIDED.
- Blocker: Named qualified reviewer, approved scope/access/engagement and attributable report/retest.

### B50 — Commercial certification and SMB pilot package

- Requirement ID: R20/R23/R25; B50; BV-11/BV-12 preserved.
- Feature: Repeatable SMB installation/operations, measured onboarding effort/costs/outcomes, configurable plans and actual willingness-to-pay validation.
- Implemented: Local onboarding/service/connector packages and pilot measurement/runbooks; paid/provider/customer activation is not implied.
- Configured: Synthetic local businesses; configurable unapproved pricing/provider settings.
- Enabled: Local demonstration only; no independent commercial pilot, charges or outreach.
- Trigger/subscription: Approved customer onboarding and current explicit service configuration; actual consent required before any real monitoring.
- Responsible handler/specialist: Customer/business owner plus product/commercial/security owners; advisory specialists cannot bind a customer or payment.
- Workflow states: Prepared → actual consenting pilot blocked → measured installation/service outcomes → independent feedback → explicit commercial/release decision.
- Runtime controls: Tenant isolation, bounded entitlements/usage, current approval, safe cancellation/offboarding and retained mandatory enforcement.
- Orchestration dependencies: B41–B45 external gates, approved provider scope, consenting SMB, operating/support model and actual commercial evidence.
- Authority/consent: No live charges, provider activation, customer contact or production authority supplied.
- Actual effect: Local capability and operational evidence can be measured; no customer effort acceptance, paid subscription or willingness-to-pay result exists.
- Receipt: [monitor-only pilot package](rc1/RC09_MONITOR_ONLY_PILOT.md), [business validation register](requirements/BUSINESS_VALIDATION_SCENARIOS.md), connector guide and ending-source local reporters.
- Retry/recovery: Preserve security on trial expiry, payment failure, plan change or cancellation; reconcile idempotent billing events without duplicate execution.
- Local E2E: Synthetic lifecycle tests cannot satisfy BV-12; final measured local results remain source-bound.
- Hosted E2E: BLOCKED.
- Human acceptance: Actual SMB/customer acceptance and willingness to pay NOT RUN.
- Blocker: EXT-09/EXT-10 plus provider/environment/reviewer gates; no production-readiness percentage from automated tests.
<!-- B21_B50_ASSURANCE_PREP_END -->

<!-- THREE_OS_CURRENT_START -->
<a id="current-os01os10-architecture-feature-and-automation-assessment"></a>
## Historical OS01–OS10 architecture, feature and automation assessment

This preserved three-OS snapshot describes the earlier807/I-WAY92 source pair. Its source-specific counts, timing observations and uses of “current” below are historical; the B21–B50 section at the top of this same register owns the later implementation and verification status. Existing R01–R21/R23–R25 wording, inactive consolidated R22 and T01–T37 acceptance contracts remain authoritative. Catalogue identifiers below identify implementation surfaces and do not add or renumber requirements.

**Final local capture and exact-source coordinated CI passed.** Runtime/UI/SQL freeze `4d2d349fbf62b600fde89d2bc00b69b9ba896895`; exact capture-compatible source `807621f376164b2bf61c737dd5b3625edd43f321`. Complete local suites and native restore ran at `623df3dca4d277e55dd841f0bcb7ebdb270f72f7`. Exact `807621f376164b2bf61c737dd5b3625edd43f321` reran the focused flagship/font capture and full coordinated CI. Only capture-helper font delivery/load assertions changed after623; runtime/UI/SQL/SDK remain at `4d2d349fbf62b600fde89d2bc00b69b9ba896895`. Repeated suites overlap and actual customer/onboarding acceptance remains NOT RUN. These results preserve every external release gate. Refer to the [release manifest](rc1/RC04_RELEASE_MANIFEST.json), [RC10 evidence index](rc1/RC10_EVIDENCE_INDEX.md), [architecture and responsibility contracts](ARCHITECTURE.md#unified-three-os-ownership-and-contracts) and [one external-blocker/owner action center](rc1/EXTERNAL_BLOCKERS.md). Versioned evidence: [807621f raw artifacts](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/artifact-inventory.json); includes the retained failed4d2d349 browser-context capture and diagnostic runs. A descendant documentation-only handoff commit packages these receipts; its SHA is reported at delivery.

| Current evidence boundary | Exact status |
|---|---|
| Cybergents implementation / compatible I-WAY pin | `807621f376164b2bf61c737dd5b3625edd43f321` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`; preserve the previously verified e5e46ec /92a93a6 history below |
| Full local regression at623 / full exact807 CI | 353 default passes +6 PG-only skips;359/359 PostgreSQL;801/801 I-WAY;44 migrations/42 named DB checks; type/lint/SDK/build pass; focused and full overlapping suites are not summed |
| Migration/database checks, SDK, lint, typecheck, build | 353 default passes +6 PG-only skips;359/359 PostgreSQL;801/801 I-WAY;44 migrations/42 named DB checks; type/lint/SDK/build pass and exact source receipts |
| Coordinated source CI / packaging CI | [source CI SUCCESS](https://github.com/olu3242/Cybergent/actions/runs/49586895087); descendant packaging CI is reported separately at delivery; a source success is not an observed packaging success |
| Unattended HTTP scheduler, timings, faults, source-paired mutation and browser captures | [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); deliberate synthetic identities, clock/barrier/transport injections must be retained |
| Existing original-case dispositions | Preserve 33 LOCAL_PASS / 0 UNMET / 1 PARTIAL / 3 NOT RUN unless new actual original-contract evidence changes an authorized disposition |
| T32 | PARTIAL / UNACCEPTED / RC1 release blocker; no internal code review, scheduler test, signed ACK or new screenshot formally accepts it |
| T28 | NOT RUN; actual distinct people, real independent Auth/MFA and signed acceptance remain required |
| T24/T30 | Approved RC1 scope deferrals; NOT RUN, never N/A or accepted; original requirements preserved |
| Hosted / PRs / live / production | Hosted BLOCKED; PR2/PR28 draft and unmerged; no merge authority; live enforcement and production NO-GO |

### Separate coverage dimensions and three-OS capability matrices

Implementation means a named existing code/control path is present. Configuration is a current tenant/environment setting. Enabled means its explicit configuration and validity permit the trigger; a global active definition or active specialist identity alone does not establish it. Trigger verified requires a persisted actual trigger/run observation. Local E2E requires a source-bound trace of dependencies, business effects and recovery. Hosted operation and human acceptance require their own actual external evidence. No combined percentage or production-readiness average is calculated.

| Dimension | Current assessment / authority for final evidence |
|---|---|
| Feature implementation | 31 mapped capabilities below; existing code paths and meaningful gaps identified, no blanket full-scope completion claim |
| Workflow OS implementation | Existing versioned definitions/instances/steps and separate business/approval/freshness history; fixed lineage/dependency metadata and atomic final-completion guards added |
| Runtime OS implementation | One existing PostgreSQL queue, bounded claims/concurrency/fairness, current invocation/worker leases, explicit acknowledgments, secret-safe errors and retained dead letters |
| Flow Orchestration OS implementation | Fixed trusted material-evidence → assessment → authorized containment/advisory routing; no general programmable DAG or new infrastructure |
| Automation configuration / activation | Per-tenant policy/source/provider state, not inferred from definition status; actual SQL-backed controlled fixture values [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); hosted inactive/blocked |
| Trigger verification | Per-workspace persisted run and actual authenticated HTTP tick receipts [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); a run observation is not independent outcome verification |
| Local source-paired E2E | [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json) and 353 default passes +6 PG-only skips;359/359 PostgreSQL;801/801 I-WAY;44 migrations/42 named DB checks; type/lint/SDK/build pass in separately indexed component regressions; one integrated flagship exercises the bounded local composition with deliberate C/D handoffs; J actual customer/onboarding acceptance NOT RUN |
| Hosted operation | BLOCKED; historical Cybergents project inaccessible; no replacement selected or other application repurposed |
| Human / independent acceptance | T28 NOT RUN; T32 UNACCEPTED; actual provider/customer willingness-to-pay and review evidence absent |

| OS package | Capability / shared implementation | Concrete verification references | Current limit |
|---|---|---|---|
| OS01 | Unified ownership/IDs/events/version/authority/error/evidence contract in [architecture](ARCHITECTURE.md); one state/queue | `security-orchestration.e2e`, `runtime-operations.e2e`, source review | Exact final source/CI verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged; architectural naming does not create a new service |
| OS02 | Durable definition/run/step lifecycle; cancellation/expiry, exact human pause, current-authority resume; separate terminal/freshness projections | `workflow.e2e`, `escalation.e2e`, `external-lifecycle.e2e`, `observation-freshness.e2e`, `three-os-service.e2e` | No new human approval from workflow progress; T04/T20 original contracts unchanged |
| OS03 | Current invocation/worker identity, bounded work/lease/budget/concurrency, fairness, retries/dead letters, stale fencing, idempotency | `runtime-worker`, `runtime-operations.e2e`, `workflow-fairness.e2e`, `postgres-concurrency` | Cooperative budget stops new dispatch and awaits started work; no hard SQL cancellation or production-capacity claim |
| OS04 | Canonical-event causation, parent/correlation/predecessor, fixed branching/fan-out and recovery; completed predecessor eligibility | `security-orchestration.e2e`, `three-os-service.e2e` | No generic designer or unrestricted compensation; consequential effects retain exact separate authority |
| OS05 | Authenticated HTTP scheduler, durable tick/stage receipts, expiry/prune/assessment/work/notification stages | `reliability`, `runtime-operations.e2e`, `three-os-service.e2e` | Prepared one-minute cron is not hosted activation; direct worker tests alone do not prove scheduler operation |
| OS06 | A–J circular service flows below, composed over existing handlers and exact I-WAY integration | Per-flow matrix plus `three-os-service.e2e` | Human, issuer/model/mail/customer/operator boundaries retained; no fabricated unattended authorization |
| OS07 | Six persistent tenant specialists, fixed tools, evidence, quotas, current scope, attribution and fallback; bounded opt-in event routing | `workforce`, `workforce.e2e`, `security-orchestration.e2e`, `three-os-service.e2e` | Default deterministic fallback; no live model wiring/paid activation or AI-controlled security authority |
| OS08 | Staff-only own-workspace operational RPC; tick freshness, queue lag/leases/retries/dead letters, holds/notifications/duration | `runtime-operations.e2e`, `runtime-worker`, `performance.e2e`, `three-os-service.e2e`; backup script | Exact measured local timings [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); HTTP availability does not establish readiness |
| OS09 | Existing Automations workspace; registration/configuration/enablement/observations, typed subject links, lineage, failure and unknown states | `automation-operations`; SQL-backed actual component Chrome captures [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json) | No new public monitoring HTTP route, critical-control toggle or automatic scenario acceptance; native monochrome status text and existing tokens |
| OS10 | Repeated authenticated local HTTP harness with actual persisted transitions/I-WAY mutation/fence/receipt/audit/fault recovery | `three-os-service.e2e` plus source-paired regression and capture | Final results/source/CI verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged; fixtures/clock/transport faults are explicit, not provider/human/hosted proof |

### Workflow, Runtime and Flow Orchestration capability details

These are bounded capabilities of the existing implementation, not new generic engine promises. Source presence is distinct from final exact-source test execution; actual final new results are recorded in the indexed source-paired receipts.

| Layer | Capability | Current implementation / limit | Exact verification references |
|---|---|---|---|
| Workflow | Definition version and durable instance identity | Existing key/version definitions; tenant/definition/subject deduplication; original state model preserved | `tests/workflow.e2e.test.ts`; `tests/escalation.e2e.test.ts` |
| Workflow | Event, due-time and authorized manual starts | Existing canonical source/approval/incident triggers, scheduled assessment/freshness due times and role-bound manual specialist/emergency requests | `tests/security-orchestration.e2e.test.ts`; `tests/security-operations.e2e.test.ts`; `tests/workforce.e2e.test.ts` |
| Workflow | Business transitions, cancellation and expiry | SQL domain transitions own business state; resolved requests cancel obsolete scheduled work; original deadlines never extended by reminders | `tests/escalation.e2e.test.ts`; `tests/rc1-original-sql-cases.e2e.test.ts` |
| Workflow | Approval pause and fresh resume | Exact proposal, distinct eligible roles/people, consent applicability and original scope/budgets; new current admission required after review | `tests/layered-authorization.e2e.test.ts`; `tests/approval-freshness.test.ts`; `tests/iway-enforcement.e2e.test.ts` |
| Workflow | Terminal external lifecycle/history | Immutable authenticated observations and occurred/known projection; late observations cannot reopen terminal runs | `tests/external-lifecycle.e2e.test.ts`; `tests/temporal-activity.e2e.test.ts` |
| Workflow | Independent observation freshness | Source activation/expiry changes observation dimension; business waiting and review remain separate | `tests/observation-freshness.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Workflow | Checkpoints/history/configuration | Existing durable run/step evidence and scoped tenant policy/source settings; no client-programmable transition graph | `tests/workflow.e2e.test.ts`; `tests/security-orchestration.e2e.test.ts`; `tests/automation-operations.test.ts` |
| Runtime | Authenticated invocation and worker identity | Server-generated IDs and durable current invocation receipt precede dispatch; IDs are attribution, not action authority | `tests/runtime-operations.e2e.test.ts`; `tests/runtime-worker.test.ts` |
| Runtime | Durable claims/lease expiry/stale fencing | Existing queue and current step/invocation leases; expired worker cannot publish stale completion | `tests/runtime-worker.test.ts`; `tests/runtime-operations.e2e.test.ts`; `tests/workflow.e2e.test.ts` |
| Runtime | Atomic completion | Explicit completed/rescheduled/fenced acknowledgment; failed final lease check rolls back database effects in the same transaction | `tests/security-orchestration.e2e.test.ts`; `tests/observation-freshness.e2e.test.ts`; `tests/runtime-worker.test.ts` |
| Runtime | Concurrency, tenant fairness and limits | Existing bounded claim selection, route batch20/concurrency5, per-tenant fairness and specialist quotas; no production throughput extrapolation | `tests/workflow-fairness.e2e.test.ts`; `tests/postgres-concurrency.test.ts`; `tests/runtime-worker.test.ts` |
| Runtime | Budgets, timeouts and safe completion | Cooperative45s workflow dispatch budget within60s route limit; stop new dispatch and await started work; no hard SQL cancellation claimed | `tests/runtime-worker.test.ts`; `tests/reliability.test.ts` |
| Runtime | Retry/dead letter/recovery | Existing bounded attempts/backoff, current lease recovery and failed steps retained in the original queue | `tests/workflow.e2e.test.ts`; `tests/runtime-worker.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Runtime | Idempotency and ambiguous effects | Exact one-use admission and downstream atomic receipt; lost response uses read-only receipt reconciliation before redispatch | `tests/iway-enforcement.e2e.test.ts`; `tests/rc1-coordinated-fencing-sql.e2e.test.ts`; `tests/postgres-concurrency.test.ts` |
| Runtime | Health, queue lag and secret-safe errors | Staff-only workspace aggregates plus shared tick status/timestamps; provider errors/tokens/other tenants' workloads are not exposed | `tests/runtime-operations.e2e.test.ts`; `tests/runtime-worker.test.ts`; `tests/automation-operations.test.ts` |
| Runtime | Restoration and stale authority | Existing trusted external recovery floor/restore quarantine and evidence checks; old database state cannot clear current containment | `tests/rc1-coordinated-fencing-sql.e2e.test.ts`; `tests/reference-fencing.test.ts`; `scripts/verify-backup-recovery.mjs` |
| Orchestration | Trusted routing and workflow selection | Whitelisted canonical security source events and domain transitions choose fixed existing workflows; caller-supplied JSON cannot select arbitrary authority | `tests/security-orchestration.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Orchestration | Parent/correlation/cause identity | Trusted same-workspace lineage and canonical event/assessment/incident source IDs; legacy runs retain honest missing cause metadata | `tests/security-orchestration.e2e.test.ts`; `tests/automation-operations.test.ts` |
| Orchestration | Actual predecessor dependency | Fixed containment/advisory children depend on the actual completed deterministic assessment; dependencies never confer authority | `tests/security-orchestration.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Orchestration | Conditional branches | Current policy expiry/authorizer, active specialist/tool scope, source materiality and quota branches persist explicit outcomes | `tests/security-orchestration.e2e.test.ts`; `tests/workforce.e2e.test.ts` |
| Orchestration | Bounded fan-out/result collection | At most six fixed advisory children within shared quotas; individual structured results persisted and traceable. No general fan-in, arbitrary DAG or AI-authored aggregate authorization | `tests/security-orchestration.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Orchestration | Sequential/parallel and handoff | Same queue executes eligible independent jobs in bounded parallel workers; human review/actual provider callbacks remain explicit C/D handoffs | `tests/runtime-worker.test.ts`; `tests/layered-authorization.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Orchestration | Cross-application ordering | Contract3 current online admission and synchronous downstream mutation/receipt transaction; durable authenticated hold/ACK establishes stop ordering | `tests/rc1-coordinated-fencing-sql.e2e.test.ts`; `tests/iway-enforcement.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Orchestration | Timeout/failure propagation and recovery | Failed parent is ineligible as a completed predecessor; interrupted work retries under current authority; uncertainty is retained, not hidden by success | `tests/security-orchestration.e2e.test.ts`; `tests/runtime-operations.e2e.test.ts`; `tests/three-os-service.e2e.test.ts` |
| Orchestration | Compensation and irreversible effects | No unrestricted automatic compensation; current explicit authority required. Already committed operations reconcile without duplicated execution or claims of reversal | `tests/rc1-coordinated-fencing-sql.e2e.test.ts`; `tests/iway-enforcement.e2e.test.ts` |

### Unified circular operational flow and authority boundaries

```mermaid
flowchart LR
  Setup["C/D: authorize isolated setup + scoped sources"] --> Ingest["A: authenticated telemetry + inventory"]
  Ingest --> Identify["A/C: identity evidence + authorized Passport"]
  Identify --> Assess["A: durable deterministic assessment"]
  Assess --> Decide["A: current policy decision"]
  Decide --> Human["C: independent exact approval/MFA when required"]
  Human --> Gate["A: fresh final online admission"]
  Gate --> Effect["A: one downstream mutation + immutable receipt"]
  Decide --> Incident["A: finding / incident"]
  Incident --> Contain["B: explicit expiring containment authority"]
  Contain --> ACK["D/A: authenticated durable downstream fence ACK"]
  ACK --> Deny["A: affected deny / unrelated authorized availability"]
  Assess --> Advice["A: configured read-only specialists; no authority"]
  Effect --> Evidence["A: attributable evidence + notification outbox"]
  Deny --> Evidence
  Advice --> Evidence
  Evidence --> Audit["C/A: signed audit + controlled sharing"]
  Audit --> Reassess["A: new attributable evidence / reassess"]
  Reassess --> Assess
  Tick["A: authenticated existing scheduler"] --> Queue["Existing PostgreSQL queue / leases / recovery"]
  Queue --> Assess
  Queue --> Contain
  Queue --> Advice
```

A is deterministic automation within approved policy. B is reversible containment under explicit current expiring authority. C is independent human authorization and applicable fresh MFA. D is an actual external provider/operator step. The feedback arrow accepts new attributable evidence; advisory output cannot recursively grant scope, approve actions or clear containment. Previously committed irreversible operations remain completed and reconcile without duplicate execution.

### Integrated A–J trigger, effect and recovery matrix

All test references below are existing exact files. They define meaningful coverage; actual final execution results are in the indexed source-bound receipts. Component tests and the flagship overlap; do not sum them as unique scenarios. The flagship uses actual scheduled authenticated HTTP dispatch, with explicit setup/human/export/fault-injection boundaries; it does not manually drain each workflow.

| Flow | Actual trigger → persisted state/dependencies → business effect | Existing tests | Authority / unresolved acceptance |
|---|---|---|---|
| A | Authenticated discovery → inventory/findings and assessment revision/job → canonical Passport read/export + persisted assessment | [passport-discovery](../tests/passport-discovery.test.ts); [security-operations](../tests/security-operations.e2e.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | A ingest/assess; C configured signer/export; D actual installed telemetry breadth |
| B | Material evidence/scheduled expiry → current assessment → policy restriction + evidence | [security-operations](../tests/security-operations.e2e.test.ts); [supply-chain](../tests/supply-chain.e2e.test.ts); [runtime receipts](../tests/runtime-operations.e2e.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | Immediate current-authority gate does not wait for a poll; live threat feed remains D |
| C | Protected proposal → durable exact hold → distinct fixture approvals → fresh resume/final admission → actual I-WAY mutation/receipt | [layered authorization](../tests/layered-authorization.e2e.test.ts); [approval freshness](../tests/approval-freshness.test.ts); [I-WAY](../tests/iway-enforcement.e2e.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | Actual humans/Auth/MFA T28 NOT RUN; fixture identities are deliberate C injections, never human acceptance |
| D | Finding/incident → current authorized response → completed assessment dependency → local stop/epoch → authenticated downstream ACK → affected deny/unaffected authorized one-time mutation + notice | [coordinated fencing](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [protocol](../tests/fencing-protocol.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | B/C/D boundaries; T32 UNACCEPTED; provider revocation and inbox delivery independently unverified |
| E | Authorized credential/delegation/consent revocation → invalidated authority/revision → subsequent deny | [governed assignments](../tests/governed-assignments.e2e.test.ts); [scoped consent](../tests/scoped-consent.e2e.test.ts); [remaining authority cases](../tests/rc1-remaining-authority-cases.e2e.test.ts) | C authorized revocation; no automatic generic credential-hygiene sweep claimed |
| F | Lost claim/worker interruption → expired lease → later authenticated tick → idempotent one-time completion | [runtime worker](../tests/runtime-worker.test.ts); [workflow fairness](../tests/workflow-fairness.e2e.test.ts); [concurrency](../tests/postgres-concurrency.test.ts); [flagship](../tests/three-os-service.e2e.test.ts); `scripts/verify-backup-recovery.mjs` | Controlled interruption/lease expiry explicit; ambiguous downstream operations use receipt reconciliation; restored authority never resurrected |
| G | Existing waiting run → source expiry timer → separate stale observation/restriction → appropriate fresh-source recovery | [observation freshness](../tests/observation-freshness.e2e.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | Business waiting/approval state unchanged; private observation-clock and due-delivery fault controls explicitly recorded |
| H | Operational evidence → deterministic assessment/accountability → authorized signed audit → public-key verify/tamper reject → controlled share | [audit package](../tests/audit-package.test.ts); [audit route](../tests/audit-route.test.ts); [audit storage](../tests/audit-storage-regression.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | A evidence; C signing/distribution; actual external recipient/professional audit acceptance remains D/C |
| I | Material high/critical event → completed assessment → trusted fixed six-way advisory dispatch → structured attributed fallback → deterministic/human authorized response boundary | [security orchestration](../tests/security-orchestration.e2e.test.ts); [workforce](../tests/workforce.e2e.test.ts); [AI seam](../tests/workforce.test.ts); [flagship](../tests/three-os-service.e2e.test.ts) | Explicit expiring C opt-in; recommendations have no execution authority; live AI D NOT RUN |
| J | Authorized SMB setup/policy/connector → authenticated discovery/baseline → installed protected-route conformance → explicitly approved monitoring activation | [installation/billing](../tests/installation-billing.test.ts); [commercial lifecycle](../tests/commercial.e2e.test.ts); [I-WAY enforcement](../tests/iway-enforcement.e2e.test.ts); setup portion of [flagship](../tests/three-os-service.e2e.test.ts) | C/D onboarding and actual customer effort/monitoring approval remain unverified; local setup is not customer acceptance or commercial readiness |

### Automation catalogue — 21 existing surfaces, 18 mandatory fields each

Each expandable row records all 18 mandate fields. `Defined → Implemented → Configured → Enabled → Trigger verified → E2E verified` are separate gates. Definitions and handlers are inspected source state; current tenant configuration/activation and actual final trigger/E2E evidence are [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json). The planned hygiene row stays planned. Degraded, disabled, expired, blocked, unconfigured and unavailable states are represented explicitly; absence of an advisory policy is **unconfigured**, not an observed disabled policy. A failed human-hold read is **unavailable**, not an empty approval dependency.

<details>
<summary><strong>approval_escalation</strong> — A — remind, escalate awareness and settle exact review holds</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | approval_escalation |
| Purpose | A — remind, escalate awareness and settle exact review holds |
| Trigger | Request enters on_hold under a published review rule carrying escalation settings |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | approval_escalation v1; remind/escalate/settle |
| Handler | lib/workflows/approval-escalation.ts; wf_approval_remind/escalate/settle |
| Preconditions | Current held request, original policy/expiry and eligible unfilled reviewer slots |
| Permissions | Service-only worker; current independent reviewer roles remain mandatory |
| Configuration | Tenant published policy escalation settings; missing settings are blocked/unconfigured for this trigger |
| Dependencies | Current hold, notification outbox, database and runtime |
| Approval | No automatic vote. C: distinct exact-proposal approval and applicable fresh MFA |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Notify eligible people; expire at original deadline without widening authority |
| Evidence | [escalation.e2e.test.ts](../tests/escalation.e2e.test.ts); [reliability.test.ts](../tests/reliability.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Latest start observation 2026-12-15T10:16:17.379242-06:00; latest finish observation 2026-12-15T10:16:17.745158-06:00 (independent aggregates; may be different runs); next queued due none observed. Run completion does not independently verify its business outcome. |
| Blocker | Real reviewer/MFA T28 and hosted/provider validation pending |

</details>

<details>
<summary><strong>security_assessment</strong> — A — deterministic versioned posture assessment</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | security_assessment |
| Purpose | A — deterministic versioned posture assessment |
| Trigger | Material canonical evidence/security revision or scheduled assessment expiry |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | security_assessment v1; assess |
| Handler | lib/workflows/security-operations.ts; wf_security_assess |
| Preconditions | Current tenant agent/job revision and current source evidence; no AI authority |
| Permissions | Service worker with lease; private canonical domain triggers |
| Configuration | Active applicable source/configuration; missing evidence remains unknown/restricted |
| Dependencies | Inventory, credentials/delegations, findings, providers/dependencies and observation freshness |
| Approval | Assessment is A; downstream B/C responses retain their own authority |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Persist separate identity, authority, posture, confidence and evidence; restrict current admission |
| Evidence | [security-operations.e2e.test.ts](../tests/security-operations.e2e.test.ts); [security-orchestration.e2e.test.ts](../tests/security-orchestration.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Latest start observation 2026-12-15T10:16:18.106614-06:00; latest finish observation 2026-12-15T10:16:18.232223-06:00 (independent aggregates; may be different runs); next queued due none observed. Run completion does not independently verify its business outcome. |
| Blocker | No live threat-feed efficacy or hosted scheduler claim |

</details>

<details>
<summary><strong>incident_containment</strong> — B — authorized reversible containment with acknowledged downstream fencing</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | incident_containment |
| Purpose | B — authorized reversible containment with acknowledged downstream fencing |
| Trigger | Incident under current explicit expiring response policy or separately authorized suspension |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | incident_containment v1; contain |
| Handler | lib/workflows/security-operations.ts; prepare_incident_fence; authenticated dispatchFence; record_incident_fence_ack |
| Preconditions | Current containment authority, actual completed assessment dependency and exact connector/agent/epoch request |
| Permissions | Fresh-MFA owner/security_admin config; service leased execution; authenticated downstream connector |
| Configuration | Default-off unless automatic_quarantine policy is current; local suspension and downstream ACK tracked independently |
| Dependencies | Current epoch/hold, final downstream admission and signed durable matching ACK |
| Approval | C authorizes bounded policy; B executes within that policy; D actual installed connector/provider boundary |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Block new claims and old unconsumed claims at downstream admission; pending until authenticated ACK; committed effects reconcile |
| Evidence | [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [fencing-protocol.test.ts](../tests/fencing-protocol.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Latest start observation 2026-12-15T10:16:17.985487-06:00; latest finish observation 2026-12-15T10:16:18.128972-06:00 (independent aggregates; may be different runs); next queued due none observed. Run completion does not independently verify its business outcome. |
| Blocker | T32 UNACCEPTED / RC1 release blocker; provider revocation and hosted proof remain separate |

</details>

<details>
<summary><strong>emergency_review</strong> — A/C — durable independent post-incident review of scoped emergency authority</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | emergency_review |
| Purpose | A/C — durable independent post-incident review of scoped emergency authority |
| Trigger | Authorized emergency review request |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | emergency_review v1; postreview |
| Handler | lib/workflows/security-operations.ts; wf_emergency_postreview |
| Preconditions | Recorded necessity, normal-procedure exhaustion, bounded exact scope and independent reviewers |
| Permissions | Owner/security_admin fresh-MFA request; independent eligible review roles |
| Configuration | Explicit per-request authorization and original deadline; no general emergency bypass |
| Dependencies | Current request/assignment, reviewer records, evidence and immutable audit |
| Approval | C required for emergency grant and independent review; runtime never approves itself |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Record post-incident accountability and outstanding review without expanding normal permissions |
| Evidence | [layered-authorization.e2e.test.ts](../tests/layered-authorization.e2e.test.ts) |
| Last execution | No run observed in this unattended fixture; named component regressions are separate. No hosted execution inferred. |
| Blocker | Actual human emergency process/MFA acceptance remains NOT RUN |

</details>

<details>
<summary><strong>specialist_analysis</strong> — A — bounded evidence-linked advisory analysis; C opt-in; D live provider</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | specialist_analysis |
| Purpose | A — bounded evidence-linked advisory analysis; C opt-in; D live provider |
| Trigger | Authorized manual request, or fixed high/critical material assessment routing under current advisory policy |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | specialist_analysis v1; analyze |
| Handler | lib/workforce/workflow.ts; specialist_execution_context; complete_specialist_analysis; Analyzer seam |
| Preconditions | Active specialist identity/revision, allowed evidence.read, scoped evidence, current authorizer/policy and quota |
| Permissions | Manual reviewer roles or private trusted automatic dispatch; no execution credentials |
| Configuration | Automatic policy is absent/unconfigured, disabled, expired or enabled explicitly; active identities alone mean manual readiness |
| Dependencies | Actual completed assessment parent, trusted dispatch receipt, policy revision; deterministic fallback by default |
| Approval | C fresh-MFA owner/security_admin enables expiring policy; every consequential outcome remains independent B/C |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Persist structured recommendations only; automatic requested_by=NULL and explicit origin; no protected tools |
| Evidence | [security-orchestration.e2e.test.ts](../tests/security-orchestration.e2e.test.ts); [workforce.e2e.test.ts](../tests/workforce.e2e.test.ts); [workforce.test.ts](../tests/workforce.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Latest start observation 2026-12-15T10:16:18.028907-06:00; latest finish observation 2026-12-15T10:16:18.160731-06:00 (independent aggregates; may be different runs); next queued due none observed. Run completion does not independently verify its business outcome. |
| Blocker | Live model/provider/budget unconfigured; no paid activation or real-AI efficacy claim |

</details>

<details>
<summary><strong>external_lifecycle_projection</strong> — A — recoverable source-reported external runtime projection</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | external_lifecycle_projection |
| Purpose | A — recoverable source-reported external runtime projection |
| Trigger | Authenticated immutable lifecycle event accepted |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | external_lifecycle_projection v1; project |
| Handler | lib/workflows/external-lifecycle.ts; wf_project_external_lifecycle |
| Preconditions | Source-bound identity, stable external run/event identity and idempotency |
| Permissions | Scoped authenticated connector ingestion and service leased projector; tenant staff read |
| Configuration | Permitted installed source and scoped key; historical reports never become authority |
| Dependencies | Immutable events and occurred/known projections |
| Approval | No execution authorization from projection; C/D source integration governed separately |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Preserve terminal-state ordering and both historical clocks; late events cannot reopen terminal runs |
| Evidence | [external-lifecycle.e2e.test.ts](../tests/external-lifecycle.e2e.test.ts); [temporal-activity.e2e.test.ts](../tests/temporal-activity.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Latest start observation 2026-12-15T10:16:18.284977-06:00; latest finish observation 2026-12-15T10:16:18.821827-06:00 (independent aggregates; may be different runs); next queued due none observed. Run completion does not independently verify its business outcome. |
| Blocker | Hosted external runtime source/latency validation remains blocked |

</details>

<details>
<summary><strong>observation_freshness</strong> — A — source-bound independent observation activation/expiry</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | observation_freshness |
| Purpose | A — source-bound independent observation activation/expiry |
| Trigger | Authenticated telemetry or freshness configuration; future-source activation and expiry due times |
| Schedule | Persisted step due_at; dispatched by the existing authenticated reliability tick, prepared every minute. Hosted schedule is not activated/proven. |
| Definition | observation_freshness v1; evaluate |
| Handler | lib/workflows/observation-freshness.ts; wf_observation_freshness; app.observation_current |
| Preconditions | Bound authenticated source and valid trusted timestamps; future observations grant no present authority |
| Permissions | Scoped source configuration/ingestion; service lease; staff read |
| Configuration | Per-connection source freshness settings; per-source recovery cannot recover another agent |
| Dependencies | Immutable observations, actual source deadline and durable timer |
| Approval | No change to business waiting or approval status; current admission independently restricts stale authority |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Atomic final-lease failure rolls back SQL effects; retained failed steps are dead letters in the same queue; transport/errors are sanitized. Consequential authority still fails closed. |
| Business effect | Append fresh/stale transitions separately from waiting business state; recover only on appropriate fresh source |
| Evidence | [observation-freshness.e2e.test.ts](../tests/observation-freshness.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Latest start observation 2026-12-15T10:16:17.59892-06:00; latest finish observation 2026-12-15T10:16:17.260694-06:00 (independent aggregates; may be different runs); next queued due 2026-12-15T11:17:15.457-06:00. Run completion does not independently verify its business outcome. |
| Blocker | Controlled observation clock/timer fault injection is explicit; no real long-duration wait or hosted uptime claim |

</details>

<details>
<summary><strong>credential_hygiene</strong> — C/D — planned credential/key sweep; no registered executable automation</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | credential_hygiene |
| Purpose | C/D — planned credential/key sweep; no registered executable automation |
| Trigger | Designed scheduled sweep only |
| Schedule | Not implemented/configured/enabled |
| Definition | credential_hygiene v1 planned; scan/notify/revoke are design metadata |
| Handler | NONE registered in WORKFLOWS |
| Preconditions | Future scoped requirement/approval and safe provider contract would be required |
| Permissions | No new permission granted |
| Configuration | Planned, not configured or active; existing explicit credential revocation remains implemented separately |
| Dependencies | Provider/owner rotation authority and source records not established for this planned sweep |
| Approval | C/D boundary; code presence must not imply authorized automatic revocation |
| Timeout | Not implemented |
| Retry | Not implemented |
| Failure handling | Must remain visibly planned/blocked; no phantom executions |
| Business effect | NONE from this planned definition |
| Evidence | Definition/catalogue inspection; no trigger or E2E verification claim |
| Last execution | NOT RUN; planned, no registered executable handler. |
| Blocker | Planned handler is outside this bounded remediation; explicit revocation remains available |

</details>

<details>
<summary><strong>reliability_http</strong> — A — authenticated invocation of the existing runtime</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | reliability_http |
| Purpose | A — authenticated invocation of the existing runtime |
| Trigger | Bearer-authenticated POST /api/internal/reliability |
| Schedule | Prepared pg_cron every minute; isolated local repeated HTTP harness; hosted activation BLOCKED |
| Definition | Existing scheduler tick receipt; no second workflow engine |
| Handler | app/api/internal/reliability/route.ts |
| Preconditions | CG_RELIABILITY_SECRET, service database and durable begin_reliability_tick receipt |
| Permissions | Scheduler bearer; service-only tick/worker functions; no public monitoring endpoint |
| Configuration | Explicit environment/Vault URL+secret; never client-supplied worker/handler identities |
| Dependencies | Expiry, prune, assessments, workflow claims and optional notification provider |
| Approval | A invocation after D operator configuration; does not authorize protected actions |
| Timeout | maxDuration60s; cooperative workflow budget45s; prepared pg_net timeout55s |
| Retry | Next authenticated tick; stage-specific durable queue recovery; no automatic HTTP success on missing receipt |
| Failure handling | Missing/invalid bearer rejected; missing journal/config503; durable unavailable/degraded stages return503; sanitized codes only |
| Business effect | Invoke existing bounded maintenance/work queues and append operational receipts |
| Evidence | [reliability.test.ts](../tests/reliability.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts); [runtime-worker.test.ts](../tests/runtime-worker.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | 23 authenticated tick receipts; 24 HTTP requests total (22 HTTP200, 1 HTTP401, 1 HTTP503); 1 request(s) without an authenticated tick. Hosted cron remains blocked. |
| Blocker | A successful invocation never proves enabled hosted cron or provider delivery |

</details>

<details>
<summary><strong>approval_expiry</strong> — A — settle overdue exact holds without depending on app availability</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | approval_expiry |
| Purpose | A — settle overdue exact holds without depending on app availability |
| Trigger | Reliability stage or prepared independent database cron; late vote guard also enforces expiry |
| Schedule | Prepared every minute; bounded 200 holds per sweep |
| Definition | Existing action_request expiry transition |
| Handler | expire_requests; immediate vote/resume/final-admission deadline guards |
| Preconditions | Actual overdue on_hold request |
| Permissions | Existing trusted maintenance RPC; role checks for votes remain separate |
| Configuration | No permission to extend original expiry; hosting/schedule remains unactivated |
| Dependencies | Authoritative request deadline and immutable event/evidence/outbox |
| Approval | Never creates approval or overrides human rejection |
| Timeout | Database transaction and existing deployment limits; no new hard cancellation |
| Retry | Repeated sweep idempotent; vote-time expiry remains immediate |
| Failure handling | Delayed settlement shown as expired hold awaiting settlement; execution remains denied |
| Business effect | Persist expiration once; cancel obsolete escalation work |
| Evidence | [escalation.e2e.test.ts](../tests/escalation.e2e.test.ts); [reliability.test.ts](../tests/reliability.test.ts); [automation-operations.test.ts](../tests/automation-operations.test.ts) |
| Last execution | Invoked by authenticated ticks; no overdue hold transition forced in this flagship. Actual expiry/late-vote cases passed in full isolated regressions at623. |
| Blocker | Hosted scheduler and actual human acceptance blocked |

</details>

<details>
<summary><strong>rate_bucket_pruning</strong> — A — prune idle shared rate-limit buckets</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | rate_bucket_pruning |
| Purpose | A — prune idle shared rate-limit buckets |
| Trigger | Reliability pruning stage or prepared database cron |
| Schedule | Prepared every minute; delete only safely idle buckets |
| Definition | Existing rate-bucket maintenance |
| Handler | prune_rate_buckets |
| Preconditions | Existing authoritative token bucket storage and prune criteria |
| Permissions | Trusted maintenance RPC; no authorization mutation |
| Configuration | Existing per-operation limits remain intact |
| Dependencies | Shared PostgreSQL rate bucket storage |
| Approval | A deterministic maintenance; no human grant |
| Timeout | Existing database/deployment limits |
| Retry | Next sweep; idempotent deletion of idle entries |
| Failure handling | Degraded stage/503 rather than claimed healthy; enforcement remains fail closed on limiter failure |
| Business effect | Bound retained maintenance state; no increase to action authority |
| Evidence | [reliability.test.ts](../tests/reliability.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts) |
| Last execution | Invoked by authenticated ticks; no live or hosted bucket activity claimed. |
| Blocker | No production capacity extrapolation from fixture size |

</details>

<details>
<summary><strong>assessment_scheduling</strong> — A — create due canonical reassessment jobs</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | assessment_scheduling |
| Purpose | A — create due canonical reassessment jobs |
| Trigger | Authenticated reliability assessment stage |
| Schedule | At each tick; p_limit 50 |
| Definition | Existing security_assessment jobs and definition |
| Handler | schedule_security_assessments; existing queue_security_assessment triggers |
| Preconditions | Current expired/materially invalidated posture revision and source state |
| Permissions | Service maintenance; no AI-created authorization |
| Configuration | Current evidence/configuration; stale source remains unknown/restricted |
| Dependencies | Agent revision, assessment validity and existing queue |
| Approval | A assessment only; response authority remains B/C |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Durable unavailable assessment stage/503; current policy restrictions still enforced |
| Business effect | Queue bounded reassessment without manual per-job dispatch |
| Evidence | [security-operations.e2e.test.ts](../tests/security-operations.e2e.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Executed at the named deliberate setup/human/export or automatic boundary in [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); actual provider/human/hosted acceptance remains separate. |
| Blocker | No live intelligence efficacy or hosted activation evidence |

</details>

<details>
<summary><strong>notification_outbox</strong> — A — eligible recipient dispatch; D actual external delivery</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | notification_outbox |
| Purpose | A — eligible recipient dispatch; D actual external delivery |
| Trigger | Durable notification/event queued; reliability delivery stage |
| Schedule | Each configured tick; at most10 claimed by route |
| Definition | Existing notifications/app.notification_deliveries; no new queue |
| Handler | claim_notifications; notification_recipient; lib/server/notification-delivery.ts; finish_notification |
| Preconditions | Current eligible confirmed staff recipient, generic safe sign-in link, stable provider idempotency key |
| Permissions | Service leased delivery; recipient scope rechecked before dispatch |
| Configuration | Disabled when sender/API settings absent; partial settings unavailable; actual provider separately authorized |
| Dependencies | Provider, HTTPS workspace URL, outbox lease and current recipient |
| Approval | A scoped notice; D provider/account and actual receipt; no vote or consent from delivery |
| Timeout | 8-second provider request;2-minute delivery lease; delivery window12h |
| Retry | At most5 attempts; stable idempotency; persisted retry/rejection/unsaved distinctions |
| Failure handling | Rejected/retried/unrecorded sends degrade tick/503; acceptance ID is not inbox delivery |
| Business effect | Persist accepted/retry/failed notice result without duplicating provider operation |
| Evidence | [reliability.test.ts](../tests/reliability.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | 12 actual loopback HTTP provider-fixture acceptances observed; no Resend or inbox delivery. |
| Blocker | Live provider/recipient validation remains NOT RUN |

</details>

<details>
<summary><strong>lease_recovery</strong> — A — bounded existing-queue interruption and stale-worker recovery</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | lease_recovery |
| Purpose | A — bounded existing-queue interruption and stale-worker recovery |
| Trigger | Claim pass observes expired leases or interrupted invocation |
| Schedule | Next authenticated tick/claim; no separate recovery engine |
| Definition | Existing workflow runs/steps and invocation/worker ledgers |
| Handler | claim_workflow_steps; runWorkflowSteps; atomic final-lease completion |
| Preconditions | Expired old lease and current run/dependency eligibility |
| Permissions | Service current-lease fencing only; no grant from worker ID |
| Configuration | Batch20, concurrency5, bounded attempts/fairness; actual per-tenant metrics only |
| Dependencies | Current invocation lease, database and same-workspace completed predecessor |
| Approval | A retry; ambiguous business effects require reconciliation before any redispatch |
| Timeout | 2-minute database lease; bounded runtime dispatch with a cooperative 45-second invocation budget. Started work is awaited; no hard SQL cancellation is claimed. |
| Retry | Existing queue: default max_attempts=5 (bounded 1–10), 30s exponential backoff capped at15min; lease-expiry recovery and stale completion fencing. |
| Failure handling | Roll back stale SQL effects; retain dead letters; await started work on cooperative shutdown; lost receipts reconcile |
| Business effect | Recover incomplete work without duplicate protected mutation or stale publication |
| Evidence | [runtime-worker.test.ts](../tests/runtime-worker.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts); [workflow-fairness.e2e.test.ts](../tests/workflow-fairness.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Actual lost-claim response and injected expiry recovered through repeated authenticated HTTP; durable terminal projection counted once. |
| Blocker | Controlled lost-claim/lease-time injection is explicit; no production RTO/RPO certification |

</details>

<details>
<summary><strong>gateway_resume_admission_outcome</strong> — A/C — resume an exact approved proposal and reconcile actual downstream receipt</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | gateway_resume_admission_outcome |
| Purpose | A/C — resume an exact approved proposal and reconcile actual downstream receipt |
| Trigger | Durable gateway job/callback after exact scoped decision; current independent human approval when required |
| Schedule | Caller persists job and schedules returned retryAfter; no Cybergents hidden general job runner |
| Definition | Existing action_request/assignment_run/attempt/admission/receipt state |
| Handler | lib/gateway/resume-client.ts; resume/admit/outcome routes; pinned I-WAY atomic enforcement adapter |
| Preconditions | Current original key/assignment/proposal, scope/consent/budget/approval/MFA and monotonic epoch; final downstream admission |
| Permissions | Scoped decisions/outcomes keys and authenticated connector; exact operation/resource binding |
| Configuration | Installed protected routes and durable downstream idempotency/lookup; monitor-only does not count |
| Dependencies | Cybergents current admission and downstream synchronous mutation/receipt transaction |
| Approval | C independent exact-proposal review where policy requires; callbacks never approve |
| Timeout | Claims at most30s and bounded by all original expiries; gateway HTTP requests8s |
| Retry | Read-only receipt lookup on ambiguous result; no blind redispatch; same attempt deduplicated |
| Failure handling | Mandatory authority/fencing unavailable denies mutation; committed operations remain committed and reconcile |
| Business effect | Exactly-bound authorized local business mutation once, or deny with no mutation |
| Evidence | [iway-enforcement.e2e.test.ts](../tests/iway-enforcement.e2e.test.ts); [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Executed at the named deliberate setup/human/export or automatic boundary in [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); actual provider/human/hosted acceptance remains separate. |
| Blocker | Hosted I-WAY conformance and T32 formal independent acceptance remain blocked |

</details>

<details>
<summary><strong>fence_request_ack_callback</strong> — B/D — authenticated downstream hold/epoch acknowledgment</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | fence_request_ack_callback |
| Purpose | B/D — authenticated downstream hold/epoch acknowledgment |
| Trigger | Durable authorized suspension fence request; remote ACK response |
| Schedule | Immediate existing containment handler with bounded retry, not polling-only enforcement |
| Definition | Existing monotonic epochs, durable fence requests/ACK ledger and downstream held bindings |
| Handler | lib/integrations/fencing-dispatch.ts; fencing-protocol.ts; I-WAY contract3 boundary |
| Preconditions | Exact tenant/agent/connector/generation/request bindings; authenticated signed durable matching ACK |
| Permissions | Scoped fence MAC keys/connector identity, no logs of secrets |
| Configuration | Mandatory downstream fencing cannot be disabled through Automations |
| Dependencies | Actual downstream hold commit and final online admission |
| Approval | B authorized containment; D coordinated installed downstream connector proof |
| Timeout | 8-second authenticated dispatch; original lease/fence controls remain mandatory |
| Retry | Same durable request/idempotency and ACK reconciliation; network loss leaves containment pending |
| Failure handling | Unavailable/delayed/invalid ACK never successful containment; stale replay/restore authority denied |
| Business effect | Invalidate unconsumed old claims at downstream boundary; preserve/reconcile already committed operations |
| Evidence | [fencing-protocol.test.ts](../tests/fencing-protocol.test.ts); [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Executed at the named deliberate setup/human/export or automatic boundary in [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); actual provider/human/hosted acceptance remains separate. |
| Blocker | T32 UNACCEPTED release blocker; no hosted/live enforcement authority |

</details>

<details>
<summary><strong>authenticated_ingress</strong> — A/D — receive source telemetry, lifecycle and intelligence without granting identity/authority</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | authenticated_ingress |
| Purpose | A/D — receive source telemetry, lifecycle and intelligence without granting identity/authority |
| Trigger | Authenticated scoped external source/API callback |
| Schedule | Event driven; source operator owns frequency |
| Definition | Existing immutable source events and canonical reconciliation/revision triggers |
| Handler | discovery/events; lifecycle/events; supply-chain API and existing SQL ingestion |
| Preconditions | Current scoped credential, connector/agent binding, timestamp bounds, idempotency |
| Permissions | Narrow source/API key and tenant; operator installation D |
| Configuration | Explicit connected source, capability and freshness limits; no automatic trusting of unknown claims |
| Dependencies | Source availability, canonical inventory, projection/assessment handlers |
| Approval | A scoped ingest after C/D source authorization; reported data does not satisfy independent verification |
| Timeout | Existing API/body/rate limits and transactions; no new timeout claim |
| Retry | Same source event/idempotency; durable projector recovery |
| Failure handling | Reject bad source/replay/malformed events, retain failures and stale/unknown coverage limits |
| Business effect | Persist attributable inventory/findings/jobs and historical projections |
| Evidence | [passport-discovery.test.ts](../tests/passport-discovery.test.ts); [external-lifecycle.e2e.test.ts](../tests/external-lifecycle.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Executed at the named deliberate setup/human/export or automatic boundary in [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); actual provider/human/hosted acceptance remains separate. |
| Blocker | Actual provider breadth/source completeness and hosted ingress remain unverified |

</details>

<details>
<summary><strong>passport_export</strong> — C/A — authorized canonical Passport content/signing and public-key verification</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | passport_export |
| Purpose | C/A — authorized canonical Passport content/signing and public-key verification |
| Trigger | Authorized Passport export request; canonical content changes on source evidence |
| Schedule | Explicit request; no autonomous signer schedule |
| Definition | Existing passport export/history and signing-key contract; no workflow definition |
| Handler | Passport route; lib/identity/passport.ts |
| Preconditions | Tenant reviewer access, trusted issuer/signing custody and bounded validity |
| Permissions | Authorized server role; public verifier obtains verification keys only |
| Configuration | Explicit signing keys/issuer/rotation; no private key disclosure or unrelated credentials |
| Dependencies | Canonical agent/org/delegation evidence and trusted public-key distribution |
| Approval | C authorized export; A deterministic signing/verification under configured custody; independent assurance remains separate |
| Timeout | Existing request/expiry bounds; no new background timeout |
| Retry | Explicit safe export request; revocation and key rotation checked by verifier |
| Failure handling | Missing signing/storage or tampering/expiry fails closed; never substitutes OV-3 |
| Business effect | Produce verifiable evidence statement, not authorization or independent organization certification |
| Evidence | [passport-discovery.test.ts](../tests/passport-discovery.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Executed at the named deliberate setup/human/export or automatic boundary in [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); actual provider/human/hosted acceptance remains separate. |
| Blocker | External recipient/issuer process and real signing custody review remain pending |

</details>

<details>
<summary><strong>audit_export_sharing</strong> — C/A — authorized evidence package, integrity verification and controlled sharing</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | audit_export_sharing |
| Purpose | C/A — authorized evidence package, integrity verification and controlled sharing |
| Trigger | Authorized report generation/share/revoke/access request |
| Schedule | Explicit request; expiring share validity enforced on access |
| Definition | Existing audit_reports/audit_shares/storage/evidence; no new workflow engine |
| Handler | Workspace audit route; audit-share route; lib/audit/package.ts; public verifier CLI |
| Preconditions | Current owner/security_admin/auditor scope, canonical evidence, trusted signing/storage, redaction and bounded share expiry |
| Permissions | Server role checks/RLS, secret-safe source collection; public token grants only approved redacted share |
| Configuration | Trusted signing/issuer/storage, redaction and retention/share policy |
| Dependencies | Immutable source evidence/hash chain, server provenance and access auditing |
| Approval | C authorized distribution; public-key integrity verification cannot accept a security scenario |
| Timeout | Existing request, body, retention and expiry bounds |
| Retry | Explicit safe request; fail instead of distributing an unstored report |
| Failure handling | Tampering/provenance/storage failure denies export/share; conflicting records retained for reconciliation |
| Business effect | Signed attributable audit artifact and audited time-limited controlled access |
| Evidence | [audit-package.test.ts](../tests/audit-package.test.ts); [audit-route.test.ts](../tests/audit-route.test.ts); [audit-storage-regression.test.ts](../tests/audit-storage-regression.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts) |
| Last execution | Executed at the named deliberate setup/human/export or automatic boundary in [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); actual provider/human/hosted acceptance remains separate. |
| Blocker | Professional audit acceptance, actual external recipient and human custody remain unverified |

</details>

<details>
<summary><strong>human_authorization_boundary</strong> — C — independent business/security authorization and actual human acceptance</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | human_authorization_boundary |
| Purpose | C — independent business/security authorization and actual human acceptance |
| Trigger | Exact proposal hold; scope/configuration/release decision |
| Schedule | Human controlled within original expiry; runtime never fills an absent reviewer slot |
| Definition | Existing approval/MFA/emergency/scope decision records; T28 contract unchanged |
| Handler | Vote/authorization/admin routes and SQL fresh-MFA guards; Auth/MFA challenge UI |
| Preconditions | Actual distinct eligible people, independent current MFA, exact proposal/role/consent context |
| Permissions | Separation of duties and scoped owner/security_admin/reviewer roles |
| Configuration | Dedicated real Auth environment/factors/participants; fixture JWTs explicitly not humans |
| Dependencies | Real Auth/MFA provider, appointed people and accountable decision evidence |
| Approval | C mandatory where applicable; no self-approval or automatic acceptance |
| Timeout | Original proposal/authorization expiry and fresh-MFA limit; no runtime extension |
| Retry | Fresh explicit human action with current authority; material changes require reapproval |
| Failure handling | Unavailable/expired/partial human authority fails closed; unavailable UI reads shown unknown |
| Business effect | Only valid authorized human acts satisfy required decisions; tests cannot manufacture acceptance |
| Evidence | [approval-freshness.test.ts](../tests/approval-freshness.test.ts); [layered-authorization.e2e.test.ts](../tests/layered-authorization.e2e.test.ts); [automation-operations.test.ts](../tests/automation-operations.test.ts); actual T28 remains NOT RUN |
| Last execution | Fixture-independent approvals executed; actual people/real provider MFA/T28 NOT RUN. |
| Blocker | Existing EXT-07 real Auth/MFA/participant blocker; independent T32 reviewer and owner acceptance separately pending |

</details>

<details>
<summary><strong>external_provider_operator_boundary</strong> — D — isolated infrastructure, issuer/model/mail/billing/customer/operator activation</summary>

| Field | Current contract / evidence boundary |
|---|---|
| ID | external_provider_operator_boundary |
| Purpose | D — isolated infrastructure, issuer/model/mail/billing/customer/operator activation |
| Trigger | Separately authorized operator/provider/customer action |
| Schedule | Not activated by this mandate |
| Definition | Existing staging/configuration/runbooks and provider seams |
| Handler | supabase/staging/scheduler.sql; provider Analyzer/mail/billing/issuer seams; dedicated environment setup |
| Preconditions | Dedicated Cybergents project/account, approved purpose/budget/provider and reviewed credentials |
| Permissions | Explicit existing owner authorization; no unrelated application credentials/project reuse |
| Configuration | Hosted BLOCKED; live model/issuer/mail/commercial processes NOT RUN |
| Dependencies | Real external parties, provider accounts, environment and independent evidence |
| Approval | D intervention and C accountable authorization; never inferred from local test receipt |
| Timeout | Actual provider/deployment bounds not measured here |
| Retry | Operator-controlled safe recovery; no fabricated provider results |
| Failure handling | Mark disabled/blocked/unavailable; preserve mandatory local admission and containment controls |
| Business effect | NONE claimed until actual authorized external proof exists |
| Evidence | Prepared runbooks/blocker register; no live provider or hosted activation claim |
| Last execution | NOT RUN for actual hosted/provider/customer operation; existing external blockers apply. |
| Blocker | Existing consolidated external blockers; no new infrastructure, paid activation, hosted/live operation or PR merge |

</details>

### Six-specialist execution matrix

All six use the same existing `specialist_analysis.analyze` leased handler, current-tenant identity/tool scope, structured evidence IDs, 10 concurrent / 100 daily limits, private automatic dispatch binding, current policy/specialist revision and final atomic lease check. Manual requests retain human requester checks; automatic analyses use null human requester plus explicit automatic origin. Missing policy is unconfigured; disabled/expired/quota/paused/authorizer branches are durable events. No specialist output fans out recursively or authorizes consequential action. Tests: [workforce identity/RLS/recovery](../tests/workforce.e2e.test.ts), [Analyzer/fallback/injection boundary](../tests/workforce.test.ts), [event routing](../tests/security-orchestration.e2e.test.ts), [actual scheduled composition](../tests/three-os-service.e2e.test.ts). Final trigger/result/latency receipts [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); live model/provider operation NOT RUN.

| Specialist | Fixed responsibility | Input/trigger and output boundary |
|---|---|---|
| SENTINEL | Threat monitoring | Scoped evidence from authorized manual or fixed material assessment event → evidence-linked monitoring advice |
| VERITAS | Identity/evidence analysis | Same governed seam → analysis of evidence, never identity assurance or authority issuance |
| GUARDIAN | Policy/response recommendations | Same governed seam → bounded recommendation, never policy mutation, vote or protected execution |
| TRACE | Incident investigation | Same governed seam → attributable incident analysis, never provider revocation or containment acceptance |
| AUDITOR | Security assessment | Same governed seam → evidence-linked assessment advice, never independent audit certification |
| ORACLE | Threat intelligence | Same governed seam → scoped intelligence analysis, never verified live-feed efficacy by fallback assertion |

### Current capability assessment — 31 entries, 16 required fields each

The [requirements traceability CSV](REQUIREMENTS_TRACEABILITY.csv) remains authoritative for original wording and the complete source/DB/API/UI/test mapping. The cards below integrate the source audit into this register; no separate feature register is created. Listed source subsets are entry points, with the complete mapping retained under the referenced existing R IDs. Local source presence is not a statement of enabled customer configuration. Final new local source/trigger/E2E receipts remain verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged; hosted BLOCKED and actual human/provider acceptance are separate.

R14 remains the original optional Ask requirement under the approved T24 RC1 scope deferral; it is NOT RUN, with no functionality or acceptance claim. R15 remains the original synthetic/shadow/controlled-sandbox validation requirement: controlled local software evidence is distinct from T28 actual human acceptance, which is NOT RUN. These retained requirements do not disappear because this operational capability inventory adds no new Ask or human-provider functionality. Inactive R22 remains the approved consolidated R01/R16 cross-reference; it is not a twenty-fifth active requirement. The [original requirement register](requirements/REQUIREMENTS_REGISTER.md) and traceability CSV preserve all 24 active requirements and their original wording.

<details>
<summary><strong>Discovery</strong> — R20</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R20; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/integrations/installation.ts`; `app/api/v1/discovery/events/route.ts`; `supabase/migrations/20261214160000_w01_passport_discovery.sql`; `supabase/migrations/20261214175000_authenticated_telemetry_freshness.sql`; remaining mappings in the cited requirement rows |
| DB | `public.discovery_events`; `public.agents`; `public.security_findings`; `public.external_lifecycle_runs`; `public.external_lifecycle_events`; `app.external_lifecycle_projections`; remaining mappings in the cited requirement rows |
| API | `/api/v1/discovery/events`; `/api/v1/workspaces/:slug/findings`; `/api/v1/workspaces/:slug/security`; `/api/v1/lifecycle/events`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Agent profile`; `Security inventory` |
| Trigger | Authenticated discovery/events ingestion; observation expiry |
| Handler | Discovery ingestion RPC and observation_freshness.evaluate |
| Dependencies | Scoped connector/API key; source freshness settings |
| Configuration | Scoped connector/API key; source freshness settings. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R20: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Persist deduplicated source-attributed observations, flag unmanaged/dormant agents; never grants identity or authority |
| Test evidence | [passport-discovery.test.ts](../tests/passport-discovery.test.ts); [observation-freshness.e2e.test.ts](../tests/observation-freshness.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | External telemetry/provider installation and actual shadow-agent coverage remain unverified outside controlled sources |

</details>

<details>
<summary><strong>Agent registry</strong> — R01 / R20</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R01 / R20; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md; Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/engine/identity.ts`; `lib/identity/handshake.ts`; `app/api/v1/handshake/route.ts`; `app/api/v1/workspaces/[slug]/issuers/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.agents`; `public.agent_credentials`; `public.external_identity_bindings`; `public.governed_deployments`; `public.trusted_identity_issuers`; `public.external_handshakes`; remaining mappings in the cited requirement rows |
| API | `/api/v1/handshake`; `/api/v1/workspaces/:slug/admin/agent.save`; `/api/v1/workspaces/:slug/admin/credential.add`; `/api/v1/workspaces/:slug/assignments`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Verification`; `Agent profile`; `Security inventory` |
| Trigger | Authenticated ingestion and authorized agent administration |
| Handler | Agent identity derivation and server-side agent.save controls |
| Dependencies | Tenant membership, assigned owner, deployment/credential evidence |
| Configuration | Tenant membership, assigned owner, deployment/credential evidence. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R01/R20: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Persist stable identity/lifecycle and inventory; suspension changes future governed admission |
| Test evidence | [passport-discovery.test.ts](../tests/passport-discovery.test.ts); [handshake-db.e2e.test.ts](../tests/handshake-db.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Complete customer inventory and external identity ownership require real source/operator evidence |

</details>

<details>
<summary><strong>Security Passport</strong> — R21</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R21; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/identity/passport.ts`; `app/api/v1/workspaces/[slug]/organizations/route.ts`; `app/api/v1/workspaces/[slug]/passports/[stableId]/export/route.ts` |
| DB | `public.organizations`; `public.organization_evidence`; `public.organization_domain_challenges`; `public.passport_exports` |
| API | `/api/v1/workspaces/:slug/organizations`; `/api/v1/workspaces/:slug/passports/:stableId`; `/api/v1/workspaces/:slug/passports/:stableId/export` |
| UI | `Agents`; `Verification`; `Passport export` |
| Trigger | Authorized passport issuance/export and independent public-key verification |
| Handler | lib/identity/passport.ts; passport API |
| Dependencies | Signing-key identity/rotation/expiry and current reviewed agent evidence |
| Configuration | Signing-key identity/rotation/expiry and current reviewed agent evidence. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R21: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Sign scoped evidence and history; detect expired/tampered passports without converting claims into authority |
| Test evidence | [passport-discovery.test.ts](../tests/passport-discovery.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Independent issuer/recipient interoperability and hosted key operations remain blocked |

</details>

<details>
<summary><strong>Organizational assurance</strong> — R21</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R21; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/identity/passport.ts`; `app/api/v1/workspaces/[slug]/organizations/route.ts`; `app/api/v1/workspaces/[slug]/passports/[stableId]/export/route.ts` |
| DB | `public.organizations`; `public.organization_evidence`; `public.organization_domain_challenges`; `public.passport_exports` |
| API | `/api/v1/workspaces/:slug/organizations`; `/api/v1/workspaces/:slug/passports/:stableId`; `/api/v1/workspaces/:slug/passports/:stableId/export` |
| UI | `Agents`; `Verification`; `Passport export` |
| Trigger | Authorized organization evidence review and assurance updates |
| Handler | Workspace organizations API and assurance controls |
| Dependencies | Reviewed source records and allowed OV-0–OV-2 policy |
| Configuration | Reviewed source records and allowed OV-0–OV-2 policy. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R21: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Attribute represented principal and reviewed organizational evidence; OV-3 remains unavailable |
| Test evidence | [organization-assurance-regression.test.ts](../tests/organization-assurance-regression.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | No approved external independent OV-3 process; no owner/customer human acceptance |

</details>

<details>
<summary><strong>External cryptographic handshake</strong> — R01 / R16</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R01 / R16; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/identity.ts`; `lib/identity/handshake.ts`; `app/api/v1/handshake/route.ts`; `app/api/v1/workspaces/[slug]/issuers/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.agents`; `public.agent_credentials`; `public.external_identity_bindings`; `public.governed_deployments`; `public.trusted_identity_issuers`; `public.external_handshakes`; remaining mappings in the cited requirement rows |
| API | `/api/v1/handshake`; `/api/v1/workspaces/:slug/admin/agent.save`; `/api/v1/workspaces/:slug/admin/credential.add`; `/api/v1/workspaces/:slug/assignments`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Verification`; `Keys`; `Integrations` |
| Trigger | Authenticated challenge/proof handshake |
| Handler | lib/identity/handshake.ts; handshake route and hardened SQL |
| Dependencies | Scoped trusted issuer/public keys, exact audience/environment, bounded proof lifetime |
| Configuration | Scoped trusted issuer/public keys, exact audience/environment, bounded proof lifetime. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R01/R16: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Reject invalid signature, replay, revoked binding and mismatched audience before protected access |
| Test evidence | [handshake.test.ts](../tests/handshake.test.ts); [handshake-route.e2e.test.ts](../tests/handshake-route.e2e.test.ts); [handshake-db.e2e.test.ts](../tests/handshake-db.e2e.test.ts); [handshake-fetch.test.ts](../tests/handshake-fetch.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Hosted issuer/provider lifecycle and independent cryptographic review are not established by local fixtures |

</details>

<details>
<summary><strong>Delegated authority</strong> — R02 / R06</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R02 / R06; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/binding.ts`; `lib/gateway/assemble.ts`; `app/api/v1/workspaces/[slug]/assignments/route.ts`; `supabase/migrations/20261214225620_governed_assignments.sql`; remaining mappings in the cited requirement rows |
| DB | `public.governed_deployments`; `public.governance_assignments`; `public.assignment_revisions`; `public.assignment_authorizations`; `public.assignment_runs`; `public.assignment_budget_ledger`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/assignments`; `/api/v1/decisions`; `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Policies`; `Agents` |
| Trigger | Authorized assignment revision/delegation and protected decision/admission |
| Handler | Governed assignment and delegation SQL/control RPCs |
| Dependencies | Current parent assignment, child intersection, depth/budget/deadline and authority |
| Configuration | Current parent assignment, child intersection, depth/budget/deadline and authority. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R02/R06: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Bound children to parent restrictions and aggregate budgets; changed parent revisions invalidate derived authority |
| Test evidence | [governed-assignments.e2e.test.ts](../tests/governed-assignments.e2e.test.ts); [rc1-remaining-authority-cases.e2e.test.ts](../tests/rc1-remaining-authority-cases.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Local fixtures cover controls; actual customer approval/legal authority and installed route coverage remain external |

</details>

<details>
<summary><strong>Continuous posture</strong> — R23</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R23; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/security/supply-chain.ts`; `lib/engine/decide.ts`; `lib/gateway/assemble.ts`; `supabase/migrations/20261214162000_continuous_posture.sql`; remaining mappings in the cited requirement rows |
| DB | `public.security_assessments`; `public.security_findings`; `public.security_intelligence_sources`; `public.agent_dependency_inventories`; `public.security_vulnerability_evidence`; `public.provider_security_evidence`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/security`; `/api/v1/workspaces/:slug/supply-chain`; `/api/v1/workspaces/:slug/findings`; `/api/v1/decisions`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Agent profile`; `Security posture`; `Supply chain`; remaining mappings in the cited requirement rows |
| Trigger | Material evidence mutation, scheduled expiry and authenticated observation activation |
| Handler | security_assessment.assess; observation_freshness.evaluate |
| Dependencies | Active source/current evidence and reliability scheduler invocation |
| Configuration | Active source/current evidence and reliability scheduler invocation. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R23: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Append versioned assessments and enforce policy restrictions without conflating identity/authority/confidence |
| Test evidence | [security-operations.e2e.test.ts](../tests/security-operations.e2e.test.ts); [security-orchestration.e2e.test.ts](../tests/security-orchestration.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Finite local orchestration proof is captured; actual hosted/provider/human/customer evidence remains unknown/restricted |

</details>

<details>
<summary><strong>Threat intelligence</strong> — R23</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R23; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/security/supply-chain.ts`; `lib/engine/decide.ts`; `lib/gateway/assemble.ts`; `supabase/migrations/20261214162000_continuous_posture.sql`; remaining mappings in the cited requirement rows |
| DB | `public.security_assessments`; `public.security_findings`; `public.security_intelligence_sources`; `public.agent_dependency_inventories`; `public.security_vulnerability_evidence`; `public.provider_security_evidence`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/security`; `/api/v1/workspaces/:slug/supply-chain`; `/api/v1/workspaces/:slug/findings`; `/api/v1/decisions`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Agent profile`; `Security posture`; `Supply chain`; remaining mappings in the cited requirement rows |
| Trigger | Authorized intelligence/provider evidence change |
| Handler | Continuous-posture evidence invalidation and security_assessment.assess |
| Dependencies | Tenant-scoped trusted evidence sources, validity and provider/dependency attribution |
| Configuration | Tenant-scoped trusted evidence sources, validity and provider/dependency attribution. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R23: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Reassess impacted agents and preserve evidence/confidence limits |
| Test evidence | [security-operations.e2e.test.ts](../tests/security-operations.e2e.test.ts); [supply-chain.e2e.test.ts](../tests/supply-chain.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | No live commercial intelligence feed or externally verified threat efficacy; controlled source fixtures only |

</details>

<details>
<summary><strong>Supply-chain cybersecurity</strong> — R23</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R23; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/security/supply-chain.ts`; `lib/engine/decide.ts`; `lib/gateway/assemble.ts`; `supabase/migrations/20261214162000_continuous_posture.sql`; remaining mappings in the cited requirement rows |
| DB | `public.security_assessments`; `public.security_findings`; `public.security_intelligence_sources`; `public.agent_dependency_inventories`; `public.security_vulnerability_evidence`; `public.provider_security_evidence`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/security`; `/api/v1/workspaces/:slug/supply-chain`; `/api/v1/workspaces/:slug/findings`; `/api/v1/decisions`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Agent profile`; `Security posture`; `Supply chain`; remaining mappings in the cited requirement rows |
| Trigger | Authorized provider/dependency update and security finding |
| Handler | lib/security/supply-chain.ts; supply-chain API/RPC |
| Dependencies | Provider/dependency relationships, scoped source evidence and response policy |
| Configuration | Provider/dependency relationships, scoped source evidence and response policy. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R23: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Propagate dependent-agent reassessment and findings without source claims granting authorization |
| Test evidence | [supply-chain.test.ts](../tests/supply-chain.test.ts); [supply-chain.e2e.test.ts](../tests/supply-chain.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Actual provider feeds and breadth/completeness of deployed dependency inventory remain unverified |

</details>

<details>
<summary><strong>Policy enforcement</strong> — R05 / R12 / R19</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R05 / R12 / R19; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md; docs/PRD.md. Control entry points: `lib/integrations`; `app/api/v1/requests/[ref]/resume/route.ts`; `lib/integrations/installation.ts`; `../iway-integration/domain/operations.mjs`; remaining mappings in the cited requirement rows |
| DB | `app.execution_attempts`; `public.action_requests`; `public.connections`; `I-WAY SQLite cybergents_bindings`; `I-WAY SQLite cybergents_tenants`; `public.security_specialists`; remaining mappings in the cited requirement rows |
| API | `/api/v1/decisions`; `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; `/api/v1/requests/:ref/outcome`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Activity`; `Setup`; `Integrations`; remaining mappings in the cited requirement rows |
| Trigger | Every governed decision/resume/execution admission |
| Handler | Decision engine, authoritative SQL final gates and connector adapter |
| Dependencies | Published tenant policy, current evidence, integrated protected routes |
| Configuration | Published tenant policy, current evidence, integrated protected routes. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R05/R12/R19: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Deny consequential mutation when scope, identity, consent, approval or current authority is unavailable |
| Test evidence | [engine.test.ts](../tests/engine.test.ts); [iway-enforcement.e2e.test.ts](../tests/iway-enforcement.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Hosted I-WAY route completeness and independent enforcement certification remain blocked |

</details>

<details>
<summary><strong>Independent human authorization</strong> — R04</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R04; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/approvals.ts`; `supabase/migrations` |
| DB | `public.approval_votes`; `public.approval_authority_delegations`; `public.approval_withdrawals`; `public.emergency_authorizations` |
| API | `/api/v1/workspaces/:slug/requests/:ref/votes`; `/api/v1/workspaces/:slug/requests/:ref/authorization`; `/api/v1/workspaces/:slug/aggregation` |
| UI | `Approvals`; `Policies` |
| Trigger | Exact proposal review by independent eligible reviewers |
| Handler | Vote, layered/sequential approval and approval freshness SQL |
| Dependencies | Distinct eligible identities, current role/delegation, exact binding and expiry |
| Configuration | Distinct eligible identities, current role/delegation, exact binding and expiry. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R04: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Partial votes do not authorize execution; material proposal changes require reapproval |
| Test evidence | [layered-authorization.e2e.test.ts](../tests/layered-authorization.e2e.test.ts); [approval-freshness.test.ts](../tests/approval-freshness.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Real distinct users, actual MFA and human acceptance are NOT RUN (T28); controlled JWT fixtures are not people |

</details>

<details>
<summary><strong>MFA</strong> — R04 / R11</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R04 / R11; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/approvals.ts`; `supabase/migrations`; `app/api/v1/workspaces`; `lib/audit/package.ts` |
| DB | `public.approval_votes`; `public.approval_authority_delegations`; `public.approval_withdrawals`; `public.emergency_authorizations`; `public.memberships`; `public.audit_shares`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/requests/:ref/votes`; `/api/v1/workspaces/:slug/requests/:ref/authorization`; `/api/v1/workspaces/:slug/aggregation`; `/api/v1/workspaces/:slug/audit`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Policies`; `All existing workspace screens` |
| Trigger | Consequential human operation and fresh authentication check |
| Handler | lib/server authorization; fresh MFA SQL guards; approval-mfa component |
| Dependencies | Actual Auth provider, enrolled factor, verified challenge and fresh AAL2 session |
| Configuration | Actual Auth provider, enrolled factor, verified challenge and fresh AAL2 session. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R04/R11: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Require fresh authentication for protected owner/reviewer actions; retain server-side policy checks |
| Test evidence | [approval-freshness.test.ts](../tests/approval-freshness.test.ts); [layered-authorization.e2e.test.ts](../tests/layered-authorization.e2e.test.ts); [security-orchestration.e2e.test.ts](../tests/security-orchestration.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Real local Auth stack/provider unavailable; no real human/factor acceptance claim |

</details>

<details>
<summary><strong>Emergency authorization</strong> — R04 / R18</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R04 / R18; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/approvals.ts`; `supabase/migrations`; `scripts/verify-backup-recovery.mjs`; `lib/gateway/resume-client.ts` |
| DB | `public.approval_votes`; `public.approval_authority_delegations`; `public.approval_withdrawals`; `public.emergency_authorizations`; `app.execution_attempts`; `public.api_keys`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/requests/:ref/votes`; `/api/v1/workspaces/:slug/requests/:ref/authorization`; `/api/v1/workspaces/:slug/aggregation`; `/api/v1/requests/:ref/resume`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Policies`; `Incidents`; `Automations` |
| Trigger | Explicit fresh-MFA bounded emergency request and independent post-review |
| Handler | request_emergency_authorization; emergency_review.postreview |
| Dependencies | Necessity, normal-procedure exhaustion, scoped deadline, eligible independent reviewers |
| Configuration | Necessity, normal-procedure exhaustion, scoped deadline, eligible independent reviewers. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R04/R18: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Bound exceptional authorization and persist post-incident review without broad bypass |
| Test evidence | [layered-authorization.e2e.test.ts](../tests/layered-authorization.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Actual operator necessity, separation-of-duties acceptance and hosted Auth evidence are unverified |

</details>

<details>
<summary><strong>Actual business enforcement</strong> — R05 / R12</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R05 / R12; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/integrations`; `app/api/v1/requests/[ref]/resume/route.ts`; `lib/integrations/installation.ts`; `../iway-integration/domain/operations.mjs` |
| DB | `app.execution_attempts`; `public.action_requests`; `public.connections`; `I-WAY SQLite cybergents_bindings`; `I-WAY SQLite cybergents_tenants` |
| API | `/api/v1/decisions`; `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; `/api/v1/requests/:ref/outcome`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Activity`; `Setup`; `Integrations` |
| Trigger | I-WAY protected mutation through installed enforcement adapter |
| Handler | lib/integrations/cybergents-adapter.ts; pinned I-WAY route hooks |
| Dependencies | Pinned source pair, route-bound resource/operation and authenticated gateway |
| Configuration | Pinned source pair, route-bound resource/operation and authenticated gateway. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R05/R12: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Allow current scoped mutation and deny protected mutation when mandatory checks fail |
| Test evidence | [iway-enforcement.e2e.test.ts](../tests/iway-enforcement.e2e.test.ts); [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Local source-paired synthetic mutation evidence exists; hosted installation and independent review remain blocked |

</details>

<details>
<summary><strong>Execution admission</strong> — R05 / R07</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R05 / R07; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/integrations`; `app/api/v1/requests/[ref]/resume/route.ts`; `lib/gateway/resume-client.ts`; `../iway-integration/server/operations-cybergents.mjs`; remaining mappings in the cited requirement rows |
| DB | `app.execution_attempts`; `public.action_requests`; `I-WAY SQLite cybergents_grants`; `I-WAY SQLite cybergents_receipts`; `I-WAY SQLite cybergents_outcomes`; `public.independent_outcome_verifiers`; remaining mappings in the cited requirement rows |
| API | `/api/v1/decisions`; `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; `/api/v1/requests/:ref/outcome`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Activity` |
| Trigger | Authenticated final admission/claim consumption |
| Handler | Execution admission SQL and authenticated adapter boundary |
| Dependencies | Current proposal/assignment/epoch, claim lifetime and idempotency binding |
| Configuration | Current proposal/assignment/epoch, claim lifetime and idempotency binding. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R05/R07: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Consume authorization once at the protected mutation boundary; deny stale/replayed claims |
| Test evidence | [execution-contract.test.ts](../tests/execution-contract.test.ts); [postgres-concurrency.test.ts](../tests/postgres-concurrency.test.ts); [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Previously committed effects require reconciliation; no claim that admission reverses prior mutations |

</details>

<details>
<summary><strong>Acknowledged downstream fencing</strong> — R10 / R17 / R18</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R10 / R17 / R18; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/decide.ts`; `lib/workflows/security-operations.ts`; `supabase/migrations`; `scripts/verify-backup-recovery.mjs`; remaining mappings in the cited requirement rows |
| DB | `public.agents`; `public.agent_credentials`; `public.incidents`; `app.execution_attempts`; `public.workflow_steps`; `public.api_keys`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/admin/agent.save`; `/api/v1/workspaces/:slug/admin/credential.revoke`; `/api/v1/workspaces/:slug/security`; `/api/v1/requests/:ref/resume`; remaining mappings in the cited requirement rows |
| UI | `Incidents`; `Agents`; `Activity`; `Automations`; remaining mappings in the cited requirement rows |
| Trigger | Authorized suspension increments monotonic epoch and dispatches authenticated fence |
| Handler | lib/integrations/fencing-dispatch.ts; fencing protocol; coordinated I-WAY admission transaction |
| Dependencies | Authorized connector, signed request/ACK binding, durable external recovery floor |
| Configuration | Authorized connector, signed request/ACK binding, durable external recovery floor. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R10/R17/R18: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Deny new claims, invalidate old unconsumed claims at downstream admission, distinguish pending vs acknowledged containment |
| Test evidence | [fencing-protocol.test.ts](../tests/fencing-protocol.test.ts); [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | T32 remains PARTIAL/UNACCEPTED pending independent predicate review and formal acceptance; hosted unavailable |

</details>

<details>
<summary><strong>Incident containment</strong> — R10 / R17</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R10 / R17; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/decide.ts`; `lib/workflows/security-operations.ts`; `supabase/migrations` |
| DB | `public.agents`; `public.agent_credentials`; `public.incidents`; `app.execution_attempts`; `public.workflow_steps` |
| API | `/api/v1/workspaces/:slug/admin/agent.save`; `/api/v1/workspaces/:slug/admin/credential.revoke`; `/api/v1/workspaces/:slug/security`; `/api/v1/requests/:ref/resume`; remaining mappings in the cited requirement rows |
| UI | `Incidents`; `Agents`; `Activity`; `Automations` |
| Trigger | Incident under explicit current expiring authorized automatic response policy |
| Handler | incident_containment.contain; coordinated fence dispatch |
| Dependencies | Human/MFA configured bounded reversible policy, connector ACK, current authority |
| Configuration | Human/MFA configured bounded reversible policy, connector ACK, current authority. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R10/R17: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Apply authorized local quarantine/revocation; report acknowledged containment only after verified downstream ACK |
| Test evidence | [security-operations.e2e.test.ts](../tests/security-operations.e2e.test.ts); [rc1-coordinated-fencing-sql.e2e.test.ts](../tests/rc1-coordinated-fencing-sql.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Default-off configuration is not activated by code presence; provider revocation and T32 formal acceptance remain separate |

</details>

<details>
<summary><strong>Credential and consent revocation</strong> — R01 / R03 / R10 / R16</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R01 / R03 / R10 / R16; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/identity.ts`; `lib/identity/handshake.ts`; `app/api/v1/handshake/route.ts`; `app/api/v1/workspaces/[slug]/issuers/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.agents`; `public.agent_credentials`; `public.external_identity_bindings`; `public.governed_deployments`; `public.trusted_identity_issuers`; `public.external_handshakes`; remaining mappings in the cited requirement rows |
| API | `/api/v1/handshake`; `/api/v1/workspaces/:slug/admin/agent.save`; `/api/v1/workspaces/:slug/admin/credential.add`; `/api/v1/workspaces/:slug/assignments`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Verification`; `Policies`; `Approval detail`; remaining mappings in the cited requirement rows |
| Trigger | Authorized credential/consent withdrawal, compromise or expiry |
| Handler | Scoped credential/consent SQL and final admission checks |
| Dependencies | Current tenant authority, specific credential/consent scope and audit attribution |
| Configuration | Current tenant authority, specific credential/consent scope and audit attribution. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R01/R03/R10/R16: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Reject affected future authority while retaining unrelated scopes and historical evidence |
| Test evidence | [scoped-consent.e2e.test.ts](../tests/scoped-consent.e2e.test.ts); [governed-assignments.e2e.test.ts](../tests/governed-assignments.e2e.test.ts); [rc1-remaining-authority-cases.e2e.test.ts](../tests/rc1-remaining-authority-cases.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Generic scheduled credential_hygiene workflow remains planned; real provider credential revocation is not proven |

</details>

<details>
<summary><strong>External lifecycle projection</strong> — R08 / R13</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R08 / R13; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `app/api/v1/discovery/events/route.ts`; `app/api/v1/workspaces/[slug]/activity/route.ts`; `lib/data`; `supabase/migrations/20261214230130_temporal_activity_views.sql`; remaining mappings in the cited requirement rows |
| DB | `public.discovery_events`; `public.events`; `public.security_assessments`; `public.external_lifecycle_runs`; `public.external_lifecycle_events`; `app.external_lifecycle_projections`; remaining mappings in the cited requirement rows |
| API | `/api/v1/discovery/events`; `/api/v1/workspaces/:slug/activity`; `/api/v1/workspaces/:slug/security`; `/api/v1/lifecycle/events`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Activity`; `Overview`; `Automations`; remaining mappings in the cited requirement rows |
| Trigger | Authenticated immutable lifecycle event ingestion |
| Handler | external_lifecycle_projection.project |
| Dependencies | Source-bound connector/API identity, idempotent external event and run identity |
| Configuration | Source-bound connector/API identity, idempotent external event and run identity. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R08/R13: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Preserve occurred/known history and recoverable reported projection; never grants execution authority |
| Test evidence | [external-lifecycle.e2e.test.ts](../tests/external-lifecycle.e2e.test.ts); [temporal-activity.e2e.test.ts](../tests/temporal-activity.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | T04 controlled original-case evidence exists; installed external runtime sources and latency SLA unverified |

</details>

<details>
<summary><strong>Heartbeat and source freshness</strong> — R08 / R13 / R20</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R08 / R13 / R20; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md; Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `app/api/v1/discovery/events/route.ts`; `app/api/v1/workspaces/[slug]/activity/route.ts`; `lib/data`; `supabase/migrations/20261214230130_temporal_activity_views.sql`; remaining mappings in the cited requirement rows |
| DB | `public.discovery_events`; `public.events`; `public.security_assessments`; `public.external_lifecycle_runs`; `public.external_lifecycle_events`; `app.external_lifecycle_projections`; remaining mappings in the cited requirement rows |
| API | `/api/v1/discovery/events`; `/api/v1/workspaces/:slug/activity`; `/api/v1/workspaces/:slug/security`; `/api/v1/lifecycle/events`; remaining mappings in the cited requirement rows |
| UI | `Agents`; `Activity`; `Overview`; `Automations`; remaining mappings in the cited requirement rows |
| Trigger | Source observation, future activation time and expiry timer |
| Handler | observation_freshness.evaluate; app.observation_current |
| Dependencies | Authenticated configured source, trusted timestamp bounds and scheduler |
| Configuration | Authenticated configured source, trusted timestamp bounds and scheduler. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R08/R13/R20: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Expire telemetry independently from review/business state and reject future evidence until activation |
| Test evidence | [observation-freshness.e2e.test.ts](../tests/observation-freshness.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | T20 controlled original-case evidence exists; real source uptime/hosted scheduler unverified |

</details>

<details>
<summary><strong>Cybersecurity audit and accountability</strong> — R09 / R11</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R09 / R11; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/audit`; `lib/identity/passport.ts`; `scripts/verify-audit.mjs`; `supabase/migrations`; remaining mappings in the cited requirement rows |
| DB | `public.evidence`; `public.audit_reports`; `public.evidence_access_log`; `public.memberships`; `public.audit_shares` |
| API | `/api/v1/workspaces/:slug/evidence`; `/api/v1/workspaces/:slug/audit`; `/api/v1/audit-shares/:token`; `/api/v1/workspaces/:slug/service` |
| UI | `Evidence`; `All existing workspace screens` |
| Trigger | Authorized package request, artifact generation and integrity verification |
| Handler | lib/audit/package.ts; audit storage/route controls |
| Dependencies | Current workspace/data scope, immutable source evidence, redacted sharing and expiring links |
| Configuration | Current workspace/data scope, immutable source evidence, redacted sharing and expiring links. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R09/R11: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Generate attributable hash-verifiable evidence package and preserve conflicting records/reconciliation |
| Test evidence | [audit-package.test.ts](../tests/audit-package.test.ts); [audit-route.test.ts](../tests/audit-route.test.ts); [audit-storage-regression.test.ts](../tests/audit-storage-regression.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Independent audit assessment, custody beyond local artifacts and customer acceptance remain external |

</details>

<details>
<summary><strong>Notifications and escalation</strong> — R04 / R08 / R13</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R04 / R08 / R13; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/approvals.ts`; `supabase/migrations`; `app/api/v1/discovery/events/route.ts`; `app/api/v1/workspaces/[slug]/activity/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.approval_votes`; `public.approval_authority_delegations`; `public.approval_withdrawals`; `public.emergency_authorizations`; `public.discovery_events`; `public.events`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/requests/:ref/votes`; `/api/v1/workspaces/:slug/requests/:ref/authorization`; `/api/v1/workspaces/:slug/aggregation`; `/api/v1/discovery/events`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Policies`; `Agents`; `Activity`; remaining mappings in the cited requirement rows |
| Trigger | Approval/incident events and due delivery queue work |
| Handler | approval_escalation handlers; lib/server/notification-delivery.ts |
| Dependencies | Eligible recipient, channel configuration and outbox worker; explicit provider availability |
| Configuration | Eligible recipient, channel configuration and outbox worker; explicit provider availability. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R04/R08/R13: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Queue bounded reminders/alerts and retain retry/failure evidence without casting votes or extending holds |
| Test evidence | [reliability.test.ts](../tests/reliability.test.ts); [escalation.e2e.test.ts](../tests/escalation.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Local injected delivery is not real provider receipt; actual email/SMS recipient confirmation unverified |

</details>

<details>
<summary><strong>Governed AI security workforce</strong> — R19 / R24</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R19 / R24; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: docs/PRD.md; Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/workforce`; `lib/engine`; `../iway-integration/domain/operations.mjs`; `app/api/v1/workspaces/[slug]/specialists/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.security_specialists`; `public.specialist_analyses`; `public.workflow_steps`; `public.action_requests`; `public.workflow_runs` |
| API | `/api/v1/workspaces/:slug/specialists`; `/api/v1/decisions`; `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit` |
| UI | `Automations`; `Approvals`; `Governed workforce` |
| Trigger | Authorized human evidence request; newly configured deterministic advisory event routing |
| Handler | specialist_analysis.analyze; lib/workforce/governance.ts; six fixed specialists |
| Dependencies | Persistent tenant-scoped identities, bounded evidence/tools/quotas; expiring advisory configuration |
| Configuration | Persistent tenant-scoped identities, bounded evidence/tools/quotas; expiring advisory configuration. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R19/R24: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Produce evidence-linked advisory output with deterministic fallback; never approve, revoke or execute protected actions |
| Test evidence | [workforce.test.ts](../tests/workforce.test.ts); [workforce.e2e.test.ts](../tests/workforce.e2e.test.ts); [security-orchestration.e2e.test.ts](../tests/security-orchestration.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Fixed automatic routing implemented; exact-source unattended proof verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged; no live model efficacy or external provider claim |

</details>

<details>
<summary><strong>SMB installation</strong> — R25</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R25; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/commercial/billing.ts`; `lib/integrations/installation.ts`; `app/api/v1/workspaces/[slug]/installation/route.ts`; `app/api/v1/workspaces/[slug]/service/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.service_plans`; `public.tenant_subscriptions`; `public.service_usage`; `public.billing_events`; `public.customer_support_cases`; `public.api_keys`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/installation`; `/api/v1/workspaces/:slug/service`; `/api/v1/billing/events` |
| UI | `Setup`; `Integrations`; `Keys`; `Service operations` |
| Trigger | Authorized installation planning, validation and activation transitions |
| Handler | lib/integrations/installation.ts; workspace installation API |
| Dependencies | Dedicated environment, scoped connector credentials, route conformance and human approval |
| Configuration | Dedicated environment, scoped connector credentials, route conformance and human approval. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R25: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Record guided integration readiness and fail protected service transitions safely |
| Test evidence | [installation-billing.test.ts](../tests/installation-billing.test.ts); [commercial.e2e.test.ts](../tests/commercial.e2e.test.ts); [iway-enforcement.e2e.test.ts](../tests/iway-enforcement.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Actual customer integration effort/acceptability (BV-11), dedicated staging and human signoff remain blocked |

</details>

<details>
<summary><strong>Commercial entitlements</strong> — R25</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R25; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/commercial/billing.ts`; `lib/integrations/installation.ts`; `app/api/v1/workspaces/[slug]/installation/route.ts`; `app/api/v1/workspaces/[slug]/service/route.ts`; remaining mappings in the cited requirement rows |
| DB | `public.service_plans`; `public.tenant_subscriptions`; `public.service_usage`; `public.billing_events`; `public.customer_support_cases`; `public.api_keys`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/installation`; `/api/v1/workspaces/:slug/service`; `/api/v1/billing/events` |
| UI | `Setup`; `Integrations`; `Keys`; `Service operations` |
| Trigger | Authorized plan/trial/usage or signed billing webhook transition |
| Handler | lib/commercial/billing.ts; service/billing controls |
| Dependencies | Server-side entitlements, authenticated provider event, explicit billing authorization |
| Configuration | Server-side entitlements, authenticated provider event, explicit billing authorization. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R25: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Enforce plan/usage transitions while preserving mandatory safety/evidence on expiry or cancellation |
| Test evidence | [installation-billing.test.ts](../tests/installation-billing.test.ts); [commercial.e2e.test.ts](../tests/commercial.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | No paid action/live billing authorized; actual willingness to pay BV-12 requires customer evidence |

</details>

<details>
<summary><strong>Managed security services</strong> — R11 / R25</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R11 / R25; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md; Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `supabase/migrations`; `app/api/v1/workspaces`; `lib/audit/package.ts`; `lib/commercial/billing.ts`; remaining mappings in the cited requirement rows |
| DB | `public.memberships`; `public.audit_shares`; `public.evidence_access_log`; `public.service_plans`; `public.tenant_subscriptions`; `public.service_usage`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/audit`; `/api/v1/workspaces/:slug/evidence`; `/api/v1/audit-shares/:token`; `/api/v1/workspaces/:slug/service`; remaining mappings in the cited requirement rows |
| UI | `All existing workspace screens`; `Setup`; `Integrations`; `Keys`; remaining mappings in the cited requirement rows |
| Trigger | Explicit tenant-limited MSP delegation and service operation |
| Handler | Service operations API and MSP SQL scope checks |
| Dependencies | Current bounded delegation/tenant membership and consented scope |
| Configuration | Current bounded delegation/tenant membership and consented scope. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R11/R25: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Reject cross-tenant provider access and preserve tenant-specific audit attribution |
| Test evidence | [commercial.e2e.test.ts](../tests/commercial.e2e.test.ts); [rc1-remaining-authority-cases.e2e.test.ts](../tests/rc1-remaining-authority-cases.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Actual MSP operating model/agreements and customer human acceptance remain unverified |

</details>

<details>
<summary><strong>Platform resilience and recovery</strong> — R07 / R13 / R18</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R07 / R13 / R18; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/gateway/resume-client.ts`; `lib/integrations`; `../iway-integration/server/operations-cybergents.mjs`; `app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts`; remaining mappings in the cited requirement rows |
| DB | `app.execution_attempts`; `I-WAY SQLite cybergents_grants`; `I-WAY SQLite cybergents_receipts`; `I-WAY SQLite cybergents_outcomes`; `public.independent_outcome_verifiers`; `public.independent_no_effect_attestations`; remaining mappings in the cited requirement rows |
| API | `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; `/api/v1/requests/:ref/outcome`; `/api/v1/workspaces/:slug/outcome-verifiers`; remaining mappings in the cited requirement rows |
| UI | `Activity`; `Approvals`; `Automations`; `Notifications`; remaining mappings in the cited requirement rows |
| Trigger | Worker/network interruption, lease expiry and operator restoration |
| Handler | Workflow lease/retry primitives; trusted recovery-floor/backup verifier |
| Dependencies | Current external recovery generation, retained evidence, safe idempotency/reconciliation |
| Configuration | Current external recovery generation, retained evidence, safe idempotency/reconciliation. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R07/R13/R18: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Recover incomplete work without duplicate mutation or resurrecting stale authorization |
| Test evidence | [runtime-worker.test.ts](../tests/runtime-worker.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts); [postgres-concurrency.test.ts](../tests/postgres-concurrency.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Local controlled restore evidence is not production RTO/RPO/hosted disaster-recovery certification |

</details>

<details>
<summary><strong>Workflow OS</strong> — R04 / R07 / R13</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R04 / R07 / R13; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/engine/approvals.ts`; `supabase/migrations`; `lib/gateway/resume-client.ts`; `lib/integrations`; remaining mappings in the cited requirement rows |
| DB | `public.approval_votes`; `public.approval_authority_delegations`; `public.approval_withdrawals`; `public.emergency_authorizations`; `app.execution_attempts`; `I-WAY SQLite cybergents_grants`; remaining mappings in the cited requirement rows |
| API | `/api/v1/workspaces/:slug/requests/:ref/votes`; `/api/v1/workspaces/:slug/requests/:ref/authorization`; `/api/v1/workspaces/:slug/aggregation`; `/api/v1/requests/:ref/resume`; remaining mappings in the cited requirement rows |
| UI | `Approvals`; `Policies`; `Activity`; `Automations`; remaining mappings in the cited requirement rows |
| Trigger | Existing versioned workflow definitions and fixed business events |
| Handler | app.wf_start and existing workflow definitions/runs/steps |
| Dependencies | Per-workflow configuration, scoped event causes and explicit human prerequisites |
| Configuration | Per-workflow configuration, scoped event causes and explicit human prerequisites. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R04/R07/R13: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Persist business workflow transitions; approval waits retain policy and original deadline |
| Test evidence | [workflow.e2e.test.ts](../tests/workflow.e2e.test.ts); [escalation.e2e.test.ts](../tests/escalation.e2e.test.ts); [external-lifecycle.e2e.test.ts](../tests/external-lifecycle.e2e.test.ts); [observation-freshness.e2e.test.ts](../tests/observation-freshness.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Global active definition is not tenant activation; current OS09 shows registration/configuration/observation independently |

</details>

<details>
<summary><strong>Runtime OS</strong> — R07 / R13 / R18</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R07 / R13 / R18; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `lib/gateway/resume-client.ts`; `lib/integrations`; `../iway-integration/server/operations-cybergents.mjs`; `app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts`; remaining mappings in the cited requirement rows |
| DB | `app.execution_attempts`; `I-WAY SQLite cybergents_grants`; `I-WAY SQLite cybergents_receipts`; `I-WAY SQLite cybergents_outcomes`; `public.independent_outcome_verifiers`; `public.independent_no_effect_attestations`; remaining mappings in the cited requirement rows |
| API | `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; `/api/v1/requests/:ref/outcome`; `/api/v1/workspaces/:slug/outcome-verifiers`; remaining mappings in the cited requirement rows |
| UI | `Activity`; `Approvals`; `Automations`; `Notifications`; remaining mappings in the cited requirement rows |
| Trigger | Authenticated existing /api/internal/reliability invocation |
| Handler | runReliability; claim_workflow_steps; lease-fenced handlers; tick receipts |
| Dependencies | Scheduler secret/configuration, registered handlers, database availability and notification mode |
| Configuration | Scheduler secret/configuration, registered handlers, database availability and notification mode. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R07/R13/R18: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Claim bounded work, retry safely, retain dead letters and observe recovery within existing queue |
| Test evidence | [runtime-worker.test.ts](../tests/runtime-worker.test.ts); [runtime-operations.e2e.test.ts](../tests/runtime-operations.e2e.test.ts); [workflow-fairness.e2e.test.ts](../tests/workflow-fairness.e2e.test.ts); [reliability.test.ts](../tests/reliability.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Authenticated HTTP unattended harness implemented; exact-source result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged; local invocation does not prove an enabled hosted schedule |

</details>

<details>
<summary><strong>Flow Orchestration OS</strong> — R07 / R13 / R19 / R24</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R07 / R13 / R19 / R24; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md; docs/PRD.md; Owner-approved current W-scope addition, 2026-12-14 session; docs/rc1/RC03_OWNER_DECISIONS.md. Control entry points: `lib/gateway/resume-client.ts`; `lib/integrations`; `../iway-integration/server/operations-cybergents.mjs`; `app/api/v1/workspaces/[slug]/outcome-verifiers/route.ts`; remaining mappings in the cited requirement rows |
| DB | `app.execution_attempts`; `I-WAY SQLite cybergents_grants`; `I-WAY SQLite cybergents_receipts`; `I-WAY SQLite cybergents_outcomes`; `public.independent_outcome_verifiers`; `public.independent_no_effect_attestations`; remaining mappings in the cited requirement rows |
| API | `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit`; `/api/v1/requests/:ref/outcome`; `/api/v1/workspaces/:slug/outcome-verifiers`; remaining mappings in the cited requirement rows |
| UI | `Activity`; `Approvals`; `Automations`; `Notifications`; remaining mappings in the cited requirement rows |
| Trigger | Fixed material-evidence/assessment/authorized incident/advisory transitions |
| Handler | Existing event router plus fixed parent/dependency/correlation metadata |
| Dependencies | Same-workspace parent, predecessor completion, exact trigger source and authorized bounded configuration |
| Configuration | Same-workspace parent, predecessor completion, exact trigger source and authorized bounded configuration. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R07/R13/R19/R24: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Causally order fixed child flows without adding a general DAG or granting authority from events |
| Test evidence | [security-orchestration.e2e.test.ts](../tests/security-orchestration.e2e.test.ts); [three-os-service.e2e.test.ts](../tests/three-os-service.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Fixed routing/dependency remediation implemented; exact-source unattended proof verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged; no separate orchestration platform |

</details>

<details>
<summary><strong>Consent applicability</strong> — R03</summary>

| Required field | Current assessment |
|---|---|
| Requirement | R03; original wording preserved in requirements traceability |
| Source | Existing approved requirement sources: kit/Product_Specification.md. Control entry points: `app/api/v1/workspaces/[slug]/consent/route.ts`; `supabase/migrations` |
| DB | `public.consent_applicability_policies`; `public.consent_subjects`; `public.scoped_consent_records` |
| API | `/api/v1/workspaces/:slug/consent`; `/api/v1/decisions`; `/api/v1/requests/:ref/resume`; `/api/v1/requests/:ref/admit` |
| UI | `Policies`; `Approval detail` |
| Trigger | Current purpose/recipient-scoped consent applicability at decision and admission |
| Handler | Scoped consent SQL; consent controls and final admission |
| Dependencies | Policy basis and accountable decision when inapplicable; current bounded consent when applicable |
| Configuration | Policy basis and accountable decision when inapplicable; current bounded consent when applicable. Actual tenant/environment setting UNINSPECTED outside explicitly captured synthetic fixture; no code-presence activation claim. |
| Security controls | R03: No trigger, scheduler tick, AI output, registered handler or configured automation grants execution authority. Current identity, scope, consent applicability, independent approval/MFA, budget, fencing and final admission still apply. |
| Actual business effect | Block affected future actions on decline, expiry or withdrawal; do not equate consent with approval |
| Test evidence | [scoped-consent.e2e.test.ts](../tests/scoped-consent.e2e.test.ts); complete baseline mapping in referenced R rows; final exact-source new/full result verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged |
| Local status | Existing implementation paths identified; bounded OS remediation present where described above. Configuration, activation, trigger and E2E verification remain distinct; final source/results verified within indexed local fixtures ([source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json)); hosted/human/provider gates remain unchanged. |
| Hosted status | BLOCKED; historical Cybergents project inaccessible, no replacement selected; no hosted I-WAY enforcement claim |
| Human acceptance | NOT RUN unless an existing explicit owner scope decision applies; T28 real Auth/MFA and actual humans blocked; T24/T30 RC1 scope deferrals do not accept scenarios |
| Gap | Actual subject/legal basis and human consent evidence remain owner/customer responsibilities |

</details>

### Operational health, performance, remediation and readiness disposition

Operational source contracts are in `automation_runtime_state(workspace)`, the existing reliability route and [architecture](ARCHITECTURE.md). Staff see only own-workspace queue/run/configuration/notification counts; shared scheduler observations expose status/timestamps without another tenant's identifiers, queue counts or errors. Definitions show handler registration, tenant configuration, trigger/run observation and blockers separately. No tick proves an enabled hosted schedule or actual inbox/model/issuer operation.

| Measurement / observation | Current evidence boundary |
|---|---|
| Last successful authenticated tick, last attempt/completion/status and observation freshness | Actual durable tick ledger; [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json) for exact current trace |
| Own-workspace queue depth, due/scheduled/leased/expired leases, oldest due/lag, retries/dead letters | Actual existing-queue SQL aggregates; [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); scheduled includes due, not an additional queue |
| Human approval holds / deadlines | Actual on_hold records, including unsettled expired holds; expired proposals remain immediately ineligible regardless of settlement lag; failed read is unavailable |
| Workflow duration, HTTP tick latency, queue delay and local capacity | [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); report actual sample size/batch/clock controls and avoid production extrapolation |
| Protected decision/admission, revocation propagation and downstream ACK ordering | Exact source-paired SQL/downstream receipts and timestamps [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); no silent30-second residual lease acceptance |
| Notification backlog/delay/provider result | Explicit disabled/configured/unavailable mode and own outbox counts; loopback acceptance remains a fixture and does not prove external delivery |
| Failure, concurrency, fairness, interruption and restoration | Focused/full exact-source results 353 default passes +6 PG-only skips;359/359 PostgreSQL;801/801 I-WAY;44 migrations/42 named DB checks; type/lint/SDK/build pass; preserve prior restore receipts; no production RTO/RPO claim |
| Actual UI views | SQL-backed actual component Chrome screenshots [source-paired local evidence](rc1/three-os/evidence/807621f376164b2bf61c737dd5b3625edd43f321/run-01/verification-scope.json); static SSR/fixture Auth transport limits retained, no hydrated real login/human UAT claim |

Confirmed bounded remediation comprises durable authenticated runtime/invocation receipts and current-lease fencing; validated atomic handler acknowledgments and rollback on final lease loss; fixed canonical-event/advisory orchestration with trusted lineage/dependencies and bounded current expiring opt-in; and the existing Automations workspace's truthful configuration/unknown/deadletter/approval views. Material fixes remain in the existing [findings register](rc1/RC01_FINDINGS_REGISTER.csv); no second defect register is introduced. Exact remediation commits are `807621f376164b2bf61c737dd5b3625edd43f321` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3` and must be stamped from Git, not inferred from a passing test.

The bounded unattended local security chain is verified at this source by the indexed HTTP/I-WAY/audit/recovery trace and full regressions/CI. Deliberate setup, fixture-human/export handoffs and actual provider/customer gaps remain separate. Independently executable deterministic local paths may proceed. Real Auth/MFA, independent T32 review/acceptance, isolated hosted infrastructure, installed hosted I-WAY, actual external providers/customer validation and release authority remain blockers in the existing [owner action center](rc1/EXTERNAL_BLOCKERS.md). No new public monitoring HTTP route, paid provider, external communication, infrastructure, PR merge or production action is authorized by this register.

**T32 remains UNACCEPTED and release-blocking; T28 remains NOT RUN; T24/T30 remain approved RC1 scope deferrals; hosted validation stays BLOCKED; live enforcement and production remain NO-GO.**

<!-- THREE_OS_CURRENT_END -->

The sections below are retained source-specific historical checkpoints. Their earlier “current” headings refer to those checkpoints and do not supersede the OS01–OS10 assessment or turn pending evidence into verified results.



## Current final assurance and release handoff

The current compatible application pair is **Cybergents `e5e46ecbd239a9e6c14eda6f25802e31aca24a4f` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`**; starting evidence `fd001fe9cac22b224a62b9926d4100ec64019c08`. [Manifest](rc1/RC04_RELEASE_MANIFEST.json), [final local report](rc1/final-handoff/RC1_FINAL_LOCAL_ASSURANCE.md), [20-deliverable map](rc1/RC10_EVIDENCE_INDEX.md), [single owner action center](rc1/EXTERNAL_BLOCKERS.md#consolidated-owner-action-center--final-rc1-handoff). The exact descendant handoff packaging SHA is reported at delivery; its read-only tooling digest/verification is separate from frozen application CI.

Confirmed clean-Windows SQL bootstrap defect fixed by enforcing LF checkout;42 migration blobs and control/application code unchanged. New isolated checkout:29/29 focused tests and42 migrations/42 database checks passed on each backend. Corrected-source CI49463941382 SUCCESS:315+5 default,320 PostgreSQL,801 I-WAY; type/lint/SDK/build passed. Existing composition99 unit/198 database-workflow/15 cross-application/3 performance/5 controlled AI remains320; overlapping runs never inflate it. [Reproduction](rc1/final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/clean-reproduction.json), [CI receipt](rc1/final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/source-ci.json).

All251 prior raw artifacts,81 enumerated source hashes and42 migration hashes checked at start; no mismatch. All24 active requirements and37 original acceptance contracts preserved. Original dispositions remain **33 LOCAL_PASS /0 UNMET /1 PARTIAL /3 NOT RUN**. T04/T20 receipts remain at their actual e30 source. T24/T30 approved RC1 deferrals remain NOT RUN and preserve their requirements.

| Separate release gate | Current decision |
|---|---|
| Local engineering | GO; final local assurance and confirmed portability remediation complete |
| Coordinated application CI | VERIFIED SUCCESS at the corrected exact source pair; later handoff-head CI must be observed separately |
| Original-case local verification |33 LOCAL_PASS,1 PARTIAL T32,3 NOT RUN; controlled local proof only |
| T32 formal acceptance | PARTIAL / UNACCEPTED / RC1 release blocker; independent review and owner acceptance pending |
| T28 actual human acceptance | NOT RUN; appointed real people, provider subjects, independent MFA and signatures required |
| Real Auth/MFA | BLOCKED for actual local/hosted provider validation;15-item matrix and read-only preflight prepared |
| Independent cybersecurity review | PENDING; reviewer kit and unsigned findings/acceptance forms prepared, no reviewer contacted |
| PR merges | NOT AUTHORIZED; both PRs open/draft/unmerged, bases unchanged |
| Hosted staging | BLOCKED; dedicated Cybergents project/account not selected, historical project inaccessible |
| Hosted I-WAY enforcement | BLOCKED; approved persistent Operations runtime and actual mutation/fence conformance absent |
| Live identity providers | NOT RUN; approved nonproduction issuer/account and authority required |
| Live AI operations | NOT RUN; approved provider/budget and reviewed Analyzer wiring required; fallback alone is not live validation |
| SMB monitor-only pilot | BLOCKED pending actual consenting business/scope/data authorization |
| SMB active enforcement | NO-GO; separate explicit authorization and mandatory evidence required |
| Commercial readiness | NOT VALIDATED / NO-GO; no accepted onboarding effort or actual willingness-to-pay evidence |
| Production / formal RC1 release | NO-GO; independent/human/hosted/risk acceptance and explicit owner release authority remain open |

No additional product scope, unapproved infrastructure, paid activation, external communications or production action was performed. Independently executable work ends at the consolidated external dependencies.

## Historical fd001fe acceptance-gap checkpoint

This section is the retained fd001fe acceptance-gap checkpoint; the final assurance disposition above supersedes its candidate/CI references. It preserves actual source-specific history. Owner-facing date: December 14, 2026, America/Chicago. The current mandate began at **1ae469a8d3e4140787bd1159d20dbf45324b7254**, retaining the prior contract-3 implementation572a50c and I-WAY92a93a6. The final compatible implementation pair is **Cybergents `e30e6114a66a3c6f88adffa13e4e43a504911042` / I-WAY `92a93a6c03c53384b2cdce429be16c1decacbcc3`**. Runtime/control code was frozen at `8815b5693c9b6e11b0b8bc38bd2fdc705075f789`; the two subsequent commits change a timestamp display label and its browser expected-text assertion only. The [manifest](rc1/RC04_RELEASE_MANIFEST.json) inventories exact source/migration/SDK hashes. The descendant documentation commit packages immutable evidence; its exact SHA is reported with delivery.

T04 and T20 now have actual source-paired **LOCAL_PASS** receipts. All37 original IDs/wording remain intact: **33 LOCAL_PASS,1 PARTIAL (T32),0 UNMET,3 NOT RUN (T24/T28/T30)**. These are controlled local predicates, not human, hosted or independent acceptance. The [case register](rc1/RC03_T_CASE_ACCEPTANCE.md), [baseline-to-final provenance](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/scenario-provenance.json) and [Evidence_Log](../kit/Evidence_Log.csv) retain starting dispositions, original contracts and all prior failed/partial receipts. The original70-artifact inventory remains byte-identical; intermediate captures and the failed old-label browser assertion are also retained.

| Authorized work | Actual outcome / remaining boundary |
|---|---|
| RC01 security assurance | Internal source review found and repaired typed lifecycle projection, independent freshness/waiting projection, future-heartbeat scheduling and mid-work lease expiry/rollback gaps. [Findings](rc1/RC01_FINDINGS_REGISTER.csv), [internal review](rc1/gap-closure/INTERNAL_SECURITY_REVIEW.md). Internal agents are not an independent professional assessment. |
| RC02 / T32 | Existing contract3, exact decimal epochs, scoped authenticated durable holds, pending/acknowledged containment, final online admission, immutable committed receipts and restore quarantine preserved. New joined receipt retains signed request/ACK, verifier results, durable ACK equality, actual403s, affected zero effects and separately authorized unaffected one-time mutation after ACK. [Predicate/reviewer matrix](rc1/gap-closure/T32_PREDICATE_REVIEW.md). **T32 UNACCEPTED; RC1 release blocker.** |
| RC03 requirements / scope |24 active requirements; R22 remains inactive consolidated R01/R16 cross-reference. Original37 T IDs,12 recovered BV and12 recovered advanced GS retained. Owner approved deferring optional Ask(T24) and governed MCP(T30) from RC1; [decision receipt](rc1/gap-closure/OWNER_SCOPE_DECISIONS.json). Both stay NOT RUN, never N/A or accepted; R05/R16 and original requirements preserved. |
| RC04 compatibility / CI / PRs | SDK0.3.0, wire3 and vendored provenance unchanged;42 ordered additive migrations. [Final-source coordinated CI](https://github.com/olu3242/Cybergent/actions/runs/49457906521) **SUCCESS**, including pinned I-WAY801 and full Cybergents suites/build/security checks. PR2 and PR28 remain open/draft/unmerged on main and ui-opt-001-010; no target changes. The latter is not an established production branch. |
| RC05 / RC06 environments | Dedicated Cybergents hosted project/account unselected; historical fnihmhirznwmvdvbmkbe inaccessible. [Migration/rollback package](rc1/RC05_STAGING_MIGRATION_ROLLBACK.md) and [one blocker register](rc1/EXTERNAL_BLOCKERS.md) prepared. I-WAY-UAT and all other applications remain independent. Hosted testing BLOCKED; no infrastructure creation or hosted migrations. |
| RC07 providers / AI | Existing deterministic governed workforce preserved; real external identity/model activation NOT RUN. No other application's credentials, paid provider activation or invented costs/latency. |
| RC08 resilience / recovery | Existing independent-session concurrency and actual I-WAY mutation-prevention/replay/loss/recovery regressions passed. Actual local pg_dump/restore preserved50 evidence rows, recomputed hashes, isolation and fenced restored authority. [Recovery receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/backup-recovery-report.json). Tiny synthetic rehearsal is not production RTO/RPO. |
| RC09 people / review | [Local sandbox](rc1/gap-closure/T28_LOCAL_SANDBOX.md), separate owner/operator runbooks and empty sign-off form prepared. Actual real local Auth/PostgREST/TOTP stack and human participants remain pending under EXT-07; fixture claims never count as people. No independent reviewer or customer contacted. |
| RC10 evidence | [Consolidated20-deliverable map](rc1/RC10_EVIDENCE_INDEX.md), exact manifest, versioned reporters/case receipts/screenshots, requirements traceability, risks and blockers reconciled. |

| Verification | Actual source and result |
|---|---|
| Full local npm run verify | At runtime/control source `8815b5693c9b6e11b0b8bc38bd2fdc705075f789`:315 passed +5 PG-only skips,320 total/49 files;42 migrations/42 named checks; SDK/typecheck/build passed. Final display-label/assertion-only delta is explicit in [scope receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/local-verification-scope.json). |
| Full local PostgreSQL18 |320/320,0 failed/skipped,49 files;42 migrations/42 database checks. Includes actual8-session concurrency. [Reporter](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/regression-postgresql.json). |
| Full final-source CI |[Run 49457906521](https://github.com/olu3242/Cybergent/actions/runs/49457906521) passed on `e30e6114a66a3c6f88adffa13e4e43a504911042` with exact I-WAY pin; full default315+5, PostgreSQL320, I-WAY801, lint/type/SDK/build and artifact upload. [CI receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/ci-verification.json). |
| Unique test categories |99 unit;198 database/workflow integration;15 cross-application;3 performance;5 controlled AI evaluations =320. Backend/focused/capture repeats overlap and are never summed. [Summary](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/verification-summary.json). |
| Focused local remediation | T04 three and T20 seven meaningful tests passed on both backends; future activation/expiry, lost mid-work lease rollback, terminal latch/conflicts, source authentication/RLS and actual application reads included. These10 overlap the full320. |
| Final source-paired capture |52/52 across7 files at `e30e6114a66a3c6f88adffa13e4e43a504911042`;34 original IDs have new immutable receipts. Nine actual Chrome screenshots show T04 current/occurrence/knowledge views and T20 waiting+fresh/stale/recovered dashboard/history. [Report](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/case-capture-postgresql.json), [screenshots](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/browser/). Actual SQL-backed SSR, controlled observation clock and fixture Auth; no hydrated login or human acceptance. |
| Independent I-WAY checkout |801/801 plus syntax/site/IP contracts, unchanged `92a93a6c03c53384b2cdce429be16c1decacbcc3`. Source/vendor SDK verification passed. [Raw log](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/iway-verification.log). |
| Dependency advisory check | npm audit reported0 known vulnerabilities at this run; no security certification inferred. [Receipt](rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/npm-audit.json). |

| Readiness decision | Current disposition |
|---|---|
| Local implementation / engineering continuation | GO for the authorized local assurance work; T04/T20 controlled original predicates verified. |
| Coordinated source CI | VERIFIED SUCCESS for the exact final implementation pair. |
| Original-case local verification |33 LOCAL_PASS /1 PARTIAL T32 /3 NOT RUN; no local UNMET cases in the final retained capture. |
| T32 formal acceptance / RC1 acceptance | **UNACCEPTED / NO-GO** pending independent/human/owner acceptance and applicable external evidence. |
| Requirements applicability | T24/T30 RC1 scope deferrals explicitly approved; original requirements remain; neither original case accepted or N/A. |
| Independent security review / actual human UAT | PENDING / NOT RUN. T28 requires attributable actual people and real Auth/MFA. |
| Hosted staging / live identity / live AI | BLOCKED / NOT RUN / NOT RUN; owner authorization and isolated environments still required. |
| MVP / SMB pilot / commercial | Engineering candidate only; actual business reproduction, consent, installation acceptance and willingness to pay absent. |
| Live enforcement / production / merges | **NO-GO / NO-GO / NOT AUTHORIZED**. |

The original26-requirement and GS01–18 historical completeness remain unverified; no numerical inventory was manufactured. The earlier W01–W10 checkpoint below is historical and does not supersede these current results or gates.

## Historical W01–W10 execution and evidence (8382cdd)

CI passed on the recorded source/workflow revision: [factual receipt](evidence/ci-verification.json), [successful run](https://github.com/olu3242/Cybergent/actions/runs/49423789218). A later evidence-packaging change includes hidden reporter JSONs in the selected upload paths; current follow-up checks are available from [draft PR2](https://github.com/olu3242/Cybergent/pull/2). Original scenario acceptance, hosted and UAT remain separate gates.

Final controlled local verification passed on 2026-12-14. Machine receipts are preserved in [verification-summary.json](evidence/verification-summary.json), [default reporter](evidence/regression-default.json), [PostgreSQL reporter](evidence/regression-postgresql.json), [ordinary verify log](evidence/local-verification.log) and [PostgreSQL verify log](evidence/postgresql-verification.log). Backend runs overlap and are not summed as unique coverage.

| Check | Actual result |
|---|---|
| Starting baseline, re-executed before implementation | 68 tests, TypeScript, 12 migrations and build passed |
| Final npm run verify | Passed baseline checks, generated SDK check, typecheck, tests, migrations and production build; no deployment |
| Final default/PGlite regression | 213 passed, 0 failed, 5 real-PostgreSQL-only concurrency skips; 218 total in 34 files |
| Final real PostgreSQL18 regression | 218 passed, 0 failed, 0 skipped in 34 files |
| Test grouping on PostgreSQL | 68 unit; 138 database/workflow integration; 4 cross-application; 3 performance; 5 controlled AI evaluations |
| Migrations and named database checks | All 34 migrations and 42 named checks passed on both backends; separate from Vitest counts |
| Separate lint | Passed, 0 warnings/errors |
| Dependency advisory check | npm audit: 0 known vulnerabilities at this run; not a security certification |
| Actual isolated I-WAY npm run verify | 789 passed, 0 failed/skipped; source/site build/IP/site contract checks passed; [receipt](evidence/iway-verification.json), [raw log](evidence/iway-verification.log) |
| Final integrated evidence capture | 4/4 passed on PostgreSQL; actual I-WAY/ledger records and governed I-WAY browser capture; [reporter](evidence/integrated-capture-postgresql.json) |
| Audit package | 30 source queries, exact collection window, ES256 signature accepted by standalone public-key CLI; tampered package rejection is tested |
| Browser/accessibility | 4 earlier checks, 4 axe scans with 0 violations and 3 incomplete-rule observations; latest actual governed I-WAY screenshot captured separately |
| Backup/recovery | Actual pg_dump/restore, 50/50 evidence rows and recomputed integrity; tenant and old-authority fences passed; [receipt](evidence/backup-recovery-report.json) |
| Hosted/customer/external review | Not verified for the implementation revision; production and pilot remain NO-GO |

An initial attempt ran both complete backends concurrently with unbounded file workers and timed out under machine contention. Those failed receipts were retained locally. File concurrency is now bounded to four, and both complete successful runs were executed sequentially. Explicit eight-session database cases remain genuinely concurrent. Performance observations include the stated fixture limits and do not establish production service objectives.

New behavior requiring integration review: every API allow/review decision requires a fresh one-use execution claim; protected/sensitive actions require explicit reviewed consent applicability; material originating-authority changes invalidate undispatched approvals; API receipt assertions are reported until independently reconciled.

Read-only remote check: existing draft PR1 remains on982a764 (not this new branch). Existing Vercel staging preview is on982a764, health200/live but gatewayApi:false. Only public client variables are configured. The historical Supabase project is absent from all four connected project listings. No hosted migration or production deployment was performed. See `docs/evidence/hosted-validation.json`.

## Workstream status

| Workstream | Current implementation | Local evidence boundary | Release status |
|---|---|---|---|
| W01 | Source-attributed discovery, findings/remediation, independently verifiable Security Passport and reviewed organizational evidence | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W02 | Issuer administration, cryptographic identity, DPoP, signed scoped delegation and atomic replay/revocation | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W03 | Versioned continuous evidence assessment, attributed inventory/advisory/provider evidence and dynamic restrictions | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W04 | Actual I-WAY/independent business enforcement, fresh one-use claims, layered/emergency approvals, consent and anti-splitting | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W05 | Event-driven incident creation, policy-authorized reversible containment, local revocation and recovery gating | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W06 | Signed accountability/audit exports, PDF companion, redacted expiring/revoked shares, access logs, retention/holds | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W07 | Six persistent scoped security specialists, structured attributed recommendations and deterministic fallback | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W08 | Installation diagnostics/telemetry SDK, safe service lifecycle, server entitlements, usage, trial, MSP/support and signed billing boundary | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W09 | Actual PostgreSQL tests, rate/size limits, circuit breaking, fair durable queues, recovery, source/target isolation and measurements | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |
| W10 | Integrated local internal/external agent and second independent application verification; consolidated evidence package | Executable controlled local workflows and negative tests; detailed evidence below | Controlled local engineering verified; CI, hosted validation and UAT remain separate gates |

## W01 — Source-attributed discovery, findings/remediation, independently verifiable Security Passport and reviewed organizational evidence

- **Original batch/harmonized source:** B03 B05 B15 B16 / H02 H03 H04 / V01.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/identity/passport.ts; app/api/v1/discovery/events; components/workspace/security-inventory.tsx.
- **Database migrations:** 20261214160000_w01_passport_discovery.sql; 175000 authenticated freshness.
- **API endpoints:** /discovery/events; /workspaces/:slug/organizations; /passports/:stableId; public JWKS.
- **Existing UI screens:** Agents; Agent profile; Verification.
- **Automated workflows:** Existing source telemetry/checkpoint + security assessment workflows.
- **Security controls:** Stale/conflict/dedup; no telemetry authority; independent reviewers; OV-3 unavailable; public-key expiry/history.
- **Tests executed/evidence references:** passport-discovery; iway-enforcement; authenticated-telemetry freshness; exact final counts in captured results.
- **Business side-effect evidence:** Actual local I-WAY principal observations; passport/audit signing tests.
- **Remaining defects/external blockers:** Owned-domain live validation and approved independent organizational assurance are unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W02 — Issuer administration, cryptographic identity, DPoP, signed scoped delegation and atomic replay/revocation

- **Original batch/harmonized source:** B04 B05 B15 B16 / H03 H04.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/identity/handshake.ts; app/api/v1/handshake; components/admin/issuers-admin.tsx.
- **Database migrations:** 20261214161000_handshake_hardening.sql; 174000 connection-bound keys.
- **API endpoints:** /handshake; /workspaces/:slug/issuers.
- **Existing UI screens:** Verification; Keys.
- **Automated workflows:** Credential trust changes invalidate derived authority and assessment.
- **Security controls:** Pinned DNS/TLS; no redirects/private/special/oversized JWKS; restricted algorithms; tenant isolation.
- **Tests executed/evidence references:** handshake; handshake-fetch; handshake-db; handshake-route; postgres-concurrency; exact final counts in captured results.
- **Business side-effect evidence:** Actual local external JOSE/DPoP identity → missing-authority denial → signed delegation → actual I-WAY mutation.
- **Remaining defects/external blockers:** Commercial identity providers and hosted issuer/MFA verification unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W03 — Versioned continuous evidence assessment, attributed inventory/advisory/provider evidence and dynamic restrictions

- **Original batch/harmonized source:** B06 B13 B14 B16 / H05.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/engine/decide.ts; lib/gateway/assemble.ts; lib/security; components/workspace/security-posture.tsx.
- **Database migrations:** 162000 continuous posture;165400 supply chain;175000 authenticated telemetry freshness.
- **API endpoints:** /workspaces/:slug/security; /supply-chain.
- **Existing UI screens:** Agent profile; Agents; Automations.
- **Automated workflows:** Existing Workflow OS event/scheduled reassessment.
- **Security controls:** Separate identity/authority/posture/confidence; evidence expiry; material changes invalidate decisions.
- **Tests executed/evidence references:** security-operations; supply-chain; performance; iway-enforcement; exact final counts in captured results.
- **Business side-effect evidence:** Known advisory fixture -> actual high finding -> assessment -> blocked protected decision.
- **Remaining defects/external blockers:** No live threat feed/provider reputation claim; exact coordinate matching only.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W04 — Actual I-WAY/independent business enforcement, fresh one-use claims, layered/emergency approvals, consent and anti-splitting

- **Original batch/harmonized source:** B02 B11 B12 / H01 H07.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/integrations; sdk; lib/engine/approvals.ts; I-WAY Operations.perform; existing request authorization UI.
- **Database migrations:** 163000 execution grants;163100 MFA;165300 layered;170000 aggregation;173000 consent; originating authority snapshot.
- **API endpoints:** /decisions; /requests/:ref/resume; /outcome; /votes; /authorization; /consent.
- **Existing UI screens:** Approvals; Policies; Activity.
- **Automated workflows:** Existing approval escalation/emergency review; durable I-WAY outcome reconciliation on existing checkpoint.
- **Security controls:** Exact snapshots; current originating authority; independent humans; fresh MFA; non-overridable denies; explicit consent; atomic aggregate reservations.
- **Tests executed/evidence references:** iway-enforcement; layered-authorization; scoped-consent; transaction-aggregation; originating-authority; postgres-concurrency; I-WAY route-closure; exact final counts in captured results.
- **Business side-effect evidence:** Actual persistent load/assignment/shipment + ledger mutation; authoritative immutable receipt; unchanged unauthorized records; lost-report recovery.
- **Remaining defects/external blockers:** Hosted I-WAY path conformance, actual human MFA/UAT and customer business rules remain unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W05 — Event-driven incident creation, policy-authorized reversible containment, local revocation and recovery gating

- **Original batch/harmonized source:** B06 B13 B14 / H06.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/workflows/security-operations.ts; existing Workflow OS/runtime and incidents UI.
- **Database migrations:** 162000 continuous posture;172000 fair workflow admission.
- **API endpoints:** /workspaces/:slug/security; existing incident/admin routes.
- **Existing UI screens:** Incidents; Automations; Notifications.
- **Automated workflows:** Detect → assess → incident → authorize Category B containment → actual suspend/revoke → verify → outbox.
- **Security controls:** Expiring MFA-backed response policy; evidence-required closure; provider stop distinct from local admission.
- **Tests executed/evidence references:** security-operations; performance; iway-enforcement; reliability; exact final counts in captured results.
- **Business side-effect evidence:** Actual local suspended lifecycle and revoked credentials deny the subsequent I-WAY operation.
- **Remaining defects/external blockers:** Provider-side credential revocation and external email delivery not verified; sensitive irreversible actions remain human gated.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W06 — Signed accountability/audit exports, PDF companion, redacted expiring/revoked shares, access logs, retention/holds

- **Original batch/harmonized source:** B07 B17 / H08.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/audit; scripts/verify-audit.mjs; components/workspace/audit-operations.tsx.
- **Database migrations:** 165000 accountability audits;171000 honest reported receipts.
- **API endpoints:** /workspaces/:slug/audit; /audit-shares/:token; /evidence.
- **Existing UI screens:** Evidence.
- **Automated workflows:** Actual operational records collected with explicit bounded collection window.
- **Security controls:** Public-key integrity; no automatic source assertion verification; allowlist redaction; owner shares; immutable history.
- **Tests executed/evidence references:** audit-package; audit-classifications; iway-enforcement; independent CLI; exact final counts in captured results.
- **Business side-effect evidence:** Signed actual local workflow JSON/PDF independently checked with exported public trust key; modified package rejected.
- **Remaining defects/external blockers:** Independent pre-export anchoring and owner-approved physical archive/purge process not configured; no legal/certification claim.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W07 — Six persistent scoped security specialists, structured attributed recommendations and deterministic fallback

- **Original batch/harmonized source:** B08 B14 / H09.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/workforce; lib/workflows/security-operations.ts; components/workspace/security-workforce.tsx.
- **Database migrations:** 165100 governed workforce.
- **API endpoints:** /workspaces/:slug/specialists.
- **Existing UI screens:** Automations.
- **Automated workflows:** Existing Workflow OS specialist_analysis; durable leases/retries/history.
- **Security controls:** Read-only approved tools; fixed authority; tenant context; bounded execution; no model approvals/revocation/enforcement.
- **Tests executed/evidence references:** workforce; workforce.e2e; exact final counts in captured results.
- **Business side-effect evidence:** Actual durable specialist records/evidence; controlled unsafe tool/reference output rejected.
- **Remaining defects/external blockers:** Live AI evaluation/credentials and provider-specific evaluations unverified.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W08 — Installation diagnostics/telemetry SDK, safe service lifecycle, server entitlements, usage, trial, MSP/support and signed billing boundary

- **Original batch/harmonized source:** B09 B18 / H10.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** lib/integrations/installation.ts; lib/commercial; components/admin/service-operations.tsx.
- **Database migrations:** 165200 installation commercial;174000 connector-bound keys.
- **API endpoints:** /workspaces/:slug/installation; /service; /billing/events.
- **Existing UI screens:** Setup; Integrations; Keys.
- **Automated workflows:** Existing reliability/telemetry lifecycle; billing has no membership grant path.
- **Security controls:** Monitor/configured/authenticated/telemetry/independent enforcement distinct; no subscription security bypass.
- **Tests executed/evidence references:** commercial.e2e; installation-billing; gateway-key-binding; iway-enforcement; exact final counts in captured results.
- **Business side-effect evidence:** Two actual local applications share generated SDK; cancellation/offboarding preserve or safely suspend mandatory controls.
- **Remaining defects/external blockers:** No paid services activated; approved pricing, billing provider, customer installation/UAT and willingness-to-pay evidence absent.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W09 — Actual PostgreSQL tests, rate/size limits, circuit breaking, fair durable queues, recovery, source/target isolation and measurements

- **Original batch/harmonized source:** B01 B19 / H10.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** scripts/db-harness.mjs; verify-postgres.mjs; verify-backup-recovery.mjs; metadata.ts; SDK; existing reliability runtime.
- **Database migrations:** 163200 ingestion budgets;172000 queue fairness;174000 key scope;175000 freshness.
- **API endpoints:** /api/internal/reliability; health; existing scoped APIs.
- **Existing UI screens:** Automations; Setup; Notifications; existing health/status.
- **Automated workflows:** Existing scheduler, leases/backoff/dead letters, I-WAY checkpoint/outcome outbox.
- **Security controls:** No raw known credentials in metadata; real multi-session atomicity; restore fenced before review.
- **Tests executed/evidence references:** postgres-concurrency; queue-fairness; performance; metadata-security; backup recovery; I-WAY full verify; exact final counts in captured results.
- **Business side-effect evidence:** Actual isolated PG18 dump/restore50 evidence rows with recomputed integrity and restored authority fenced.
- **Remaining defects/external blockers:** No production SLO, geographical failover, external inbox delivery or hosted recovery assertion.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## W10 — Integrated local internal/external agent and second independent application verification; consolidated evidence package

- **Original batch/harmonized source:** B10 B20 / all H / requested V01–V07.
- **Starting / ending SHA:** 2b585a3c051f6b853344fa738c37cdd17c3088af / 8382cdd99580c3654844780b60a0a58433426859.
- **Source files:** tests; docs/evidence; docs/W01-W10_RELEASE_EVIDENCE.md; REQUIREMENTS_TRACEABILITY.csv.
- **Database migrations:** All final migrations applied in isolated PGlite and PostgreSQL.
- **API endpoints:** Actual handler/DB boundary tests; existing application routes.
- **Existing UI screens:** Browser evidence distinguished sample vs actual synthetic app.
- **Automated workflows:** Combined discovery/assessment/approval/enforcement/containment/audit/recovery scenarios.
- **Security controls:** No unexecuted test/customer/hosted/AI result promoted to pass.
- **Tests executed/evidence references:** Full regression JSON; named DB checks; actual I-WAY verify; browser evidence; internal peer review; exact final counts in captured results.
- **Business side-effect evidence:** Actual local source-of-record receipts, signed package, independent verification, denial unchanged records.
- **Remaining defects/external blockers:** Historical 26 total and GS-01–GS-18 remain unverified; all 12 BV and GS-19–GS-30 wordings are recovered. Numerical history is not an engineering blocker. Hosted/provider/customer review, UAT and owner release acceptance remain pending.
- **Implementation status:** Operational local slices implemented; no blanket original-requirement completion claim.
- **Local verification:** Final controlled local suites passed as recorded above; original case acceptance and external validation remain open.
- **CI / hosted / UAT:** Historical W-checkpoint CI was51c6a8c via PR merge9552c2f. Current RC1 source 572a50c/pin 92a93a6 passed coordinated CI 49448869162 as recorded above; hosted owner-blocked; actual human UAT NOT RUN.

## Preserved B01–B20 identifiers

B01–B10 retain the supplied register descriptions: baseline reconciliation; enforcement; discovery; external identity; organizational/delegated assurance; defense; audit; governed workforce; installation; integrated verification. B11–B20 were only grouped in the supplied harmonized register, without their full original requirement wording. The mapping below preserves those groups and does not fabricate detailed closure.

| Original identifier | Preserved workstream mapping | Requirement closure |
|---|---|---|
| B01 | W09 W10 | Component/local scenario evidence above; hosted/UAT open |
| B02 | W04 | Component/local scenario evidence above; hosted/UAT open |
| B03 | W01 | Component/local scenario evidence above; hosted/UAT open |
| B04 | W02 | Component/local scenario evidence above; hosted/UAT open |
| B05 | W01 W02 | Component/local scenario evidence above; hosted/UAT open |
| B06 | W03 W05 | Component/local scenario evidence above; hosted/UAT open |
| B07 | W06 | Component/local scenario evidence above; hosted/UAT open |
| B08 | W07 | Component/local scenario evidence above; hosted/UAT open |
| B09 | W08 | Component/local scenario evidence above; hosted/UAT open |
| B10 | W10 | Component/local scenario evidence above; hosted/UAT open |
| B11 | W04 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B12 | W04 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B13 | W03 W05 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B14 | W05 W07 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B15 | W01 W02 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B16 | W02 W03 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B17 | W06 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B18 | W08 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B19 | W09 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |
| B20 | W10 | Original detailed wording historically unverified; grouped implementation evidence above; no invented closure |

## Preserved H01–H10 / V01–V07 identifiers

| Original identifier | Available source mapping | Status |
|---|---|---|
| H01 | W04 actual integration | Local workflow evidence above; hosted/UAT unverified |
| H02 | W01 authenticated discovery | Local workflow evidence above; hosted/UAT unverified |
| H03 | Original wording unavailable | Historically unverified; no invented completion |
| H04 | Original wording unavailable | Historically unverified; no invented completion |
| H05 | W03 assessment | Local workflow evidence above; hosted/UAT unverified |
| H06 | W05 containment | Local workflow evidence above; hosted/UAT unverified |
| H07 | W04 layered human authorization | Local workflow evidence above; hosted/UAT unverified |
| H08 | W06 audit | Local workflow evidence above; hosted/UAT unverified |
| H09 | W07 workforce | Local workflow evidence above; hosted/UAT unverified |
| H10 | W08 installation / W09 resilience | Local workflow evidence above; hosted/UAT unverified |
| V01 | W01 discovery-to-passport | Local workflow evidence above; hosted/UAT unverified |
| V02 | Original wording unavailable | Historically unverified; no invented completion |
| V03 | Original wording unavailable | Historically unverified; no invented completion |
| V04 | Original wording unavailable | Historically unverified; no invented completion |
| V05 | Original wording unavailable | Historically unverified; no invented completion |
| V06 | Original wording unavailable | Historically unverified; no invented completion |
| V07 | Original wording unavailable | Historically unverified; no invented completion |

## Preserved original inventories and current reconciliation

The original R01–R19/P01–P11 and37 original T01–T37 identifiers/criteria remain preserved. The owner approved R20/R21/R23/R24/R25 adoption and R22 consolidation into R01/R16, preserving all W02 controls: the authoritative register now has **24 active requirements and one inactive R22 cross-reference**, not six pending proposals. [Traceability](REQUIREMENTS_TRACEABILITY.csv) and [reconciliation](requirements/REQUIREMENTS_RECONCILIATION.md) record their sources. No count is forced to26.

The owner recovered12 BV scenarios and12 advanced golden scenarios GS-19–GS-30. OriginalGS-01–GS-18, historical26 completeness and complete CYB-REQ mapping remain historically unverified. Original seven-layer/thirteen-threat/twenty-engine/fourteen-group/forty-three-area enumerations remain source-unverified without invented labels. Numerical historical discrepancies do not block independently executable engineering.

Actual source-paired original-case receipts are now retained for34 IDs:31 controlled local passes,2 unmet (T04/T20),1 partial/unaccepted (T32); T24/T30 remain applicability pending and T28 requires actual humans. A passing characterization framework is not original acceptance. No human UAT, transactionally consistent reconstruction, delivered Ask/MCP product or hosted assurance is inferred. [Case register](rc1/RC03_T_CASE_ACCEPTANCE.md), [applicability audit](rc1/RC03_REMAINING_APPLICABILITY.md).

**All current release decisions are in the RC01–RC10 assurance checkpoint at the top of this same authoritative register.** T32 remains unaccepted/release-blocking; MVP/RC1 acceptance, commercial validation, hosted/live and production gates remain open/NO-GO as specified there. The historical workstream section is not a second release decision.

No force-push, production merge/deployment, paid-service activation, customer mutation or message to third parties is authorized by these local test results.
