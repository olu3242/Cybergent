import {afterEach,describe,expect,it} from "vitest";
import {createHash} from "node:crypto";
import {existsSync,mkdirSync,readFileSync,symlinkSync} from "node:fs";
import {join} from "node:path";
import {prepareCandidate,writeCandidate} from "../scripts/prepare-release-candidate.mjs";
import {cleanupSourceFixtures,sourceFixture} from "./source-inventory-fixture";

afterEach(cleanupSourceFixtures);
function pair(){const cybergents=sourceFixture(),iway=sourceFixture("iway");return{cybergents,iway,options:{workspace:cybergents.root,source:cybergents.source,iwayWorkspace:iway.root,iwaySource:iway.source}};}
describe("reusable v8 source preparation; synthetic Git/SDK data only",()=>{
 it("preserves the three explicitly named historical Gitlinks without importing historical acceptance",()=>{
  const {cybergents,iway,options}=pair();
  for(const [file,commit]of[
   [".worktrees/b245-b256","f642c5c9cb15ecd07555c7cdb5823e05a8c83d84"],
   [".worktrees/hosted-registration","6e5bd903f1e7cc041e712e483a02a7b1353c4ed2"],
   [".worktrees/sop-b16","b1d28418048f92b181d30ca1dde7f9f7e6f35212"]
  ])iway.git("update-index","--add","--cacheinfo",`160000,${commit},${file}`);
  iway.git("commit","--quiet","-m","Synthetic named historical Gitlinks");
  const history="docs/rc1/history/manifest-v7.json",historicalBytes=JSON.stringify({version:7,verification:{passed:"999 HISTORICAL PASSES"},production:{status:"GO"}});
  cybergents.write(history,historicalBytes);
  const candidate=prepareCandidate({...options,iwaySource:iway.git("rev-parse","HEAD"),historicalManifest:history});
  expect(candidate).toMatchObject({version:8,migrationCount:1,sdk:{version:"0.4.0",vendorSourceEquality:true},executionClaim:{wireVersion:3,fencingContractVersion:3,controlProtocolVersion:1},production:{status:"NO-GO",T28:"NOT RUN",T32:"PARTIAL/UNACCEPTED"},mergeAuthorization:{authorized:false},sourcePreparation:{acceptanceGranted:false}});
  expect(candidate.iway.historicalUnmaterializedGitlinks).toHaveLength(3);
  expect(candidate.sourceInventories.iway.excludedGitlinks).toEqual(candidate.iway.historicalUnmaterializedGitlinks);
  expect(candidate.historicalVerification?.manifest).toEqual({file:history,bytes:Buffer.byteLength(historicalBytes),sha256:createHash("sha256").update(historicalBytes).digest("hex")});
  expect(JSON.stringify(candidate)).not.toContain("999 HISTORICAL PASSES");
 },60_000);
 it("writes a new bounded source-only manifest and refuses to overwrite its bytes",()=>{
  const {cybergents,options}=pair();cybergents.write(".verification/.keep","");
  const result=writeCandidate({...options,output:".verification/candidate-v8.json"}),path=join(cybergents.root,result.file),before=readFileSync(path);
  expect(result).toMatchObject({status:"PREPARED_SOURCE_ONLY",acceptanceGranted:false,migrationCount:1,source:options.source,iwaySource:options.iwaySource});
  expect(result.bytes).toBe(before.length);expect(result.sha256).toBe(createHash("sha256").update(before).digest("hex"));
  expect(()=>writeCandidate({...options,output:result.file})).toThrow("CANDIDATE_OUTPUT_EXISTS");
  expect(readFileSync(path)).toEqual(before);
 },60_000);
 it("refuses dirty source without creating a candidate artifact",()=>{
  const {cybergents,options}=pair();cybergents.write(".verification/.keep","");cybergents.write("lib/control.ts","export const synthetic = false;\n");
  expect(()=>writeCandidate({...options,output:".verification/dirty-v8.json"})).toThrow("WORKING_SOURCE_CHANGED");
  expect(existsSync(join(cybergents.root,".verification/dirty-v8.json"))).toBe(false);
 },60_000);
 it("refuses escaped output and a linked output parent before writing",()=>{
  const {cybergents,options}=pair();
  expect(()=>writeCandidate({...options,output:"scripts/candidate.json"})).toThrow("CANDIDATE_OUTPUT_ESCAPE");
  expect(()=>writeCandidate({...options,output:"docs/rc1/../escape.json"})).toThrow("INVALID_CANDIDATE_OUTPUT");
  cybergents.write("docs/rc1/target/.keep","");mkdirSync(join(cybergents.root,".verification"));
  symlinkSync(join(cybergents.root,"docs/rc1/target"),join(cybergents.root,".verification/linked"),process.platform==="win32"?"junction":"dir");
  expect(()=>writeCandidate({...options,output:".verification/linked/candidate.json"})).toThrow("CANDIDATE_OUTPUT_PARENT_REFUSED");
  expect(existsSync(join(cybergents.root,"docs/rc1/target/candidate.json"))).toBe(false);
 },60_000);
 it("refuses an unreviewed SDK version and inconsistent generated downstream SDK",()=>{
  const first=pair();first.cybergents.write("sdk/package.json",JSON.stringify({name:"synthetic-sdk-fixture",version:"0.5.0"}));
  expect(()=>prepareCandidate(first.options)).toThrow("CANDIDATE_SDK_VERSION_CHANGED");
  const second=pair();second.iway.write("server/vendor/cybergents/cybergents-adapter.mjs","// Synthetic drift; not the approved generated SDK.\n");
  expect(()=>prepareCandidate(second.options)).toThrow("WORKING_SOURCE_CHANGED");
 },60_000);
 it("requires full source pins rather than resolving mutable names",()=>{
  const {options}=pair();expect(()=>prepareCandidate({...options,source:"HEAD"})).toThrow("INVALID_SOURCE_PIN");
 },60_000);
});
