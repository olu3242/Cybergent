// Reusable offline source preparation. No result here accepts a release gate.
import {createHash} from "node:crypto";
import {closeSync,constants,lstatSync,openSync,realpathSync,writeFileSync} from "node:fs";
import {dirname,isAbsolute,relative,resolve,win32} from "node:path";
import {fileURLToPath} from "node:url";
import {readRepositoryFile,snapshotSource,verifySource} from "./candidate-source.mjs";

const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
const pin=value=>typeof value==="string"&&/^[a-f0-9]{40}$/.test(value);
const within=(base,target)=>{const part=relative(base,target);return part===""||(!isAbsolute(part)&&part!==".."&&!part.startsWith("../")&&!part.startsWith("..\\"));};
function refuse(code){const error=new Error(code);error.code=code;throw error;}
function requireValue(condition,code){if(!condition)refuse(code);}
function json(workspace,file){return JSON.parse(readRepositoryFile(workspace,file).toString("utf8").replace(/^\uFEFF/,""));}
function entry(inventory,file){const value=inventory.entries.find(item=>item.file===file);requireValue(Boolean(value),"CANDIDATE_SDK_SOURCE_MISSING");return value;}
function text(workspace,file){const bytes=readRepositoryFile(workspace,file);new TextDecoder("utf-8",{fatal:true}).decode(bytes);return bytes.toString("utf8");}
function oneVersion(value,pattern){const versions=[...new Set([...value.matchAll(pattern)].map(match=>Number(match[1])))];requireValue(versions.length===1&&Number.isSafeInteger(versions[0]),"CANDIDATE_PROTOCOL_AMBIGUOUS");return versions[0];}

