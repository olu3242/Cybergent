import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {basename,dirname,join,resolve,sep} from "node:path";
import {tmpdir} from "node:os";
import {createHash} from "node:crypto";
import {snapshotSource} from "../scripts/candidate-source.mjs";

const roots=new Set<string>();
export function sourceFixture(kind:"cybergents"|"iway"="cybergents"){
 const root=mkdtempSync(join(tmpdir(),"cybergents-source-fixture-"));roots.add(root);
 const git=(...args:string[])=>execFileSync("git",["-c","core.fsmonitor=false",...args],{cwd:root,encoding:"utf8",windowsHide:true,timeout:30000,stdio:["pipe","pipe","pipe"]}).trim();
 const write=(file:string,body:string|Uint8Array)=>{const path=resolve(root,file);if(!path.startsWith(root+sep))throw new Error("Fixture path escape");mkdirSync(dirname(path),{recursive:true});writeFileSync(path,body);};
 git("init","--quiet");git("config","user.name","Synthetic source fixture");git("config","user.email","source-fixture@example.invalid");git("config","commit.gpgsign","false");git("config","core.autocrlf","false");git("config","core.hooksPath",join(root,".git","no-hooks"));
 write("README.md","Synthetic source identity fixture; no external services.\n");
 const control="export const synthetic = true;\n";
 const adapter='export const fixtureHeaders = {"cg-contract":"3","cg-adapter":"cybergents-adapter/3"};\n';
 const fence='export const fixtureFenceDomains = ["CG-FENCE/3","CG-FENCE-ACK/3"];\n';
 const operations='export const fixtureControlDomains = ["CG-CONFORMANCE/1","CG-CONFORMANCE-ACK/1","CG-RECOVERY/1","CG-RECOVERY-ACK/1"];\n';
 const sourceFiles={"lib/control.ts":control,"lib/integrations/cybergents-adapter.ts":adapter,"lib/integrations/fencing-protocol.ts":fence,"lib/integrations/operations-protocol.ts":operations};
 const sourceManifest=JSON.stringify({type:"generated-cybergents-sdk",version:1,sources:Object.fromEntries(Object.entries(sourceFiles).map(([file,body])=>[file,createHash("sha256").update(body).digest("hex")]))})+"\n";
 const generated={"cybergents-adapter.mjs":adapter,"fencing-protocol.mjs":fence,"operations-protocol.mjs":operations,"source-manifest.json":sourceManifest};
 if(kind==="cybergents"){
  for(const [file,body]of Object.entries(sourceFiles))write(file,body);
  for(const [file,body]of Object.entries(generated))write("sdk/"+file,body);
  write("brand/colors.json",'{"synthetic":"#000000"}\n');
  write("public/proof.bin",Uint8Array.from([0,255,128,13,10,7]));
  write("supabase/migrations/20261230000001_fixture.sql","select 1;\n");
  write("supabase/config.toml",'project_id = "synthetic-provider-unverified"\n');
  write(".env.example","CG_SYNTHETIC_ONLY=true\n");
  write("sdk/package.json",JSON.stringify({name:"synthetic-sdk-fixture",version:"0.4.0"})+"\n");
  // This fixture checker only allows the CLI classification test to reach its
  // fixed BLOCKED result. It is not SDK, authentication or hosted evidence.
  write("scripts/build-connector-sdk.mjs","// Synthetic test fixture, no SDK certification.\nprocess.exit(0);\n");
 }else{
  write("server/operations.mjs","// Synthetic pinned downstream source, no business operations.\n");
  for(const [file,body]of Object.entries(generated))write("server/vendor/cybergents/"+file,body);
 }
 const commit=(message="Synthetic source fixture")=>{git("add","--all");git("commit","--quiet","-m",message);return git("rev-parse","HEAD");};
 const source=commit();return{root,kind,git,write,commit,source};
}
export function sourcePair(){
 const cybergents=sourceFixture(),iway=sourceFixture("iway");
 const cybergentsInventory=snapshotSource(cybergents.root,cybergents.source,{kind:"cybergents"});
 const iwayInventory=snapshotSource(iway.root,iway.source,{kind:"iway"});
 const manifest={type:"cybergents-release-candidate",version:8,
  cybergents:{implementationCandidate:cybergents.source},iway:{commit:iway.source},sdk:{version:"0.4.0"},executionClaim:{wireVersion:3},
  sourceInventories:{cybergents:cybergentsInventory,iway:iwayInventory},
  reviewedChangedSource:cybergentsInventory.entries.filter(entry=>entry.normalizedLfSha256),binaryAssets:cybergentsInventory.entries.filter(entry=>!entry.normalizedLfSha256),
  migrationCount:cybergentsInventory.migrations.length,migrations:cybergentsInventory.migrations,
  production:{status:"NO-GO",T28:"NOT RUN",T32:"PARTIAL/UNACCEPTED"}};
 return{cybergents,iway,manifest};
}
export function cleanupSourceFixtures(){
 const temporaryBase=resolve(tmpdir())+sep;
 for(const root of roots){const target=resolve(root);if(!target.startsWith(temporaryBase)||!basename(target).startsWith("cybergents-source-fixture-"))throw new Error("Refusing unsafe fixture cleanup");rmSync(target,{recursive:true,force:true});}
 roots.clear();
}
