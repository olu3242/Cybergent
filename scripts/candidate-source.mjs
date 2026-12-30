// Candidate preparation only. Hashes establish source identity, never acceptance.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {constants,closeSync,fstatSync,lstatSync,openSync,readSync,realpathSync} from "node:fs";
import {isAbsolute,relative,resolve,win32} from "node:path";

const MAX_FILES=10000,MAX_FILE_BYTES=32*1024*1024,MAX_TOTAL_BYTES=256*1024*1024,MAX_TREE_BYTES=32*1024*1024;
const MAX_GIT_MS=30000,MAX_VERIFICATION_MS=90000;
const historicalIwayGitlinks=new Map([
 [".worktrees/b245-b256","f642c5c9cb15ecd07555c7cdb5823e05a8c83d84"],
 [".worktrees/hosted-registration","6e5bd903f1e7cc041e712e483a02a7b1353c4ed2"],
 [".worktrees/sop-b16","b1d28418048f92b181d30ca1dde7f9f7e6f35212"]
]);
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const digest=value=>hash(Buffer.from(JSON.stringify(value)));
const compare=(left,right)=>left.file<right.file?-1:left.file>right.file?1:0;
const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
const within=(base,target)=>{const part=relative(base,target);return part===""||(!isAbsolute(part)&&part!==".."&&!part.startsWith("../")&&!part.startsWith("..\\"));};
function refuse(code){const error=new Error(code);error.code=code;throw error;}
function requireValue(condition,code){if(!condition)refuse(code);}
function kindValue(kind){requireValue(kind==="cybergents"||kind==="iway","INVALID_SOURCE_KIND");return kind;}
function sourceValue(source){requireValue(typeof source==="string"&&/^[a-f0-9]{40}$/.test(source),"INVALID_SOURCE_PIN");return source;}
function safeName(file){
 requireValue(typeof file==="string"&&file.length>0&&file.length<=2048&&!isAbsolute(file)&&!win32.isAbsolute(file)&&!/[\\\u0000-\u001f\u007f:]/.test(file),"INVALID_SOURCE_PATH");
 const parts=file.split("/");
 requireValue(parts.every(part=>part!==""&&part!=="."&&part!==".."&&!/[. ]$/.test(part)&&! /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)&&part.toLowerCase()!==".git"),"INVALID_SOURCE_PATH");
 return file;
}
const dotenvLeaves=new Set([".env",".env.local",".env.development",".env.development.local",".env.production",".env.production.local",".env.test",".env.test.local"]);
const envLike=part=>/^\.env(?:$|\.)/i.test(part);
function privateConfiguration(file,{directory=false}={}){
 const parts=file.split("/"),parents=directory?parts:parts.slice(0,-1),leaf=parts.at(-1);
 requireValue(!parents.some(envLike),"AMBIGUOUS_ENV_SOURCE_PATH");
 if(file===".env.example")return false;
 if(!envLike(leaf))return false;
 requireValue(dotenvLeaves.has(leaf.toLowerCase()),"AMBIGUOUS_ENV_SOURCE_PATH");return true;
}
function selected(file){safeName(file);return !/^(?:docs|\.claude|\.codex)\//.test(file)&&!privateConfiguration(file);}
function rootDirectory(workspace){const root=realpathSync(resolve(workspace));requireValue(lstatSync(root).isDirectory(),"INVALID_WORKSPACE");return root;}
function git(root,args,{input,maxBuffer=MAX_TREE_BYTES}={}){
 try{return execFileSync("git",["-c","core.fsmonitor=false",...args],{cwd:root,input,timeout:MAX_GIT_MS,maxBuffer,windowsHide:true,stdio:["pipe","pipe","pipe"],env:{...process.env,GIT_OPTIONAL_LOCKS:"0"}});}
 catch{refuse("SOURCE_GIT_FAILURE");}
}
function utf8(bytes){try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{refuse("INVALID_SOURCE_ENCODING");}}
function gitText(root,args){return utf8(git(root,args)).trim();}

/** Read a named regular repository file without loading environment files. */
export function readRepositoryFile(workspace,file,{maxBytes=MAX_FILE_BYTES}={}){
 const root=rootDirectory(workspace);safeName(file);requireValue(!privateConfiguration(file),"PRIVATE_CONFIGURATION_REFUSED");
 requireValue(Number.isSafeInteger(maxBytes)&&maxBytes>=0&&maxBytes<=MAX_FILE_BYTES,"INVALID_SOURCE_LIMIT");
 const target=resolve(root,file);requireValue(within(root,target),"SOURCE_PATH_ESCAPE");
 let current=root;
 for(const part of file.split("/")){current=resolve(current,part);requireValue(!lstatSync(current).isSymbolicLink(),"SOURCE_SYMLINK_REFUSED");}
 requireValue(within(root,realpathSync(target)),"SOURCE_PATH_ESCAPE");
 const flags=constants.O_RDONLY|(process.platform!=="win32"?(constants.O_NOFOLLOW??0):0);
 const descriptor=openSync(target,flags);
 try{
  const before=fstatSync(descriptor);requireValue(before.isFile()&&before.size<=maxBytes,"SOURCE_FILE_LIMIT");
  // Read at most the observed size plus one sentinel byte, bounded by the
  // caller's maximum plus one even if a concurrent writer grows the file.
  const storage=Buffer.allocUnsafe(Math.min(before.size+1,maxBytes+1));let count=0;
  while(count<storage.length){const got=readSync(descriptor,storage,count,storage.length-count,null);if(got===0)break;count+=got;}
  requireValue(count<=maxBytes&&count===before.size,"SOURCE_CHANGED_DURING_READ");
  const bytes=storage.subarray(0,count),after=fstatSync(descriptor),named=lstatSync(target);
  requireValue(bytes.length===before.size&&before.size===after.size&&before.mtimeMs===after.mtimeMs&&before.ino===after.ino&&before.dev===after.dev,"SOURCE_CHANGED_DURING_READ");
  requireValue(!named.isSymbolicLink()&&named.isFile()&&named.ino===after.ino&&named.dev===after.dev&&named.size===after.size&&named.mtimeMs===after.mtimeMs,"SOURCE_CHANGED_DURING_READ");
  return bytes;
 }finally{closeSync(descriptor);}
}

function tree(root,source,kind){
 sourceValue(source);kindValue(kind);
 const raw=utf8(git(root,["ls-tree","-r","-z","-l",source])),all=raw.split("\0").filter(Boolean);
 requireValue(all.length<=MAX_FILES,"SOURCE_FILE_COUNT_LIMIT");
 const entries=[],excludedGitlinks=[];
 for(const line of all){
  const match=/^(\d{6}) (blob|commit) ([a-f0-9]{40}) +(-|[0-9]+)\t([\s\S]+)$/.exec(line);
  requireValue(Boolean(match),"INVALID_GIT_TREE");
  const [,mode,type,blob,size,file]=match;safeName(file);
  if(type==="commit"){
   requireValue(kind==="iway"&&mode==="160000"&&historicalIwayGitlinks.get(file)===blob,"UNREVIEWED_SOURCE_GITLINK");
   excludedGitlinks.push({file,commit:blob,classification:"Historical unmaterialized Gitlink; no recursive content claim"});continue;
  }
  requireValue(type==="blob"&&(mode==="100644"||mode==="100755"),"SOURCE_SYMLINK_OR_MODE_REFUSED");
  if(!selected(file))continue;
  const bytes=Number(size);requireValue(Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=MAX_FILE_BYTES,"SOURCE_FILE_LIMIT");
  entries.push({file,mode,blob,bytes});
 }
 entries.sort(compare);excludedGitlinks.sort(compare);
 requireValue(entries.length>0&&entries.length<=MAX_FILES,"SOURCE_FILE_COUNT_LIMIT");
 requireValue(new Set(entries.map(entry=>entry.file.toLowerCase())).size===entries.length,"SOURCE_PATH_COLLISION");
 requireValue(entries.reduce((sum,entry)=>sum+entry.bytes,0)<=MAX_TOTAL_BYTES,"SOURCE_TOTAL_SIZE_LIMIT");
 return{entries,excludedGitlinks};
}
function attachDigests(root,entries){
 const expectedBytes=entries.reduce((sum,entry)=>sum+entry.bytes,0),packed=git(root,["cat-file","--batch"],{input:entries.map(entry=>entry.blob+"\n").join(""),maxBuffer:expectedBytes+entries.length*128+1});
 let cursor=0;
 const result=[];
 for(const entry of entries){
  const end=packed.indexOf(10,cursor);requireValue(end>cursor&&end-cursor<128,"INVALID_GIT_BLOB");
  const header=packed.subarray(cursor,end).toString("ascii").split(" ");
  requireValue(header[0]===entry.blob&&header[1]==="blob"&&Number(header[2])===entry.bytes,"INVALID_GIT_BLOB");
  const bytes=packed.subarray(end+1,end+1+entry.bytes);requireValue(bytes.length===entry.bytes&&packed[end+1+entry.bytes]===10,"INVALID_GIT_BLOB");
  const actual={...entry,sha256:hash(bytes)};
  try{if(!bytes.includes(0)){new TextDecoder("utf-8",{fatal:true}).decode(bytes);actual.normalizedLfSha256=hash(Buffer.from(bytes.toString("utf8").replaceAll("\r\n","\n")));}}catch{ /* Binary assets are compared as exact bytes. */ }
  result.push(actual);cursor=end+entry.bytes+2;
 }
 requireValue(cursor===packed.length,"INVALID_GIT_BLOB");return result;
}

/** Snapshot one immutable Git tree. This does not claim that any test ran. */
export function snapshotSource(workspace,source,{kind="cybergents"}={}){
 const root=rootDirectory(workspace);sourceValue(source);kindValue(kind);
 const listed=tree(root,source,kind),entries=attachDigests(root,listed.entries);
 const migrations=kind==="cybergents"?entries.filter(entry=>/^supabase\/migrations\/[^/]+\.sql$/.test(entry.file)):[];
 requireValue(migrations.every(entry=>/^supabase\/migrations\/[0-9]{14}_[a-z0-9_]+\.sql$/.test(entry.file)&&entry.normalizedLfSha256),"INVALID_MIGRATION_SOURCE");
 return{format:"cybergents-complete-source-inventory",version:1,kind,source,
  selectionPolicy:"All tracked regular files except docs/, .claude/, .codex/ and the eight named dotenv configuration leaves; root .env.example included. Ambiguous env-like paths refused. Only the three exact named historical I-WAY Gitlinks may be excluded.",
  untrackedPolicy:"Ignore rules are not trusted. Only metadata, the explicitly named local user paths, known generated roots/files, named dotenv configuration leaves and the two existing I-WAY verification logs may be present without source tracking.",
  entries,migrations,excludedGitlinks:listed.excludedGitlinks,
  sourceDigest:digest({entries,excludedGitlinks:listed.excludedGitlinks}),migrationDigest:digest(migrations),
  assurance:"Candidate preparation only. Source identity does not verify authentication, MFA, hosting, providers, humans, downstream outcomes or acceptance."};
}

function allowedUntracked(raw,kind){
 const directory=raw.endsWith("/"),file=directory?raw.slice(0,-1):raw;safeName(file);
 if(file==="docs"||file.startsWith("docs/"))return true;
 if(kind==="cybergents"&&(file===".claude"||file.startsWith(".claude/")||file==="design"||file.startsWith("design/")||["AGENTS.md","CLAUDE.md","brand/BRAND_GUIDELINES.md"].includes(file)))return true;
 // Do not trust ignore rules to identify source: --directory lets us exclude
 // these exact generated roots without walking dependency/build caches.
 // No arbitrary ignored file or nested executable source inherits this rule.
 const generatedDirectories=kind==="cybergents"?["node_modules",".next",".verification","out","coverage",".vercel","supabase/.temp"]:["node_modules","dist","supabase/.temp"];
 if(directory&&generatedDirectories.includes(file))return true;
 if(kind==="cybergents"&&!directory&&["next-env.d.ts","tsconfig.tsbuildinfo"].includes(file))return true;
 if(kind==="iway"&&!directory&&["cybergents-rc1-verification.log","cybergents-verification.log"].includes(file))return true;
 return privateConfiguration(file,{directory});
}

/** Verify completeness, source ancestry, index, current files and binary bytes. */
export function verifySource(workspace,inventory){
 const startedAt=Date.now(),budget=()=>requireValue(Date.now()-startedAt<=MAX_VERIFICATION_MS,"SOURCE_VERIFICATION_DEADLINE");
 requireValue(inventory&&inventory.format==="cybergents-complete-source-inventory"&&inventory.version===1,"INVALID_SOURCE_INVENTORY");
 const root=rootDirectory(workspace),source=sourceValue(inventory.source),kind=kindValue(inventory.kind);
 const expected=snapshotSource(root,source,{kind});requireValue(same(inventory,expected),"SOURCE_INVENTORY_MISMATCH");
 const observedHead=gitText(root,["rev-parse","HEAD"]);sourceValue(observedHead);
 try{git(root,["merge-base","--is-ancestor",source,"HEAD"]);}catch{refuse("CANDIDATE_NOT_ANCESTOR");}
 const observedTree=tree(root,observedHead,kind),essential=entry=>({file:entry.file,mode:entry.mode,blob:entry.blob,bytes:entry.bytes});
 requireValue(same(observedTree.entries,expected.entries.map(essential))&&same(observedTree.excludedGitlinks,expected.excludedGitlinks),"CANDIDATE_SOURCE_TREE_CHANGED");
 const index=utf8(git(root,["ls-files","--stage","-z"])).split("\0").filter(Boolean),indexed=[];
 for(const line of index){
  const match=/^(\d{6}) ([a-f0-9]{40}) ([0-3])\t([\s\S]+)$/.exec(line);requireValue(Boolean(match),"INVALID_GIT_INDEX");
  const [,mode,blob,stage,file]=match;safeName(file);
  if(mode==="160000"&&kind==="iway"&&historicalIwayGitlinks.get(file)===blob){requireValue(stage==="0","DIRTY_SOURCE_INDEX");continue;}
  requireValue(mode!=="160000","UNREVIEWED_SOURCE_GITLINK");
  requireValue(mode==="100644"||mode==="100755","SOURCE_SYMLINK_OR_MODE_REFUSED");if(!selected(file))continue;
  requireValue(stage==="0","DIRTY_SOURCE_INDEX");indexed.push({file,mode,blob});
 }
 indexed.sort(compare);requireValue(same(indexed,expected.entries.map(({file,mode,blob})=>({file,mode,blob}))),"DIRTY_SOURCE_INDEX");
 const untracked=utf8(git(root,["ls-files","--others","--directory","--no-empty-directory","-z"])).split("\0").filter(Boolean);
 requireValue(untracked.length<=MAX_FILES,"SOURCE_FILE_COUNT_LIMIT");
 requireValue(untracked.every(file=>allowedUntracked(file,kind)),"UNTRACKED_SOURCE_REFUSED");
 let textFiles=0,binaryFiles=0;const checked=[];
 for(const entry of expected.entries){
  budget();const bytes=readRepositoryFile(root,entry.file,{maxBytes:Math.min(MAX_FILE_BYTES,entry.normalizedLfSha256?entry.bytes*2:entry.bytes)}),stat=lstatSync(resolve(root,entry.file));
  requireValue(process.platform==="win32"||((stat.mode&0o111)!==0)===(entry.mode==="100755"),"WORKING_SOURCE_CHANGED");
  if(entry.normalizedLfSha256){
   try{new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{refuse("WORKING_SOURCE_CHANGED");}
   requireValue(!bytes.includes(0)&&hash(Buffer.from(bytes.toString("utf8").replaceAll("\r\n","\n")))===entry.normalizedLfSha256,"WORKING_SOURCE_CHANGED");textFiles++;
  }else{requireValue(bytes.length===entry.bytes&&hash(bytes)===entry.sha256,"WORKING_SOURCE_CHANGED");binaryFiles++;}
  checked.push({file:entry.file,size:stat.size,mtimeMs:stat.mtimeMs,ino:stat.ino,dev:stat.dev});
 }
 // Recheck tree and index metadata after reading, so concurrent tracked changes
 // cannot silently inherit the earlier preparation observation.
 requireValue(gitText(root,["rev-parse","HEAD"])===observedHead,"SOURCE_CHANGED_DURING_READ");
 const endingIndex=utf8(git(root,["ls-files","--stage","-z"]));requireValue(endingIndex===index.join("\0")+(index.length?"\0":""),"SOURCE_CHANGED_DURING_READ");
 const endingUntracked=utf8(git(root,["ls-files","--others","--directory","--no-empty-directory","-z"])).split("\0").filter(Boolean);
 requireValue(endingUntracked.length<=MAX_FILES&&endingUntracked.every(file=>allowedUntracked(file,kind)),"UNTRACKED_SOURCE_REFUSED");
 for(const entry of checked){budget();const stat=lstatSync(resolve(root,entry.file));requireValue(!stat.isSymbolicLink()&&stat.isFile()&&stat.size===entry.size&&stat.mtimeMs===entry.mtimeMs&&stat.ino===entry.ino&&stat.dev===entry.dev,"SOURCE_CHANGED_DURING_READ");}
 budget();
 return{source,observedHead,expectedImplementationIsAncestor:true,headIsFrozenImplementation:source===observedHead,
  inventoryCoverage:"COMPLETE_TRACKED_SOURCE",sourceFiles:expected.entries.length,textFiles,binaryFiles,migrationEntries:expected.migrations.length,
  excludedGitlinks:expected.excludedGitlinks.length,sourceDigest:expected.sourceDigest,migrationDigest:expected.migrationDigest,
  currentCandidateSourceReady:true,acceptanceGranted:false};
}
