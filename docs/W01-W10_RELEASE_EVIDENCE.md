# W01–W10 consolidated implementation and release evidence

Date: 2026-12-14. Production, independent SMB pilot and commercial cybersecurity assurance remain **NO-GO**. This package records implemented application workflows and actual controlled local evidence. It is not a claim that all original requirements, hosted protection, external security review or customer validation are complete.

The authoritative status and exact executed results are in [the unified implementation register](B01-B20_IMPLEMENTATION_REGISTER.md). Code was continued from `2b585a3c051f6b853344fa738c37cdd17c3088af` on `b01-consolidated`; the existing untracked source/design/guidance material was preserved. I-WAY uses isolated branch `cybergents-w04-enforcement`, based on `1bb110c7a8caf8301702ce403b3ca430394e1389`.

## Delivered package index

| Requested deliverable | Reviewable artifact / verification boundary |
|---|---|
| 1. Unified application | Existing `app/`, `lib/`, `components/`, migrations; no duplicate policy/workflow engine |
| 2. Unified B/H/W register | [B01-B20_IMPLEMENTATION_REGISTER.md](B01-B20_IMPLEMENTATION_REGISTER.md) |
| 3. Requirements traceability | [REQUIREMENTS_TRACEABILITY.csv](REQUIREMENTS_TRACEABILITY.csv); unavailable original inventories remain open |
| 4–7. Architecture/decisions, security controls, threat model, engine contracts and ER diagram | [W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md](W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) |
| 8. Universal connector SDK | `sdk/`, authoritative `lib/integrations/`; `npm run verify:sdk` checks generated source hashes |
| 9. Actual I-WAY integration evidence | [iway-business-mutation.json](evidence/local-2026-12-14/iway-business-mutation.json), external-agent receipt, isolated I-WAY branch and conformance test |
| 10. Discovery/passport specification | [W01_DISCOVERY_PASSPORT_SPEC.md](W01_DISCOVERY_PASSPORT_SPEC.md) |
| 11. External handshake specification | [W02_EXTERNAL_HANDSHAKE.md](W02_EXTERNAL_HANDSHAKE.md) |
| 12. Continuous zero-trust specification | [W03_CONTINUOUS_POSTURE_OPERATIONS.md](W03_CONTINUOUS_POSTURE_OPERATIONS.md) |
| 13. Supply-chain specification | [W03_SUPPLY_CHAIN_EVIDENCE.md](W03_SUPPLY_CHAIN_EVIDENCE.md) |
| 14. Human/emergency SOP | [W04_HUMAN_EMERGENCY_AUTHORIZATION.md](W04_HUMAN_EMERGENCY_AUTHORIZATION.md) |
| 15–16. Autonomous operations / incident response SOP | [W03_CONTINUOUS_POSTURE_OPERATIONS.md](W03_CONTINUOUS_POSTURE_OPERATIONS.md) |
| 17–18. Audit SOP / accountability specification | [W06_AUDIT_ACCOUNTABILITY_SOP.md](W06_AUDIT_ACCOUNTABILITY_SOP.md) |
| 19. AI workforce governance | [W07_AI_WORKFORCE_GOVERNANCE.md](W07_AI_WORKFORCE_GOVERNANCE.md) |
| 20. SMB installation | [W08_INSTALLATION_COMMERCIAL.md](W08_INSTALLATION_COMMERCIAL.md) |
| 21. Administrator/user SOP | Operational procedures below plus the specific W01/W03/W04/W06/W08 SOPs |
| 22. Commercial service architecture | W08 specification; billing provider disabled/unpriced until owner authorization |
| 23. Backup/recovery runbook | [W09_BACKUP_RECOVERY_RUNBOOK.md](W09_BACKUP_RECOVERY_RUNBOOK.md) |
| 24. Actual workflow screenshots | Browser evidence register and its explicit sample/actual-synthetic classifications; no hosted screenshot is claimed |
| 25. Release notes | Behavior changes below |
| 26. Test evidence register | Unified register and captured local results; PostgreSQL JSON reporter, named database checks, I-WAY verification log |
| 27. Business mutation evidence | I-WAY receipt/before/after/unchanged denial JSON; independent ledger assertions; controlled external-agent receipt |
| 28. Performance/recovery reports | [W09_PERFORMANCE_REPORT.md](W09_PERFORMANCE_REPORT.md) and captured recovery JSON; measured observations, no production SLO |
| 29. Hosted validation report | Hosted report below: not executed for this revision |
| 30. Independent security review package | Control/threat/contracts document, signed workflow evidence and reproducible tests; internal peer review is not independent external review |
| 31–33. Pilot/MVP/production assessments | Separate readiness gates below; no release acceptance fabricated |

