import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import example from "../docs/rc1/b51-b75/PILOT_REHEARSAL.example.json";

const { observationConsent, ownerReview, serviceTerms, observations, buyerResponse } = example;
function run(input?: unknown) {
  return spawnSync(process.execPath, ["scripts/pilot-rehearsal.mjs", ...(input ? ["--stdin"] : [])], {
    input: JSON.stringify(input), encoding: "utf8", timeout: 5_000
  });
}
function report(input?: unknown) {
  const result = run(input);
  expect(result.status, result.stderr).toBe(0);
  const output = JSON.parse(result.stdout);
  expect(output.classification).toBe("synthetic rehearsal only");
  expect(output.acceptance).toEqual({
    "BV-11": "NOT RUN", "BV-12": "NOT SATISFIED", externalPilot: "NO-GO", liveEnforcement: "NO-GO"
  });
  return output;
}

describe("B73 monitor-only pilot rehearsal", () => {
  it("reproduces the example, separating service targets from a negative buyer response", () => {
    const sample = report();
    expect(report(example)).toEqual(sample);
    expect(sample).toMatchObject({
      holds: [], charterSha256: observationConsent.charterSha256,
      service: { state: "MET", auditMinutesSaved: 20, coverage: { numerator: 9, denominator: 10, basisPoints: 9000 } },
      research: { state: "BELOW_CRITERION", signal: "declined" }
    });
  });
  it("requires separate, current consent, owner review and all distinct term acknowledgments", () => {
    const accepted = [...serviceTerms.accepted.slice(1), "support"];
    const result = report({ ...example,
      observationConsent: { ...observationConsent, state: "withdrawn" },
      ownerReview: { ...ownerReview, expiresAt: example.charter.startsAt },
      serviceTerms: { ...serviceTerms, accepted }
    });
    expect(result.holds).toEqual(["observationConsent", "ownerReview", "serviceTerms.scopeAndPrice"]);
    expect(result.service.state).toBe("WITHHELD");
    expect(result.research.state).toBe("WITHHELD");
  });
  it("rejects retrospective target changes and observations from another scope", () => {
    const changed = report({ ...example, charter: { ...example.charter,
      targets: { ...example.charter.targets, maxSupportMinutes: 90 } } });
    expect(changed.holds).toEqual(["observationConsent", "ownerReview", "serviceTerms"]);
    expect(report({ ...example, observations: { ...observations, charterSha256: changed.charterSha256 } })
      .service.state).toBe("SCOPE_MISMATCH");
    expect(report({ ...example, buyerResponse: { ...buyerResponse, charterSha256: changed.charterSha256 } })
      .research.state).toBe("SCOPE_MISMATCH");
  });
  it("keeps unexpected or unresolved effects visible even when entry evidence is missing", () => {
    const result = report({ ...example, observationConsent: null,
      observations: { ...observations, businessWrites: 1, unresolvedEffects: 1, disclosures: null } });
    expect(result.service).toEqual({ state: "STOP", failed: ["businessWrites", "unresolvedEffects"], missing: ["disclosures"] });
    expect(result.research.state).toBe("WITHHELD");
    expect(report({ ...example, observations: { ...observations, unresolvedEffects: null } })
      .service).toEqual({ state: "INCOMPLETE", missing: ["unresolvedEffects"] });
  });
  it("retains missing measurements and unknown denominators without inventing coverage or cost", () => {
    const result = report({ ...example, observations: { ...observations, inventoryAgents: null,
      labeledCases: 0, adjudicatedCases: 0, serviceCostMicros: null } });
    expect(result.service).toMatchObject({
      state: "INCOMPLETE", missing: ["serviceCostMicros", "coverage", "adjudication"],
      coverage: { basisPoints: null }, adjudication: { basisPoints: null }, serviceCostMicros: null
    });
    expect(report({ ...example, observations: null }).service.state).toBe("UNMEASURED");
  });
  it("reports missed effort, cost, audit, coverage, adjudication and exit criteria independently", () => {
    const result = report({ ...example, observations: { ...observations, observerRevoked: false,
      supportMinutes: 46, customerMinutes: 91, serviceCostMicros: 50_000_001,
      auditMinutes: 62, inventoryAgents: 100_000, matchedAgents: 89_999, adjudicatedCases: 5 } });
    expect(result.service).toMatchObject({ state: "MISSED", coverage: { basisPoints: 8999 },
      auditMinutesSaved: -2, failed: ["observerRevoked", "customerMinutes", "supportMinutes",
        "serviceCostMicros", "auditMinutes", "coverage", "adjudication"] });
  });
  it("requires independent research consent and preserves the distinction between silence and refusal", () => {
    const result = report({ ...example, researchConsent: null });
    expect(result.service.state).toBe("MET");
    expect(result.research).toEqual({ state: "WITHHELD", reason: "researchConsent" });
    expect(report({ ...example, buyerResponse: null }).research.state).toBe("NO_RESPONSE");
  });
  it("requires both the declared signal strength and amount and never grants commercial acceptance", () => {
    const signal = { ...buyerResponse, signal: "priced_commitment", amountMicros: example.charter.offer.minimumMicros };
    expect(report({ ...example, buyerResponse: { ...signal, signal: "stated_amount" } }).research.state).toBe("BELOW_CRITERION");
    expect(report({ ...example, buyerResponse: { ...signal, amountMicros: signal.amountMicros - 1 } }).research.state).toBe("BELOW_CRITERION");
    expect(report({ ...example, buyerResponse: signal }).research.state).toBe("MEETS_FIXTURE_CRITERION");
  });
  it.each([
    { classification: "live" },
    { charter: { ...example.charter, mode: "enforcing" } },
    { observations: { ...observations, matchedAgents: 11 } },
    { observations: { ...observations, auditMinutes: -1 } },
    { freeText: "do-not-echo" }
  ])("rejects invalid worksheet %# without echoing its contents", patch => {
    const result = run({ ...example, ...patch });
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Invalid synthetic worksheet");
    expect(result.stderr).not.toContain("do-not-echo");
  });
});
