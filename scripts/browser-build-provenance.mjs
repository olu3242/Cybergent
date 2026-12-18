import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync,spawn} from "node:child_process";
import {readFile,readdir,lstat,mkdir,writeFile} from "node:fs/promises";
import {resolve,relative,isAbsolute,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const slash=value=>value.replaceAll("\\","/");
const scopes=["app","components","lib","tests","scripts","supabase","sdk",".github","public","styles","middleware.ts","instrumentation.ts",".env.example",".gitattributes","vercel.json","package.json","package-lock.json","tsconfig.json","next.config.ts","next.config.mjs","next.config.js","tailwind.config.ts","postcss.config.mjs","eslint.config.mjs"];
const required=["BUILD_ID","app-build-manifest.json","build-manifest.json","routes-manifest.json","prerender-manifest.json","required-server-files.json","server/app-paths-manifest.json","server/middleware-manifest.json"];
const inside=(base,path)=>{const part=relative(base,path);return part===""||(!isAbsolute(part)&&part!==".."&&!part.startsWith("..\\")&&!part.startsWith("../"));};
export async function inspectBuild(buildDirectory){
 const base=resolve(buildDirectory),entries=[];
 async function add(file){const path=resolve(base,file);assert.ok(inside(base,path));const info=await lstat(path);assert.ok(info.isFile()&&!info.isSymbolicLink(),"Build receipt requires regular build files");const bytes=await readFile(path);entries.push({file:slash(file),bytes:bytes.length,sha256:hash(bytes)});}
 async function walk(directory){const absolute=resolve(base,directory);const info=await lstat(absolute);assert.ok(info.isDirectory()&&!info.isSymbolicLink(),"Build directories must not be symlinks");for(const name of(await readdir(absolute)).sort()){const file=directory+"/"+name,entry=await lstat(resolve(base,file));assert.ok(!entry.isSymbolicLink(),"Build symlink refused");if(entry.isDirectory())await walk(file);else await add(file);}}
 for(const file of required)await add(file);
 // Include actual served server bundles and every static JS/CSS/font asset,
 // excluding writable Next caches/traces that are not executable build input.
 await walk("server/app");await walk("server/chunks");await walk("static");
 entries.sort((a,b)=>a.file.localeCompare(b.file));assert.equal(new Set(entries.map(item=>item.file)).size,entries.length);
 const buildId=(await readFile(resolve(base,"BUILD_ID"),"utf8")).trim();assert.match(buildId,/^[A-Za-z0-9_-]{1,200}$/);
 assert.ok(entries.some(item=>item.file.startsWith("static/")&&/\.js$/.test(item.file)),"Static application assets missing");assert.ok(entries.some(item=>item.file.startsWith("server/app/")&&/\.js$/.test(item.file)),"Server application bundles missing");
 return{buildId,entries,digest:hash(Buffer.from(JSON.stringify(entries)))};
}
export async function inspectSource(root=process.cwd()){
 const git=(...args)=>execFileSync("git",args,{cwd:root,encoding:"utf8",windowsHide:true,maxBuffer:16*1024*1024});
 const source=git("rev-parse","HEAD").trim();assert.match(source,/^[a-f0-9]{40}$/);
 const status=git("status","--porcelain","--untracked-files=normal","--",...scopes).trim();
 const files=[...new Set(git("ls-files","-z","--cached","--others","--exclude-standard","--",...scopes).split("\0").filter(Boolean))].sort(),inputs=[];
 for(const file of files){const path=resolve(root,file);assert.ok(inside(root,path));const info=await lstat(path);assert.ok(info.isFile()&&!info.isSymbolicLink(),"Source input must be a regular file");inputs.push({file,sha256:hash(await readFile(path))});}
 return{source,sourceDirty:status!=="",sourceInputDigest:hash(Buffer.from(JSON.stringify(inputs))),sourceInputCount:inputs.length};
}
export function assertBuildReceipt(receipt,source,build){
 assert.equal(receipt.version,1);assert.equal(receipt.command,"npm run build");assert.equal(receipt.exitCode,0);assert.equal(receipt.sourceRevision,source.source,"Build source does not match requested source");assert.equal(receipt.sourceDirty,source.sourceDirty);assert.equal(receipt.sourceInputDigest,source.sourceInputDigest,"Source changed since actual build");assert.equal(receipt.sourceInputCount,source.sourceInputCount);
 assert.ok(Number.isFinite(Date.parse(receipt.startedAt))&&Date.parse(receipt.finishedAt)>=Date.parse(receipt.startedAt),"Actual successful build timestamps required");
 assert.equal(receipt.build.buildId,build.buildId,"BUILD_ID does not match actual build receipt");assert.equal(receipt.build.digest,build.digest,"Build bytes changed since successful build");assert.deepEqual(receipt.build.entries,build.entries,"Build asset inventory differs from receipt");
}
export async function requireBuildReceipt(path,root=process.cwd()){
 assert.ok(path,"CG_DIRECTION_C_BUILD_RECEIPT is required; build with browser-build-provenance.mjs --build first");const absolute=resolve(root,path);assert.ok(inside(resolve(root,".verification/direction-c"),absolute),"Build receipt must be in the isolated Direction C evidence directory");const info=await lstat(absolute);assert.ok(info.isFile()&&!info.isSymbolicLink());const bytes=await readFile(absolute),receipt=JSON.parse(bytes.toString("utf8")),source=await inspectSource(root),build=await inspectBuild(resolve(root,".next"));assertBuildReceipt(receipt,source,build);return{receipt,bytes,sha256:hash(bytes),path:slash(relative(root,absolute))};
}
async function main(){
 assert.ok(process.argv.includes("--build"),"Only --build records provenance; no command can stamp an existing stale build");const root=process.cwd(),output=process.env.CG_DIRECTION_C_BUILD_RECEIPT;assert.ok(output,"Explicit CG_DIRECTION_C_BUILD_RECEIPT output required");const path=resolve(root,output);assert.ok(inside(resolve(root,".verification/direction-c"),path));
 try{await lstat(path);throw new Error("Build receipt already exists; preserve it and select a new build run");}catch(error){if(error.code!=="ENOENT")throw error;}
 const before=await inspectSource(root);if(process.env.CG_EXPECTED_SOURCE)assert.equal(before.source,process.env.CG_EXPECTED_SOURCE);if(process.env.CG_REQUIRE_CLEAN_SOURCE==="1")assert.equal(before.sourceDirty,false,"Frozen source required before building browser proof");
 const startedAt=new Date().toISOString();
 const exitCode=await new Promise((done,reject)=>{const child=spawn(process.platform==="win32"?"npm.cmd":"npm",["run","build"],{cwd:root,env:process.env,shell:process.platform==="win32",windowsHide:true,stdio:"inherit"});child.once("error",reject);child.once("exit",code=>done(code));});assert.equal(exitCode,0,"Build failed; no success receipt written");
 const after=await inspectSource(root);assert.deepEqual(after,before,"Source changed while building; no receipt written");const build=await inspectBuild(resolve(root,".next")),receipt={version:1,command:"npm run build",exitCode,sourceRevision:before.source,sourceDirty:before.sourceDirty,sourceInputDigest:before.sourceInputDigest,sourceInputCount:before.sourceInputCount,startedAt,finishedAt:new Date().toISOString(),build,assurance:"Local/CI wrapper observed successful build and exact served bytes; no hosted or independent acceptance"};
 await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(receipt,null,2)+"\n",{flag:"wx"});console.log(JSON.stringify({buildReceipt:slash(relative(root,path)),source:before.source,sourceDirty:before.sourceDirty,buildId:build.buildId,buildDigest:build.digest,files:build.entries.length}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
