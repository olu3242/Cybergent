// Local evidence packaging only; never contacts hosted services or changes gates.
import {readFile,writeFile,mkdir,readdir,stat} from 'node:fs/promises';
import {resolve,dirname,relative,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),old='d0c1b1293d0aed06231ae9805a9c51f9da919295';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const write=async(path,value,once=false)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(value,null,2)+'\n',{flag:once?'wx':'w'});};
const head=git('rev-parse','HEAD'),e=resolve('docs/rc1/three-os/evidence',head,'run-01');
const mode=process.argv[2];
if(mode==='integrity'){
 const inventories=['docs/rc1/evidence/artifact-inventory.json','docs/rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/artifact-inventory.json','docs/rc1/final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/artifact-inventory.json'];
 const results=[];let total=0;
 for(const name of inventories){const inventory=await json(name),base=inventory.baseDirectory?resolve(inventory.baseDirectory):dirname(resolve(name));let count=0;
  for(const record of inventory.artifacts){const bytes=await readFile(resolve(base,record.file));if(bytes.length!==record.bytes||sha(bytes)!==record.sha256)throw new Error('Historical evidence mismatch: '+record.file);count++;}
  total+=count;results.push({inventory:name,sha256:sha(await readFile(name)),verified:count});
 }
 const prior=JSON.parse(execFileSync('git',['show',old+':docs/rc1/RC04_RELEASE_MANIFEST.json'],{encoding:'utf8'}));
 let sourceVerified=0;
 for(const record of prior.reviewedChangedSource){const original=execFileSync('git',['show',prior.cybergents.implementationCandidate+':'+record.file]);if(sha(original.toString('utf8').replace(/\r\n/g,'\n'))!==record.normalizedLfSha256)throw new Error('Prior source mismatch: '+record.file);sourceVerified++;}
 await write('.verification/three-os/integrity-start.json',{recordedAt:new Date().toISOString(),startingHead:old,priorApplication:prior.cybergents.implementationCandidate,iway:prior.iway.commit,inventories:results,historicalRawArtifactsVerified:total,priorSourceEntriesVerified:sourceVerified,mismatches:[],boundary:'Local byte/hash verification; not independent acceptance, hosted validation or human UAT.'});
 console.log(JSON.stringify({historicalRawArtifactsVerified:total,priorSourceEntriesVerified:sourceVerified,mismatches:0}));
}else if(mode==='manifest'){
 const m=JSON.parse(execFileSync('git',['show',old+':docs/rc1/RC04_RELEASE_MANIFEST.json'],{encoding:'utf8'}));
 const previous=m.cybergents.implementationCandidate;
 await mkdir(e,{recursive:true});
 await writeFile(join(e,'prior-release-manifest.json'),execFileSync('git',['show',old+':docs/rc1/RC04_RELEASE_MANIFEST.json']),{flag:'wx'});
 m.version=4;m.recordedAt=new Date().toISOString();m.ownerFacingDate='2026-12-15';
 m.cybergents={...m.cybergents,priorImplementationCandidate:previous,implementationCandidate:head,workingHeadAtManifestGeneration:head,startingThreeOsHandoff:old,runtimeControlImplementation:head};
 m.cybergents.runtimeControlImplementation=head;
 if(m.finalHandoff)m.finalHandoff.historical=true;
 m.evidencePackagingRevision='Descendant documentation/evidence commit; exact final delivery SHA is reported separately from frozen application source.';
 m.migrations=[];
 for(const file of(await readdir('supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())m.migrations.push({file:'supabase/migrations/'+file,normalizedLfSha256:sha((await readFile('supabase/migrations/'+file,'utf8')).replace(/\r\n/g,'\n'))});
 m.migrationCount=m.migrations.length;m.migrationDigest=sha(JSON.stringify(m.migrations));
 const files=new Set(m.reviewedChangedSource.map(x=>x.file));
 for(const file of git('diff','--name-only',old,head,'--','.gitattributes','.github','app','components','lib','scripts','supabase','sdk','tests','vitest.config.mts').split('\n').filter(Boolean))files.add(file);
 m.reviewedChangedSource=[];
 for(const file of[...files].sort()){const bytes=execFileSync('git',['show',head+':'+file]);m.reviewedChangedSource.push({file,normalizedLfSha256:sha(bytes.toString('utf8').replace(/\r\n/g,'\n'))});}
 m.changedSourceDigest=sha(JSON.stringify(m.reviewedChangedSource));
 m.verification.priorRc1Ci=m.verification.rc1Ci;m.verification.rc1Ci='PENDING exact new-source coordinated CI; retained prior CI is historical';
 m.featureScope='Owner-authorized existing-scope OS01–OS10 local harmonization on one PostgreSQL execution infrastructure; no hosted/paid/new-product scope.';
 m.threeOs={startingHandoff:old,implementationSource:head,iwaySource:m.iway.commit,evidenceRoot:relative(root,e).replaceAll('\\','/'),baseline:{postgresql:320,defaultPassed:315,pgOnlySkips:5,iway:801,migrations:42,namedDatabaseChecks:42},localVerification:'PENDING final source-paired reporters',ciVerification:'PENDING exact head',architecture:'docs/ARCHITECTURE.md',canonicalRegister:'docs/B01-B20_IMPLEMENTATION_REGISTER.md',evidenceIndex:'docs/rc1/RC10_EVIDENCE_INDEX.md',authority:'Worker/tick/analysis IDs confer no business authority. Contract3 admission and acknowledged downstream holds remain mandatory.',restrictions:{t32:'UNACCEPTED/release-blocking',t28:'NOT RUN',t24t30:'Approved deferrals; NOT RUN',hosted:'BLOCKED',liveEnforcement:'NO-GO',production:'NO-GO',prs:'draft and unmerged'}};
 await write('docs/rc1/RC04_RELEASE_MANIFEST.json',m);console.log(JSON.stringify({head,migrations:m.migrationCount,sourceFiles:m.reviewedChangedSource.length,evidenceRoot:m.threeOs.evidenceRoot}));
}else if(mode==='inventory'){
 const directory=resolve(process.argv[3]??e);if(!relative(root,directory).replaceAll('\\','/').startsWith('docs/rc1/three-os/evidence/'))throw new Error('Explicit versioned workspace evidence directory required');
 const base=resolve('docs/rc1/three-os/evidence');
 const files=[];async function walk(dir){for(const name of await readdir(dir)){const path=join(dir,name),s=await stat(path);if(s.isDirectory())await walk(path);else if(name!=='artifact-inventory.json'){const bytes=await readFile(path);files.push({file:relative(base,path).replaceAll('\\','/'),bytes:bytes.length,sha256:sha(bytes)});}}}
 await walk(base);files.sort((a,b)=>a.file.localeCompare(b.file));
 await write(join(directory,'artifact-inventory.json'),{implementationSource:head,iwaySource:'92a93a6c03c53384b2cdce429be16c1decacbcc3',recordedAt:new Date().toISOString(),baseDirectory:relative(root,base).replaceAll('\\','/'),fileCount:files.length,totalBytes:files.reduce((sum,f)=>sum+f.bytes,0),hashEncoding:'Exact raw bytes across all new source versions, including failed captures; inventories self excluded; no normalization',selfExcluded:true,artifacts:files},true);
 console.log(JSON.stringify({directory,fileCount:files.length}));
}else throw new Error('Mode must be integrity, manifest or inventory');
