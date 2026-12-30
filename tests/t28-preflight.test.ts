import {afterEach,describe,expect,it} from "vitest";
import {execFile} from "node:child_process";
import {createServer} from "node:net";
import {fileURLToPath} from "node:url";
import {acceptanceStatus,inspectPreflightSources} from "../scripts/t28-preflight.mjs";
import {cleanupSourceFixtures,sourcePair} from "./source-inventory-fixture";

afterEach(cleanupSourceFixtures);
describe("T28 candidate preparation; synthetic Git/SDK fixtures, never Auth proof",()=>{
 it("qualifies complete v8 source identity while retaining every acceptance gate",()=>{
  const {cybergents,iway,manifest}=sourcePair();
  expect(inspectPreflightSources({workspace:cybergents.root,iwayWorkspace:iway.root,manifest})).toMatchObject({manifestVersion:8,currentCandidateSourceReady:true,inventoryCoverage:"COMPLETE_TRACKED_SOURCE",binaryAssetsVerified:true,binaryAssets:1,matchingMigrationEntries:1});
  expect(acceptanceStatus).toEqual({status:"BLOCKED",t28:"NOT RUN",t32:"PARTIAL/UNACCEPTED",production:"NO-GO",acceptanceGranted:false});
 },60_000);
 it("inspects matching v7 history without presenting its partial file list as current readiness",()=>{
  const {cybergents,iway,manifest}=sourcePair();
  const legacy={version:7,cybergents:manifest.cybergents,iway:manifest.iway,reviewedChangedSource:manifest.reviewedChangedSource,migrations:manifest.migrations};
  expect(inspectPreflightSources({workspace:cybergents.root,iwayWorkspace:iway.root,manifest:legacy})).toMatchObject({manifestVersion:7,currentCandidateSourceReady:false,inventoryCoverage:"LEGACY_ENUMERATED_ONLY",binaryAssetsVerified:false});
 },60_000);
 it("rejects a stale top-level migration count or migration list despite a complete source inventory",()=>{
  const {cybergents,iway,manifest}=sourcePair(),options={workspace:cybergents.root,iwayWorkspace:iway.root};
  expect(()=>inspectPreflightSources({...options,manifest:{...manifest,migrationCount:0}})).toThrow("MIGRATION_INVENTORY_MISMATCH");
  expect(()=>inspectPreflightSources({...options,manifest:{...manifest,migrations:[]}})).toThrow("MIGRATION_INVENTORY_MISMATCH");
 },60_000);
 it("does not accept I-WAY metadata ancestry in place of the exact compatible pin",()=>{
  const {cybergents,iway,manifest}=sourcePair();iway.write("docs/new-note.md","Synthetic different downstream HEAD.\n");iway.commit();
  expect(()=>inspectPreflightSources({workspace:cybergents.root,iwayWorkspace:iway.root,manifest})).toThrow("FROZEN_SOURCE_MISMATCH");
 },60_000);
 it("returns exit 2 with open loopback/configuration and declared readiness, never human or independent acceptance",async()=>{
  const {cybergents,iway,manifest}=sourcePair();
  cybergents.write("docs/rc1/RC04_RELEASE_MANIFEST.json",JSON.stringify({...manifest,production:{status:"GO",T28:"accepted",T32:"accepted"}}));
  const server=createServer(socket=>socket.end());await new Promise<void>((done,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",done);});
  const address=server.address();if(!address||typeof address==="string")throw new Error("Synthetic loopback listener unavailable");
  try{
   const result=await new Promise<{code:number;stdout:string;stderr:string}>(done=>{
    execFile(process.execPath,[fileURLToPath(new URL("../scripts/t28-preflight.mjs",import.meta.url)),`--workspace=${cybergents.root}`,`--iway=${iway.root}`,`--auth-port=${address.port}`],{encoding:"utf8",windowsHide:true,timeout:30000,maxBuffer:1024*1024,env:{...process.env,CG_HASH_PEPPER:"synthetic-value-never-published"}},(error,stdout,stderr)=>done({code:typeof error?.code==="number"?error.code:error?1:0,stdout,stderr}));
   });
   expect(result.code).toBe(2);expect(result.stderr).toBe("");expect(result.stdout).not.toContain("synthetic-value-never-published");
   const report=JSON.parse(result.stdout);
   expect(report).toMatchObject({...acceptanceStatus,source:{currentCandidateSourceReady:true},executionBoundary:{servicesStarted:false,secretFilesRead:false,authAttempted:false,mfaAttempted:false,hostedAccessed:false},localAuth:{configurationPresent:true,availability:"LOCAL_LISTENER_UNVERIFIED",actualLocalProviderVerification:"NOT RUN",actualHumanUat:"NOT RUN",hostedProviderVerification:"BLOCKED"}});
  }finally{await new Promise<void>((done,reject)=>server.close(error=>error?reject(error):done()));}
 },60_000);
});