## Actual local business evidence

`tests/iway-enforcement.e2e.test.ts` executes four scenarios using actual application code and local system-of-record reads and mutations:

1. Independent ledger: scoped discovery/assessment → universal SDK → fresh one-use grant → actual SQLite credit → durable receipt → duplicate returns the existing effect → agent suspension denies another credit.
2. Internal I-WAY workload: actual source permissions → authenticated telemetry → inventory/assessment → held load assignment → two independent fixture-human MFA approvals → fresh claim → actual load/assignment/shipment update → immutable I-WAY audit receipt → duplicate creates no additional assignment → alternate direct mutation is refused → critical finding → incident/authorized containment → actual suspension/revocation → subsequent assignment denied with records unchanged → notification outbox.
3. Unknown external workload: real JOSE/DPoP verification with controlled issuer key transport → identity without delegated authority denied → issuer-signed narrow delegation → fresh posture → independent reviews → actual I-WAY mutation and receipt. Locally reviewed ownership is not independent business assurance.
4. Unregistered workload: actual I-WAY source telemetry discovers a shadow agent; discovery grants neither identity assurance nor credentials/delegation, and protected execution is refused.

Each positive business operation also binds an owner-reviewed immutable deployment, authorized assignment revision and run. Exact action/destination restrictions, ancestor scope, deadlines and cumulative action/amount/record budgets remain mandatory at execution admission. The dedicated assignment suite exercises real multi-session budget contention, parent changes and no-effect reconciliation; no live provider finality verifier is claimed.

These tests use actual API-key hashing, rate-limit RPCs, route handlers, policy evaluation, migrations, PostgreSQL and SQLite. Supabase network transport and human Auth/MFA claims are fixtures. Issuer JWKS transport is controlled without weakening production SSRF protections. No hosted customer record, commercial identity provider or real customer protection is represented as verified.

The signed [integrated audit](evidence/local-2026-12-14/integrated-audit.json) and its [PDF companion](evidence/local-2026-12-14/integrated-audit.pdf) contain actual rows from the integrated local run. The local fixture signing key is generated in memory and never written; only public trust keys are exported. Verify with an explicitly trusted local key file:

```sh
node scripts/verify-audit.mjs docs/evidence/local-2026-12-14/integrated-audit.json docs/evidence/local-2026-12-14/trusted-public-jwks.json https://local-verification.cybergents.invalid
```

Signatures expire. A historical fixture package remains evidence of the recorded test run; an expired signature is not current authorization. Independently pinned current production keys and revocation information are required for a production recipient.

## Operator and reviewer procedures

Owners configure tenant memberships/MFA, reviewed organizational evidence, trusted issuer scope, connector identity, explicit delegated authority, consent applicability, policy and response authorization before activating protected operations. Submit only synthetic records in local verification. Never copy API keys, bearer tokens or private signing keys into task data, audit evidence or screenshots.

Integration administrators install the generated SDK inside every authoritative mutation route, preserve the application's own auth/version/eligibility rules, and expose an independent receipt lookup. Start in observation mode and distinguish configured capability from authenticated telemetry and independent enforcement conformance. An already mandatory gate stays active through service cancellation, disconnection or billing expiry; suspension must refuse protected work.

