# Cybergents design and validation kit
Version 0.2 · Proposed design baseline

Cybergents registers agents, governs their assignments and actions, and lets operators reconstruct what happened, what authority applied, and what evidence supports the outcome.

## How to use the kit

1. Read Product_Specification.md for the product, operating model, screens, and requirements.
2. Review Technical_Contracts.md and Policy_Matrix.csv with the platform and control owners.
3. Duplicate Use_Case_Intake.md for each candidate. Complete its action inventory before granting any execution access.
4. Use Validation_Runbook.md and Test_Matrix.csv to record favorable, adverse, and boundary tests. Record observations in Evidence_Log.csv and classify any gaps.
5. Complete the decision record in Validation_Runbook.md. Approve a specific operating mode, environment, release, integration set, and scope.

The examples and thresholds are proposed design defaults. Test and evidence fields are templates. No business use case has been selected or executed.

| Artifact | Purpose |
|---|---|
| Product_Specification.md | Product boundaries, roles, screen flows, requirements, and build sequence |
| Containment_and_Recovery.md | Connector credential containment, trusted restart, and synthetic recovery exercise |
| Technical_Contracts.md | Identity, authorization, state transitions, evidence, integration contract, and platform decisions |
| Policy_Matrix.csv | Example policy rules and decision requirements |
| Use_Case_Intake.md | Candidate brief, consent and approval worksheets, connector capability inventory, and readiness screen |
| Validation_Runbook.md | Validation stages, measures, evidence rules, and decision record |
| Test_Matrix.csv | Requirements-linked tests with empty execution fields |
| Evidence_Log.csv | Evidence capture template |
