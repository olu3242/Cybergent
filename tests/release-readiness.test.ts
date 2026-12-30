import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { currentKit, reconcileKit, comparePreview, compareDeployment, parseReadinessArgs, readDeploymentReceipt } from "../scripts/release-readiness.mjs";
import { parseCsv } from "../scripts/assurance-csv.mjs";

const rows = (path: string) => parseCsv(readFileSync(path, "utf8")).rows;
const base = "docs/rc1/b51-b75/evidence/2254da5afb23963766fa0d0cf52857a335abb77c/staging/";
const json = (name: string) => JSON.parse(readFileSync(base + name + ".json", "utf8"));
const deploymentFile = "docs/rc1/b51-b75/evidence/244acef42002432643789bafe441f0a2e7a020b1/run-b80-local-01/deployment.json";
const deploymentReceipt = () => JSON.parse(readFileSync(deploymentFile,"utf8"));
const ownedScratch:string[] = [];
const scratch = () => {
  const parent = join(process.cwd(),".verification"); mkdirSync(parent,{recursive:true});
  const directory = mkdtempSync(join(parent,"release-readiness-")); ownedScratch.push(directory); return directory;
};
const localPath = (file:string) => relative(process.cwd(),file).split(sep).join("/");
afterEach(() => {
  for (const directory of ownedScratch.splice(0)) {
    const part = relative(process.cwd(),directory);
    if (isAbsolute(part) || !part.startsWith(".verification"+sep+"release-readiness-")) throw new Error("Refusing unexpected test cleanup path");
    rmSync(directory,{recursive:true,force:true});
  }
});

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

  it("compares a named current application receipt without inheriting a browser, database or worker pass", () => {
    const receipt = deploymentReceipt(), now = Date.parse(receipt.health.body.time)+1000;
    const comparison = compareDeployment({...receipt,browser:{status:"PASSED"}},receipt.source,{now});
    expect(comparison).toMatchObject({source:receipt.source,candidateMatchesObservedPreview:true,currentEvidence:true,
      freshness:{state:"RECENT",ageMs:1000},application:"available",backend:{status:"configured_unverified",verified:false},
      browser:{verified:false},database:{verified:false},worker:{verified:false},hostedCertification:"UNVERIFIED",releaseDecision:"NO-GO"});
    expect(comparison).not.toHaveProperty("historicalDatabase");
    expect(comparison).not.toHaveProperty("previewPages");
  });

  it("does not treat stale, future or different-source observations as current evidence", () => {
    const receipt = deploymentReceipt(), observed = Date.parse(receipt.health.body.time);
    expect(compareDeployment(receipt,receipt.source,{now:observed+86400001})).toMatchObject({currentEvidence:false,freshness:{state:"STALE"}});
    expect(compareDeployment(receipt,receipt.source,{now:observed-1})).toMatchObject({currentEvidence:false,freshness:{state:"FUTURE"}});
    expect(compareDeployment(receipt,"a".repeat(40),{now:observed})).toMatchObject({currentEvidence:false,candidateMatchesObservedPreview:false});
    expect(() => compareDeployment(receipt,receipt.source,{now:observed,maxReceiptAgeMs:0})).toThrow(/freshness/);
  });

  it("rejects swapped sources, hosting boundaries and any claimed release or verified backend", () => {
    const original = deploymentReceipt(), now = Date.parse(original.health.body.time);
    const mutate = (update:(receipt:typeof original)=>void) => { const receipt = structuredClone(original); update(receipt); return receipt; };
    const invalid = [
      mutate(r => r.health.body.sourceRevision = "a".repeat(40)),
      mutate(r => r.repository = "another/application"),
      mutate(r => r.branch = "main"),
      mutate(r => r.deployment.projectId = "other-project"),
      mutate(r => r.deployment.teamId = "other-team"),
      mutate(r => r.deployment.target = "production"),
      mutate(r => r.deployment.protection.enabled = false),
      mutate(r => r.deployment.origin += "/?private=value"),
      mutate(r => r.health.body.backend.verified = true),
      mutate(r => r.health.body.releaseDecision = "GO"),
    ];
    for (const receipt of invalid) expect(() => compareDeployment(receipt,original.source,{now})).toThrow();
  });

  it("rejects malformed clocks and health observations made before deployment readiness", () => {
    const original = deploymentReceipt(), now = Date.parse(original.health.body.time);
    const badClock = structuredClone(original); badClock.health.body.time = "2026-13-99T00:00:00.000Z";
    expect(() => compareDeployment(badClock,original.source,{now})).toThrow(/timestamp/);
    const beforeReady = structuredClone(original); beforeReady.health.body.time = original.deployment.createdAt;
    expect(() => compareDeployment(beforeReady,original.source,{now})).toThrow(/predates/);
  });

  it("accepts only explicit bounded comparison options and preserves the no-argument historical mode", () => {
    expect(parseReadinessArgs([])).toMatchObject({help:false,deploymentReceipt:null,candidate:null});
    expect(parseReadinessArgs(["--help"])).toEqual({help:true});
    expect(parseReadinessArgs(["--deployment-receipt="+deploymentFile,"--candidate="+deploymentReceipt().source,"--max-receipt-age-ms=10000"]))
      .toMatchObject({deploymentReceipt:deploymentFile,maxReceiptAgeMs:10000});
    for (const args of [["--unknown=value"],["--help","--help"],["--candidate="+"a".repeat(40)],
      ["--deployment-receipt="+deploymentFile,"--deployment-receipt="+deploymentFile],
      ["--deployment-receipt="+deploymentFile,"--max-receipt-age-ms=2592000001"],
      ["--deployment-receipt=../outside.json"],["--deployment-receipt=/outside.json"],["--deployment-receipt=.ENV.private.json"]])
      expect(() => parseReadinessArgs(args)).toThrow();
  });

  it("reads exact bounded regular receipts and rejects oversized or linked inputs", () => {
    const receipt = readDeploymentReceipt(deploymentFile);
    expect(receipt.value).toEqual(deploymentReceipt());
    expect(receipt.bytes).toBe(readFileSync(deploymentFile).length);
    expect(receipt.sha256).toMatch(/^[a-f0-9]{64}$/);
    const directory = scratch(), huge = join(directory,"oversized.json"), bom = join(directory,"bom.json");
    writeFileSync(bom,Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from('{"synthetic":true}')]));
    expect(readDeploymentReceipt(localPath(bom)).value).toEqual({synthetic:true});
    writeFileSync(huge,Buffer.alloc(4*1024*1024+1,32));
    expect(() => readDeploymentReceipt(localPath(huge))).toThrow(/SOURCE_FILE_LIMIT/);
    const target = join(directory,"target"), link = join(directory,"linked"); mkdirSync(target);
    writeFileSync(join(target,"receipt.json"),"{}"); symlinkSync(target,link,process.platform === "win32" ? "junction" : "dir");
    expect(() => readDeploymentReceipt(localPath(join(link,"receipt.json")))).toThrow(/SOURCE_SYMLINK_REFUSED/);
  });

  it("CLI rejection never echoes malformed receipt contents", () => {
    const file = join(scratch(),"invalid.json"), secret = "DO_NOT_PRINT_RECEIPT_SECRET";
    writeFileSync(file,JSON.stringify({source:secret}));
    const result = spawnSync(process.execPath,["scripts/release-readiness.mjs","--deployment-receipt="+localPath(file)],{encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("RELEASE_READINESS_INPUT_OR_EVIDENCE_INVALID");
    expect(result.stdout+result.stderr).not.toContain(secret);
  });
});
