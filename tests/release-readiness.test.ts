import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { currentKit, reconcileKit, comparePreview } from "../scripts/release-readiness.mjs";
import { parseCsv } from "../scripts/assurance-csv.mjs";

const rows = (path: string) => parseCsv(readFileSync(path, "utf8")).rows;
const base = "docs/rc1/b51-b75/evidence/2254da5afb23963766fa0d0cf52857a335abb77c/staging/";
const json = (name: string) => JSON.parse(readFileSync(base + name + ".json", "utf8"));

describe("release evidence reconciliation", () => {
  it("preserves all active IDs, approved deferrals and independent acceptance boundaries", () => {
    const kit = currentKit();
    expect(kit.activeRequirements).toHaveLength(24);
    expect(kit.activeRequirements).not.toContain("R22");
    expect(kit.originalCases).toBe(37);
    expect(kit.statuses.LOCAL_PASS).toHaveLength(33);
    expect(kit.statuses.PARTIAL).toEqual(["T32"]);
    expect(kit.statuses["NOT RUN"]).toEqual(["T24","T28","T30"]);
  });
  it("detects swapped, damaged, unlinked or reclassified receipts", () => {
    const requirements = rows("docs/REQUIREMENTS_TRACEABILITY.csv");
    const cases = rows("kit/Test_Matrix.csv");
    const log = rows("kit/Evidence_Log.csv");
    const update = (fields: Record<string,string>) => [{...cases[0], ...fields}, ...cases.slice(1)];
    expect(() => reconcileKit(requirements,update({"Evidence IDs":cases[1]!["Evidence IDs"]!}),log)).toThrow(/unrelated/);
    expect(() => reconcileKit(requirements,cases,log,() => Buffer.from("changed"))).toThrow(/digest/);
    expect(() => reconcileKit(requirements,cases,[...log,{"Evidence ID":"unused"}])).toThrow(/Unlinked/);
    expect(() => reconcileKit(requirements,update({Status:"PARTIAL"}),log)).toThrow(/disposition/);
  });
  it("keeps the observed Preview separate from the local candidate, ledger and worker", () => {
    const prior = json("b70-release-and-qualification"), preview = json("b76-protected-reads");
    const compare = (p: unknown) => comparePreview(p,prior,"a".repeat(40),["20261219170004"]);
    expect(compare(preview)).toMatchObject({candidateMatchesObservedPreview:false,releaseDecision:"NO-GO",previewPages:4,
      historicalDatabase:{workerTicks:0,dueSteps:52,sameCountAndLastVersion:false}});
    expect(() => compare({...preview,source:"a".repeat(40)})).toThrow(/baseline/);
    expect(() => compare({...preview,pages:preview.pages.slice(1)})).toThrow(/observation/);
    expect(() => compare({...preview,deployment:{...preview.deployment,target:"production"}})).toThrow();
    expect(() => compare({...preview,deployment:{...preview.deployment,ssoProtection:null}})).toThrow();
  });
});