function sdkMetadata(workspace,iwayWorkspace,cybergents,iway){
 const packageFile="sdk/package.json",manifestFile="sdk/source-manifest.json";
 const sdk=json(workspace,packageFile),sourceManifest=json(workspace,manifestFile),vendorManifest=json(iwayWorkspace,"server/vendor/cybergents/source-manifest.json");
 requireValue(typeof sdk.version==="string"&&/^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/.test(sdk.version),"INVALID_CANDIDATE_SDK_VERSION");
 requireValue(sdk.version==="0.4.0","CANDIDATE_SDK_VERSION_CHANGED");
 requireValue(sourceManifest.type==="generated-cybergents-sdk"&&sourceManifest.version===1&&sourceManifest.sources&&typeof sourceManifest.sources==="object"&&!Array.isArray(sourceManifest.sources),"INVALID_CANDIDATE_SDK_MANIFEST");
 const sourceEntries=Object.entries(sourceManifest.sources);requireValue(sourceEntries.length>0&&sourceEntries.length<=10000,"INVALID_CANDIDATE_SDK_MANIFEST");
 for(const [file,digest]of sourceEntries)requireValue(typeof digest==="string"&&/^[a-f0-9]{64}$/.test(digest)&&entry(cybergents,file).normalizedLfSha256===digest,"CANDIDATE_SDK_SOURCE_CHANGED");
 requireValue(same(sourceManifest,vendorManifest),"CANDIDATE_SDK_VENDOR_MISMATCH");
 const generated=cybergents.entries.filter(item=>item.file.startsWith("sdk/")&&item.file!==packageFile);
 const vendored=iway.entries.filter(item=>item.file.startsWith("server/vendor/cybergents/"));
 requireValue(generated.length>0&&generated.length===vendored.length,"CANDIDATE_SDK_VENDOR_MISMATCH");
 for(const file of generated){const downstream=entry(iway,"server/vendor/cybergents/"+file.file.slice(4));requireValue((file.normalizedLfSha256??file.sha256)===(downstream.normalizedLfSha256??downstream.sha256),"CANDIDATE_SDK_VENDOR_MISMATCH");}
 const adapterSource="lib/integrations/cybergents-adapter.ts",adapterGenerated="sdk/cybergents-adapter.mjs";
 const fenceSource="lib/integrations/fencing-protocol.ts",fenceGenerated="sdk/fencing-protocol.mjs";
 const controlSource="lib/integrations/operations-protocol.ts",controlGenerated="sdk/operations-protocol.mjs";
 const adapter=value=>{
  const wire=oneVersion(value,/["']cg-contract["']\s*:\s*["']([0-9]+)["']/g),label=oneVersion(value,/cybergents-adapter\/([0-9]+)/g);
  requireValue(wire===label,"CANDIDATE_PROTOCOL_AMBIGUOUS");return wire;
 };
 const wire=adapter(text(workspace,adapterSource)),generatedWire=adapter(text(workspace,adapterGenerated));
 const fence=oneVersion(text(workspace,fenceSource),/CG-FENCE(?:-ACK)?\/([0-9]+)/g),generatedFence=oneVersion(text(workspace,fenceGenerated),/CG-FENCE(?:-ACK)?\/([0-9]+)/g);
 const control=oneVersion(text(workspace,controlSource),/CG-(?:CONFORMANCE|CONFORMANCE-ACK|RECOVERY|RECOVERY-ACK)\/([0-9]+)/g),generatedControl=oneVersion(text(workspace,controlGenerated),/CG-(?:CONFORMANCE|CONFORMANCE-ACK|RECOVERY|RECOVERY-ACK)\/([0-9]+)/g);
 requireValue(wire===3&&generatedWire===wire&&fence===3&&generatedFence===fence&&control===1&&generatedControl===control,"CANDIDATE_PROTOCOL_CHANGED");
 return{sdk:{version:sdk.version,package:entry(cybergents,packageFile),sourceManifest:entry(cybergents,manifestFile),vendorSourceEquality:true,
   regeneration:"NOT EXECUTED by source preparation; actual SDK generation/check remains separately evidenced"},
  executionClaim:{wireVersion:wire,fencingContractVersion:fence,controlProtocolVersion:control,
   source:[adapterSource,adapterGenerated,fenceSource,fenceGenerated,controlSource,controlGenerated].map(file=>entry(cybergents,file)),
   scope:"Versions read from current source and generated SDK literals; no execution or acceptance authority"}};
}

/** Prepare a v8 manifest from explicit frozen sources; no files are written. */
export function prepareCandidate({workspace,source,iwayWorkspace,iwaySource,historicalManifest}){
 requireValue(pin(source)&&pin(iwaySource),"INVALID_SOURCE_PIN");
 const cybergents=snapshotSource(workspace,source,{kind:"cybergents"}),iway=snapshotSource(iwayWorkspace,iwaySource,{kind:"iway"});
 const sdk=sdkMetadata(workspace,iwayWorkspace,cybergents,iway);
 let historicalVerification=null;
 if(historicalManifest!==undefined){
  requireValue(typeof historicalManifest==="string"&&historicalManifest.startsWith("docs/rc1/")&&historicalManifest.endsWith(".json"),"INVALID_HISTORICAL_REFERENCE");
  const bytes=readRepositoryFile(workspace,historicalManifest);
  historicalVerification={manifest:{file:historicalManifest,bytes:bytes.length,sha256:hash(bytes)},scope:"Historical bytes referenced only; no test, hosting, human, independent or acceptance result imported"};
 }
 const cybergentsCheck=verifySource(workspace,cybergents),iwayCheck=verifySource(iwayWorkspace,iway);
 requireValue(iwayCheck.observedHead===iwaySource,"IWAY_EXACT_PIN_REQUIRED");
 return{type:"cybergents-release-candidate",version:8,recordedAt:new Date().toISOString(),
  preparation:"SOURCE PREPARATION ONLY; no test, deployment, Auth/MFA, human, independent, pilot or production acceptance claim",
  cybergents:{repository:"olu3242/Cybergent",implementationCandidate:source,observedPreparationHead:cybergentsCheck.observedHead},
  iway:{repository:"olu3242/I-WAY",commit:iwaySource,historicalUnmaterializedGitlinks:iway.excludedGitlinks},...sdk,
  sourceInventories:{cybergents,iway},reviewedChangedSource:cybergents.entries.filter(item=>item.normalizedLfSha256),binaryAssets:cybergents.entries.filter(item=>!item.normalizedLfSha256),
  migrationCount:cybergents.migrations.length,migrations:cybergents.migrations,migrationDigest:cybergents.migrationDigest,
  sourcePreparation:{cybergents:cybergentsCheck,iway:iwayCheck,acceptanceGranted:false},historicalVerification,
  verification:{tests:"NOT RECORDED BY SOURCE PREPARATION",ci:"NOT RECORDED BY SOURCE PREPARATION",deployedApplication:"UNVERIFIED BY THIS TOOL",hostedBackend:"BLOCKED",actualAuthMfa:"NOT RUN",actualHuman:"NOT RUN",independentSecurity:"NOT RUN"},
  production:{status:"NO-GO",pilot:"NO-GO",liveEnforcement:"NO-GO",hostedBackend:"BLOCKED",T28:"NOT RUN",T32:"PARTIAL/UNACCEPTED"},
  mergeAuthorization:{authorized:false},digestEncoding:"Git/raw binary SHA256; text also has normalized-LF SHA256. Historical receipts are never normalized."};
}

function outputTarget(workspace,output){
 requireValue(typeof output==="string"&&output.length<=2048&&!isAbsolute(output)&&!win32.isAbsolute(output)&&!/[\\\u0000-\u001f\u007f:]/.test(output)&&output.endsWith(".json"),"INVALID_CANDIDATE_OUTPUT");
 requireValue(output.startsWith("docs/rc1/")||output.startsWith(".verification/"),"CANDIDATE_OUTPUT_ESCAPE");
 const parts=output.split("/");requireValue(parts.every(part=>part!==""&&part!=="."&&part!==".."&&!/[. ]$/.test(part)&&!/^\.env(?:$|\.)/i.test(part)&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)&&part.toLowerCase()!==".git"),"INVALID_CANDIDATE_OUTPUT");
 const root=realpathSync(resolve(workspace)),target=resolve(root,output);requireValue(within(root,target),"CANDIDATE_OUTPUT_ESCAPE");
 let current=root;
 for(const part of parts.slice(0,-1)){current=resolve(current,part);const stat=lstatSync(current);requireValue(stat.isDirectory()&&!stat.isSymbolicLink()&&within(root,realpathSync(current)),"CANDIDATE_OUTPUT_PARENT_REFUSED");}
 try{lstatSync(target);refuse("CANDIDATE_OUTPUT_EXISTS");}catch(error){if(error.code!=="ENOENT")throw error;}
 return target;
}

/** Write one new manifest into an existing regular evidence parent. */
export function writeCandidate(options){
 const {workspace,output}=options;outputTarget(workspace,output);
 const manifest=prepareCandidate(options),bytes=Buffer.from(JSON.stringify(manifest,null,2)+"\n");
 requireValue(bytes.length<=16*1024*1024,"CANDIDATE_MANIFEST_SIZE_LIMIT");
 const target=outputTarget(workspace,output),flags=constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|(process.platform!=="win32"?(constants.O_NOFOLLOW??0):0);
 let descriptor;try{descriptor=openSync(target,flags,0o600);}catch(error){if(error.code==="EEXIST")refuse("CANDIDATE_OUTPUT_EXISTS");throw error;}
 try{writeFileSync(descriptor,bytes);}finally{closeSync(descriptor);}
 return{file:output,bytes:bytes.length,sha256:hash(bytes),source:manifest.cybergents.implementationCandidate,iwaySource:manifest.iway.commit,migrationCount:manifest.migrationCount,status:"PREPARED_SOURCE_ONLY",acceptanceGranted:false};
}

const usage=`Usage: node scripts/prepare-release-candidate.mjs --source=<full SHA> --iway-source=<full SHA> --iway=<existing checkout> --output=<new docs/rc1/...json or .verification/...json> [--workspace=<Cybergents checkout>] [--historical-manifest=<docs/rc1/...json>]
Offline source preparation only. Existing regular output parent required; no overwrite, autofetch, .env reads, CI, services, network or acceptance.
Historical manifests are byte references only. T28 NOT RUN; T32 PARTIAL/UNACCEPTED; pilot/live/production NO-GO.
`;
function main(){
 try{
  const args=process.argv.slice(2);if(args.length===1&&args[0]==="--help"){console.log(usage);return;}
  const values={},allowed=new Set(["workspace","source","iway-source","iway","output","historical-manifest"]);
  for(const arg of args){const match=/^--([a-z-]+)=(.+)$/.exec(arg);requireValue(match&&allowed.has(match[1])&&!(match[1]in values)&&!match[2].includes("\0"),"INVALID_CANDIDATE_ARGUMENTS");values[match[1]]=match[2];}
  requireValue(["source","iway-source","iway","output"].every(key=>typeof values[key]==="string"),"MISSING_CANDIDATE_ARGUMENTS");
  const result=writeCandidate({workspace:values.workspace??resolve(dirname(fileURLToPath(import.meta.url)),".."),source:values.source,iwayWorkspace:values.iway,iwaySource:values["iway-source"],output:values.output,...(values["historical-manifest"]?{historicalManifest:values["historical-manifest"]}:{})});
  console.log(JSON.stringify(result));
 }catch(error){console.error(JSON.stringify({status:"BLOCKED",code:typeof error?.code==="string"&&/^[A-Z_]{3,80}$/.test(error.code)?error.code:"CANDIDATE_PREPARATION_FAILED",acceptanceGranted:false}));process.exitCode=1;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
