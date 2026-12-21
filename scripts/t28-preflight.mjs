// Read-only release handoff. No service startup, infrastructure, authentication,
// secret-file reads, database writes, Docker commands or hosted network access.
import {existsSync,readFileSync} from 'node:fs';
import {resolve,relative,isAbsolute} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createConnection} from 'node:net';

const usage=`Usage: node scripts/t28-preflight.mjs [--workspace=<Cybergents checkout>] [--iway=<I-WAY checkout>] [--auth-workdir=<existing local Auth directory>] [--auth-port=<loopback port>]
Read-only: verify selected frozen source digests/SDK and probe loopback TCP listeners.
Never loads .env files, prints secrets, starts infrastructure, signs in or verifies MFA.
Exit 0: help; exit 2: prepared sandbox remains BLOCKED pending real Auth/people; exit 1: invalid input or source/tool failure.
`;
if(process.argv.includes('--help')){
 if(process.argv.length!==3){console.error('Invalid arguments. Use --help.');process.exit(1);}
 console.log(usage);process.exit(0);
}
const defaults={workspace:resolve(import.meta.dirname,'..'),iway:resolve(import.meta.dirname,'../../iway-integration'),'auth-workdir':null,'auth-port':'54321'},seen=new Set();
for(const arg of process.argv.slice(2)){
 const match=/^--(workspace|iway|auth-workdir|auth-port)=(.+)$/.exec(arg);
 if(!match||seen.has(match[1])||match[2].includes('\0')){console.error('Invalid arguments. Use --help.');process.exit(1);}
 seen.add(match[1]);defaults[match[1]]=match[2];
}
if(!/^[0-9]{1,5}$/.test(defaults['auth-port'])||Number(defaults['auth-port'])<1||Number(defaults['auth-port'])>65535){console.error('Invalid loopback port.');process.exit(1);}
const workspace=resolve(defaults.workspace),iway=resolve(defaults.iway),authDirectory=resolve(defaults['auth-workdir']??workspace);
const git=(directory,args)=>execFileSync('git',['-C',directory,...args],{encoding:'utf8',timeout:5000,maxBuffer:131072,stdio:['ignore','pipe','pipe']}).trim();
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const localPath=(file)=>{
 if(typeof file!=='string'||isAbsolute(file))throw new Error('INVALID_MANIFEST_PATH');
 const path=resolve(workspace,file),rel=relative(workspace,path);
 if(isAbsolute(rel)||rel.startsWith('..')||(/(^|[\\/])\.env/.test(file)&&file!=='.env.example'))throw new Error('FORBIDDEN_MANIFEST_PATH');
 return path;
};
const probe=port=>new Promise(done=>{
 const socket=createConnection({host:'127.0.0.1',port});let finished=false;
 const finish=listening=>{if(finished)return;finished=true;socket.destroy();done({host:'127.0.0.1',port,listening,meaning:listening?'TCP listener only; service identity/Auth/MFA unverified':'No listener observed'});};
 socket.setTimeout(800);socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));socket.once('timeout',()=>finish(false));
});
let sourceDiagnostic;
try{
 const manifestPath=localPath('docs/rc1/RC04_RELEASE_MANIFEST.json'),manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
 const expected=manifest.cybergents.implementationCandidate,expectedIway=manifest.iway.commit;
 if(!/^[a-f0-9]{40}$/.test(expected)||!/^[a-f0-9]{40}$/.test(expectedIway))throw new Error('INVALID_SOURCE_PIN');
 const observed=git(workspace,['rev-parse','HEAD']),observedIway=git(iway,['rev-parse','HEAD']);let descendant=false;
 try{git(workspace,['merge-base','--is-ancestor',expected,'HEAD']);descendant=true;}catch{ /* A different source is never silently treated as the frozen implementation. */ }
 const verify=list=>{
  if(!Array.isArray(list)||list.length<1)throw new Error('MISSING_MANIFEST_DIGESTS');
  return list.map(entry=>{
   const actual=hash(readFileSync(localPath(entry.file),'utf8').replaceAll('\r\n','\n')),frozenDigestMatched=actual===entry.normalizedLfSha256;
   // The sole explicit non-runtime exception is the evidence-byte attributes file.
   // No app/lib/SQL or arbitrary path can inherit a packaging exemption.
   const packaging=entry.file==='.gitattributes'&&Array.isArray(manifest.finalHandoff?.nonRuntimePackagingFiles)
    ?manifest.finalHandoff.nonRuntimePackagingFiles.filter(item=>item.file==='.gitattributes'):[];
   if(packaging.length>1)throw new Error('INVALID_MANIFEST_PATH');
   const packagingDigestMatched=packaging.length===1&&/^[a-f0-9]{64}$/.test(packaging[0].normalizedLfSha256)&&actual===packaging[0].normalizedLfSha256;
   return {file:entry.file,matched:frozenDigestMatched||packagingDigestMatched,frozenDigestMatched,explicitNonRuntimePackagingOverride:!frozenDigestMatched&&packagingDigestMatched};
  });
 };
 const sources=verify(manifest.reviewedChangedSource),migrations=verify(manifest.migrations);
 sourceDiagnostic={expectedCybergentsImplementation:expected,observedCybergentsHead:observed,expectedImplementationIsAncestor:descendant,
  expectedIwayImplementation:expectedIway,observedIwayHead:observedIway,
  mismatchedFiles:[...sources,...migrations].filter(item=>!item.matched).map(item=>item.file)};
 if(!descendant||observedIway!==expectedIway||sources.some(item=>!item.matched)||migrations.some(item=>!item.matched))throw new Error('FROZEN_SOURCE_MISMATCH');
 execFileSync(process.execPath,[resolve(workspace,'scripts/build-connector-sdk.mjs'),'--check',`--iway=${iway}`],{cwd:workspace,encoding:'utf8',timeout:15000,maxBuffer:131072,stdio:['ignore','pipe','pipe']});
 const ports=[...new Set([3000,4180,Number(defaults['auth-port']),54322,54323,54324,55439])],listeners=await Promise.all(ports.map(probe));
 const names=['NEXT_PUBLIC_SITE_URL','NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','CG_HASH_PEPPER','CG_PASSPORT_SIGNING_KEYS','CG_RELIABILITY_SECRET','CG_FENCING_CONNECTORS'];
 const environment=names.map(name=>({name,presentInCurrentProcess:Boolean(process.env[name]),valuesPrinted:false}));
 const configurationPresent=['supabase/config.toml','supabase/config.jsonc'].some(file=>existsSync(resolve(authDirectory,file)));
 console.log(JSON.stringify({format:'cybergents-t28-read-only-preflight',version:1,recordedAt:new Date().toISOString(),status:'BLOCKED',t28:'NOT RUN',
  executionBoundary:{readOnly:true,servicesStarted:false,infrastructureCreated:false,secretFilesRead:false,authAttempted:false,mfaAttempted:false,hostedAccessed:false},
  source:{expectedCybergentsImplementation:expected,observedCybergentsHead:observed,expectedImplementationIsAncestor:descendant,headIsFrozenImplementation:observed===expected,
   expectedIwayImplementation:expectedIway,observedIwayHead:observedIway,manifestRawSha256:hash(readFileSync(manifestPath)),reviewedSourceEntries:sources.length,matchingFrozenSourceEntries:sources.filter(item=>item.frozenDigestMatched).length,
   matchingReviewedEntriesIncludingExplicitPackaging:sources.filter(item=>item.matched).length,explicitNonRuntimePackagingOverrides:sources.filter(item=>item.explicitNonRuntimePackagingOverride).map(item=>item.file),
   migrationEntries:migrations.length,matchingMigrationEntries:migrations.filter(item=>item.matched).length,sdkCheck:'PASS',sdkVersion:manifest.sdk.version,wireVersion:manifest.executionClaim.wireVersion,
   limitation:'Digest match covers enumerated manifest sources; a metadata descendant is not relabeled as the frozen implementation or automatically covered by prior CI.'},
  runtime:{node:process.version,platform:process.platform},environment,localAuth:{configurationPresent,conventionalLoopbackProbes:listeners,
   availability:configurationPresent&&listeners.some(item=>item.port===Number(defaults['auth-port'])&&item.listening)?'LOCAL_LISTENER_UNVERIFIED':'NO_APPROVED_LOCAL_PROVIDER_DEMONSTRATED',
   actualLocalProviderVerification:'NOT RUN',hostedProviderVerification:'BLOCKED',actualHumanUat:'NOT RUN'},
  ownerActions:['Select and authorize an already available isolated local Auth/PostgREST/TOTP/mail environment; provide its reviewed origins, directory and private access channel.',
   'Appoint actual business owner, operator and distinct approvers; independently enroll authenticators and execute the signed runbooks.',
   'Complete the 15-item Auth/MFA assurance matrix and retain attributable real-provider/human evidence before T28 acceptance.'],
  limitations:['TCP listeners and source hashes do not verify service identity, actual login, MFA, tenant isolation, business mutation or human acceptance.',
   'No .env file is loaded. Current-process variable presence does not prove usable or correctly scoped credentials.','This tool never clears an acceptance or release gate.']},null,2));
 process.exitCode=2;
}catch(error){
 const known=['INVALID_MANIFEST_PATH','FORBIDDEN_MANIFEST_PATH','INVALID_SOURCE_PIN','MISSING_MANIFEST_DIGESTS','FROZEN_SOURCE_MISMATCH'];
 console.error(JSON.stringify({status:'BLOCKED',code:known.includes(error?.message)?error.message:'LOCAL_PREFLIGHT_INPUT_OR_TOOL_FAILURE',sourceDiagnostic,t28:'NOT RUN',actualLocalProviderVerification:'NOT RUN',hostedAccessed:false,secretsPrinted:false}));
 process.exitCode=1;
}
