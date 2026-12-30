> Current RC1 gap closure: original T04/T20 local predicates now have versioned exact-source receipts. Owner approved RC1 deferral of optional Ask(T24) and governed MCP(T30); both stay NOT RUN, requirements preserved, never N/A or accepted.24 active IDs and inactive consolidated R22 remain unchanged. See the [single release register](../B01-B20_IMPLEMENTATION_REGISTER.md) and [approved scope receipt](../rc1/gap-closure/OWNER_SCOPE_DECISIONS.json).

# Requirements traceability matrix

The December 15 three-OS extension maps the same24 active requirements across31 capability assessments and the existing automation catalogue in the [single implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md#current-os01os10-architecture-feature-and-automation-assessment). It introduces no new requirement IDs or original scenario acceptance. Source-paired runtime/orchestration tests and operational evidence are indexed by [RC10](../rc1/RC10_EVIDENCE_INDEX.md).

Date: 2026-12-14. This is a requirements/source reconciliation, not a second implementation-status register. [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md) owns actual local, CI, hosted and UAT dispositions and ending commit evidence. [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv) remains the single detailed requirement-to-code traceability table. Production remains NO-GO until functional release gates, independent external review, UAT and explicit owner approval are satisfied. Historical count discrepancies do not stop independently executable engineering.

Owner documentation decision, 2026-12-14: **24 active requirement IDs** — original R01–R19 plus adopted R20, R21, R23, R24 and R25. R22 is an inactive consolidation cross-reference; its W02 criteria are normative under R01/R16 with R05/R06 links. See [session approval and governance](../rc1/RC03_OWNER_DECISIONS.md). This documentation approval does not close original T/BV/GS acceptance, hosted validation or UAT.

## One authoritative detail table

Use [authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv) for Requirement → Threat → Control → Engine/source → Database → API → UI → Integration → Test → Evidence → Release status. This Markdown is a navigable index and scenario join, **not a duplicate status table**. Per-requirement interpretation and owner-approved extensions and consolidated criteria are in [the requirements register](REQUIREMENTS_REGISTER.md). Existing architecture/control mapping remains in [existing control/threat/engine matrix](../W01-W10_CONTROL_THREAT_ENGINE_CONTRACTS.md#mandatory-control-matrix).

The [contract 3 implementation note](REQUIREMENTS_REGISTER.md#cross-cutting-execution-contract-3) records final `/admit` after `/resume`, monotonic epochs, authenticated connector fencing acknowledgment and the shared manual-suspension workflow. The CSV's API fields include the final admission endpoint. R05/R10/R16–R18 wording/IDs remain unchanged; T32 remains UNACCEPTED and no external acceptance is inferred.

| Stable requirement | Original source | Original T scenarios | Approved W scope | Detailed trace/status |
|---|---|---|---|---|
|[R01](REQUIREMENTS_REGISTER.md#r01)|kit/Product_Specification.md|T01, T05|W01 W02 W04|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R02](REQUIREMENTS_REGISTER.md#r02)|kit/Product_Specification.md|T01, T07|W04|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R03](REQUIREMENTS_REGISTER.md#r03)|kit/Product_Specification.md|T02, T08, T09, T27|W04|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R04](REQUIREMENTS_REGISTER.md#r04)|kit/Product_Specification.md|T02, T06, T07, T10, T27|W04|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R05](REQUIREMENTS_REGISTER.md#r05)|kit/Product_Specification.md|T02, T05, T06, T07, T08, T09, T11, T12, T18, T26, T29, T30, T32, T34, T35|W04|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R06](REQUIREMENTS_REGISTER.md#r06)|kit/Product_Specification.md|T03, T11|W02 W04|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R07](REQUIREMENTS_REGISTER.md#r07)|kit/Product_Specification.md|T13, T14, T19, T36|W04 W09|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R08](REQUIREMENTS_REGISTER.md#r08)|kit/Product_Specification.md|T04, T15, T20|W01 W03 W09|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R09](REQUIREMENTS_REGISTER.md#r09)|kit/Product_Specification.md|T02, T13, T14, T15, T33, T36|W04 W06|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R10](REQUIREMENTS_REGISTER.md#r10)|kit/Product_Specification.md|T08, T12, T16, T26|W03 W04 W05|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R11](REQUIREMENTS_REGISTER.md#r11)|kit/Product_Specification.md|T17, T21, T22, T29, T31|W01 W02 W06 W08|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R12](REQUIREMENTS_REGISTER.md#r12)|kit/Product_Specification.md|T12, T16, T18, T37|W04 W08|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R13](REQUIREMENTS_REGISTER.md#r13)|kit/Product_Specification.md|T04, T19, T21, T23|W01 W05 W09|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R14](REQUIREMENTS_REGISTER.md#r14)|kit/Product_Specification.md|T24|W07|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R15](REQUIREMENTS_REGISTER.md#r15)|kit/Product_Specification.md|T25, T28|W10|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R16](REQUIREMENTS_REGISTER.md#r16)|kit/Product_Specification.md|T30, T31, T37|W02 W04 W08|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R17](REQUIREMENTS_REGISTER.md#r17)|kit/Product_Specification.md|T32, T33, T35, T37|W05 W09|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R18](REQUIREMENTS_REGISTER.md#r18)|kit/Product_Specification.md|T34, T35, T36|W04 W05 W09|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R19](REQUIREMENTS_REGISTER.md#r19)|docs/PRD.md|R19 is explicitly exercised by T29 under the PRD clarification; source T29 row preserves its original R05/R11 IDs|W04 W07|[authoritative traceability CSV](../REQUIREMENTS_TRACEABILITY.csv); [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|

## Owner-adopted and consolidated joins

| Proposed ID | Approved source | Existing semantic overlap | Authority/status boundary |
|---|---|---|---|
|[R20](REQUIREMENTS_REGISTER.md#r20)|W01/W05/W09|R01, R08, R12|Owner-adopted active requirement; actual W implementation/status remains in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R21](REQUIREMENTS_REGISTER.md#r21)|W01/W06|R01, R09, R11|Owner-adopted active requirement; actual W implementation/status remains in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R22](REQUIREMENTS_REGISTER.md#r22)|W02|R01, R05, R06, R16|Inactive consolidated cross-reference; normative criteria under R01/R16; actual W implementation/status remains in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R23](REQUIREMENTS_REGISTER.md#r23)|W03/W05/W09|R05, R08, R10, R13, R17|Owner-adopted active requirement; actual W implementation/status remains in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R24](REQUIREMENTS_REGISTER.md#r24)|W07|R14, R19, R11, R13|Owner-adopted active requirement; actual W implementation/status remains in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|
|[R25](REQUIREMENTS_REGISTER.md#r25)|W08/W09|R11, R12, R16, R18|Owner-adopted active requirement; actual W implementation/status remains in [authoritative implementation register](../B01-B20_IMPLEMENTATION_REGISTER.md)|

## Scenario joins

- [Original T01–T37 execution specifications](BUSINESS_VALIDATION_SCENARIOS.md#original-t01t37-preserved-test-scenarios) preserve original IDs and criteria.
- [Recovered BV-01–BV-12](BUSINESS_VALIDATION_SCENARIOS.md#owner-recovered-business-scenarios) include customer effort and WTP obligations that automated controls cannot close.
- [Golden GS-01–GS-30 source ledger](GOLDEN_SECURITY_SCENARIOS.md) distinguishes 18 historically unverified slots from 12 exact recovered advanced scenarios.
- [All 24 canonical security invariants](SECURITY_INVARIANTS.md) retain exact mandate wording and join the existing control matrix.

Schema/API/UI rows are implementation links, not completion evidence. Referenced tests are supporting engineering coverage unless a case-level executed receipt explicitly binds the original scenario, source revision, actors and independent system-of-record result. A passing build or unit-test count cannot manufacture business, hosted, live-AI or customer acceptance.