Reviewers inspect the exact canonical transaction, originating authority, current posture, applicable consent and policy version. Use fresh MFA, named/current role authority and independent people for every required slot. Withdrawal, expiry, authority loss, transaction change or a stricter aggregate threshold prevents an undispatched grant. After an attempt is issued, reconcile its actual outcome rather than retrying execution.

Security administrators investigate attributed findings, authorize only policy-scoped reversible containment, verify actual lifecycle/credential admission state, and keep provider revocation separate from local quarantine. Incident closure requires actual remediation evidence and recovery validation; changing status is insufficient. Sensitive/irreversible remediation needs independent human authorization. Audit reviewers use signed snapshots, compare actual system records and document missing evidence and residual risk.

## Release behavior changes

- Passport exports use ES256/public JWKS, key IDs, expiry, rotation/history and revocation records. Telemetry cannot verify ownership, resurrect credentials or overwrite fresher state.
- External credentials require constrained issuer trust, actual cryptographic verification and applicable DPoP; replay is rejected atomically, delegation must be signed, and issuer/key changes revoke derived trust.
- Protected execution requires a current versioned assessment, covering delegation, credential scope, explicit mandatory controls and a fresh one-use grant. Initial allow responses no longer authorize execution directly: existing integrations must adopt the SDK `/resume` claim contract.
- Actual local I-WAY mutations are protected at the command boundary. Durable local receipts and an outcome outbox recover report failures without duplicate mutation. Eight separate PostgreSQL sessions verify one replay winner and one execution-grant winner.
- Scoped specialists remain recommendation-only with deterministic fallback. Supply-chain observations are attributed/expiring evidence, never invented provider reputation.
- Signed audit snapshots, redacted expiring shares/access logs, controlled installation/commercial transitions and fenced backup recovery extend existing screens and runtimes.
- Receipt submission is `reported` until independently verified from the business system. Internal test signatures and sample screens do not establish certification or legal conclusions.

## Hosted validation and readiness

No hosted end-to-end validation for this revision has been executed. Historical PR #1/earlier staging checks are not evidence for the new commits/migrations. Hosted validation needs an authorized staging target, actual deployed matching migrations, server secrets installed by the owner, trusted signing/issuer configuration, two or more real reviewer accounts with fresh MFA, scheduler/notification provider configuration and access to a synthetic I-WAY staging system of record.

| Gate | Decision / required evidence |
|---|---|
| Local implementation | Substantial integrated workflows implemented and executed; exact final counts in unified register |
| CI | A fresh CI run for the ending commit must pass; local results do not substitute |
| Hosted staging | NOT VERIFIED; current revision hosted scenario/migration/Auth/provider evidence required |
| Actual I-WAY enforcement | VERIFIED locally with synthetic records and explicit fixture boundaries; hosted conformance pending |
| Independent application | VERIFIED local synthetic ledger through same SDK; independent customer installation/UAT pending |
| SMB pilot | NO-GO: hosted security/installation, final baseline acceptance evidence, independent review and human UAT pending |
| Commercial | NO-GO: provider billing, approved pricing/service terms and actual customer willingness-to-pay evidence pending |
| Production | NO-GO until every mandatory requirement, independent external security review, human UAT, accepted residual risks and explicit owner release approval |

The authoritative baseline is 19 requirements (R01–R19) and 37 original tests (T01–T37), with P01–P11 preserved. All 12 BV scenarios and the 12 advanced GS-19–GS-30 scenario wordings are recovered. GS-01–GS-18, the historical 26 total and complete CYB-REQ mapping remain historically unverified; six proposed R20–R25 extensions await identifier adoption. Historical numerical discrepancies do not block engineering. Other unrecovered architecture inventories retain that source limitation without invented labels. [Requirements reconciliation](requirements/REQUIREMENTS_RECONCILIATION.md) separates semantic coverage from actual execution. Substantive functional, hosted, independent review, human UAT and actual customer WTP evidence remain required.
