// Read-only candidate preparation. This tool never grants T28/T32 acceptance.
import {existsSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {createConnection} from "node:net";
import {readRepositoryFile,verifySource} from "./candidate-source.mjs";

const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
const pin=value=>typeof value==="string"&&/^[a-f0-9]{40}$/.test(value);
function refuse(code,sourceDiagnostic){const error=new Error(code);error.code=code;error.sourceDiagnostic=sourceDiagnostic;throw error;}
function requireValue(condition,code,sourceDiagnostic){if(!condition)refuse(code,sourceDiagnostic);}
function git(directory,args){
 try{return execFileSync("git",["-c","core.fsmonitor=false",...args],{cwd:directory,encoding:"utf8",timeout:30000,maxBuffer:131072,windowsHide:true,stdio:["ignore","pipe","pipe"],env:{...process.env,GIT_OPTIONAL_LOCKS:"0"}}).trim();}
 catch{refuse("SOURCE_GIT_FAILURE");}
}
function jsonFile(workspace,file){return JSON.parse(readRepositoryFile(workspace,file).toString("utf8").replace(/^\uFEFF/,""));}

export const acceptanceStatus=Object.freeze({status:"BLOCKED",t28:"NOT RUN",t32:"PARTIAL/UNACCEPTED",production:"NO-GO",acceptanceGranted:false});

/** Source inspection only. A complete match cannot supply Auth or human proof. */
export function inspectPreflightSources({workspace,iwayWorkspace,manifest}){
 requireValue(manifest&&[7,8].includes(manifest.version),"UNSUPPORTED_RELEASE_MANIFEST");
 const expected=manifest.cybergents?.implementationCandidate,expectedIway=manifest.iway?.commit;
 requireValue(pin(expected)&&pin(expectedIway),"INVALID_SOURCE_PIN");
 const observed=git(workspace,["rev-parse","HEAD"]),observedIway=git(iwayWorkspace,["rev-parse","HEAD"]);
 let descendant=false;try{git(workspace,["merge-base","--is-ancestor",expected,"HEAD"]);descendant=true;}catch{ /* An unrelated checkout remains blocked. */ }
 const diagnostic={expectedCybergentsImplementation:expected,observedCybergentsHead:observed,expectedImplementationIsAncestor:descendant,
  expectedIwayImplementation:expectedIway,observedIwayHead:observedIway};
 requireValue(descendant&&observedIway===expectedIway,"FROZEN_SOURCE_MISMATCH",diagnostic);
 if(manifest.version===7){
  const verify=list=>{
   requireValue(Array.isArray(list)&&list.length>0&&list.length<=10000,"MISSING_MANIFEST_DIGESTS",diagnostic);
   requireValue(new Set(list.map(entry=>entry.file)).size===list.length,"INVALID_MANIFEST_PATH",diagnostic);
   return list.map(entry=>{
    requireValue(typeof entry.normalizedLfSha256==="string"&&/^[a-f0-9]{64}$/.test(entry.normalizedLfSha256),"MISSING_MANIFEST_DIGESTS",diagnostic);
    const bytes=readRepositoryFile(workspace,entry.file);new TextDecoder("utf-8",{fatal:true}).decode(bytes);
    const actual=hash(Buffer.from(bytes.toString("utf8").replaceAll("\r\n","\n"))),frozenDigestMatched=actual===entry.normalizedLfSha256;
    const packaging=entry.file===".gitattributes"&&Array.isArray(manifest.finalHandoff?.nonRuntimePackagingFiles)?manifest.finalHandoff.nonRuntimePackagingFiles.filter(item=>item.file===".gitattributes"):[];
    requireValue(packaging.length<=1,"INVALID_MANIFEST_PATH",diagnostic);
    const packagingDigestMatched=packaging.length===1&&/^[a-f0-9]{64}$/.test(packaging[0].normalizedLfSha256)&&actual===packaging[0].normalizedLfSha256;
    return{file:entry.file,matched:frozenDigestMatched||packagingDigestMatched,frozenDigestMatched,explicitNonRuntimePackagingOverride:!frozenDigestMatched&&packagingDigestMatched};
   });
  };
  const sources=verify(manifest.reviewedChangedSource),migrations=verify(manifest.migrations);
  diagnostic.mismatchedFiles=[...sources,...migrations].filter(entry=>!entry.matched).map(entry=>entry.file);
  requireValue(diagnostic.mismatchedFiles.length===0,"FROZEN_SOURCE_MISMATCH",diagnostic);
  return{...diagnostic,manifestVersion:7,headIsFrozenImplementation:observed===expected,
   reviewedSourceEntries:sources.length,matchingFrozenSourceEntries:sources.filter(entry=>entry.frozenDigestMatched).length,
   matchingReviewedEntriesIncludingExplicitPackaging:sources.filter(entry=>entry.matched).length,explicitNonRuntimePackagingOverrides:sources.filter(entry=>entry.explicitNonRuntimePackagingOverride).map(entry=>entry.file),
   migrationEntries:migrations.length,matchingMigrationEntries:migrations.filter(entry=>entry.matched).length,
   inventoryCoverage:"LEGACY_ENUMERATED_ONLY",binaryAssetsVerified:false,currentCandidateSourceReady:false,
   limitation:"Historical v7 checks only its enumerated text paths. It cannot establish complete current source, additional migrations or binary identity. Auth/MFA, humans, T32 and release remain separate."};
 }
 const inventory=manifest.sourceInventories;
 requireValue(inventory?.cybergents?.kind==="cybergents"&&inventory?.iway?.kind==="iway"&&inventory.cybergents.source===expected&&inventory.iway.source===expectedIway,"INVALID_SOURCE_INVENTORY",diagnostic);
 const cybergents=verifySource(workspace,inventory.cybergents),iway=verifySource(iwayWorkspace,inventory.iway);
 const sources=inventory.cybergents.entries.filter(entry=>entry.normalizedLfSha256),assets=inventory.cybergents.entries.filter(entry=>!entry.normalizedLfSha256);
 requireValue(manifest.migrationCount===inventory.cybergents.migrations.length&&same(manifest.migrations,inventory.cybergents.migrations),"MIGRATION_INVENTORY_MISMATCH",diagnostic);
 if(manifest.reviewedChangedSource!==undefined)requireValue(same(manifest.reviewedChangedSource,sources),"SOURCE_INVENTORY_MISMATCH",diagnostic);
 if(manifest.binaryAssets!==undefined)requireValue(same(manifest.binaryAssets,assets),"SOURCE_INVENTORY_MISMATCH",diagnostic);
 const actualSdk=jsonFile(workspace,"sdk/package.json");requireValue(actualSdk.version===manifest.sdk?.version,"SDK_VERSION_MISMATCH",diagnostic);
 return{...diagnostic,manifestVersion:8,headIsFrozenImplementation:observed===expected,
  reviewedSourceEntries:cybergents.textFiles,matchingFrozenSourceEntries:cybergents.textFiles,
  matchingReviewedEntriesIncludingExplicitPackaging:cybergents.textFiles,explicitNonRuntimePackagingOverrides:[],
  binaryAssets:cybergents.binaryFiles,binaryAssetsVerified:true,migrationEntries:cybergents.migrationEntries,matchingMigrationEntries:cybergents.migrationEntries,
  inventoryCoverage:cybergents.inventoryCoverage,currentCandidateSourceReady:true,
  sourceDigest:cybergents.sourceDigest,migrationDigest:cybergents.migrationDigest,
  iwaySourceFiles:iway.sourceFiles,iwayBinaryAssets:iway.binaryFiles,iwayExcludedHistoricalGitlinks:iway.excludedGitlinks,
  limitation:"Complete candidate Git/source identity only. No earlier suite or hosted result is relabeled as this candidate; actual Auth/MFA, humans, independent T32 and release evidence remain required."};
}

const usage=`Usage: node scripts/t28-preflight.mjs [--workspace=<Cybergents checkout>] [--iway=<I-WAY checkout>] [--auth-workdir=<existing local Auth directory>] [--auth-port=<loopback port>]
Read-only: inspect historical v7 or complete v8 candidate source/SDK and loopback TCP listeners.
Never loads .env files, prints secrets, starts services, signs in or verifies MFA.
Exit 0: help. Exit 2: source inspection completed; Auth/human acceptance stays BLOCKED.
Exit 1: invalid input, source inventory mismatch or tool failure.
`;
function probe(port){return new Promise(done=>{
 const socket=createConnection({host:"127.0.0.1",port});let finished=false;
 const finish=listening=>{if(finished)return;finished=true;socket.destroy();done({host:"127.0.0.1",port,listening,meaning:listening?"TCP listener only; service identity/Auth/MFA unverified":"No listener observed"});};
 socket.setTimeout(800);socket.once("connect",()=>finish(true));socket.once("error",()=>finish(false));socket.once("timeout",()=>finish(false));
});}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes("--help")){if(args.length!==1){console.error("Invalid arguments. Use --help.");process.exitCode=1;return;}console.log(usage);return;}
 const defaults={workspace:resolve(dirname(fileURLToPath(import.meta.url)),".."),iway:resolve(dirname(fileURLToPath(import.meta.url)),"../../iway-integration"),"auth-workdir":null,"auth-port":"54321"},seen=new Set();
 for(const arg of args){const match=/^--(workspace|iway|auth-workdir|auth-port)=(.+)$/.exec(arg);if(!match||seen.has(match[1])||match[2].includes("\0")){console.error("Invalid arguments. Use --help.");process.exitCode=1;return;}seen.add(match[1]);defaults[match[1]]=match[2];}
 if(!/^[0-9]{1,5}$/.test(defaults["auth-port"])||Number(defaults["auth-port"])<1||Number(defaults["auth-port"])>65535){console.error("Invalid loopback port.");process.exitCode=1;return;}
 const workspace=resolve(defaults.workspace),iwayWorkspace=resolve(defaults.iway),authDirectory=resolve(defaults["auth-workdir"]??workspace);
 try{
  const manifestBytes=readRepositoryFile(workspace,"docs/rc1/RC04_RELEASE_MANIFEST.json"),manifest=JSON.parse(manifestBytes.toString("utf8").replace(/^\uFEFF/,""));
  const source=inspectPreflightSources({workspace,iwayWorkspace,manifest});
  execFileSync(process.execPath,[resolve(workspace,"scripts/build-connector-sdk.mjs"),"--check",`--iway=${iwayWorkspace}`],{cwd:workspace,encoding:"utf8",timeout:15000,maxBuffer:131072,windowsHide:true,stdio:["ignore","pipe","pipe"]});
  const ports=[...new Set([3000,4180,Number(defaults["auth-port"]),54322,54323,54324,55439])],listeners=await Promise.all(ports.map(probe));
  const names=["NEXT_PUBLIC_SITE_URL","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_ANON_KEY","SUPABASE_SERVICE_ROLE_KEY","CG_HASH_PEPPER","CG_PASSPORT_SIGNING_KEYS","CG_RELIABILITY_SECRET","CG_FENCING_CONNECTORS"];
  const configurationPresent=["supabase/config.toml","supabase/config.jsonc"].some(file=>existsSync(resolve(authDirectory,file)));
  console.log(JSON.stringify({format:"cybergents-t28-read-only-preflight",version:2,recordedAt:new Date().toISOString(),...acceptanceStatus,
   executionBoundary:{readOnly:true,servicesStarted:false,infrastructureCreated:false,secretFilesRead:false,authAttempted:false,mfaAttempted:false,hostedAccessed:false},
   source:{...source,manifestRawSha256:hash(manifestBytes),sdkCheck:"PASS",sdkVersion:manifest.sdk?.version,wireVersion:manifest.executionClaim?.wireVersion},
   runtime:{node:process.version,platform:process.platform},environment:names.map(name=>({name,presentInCurrentProcess:Boolean(process.env[name]),valuesPrinted:false})),
   localAuth:{configurationPresent,conventionalLoopbackProbes:listeners,availability:configurationPresent&&listeners.some(item=>item.port===Number(defaults["auth-port"])&&item.listening)?"LOCAL_LISTENER_UNVERIFIED":"NO_APPROVED_LOCAL_PROVIDER_DEMONSTRATED",actualLocalProviderVerification:"NOT RUN",hostedProviderVerification:"BLOCKED",actualHumanUat:"NOT RUN"},
   ownerActions:["Use the approved isolated environment and restore scoped access through its owner; do not select or repurpose another application's backend.","Appoint actual business owner, operator and distinct approvers; independently enroll authenticators and execute the signed runbooks.","Retain actual Auth/MFA, independent T32 and human acceptance evidence for the exact candidate before changing any release decision."],
   limitations:["TCP listeners, source identity and SDK equality do not prove login, MFA, tenant isolation, business mutation, human acceptance or hosted operation.","No .env file is loaded. Current-process variable presence does not prove usable or correctly scoped credentials.","This tool never accepts T28/T32 or clears a release gate."]},null,2));
  process.exitCode=2;
 }catch(error){
  const known=["UNSUPPORTED_RELEASE_MANIFEST","INVALID_SOURCE_PIN","INVALID_SOURCE_INVENTORY","MISSING_MANIFEST_DIGESTS","INVALID_MANIFEST_PATH","FROZEN_SOURCE_MISMATCH","MIGRATION_INVENTORY_MISMATCH","SOURCE_INVENTORY_MISMATCH","SDK_VERSION_MISMATCH","SOURCE_GIT_FAILURE","INVALID_SOURCE_KIND","INVALID_SOURCE_PATH","SOURCE_PATH_ESCAPE","PRIVATE_CONFIGURATION_REFUSED","AMBIGUOUS_ENV_SOURCE_PATH","SOURCE_SYMLINK_REFUSED","SOURCE_FILE_LIMIT","SOURCE_CHANGED_DURING_READ","SOURCE_FILE_COUNT_LIMIT","SOURCE_TOTAL_SIZE_LIMIT","INVALID_GIT_TREE","UNREVIEWED_SOURCE_GITLINK","SOURCE_SYMLINK_OR_MODE_REFUSED","SOURCE_PATH_COLLISION","INVALID_GIT_BLOB","INVALID_MIGRATION_SOURCE","CANDIDATE_NOT_ANCESTOR","CANDIDATE_SOURCE_TREE_CHANGED","INVALID_GIT_INDEX","DIRTY_SOURCE_INDEX","UNTRACKED_SOURCE_REFUSED","WORKING_SOURCE_CHANGED","SOURCE_VERIFICATION_DEADLINE","INVALID_SOURCE_ENCODING"];
  console.error(JSON.stringify({...acceptanceStatus,code:known.includes(error?.code)?error.code:"LOCAL_PREFLIGHT_INPUT_OR_TOOL_FAILURE",sourceDiagnostic:error?.sourceDiagnostic,actualLocalProviderVerification:"NOT RUN",hostedAccessed:false,secretsPrinted:false}));process.exitCode=1;
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
