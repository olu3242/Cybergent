import {afterEach,describe,expect,it} from "vitest";
import {mkdirSync,renameSync,symlinkSync} from "node:fs";
import {join} from "node:path";
import {readRepositoryFile,snapshotSource,verifySource} from "../scripts/candidate-source.mjs";
import {cleanupSourceFixtures,sourceFixture} from "./source-inventory-fixture";

afterEach(cleanupSourceFixtures);
describe("complete candidate source identity; no acceptance or external operation",()=>{
 it("accepts text line-ending conversion and metadata descendants without changing the frozen source claim",()=>{
  const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source);
  fixture.write("docs/receipt.md","Synthetic documentation descendant.\n");const metadataHead=fixture.commit("Synthetic metadata only");
  fixture.write("lib/control.ts","export const synthetic = true;\r\n");
  const result=verifySource(fixture.root,snapshot);
  expect(result).toMatchObject({source:fixture.source,observedHead:metadataHead,headIsFrozenImplementation:false,inventoryCoverage:"COMPLETE_TRACKED_SOURCE",binaryFiles:1,migrationEntries:1,currentCandidateSourceReady:true,acceptanceGranted:false});
 },60_000);
 it("rejects a new committed source file missing from a previously valid inventory",()=>{
  const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source);
  fixture.write("lib/unrecorded.ts","export const unrecorded = true;\n");fixture.commit();
  expect(()=>verifySource(fixture.root,snapshot)).toThrow("CANDIDATE_SOURCE_TREE_CHANGED");
 },60_000);
 it("rejects a new migration instead of checking only the earlier migration list",()=>{
  const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source);
  fixture.write("supabase/migrations/20261230000002_added.sql","select 2;\n");fixture.commit();
  expect(()=>verifySource(fixture.root,snapshot)).toThrow("CANDIDATE_SOURCE_TREE_CHANGED");
 },60_000);
 it("checks raw binary bytes rather than interpreting assets as normalized text",()=>{
  const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source);
  expect(snapshot.entries.find(entry=>entry.file==="public/proof.bin")?.normalizedLfSha256).toBeUndefined();
  fixture.write("public/proof.bin",Uint8Array.from([0,255,128,10,13,7]));
  expect(()=>verifySource(fixture.root,snapshot)).toThrow("WORKING_SOURCE_CHANGED");
 },60_000);
 it("refuses staged and untracked source while preserving the specifically identified local user paths",()=>{
  const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source);
  for(const file of["AGENTS.md","CLAUDE.md","brand/BRAND_GUIDELINES.md",".claude/note.md","design/mock.html"])fixture.write(file,"Synthetic local user file.\n");
  expect(verifySource(fixture.root,snapshot).currentCandidateSourceReady).toBe(true);
  fixture.write("lib/unrecorded.ts","export const staged = true;\n");
  expect(()=>verifySource(fixture.root,snapshot)).toThrow("UNTRACKED_SOURCE_REFUSED");
  fixture.git("add","lib/unrecorded.ts");
  expect(()=>verifySource(fixture.root,snapshot)).toThrow("DIRTY_SOURCE_INDEX");
 },60_000);
 it("rejects mutated inventory records rather than trusting caller-supplied digests",()=>{
  const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source),changed=structuredClone(snapshot);
  changed.entries=changed.entries.filter(entry=>entry.file!=="public/proof.bin");
  expect(()=>verifySource(fixture.root,changed)).toThrow("SOURCE_INVENTORY_MISMATCH");
 },60_000);
 it("refuses path escape, private configuration and a linked source parent before reading it",()=>{
  const fixture=sourceFixture();
  expect(()=>readRepositoryFile(fixture.root,"../outside.txt")).toThrow("INVALID_SOURCE_PATH");
  expect(()=>readRepositoryFile(fixture.root,"C:\\outside.txt")).toThrow("INVALID_SOURCE_PATH");
  expect(()=>readRepositoryFile(fixture.root,".env.secret")).toThrow("AMBIGUOUS_ENV_SOURCE_PATH");
  expect(()=>readRepositoryFile(fixture.root,".ENV.LOCAL")).toThrow("PRIVATE_CONFIGURATION_REFUSED");
  expect(()=>readRepositoryFile(fixture.root,".ENV.EXAMPLE")).toThrow("AMBIGUOUS_ENV_SOURCE_PATH");
  mkdirSync(join(fixture.root,".claude"));renameSync(join(fixture.root,"lib"),join(fixture.root,".claude","original-lib"));
  symlinkSync(join(fixture.root,".claude","original-lib"),join(fixture.root,"lib"),process.platform==="win32"?"junction":"dir");
  expect(()=>readRepositoryFile(fixture.root,"lib/control.ts")).toThrow("SOURCE_SYMLINK_REFUSED");
 },60_000);
 it("does not exclude arbitrary Gitlinks under the historical worktrees directory",()=>{
  const fixture=sourceFixture("iway");
  fixture.git("update-index","--add","--cacheinfo",`160000,${fixture.source},.worktrees/unreviewed`);fixture.git("commit","--quiet","-m","Synthetic unreviewed Gitlink");
  expect(()=>snapshotSource(fixture.root,fixture.git("rev-parse","HEAD"),{kind:"iway"})).toThrow("UNREVIEWED_SOURCE_GITLINK");
 },60_000);
 it("refuses env-disguised executable files and directories instead of silently excluding them",()=>{
  for(const file of[".env.payload.mjs","lib/.env.tools/worker.mjs",".ENV.payload.mjs","lib/.ENV.tools/worker.mjs"]){
   const fixture=sourceFixture();fixture.write(file,"// Synthetic executable source, not dotenv configuration.\n");
   fixture.git("add","--force",file);fixture.git("commit","--quiet","-m","Synthetic env-disguised source");
   expect(()=>snapshotSource(fixture.root,fixture.git("rev-parse","HEAD"))).toThrow("AMBIGUOUS_ENV_SOURCE_PATH");
  }
 },60_000);
 it("detects ignored executable source without relying on repository or global ignore rules",()=>{
  for(const file of["lib/hidden.mjs",".env.payload.mjs","lib/.env.tools/worker.mjs"]){
   const fixture=sourceFixture(),snapshot=snapshotSource(fixture.root,fixture.source);
   fixture.write(".git/info/exclude","lib/hidden.mjs\n.env.*\nlib/.env.tools/\n");
   fixture.write(file,"// Synthetic ignored executable source.\n");
   expect(()=>verifySource(fixture.root,snapshot)).toThrow(file==="lib/hidden.mjs"?"UNTRACKED_SOURCE_REFUSED":"AMBIGUOUS_ENV_SOURCE_PATH");
  }
 },60_000);
});
