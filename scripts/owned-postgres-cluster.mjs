// Local verification infrastructure only. Never adopts or signals an existing cluster.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {lstat,mkdir,mkdtemp,readFile,realpath,rm} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';

const missing = error => error?.code === 'ENOENT';
const coded = code => Object.assign(new Error(code),{code});
const regularDirectory = async path => {
 const stat=await lstat(path);assert.ok(stat.isDirectory()&&!stat.isSymbolicLink(),'Owned PostgreSQL directory changed');
 assert.equal(await realpath(path),resolve(path),'Owned PostgreSQL path must not contain a symlink');
};

/** Bound pg_ctl itself, with no captured postmaster pipes and no process-tree signaling. */
export function runPostgresControl(binary,args,{timeoutMs=20_000}={}) {
 assert.ok(Number.isSafeInteger(timeoutMs)&&timeoutMs>=20&&timeoutMs<=125_000,'Invalid PostgreSQL controller timeout');
 return new Promise(resolveResult=>{
  let settled=false,timer,terminationTimer,timedOut=false,terminationRequested=false;
  const finish=result=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(terminationTimer);resolveResult(result);};
  const child=spawn(binary,args,{windowsHide:true,stdio:'ignore'});
  child.once('error',()=>{
   child.unref();finish({exitCode:null,timedOut,controllerStarted:typeof child.pid==='number',controllerExitObserved:false,
    error:typeof child.pid==='number'?'PG_CONTROL_PROCESS_ERROR':'PG_CONTROL_SPAWN_FAILED'});
  });
  child.once('exit',(code,signal)=>finish({exitCode:code,timedOut,controllerStarted:true,controllerExitObserved:true,
   ...(signal?{signal}: {}),...(timedOut?{terminationRequested,error:'PG_CONTROL_PROCESS_TIMEOUT'}:{})}));
  timer=setTimeout(()=>{
   // Only this pg_ctl child is terminated; PostgreSQL is addressed solely through its owned -D path.
   timedOut=true;
   try{terminationRequested=child.kill('SIGKILL');}catch{ /* The controller may have exited at the deadline. */ }
   terminationTimer=setTimeout(()=>{
    child.unref();finish({exitCode:null,timedOut:true,controllerStarted:typeof child.pid==='number',controllerExitObserved:false,
     terminationRequested,error:'PG_CONTROL_EXIT_UNVERIFIED'});
   },1000);
  },timeoutMs);
 });
}

/** The output directory is caller-selected local test storage; each workspace is freshly created. */
export async function createOwnedPostgresWorkspace({outputDirectory,prefix='native-',pgBin='',control=runPostgresControl,
 stopWaitSeconds=15,controllerTimeoutMs=20_000}={}) {
 assert.ok(typeof outputDirectory==='string'&&outputDirectory.length>0,'Local test output directory is required');
 assert.ok(['native-','physical-'].includes(prefix),'Unsupported owned PostgreSQL directory prefix');
 assert.ok(Number.isSafeInteger(stopWaitSeconds)&&stopWaitSeconds>=1&&stopWaitSeconds<=120,'Invalid PostgreSQL stop wait');
 assert.ok(controllerTimeoutMs>=stopWaitSeconds*1000+1000&&controllerTimeoutMs<=125_000,'Controller must outlast pg_ctl wait');
 await mkdir(outputDirectory,{recursive:true});
 const output=await realpath(outputDirectory);
 await regularDirectory(output);
 const scratch=await mkdtemp(join(output,prefix));
 const clusters=new Map();
 const createdSeconds=Math.floor(Date.now()/1000);
 const binary=pgBin?join(pgBin,'pg_ctl'+(process.platform==='win32'?'.exe':'')):'pg_ctl';
 let removed=false;
 async function assertScratch(){
  assert.equal(removed,false,'Owned PostgreSQL workspace was already removed');
  await regularDirectory(output);await regularDirectory(scratch);
  assert.equal(dirname(scratch),output,'Owned PostgreSQL workspace escapes output directory');
  assert.match(basename(scratch),new RegExp('^'+prefix+'[A-Za-z0-9]+$'));
 }
 function cluster(name){const value=clusters.get(name);assert.ok(value,'Unknown owned PostgreSQL cluster');return value;}
 async function inspect(entry){
  await assertScratch();
  try{await regularDirectory(entry.directory);}catch(error){if(missing(error)&&!entry.attempted)return null;throw error;}
  let text;
  try{
   const file=join(entry.directory,'postmaster.pid'),stat=await lstat(file);
   assert.ok(stat.isFile()&&!stat.isSymbolicLink(),'Postmaster PID must be a regular owned file');
   text=await readFile(file,'utf8');
  }catch(error){if(missing(error))return null;throw error;}
  const lines=text.trimEnd().split(/\r?\n/),pid=Number(lines[0]),started=Number(lines[2]);
  assert.ok(entry.attempted,'A cluster not started by this workspace has a postmaster PID');
  assert.ok(Number.isSafeInteger(pid)&&pid>0,'Malformed owned PostgreSQL PID');
  assert.equal(await realpath(lines[1]??''),entry.directory,'Postmaster belongs to another data directory');
  assert.ok(Number.isSafeInteger(started)&&started>=createdSeconds-2,'Postmaster predates owned workspace');
  if(entry.identity){assert.equal(pid,entry.identity.pid,'Owned PostgreSQL PID changed');assert.equal(started,entry.identity.started,'Owned PostgreSQL start identity changed');}
  else entry.identity={pid,started};
  return entry.identity;
 }
 async function stopped(entry,observation){
  const identity=await inspect(entry);
  if(identity)return false;
  if(!entry.attempted)return true;
  const result=await control(binary,['-D',entry.directory,'status'],{timeoutMs:controllerTimeoutMs});
  observation?.statusChecks.push({pidFileAbsent:true,...result});
  if(result.controllerStarted&&!result.controllerExitObserved){entry.controllerUnverified=true;throw coded('OWNED_POSTGRES_CONTROLLER_EXIT_UNVERIFIED');}
  return result.exitCode===3&&!result.timedOut&&!result.error&&result.controllerStarted&&result.controllerExitObserved;
 }
 return {
  outputDirectory:output,scratch,
  registerCluster(name){
   assert.match(name,/^[a-z][a-z0-9-]{0,31}$/,'Invalid owned cluster name');assert.equal(clusters.has(name),false,'Duplicate owned cluster');
   const directory=join(scratch,name);clusters.set(name,{name,directory,attempted:false,identity:null,controllerUnverified:false});return directory;
  },
  async start(name,{port}={}){
   const entry=cluster(name);assert.ok(Number.isSafeInteger(port)&&port>0&&port<65536,'Invalid loopback PostgreSQL port');
   await assertScratch();await regularDirectory(entry.directory);
   try{await lstat(join(entry.directory,'postmaster.pid'));throw coded('POSTMASTER_ALREADY_PRESENT');}catch(error){if(!missing(error))throw error;}
   entry.attempted=true;
   const result=await control(binary,['-D',entry.directory,'-l',join(output,basename(scratch)+'-'+name+'.log'),'-t',String(stopWaitSeconds),'-w','start','-o','-h 127.0.0.1 -p '+port+' -c unix_socket_directories='],{timeoutMs:controllerTimeoutMs});
   entry.controllerUnverified=Boolean(result.controllerStarted&&!result.controllerExitObserved);
   // Inspect even a failed/timed-out start so cleanup can act only on this exact fresh cluster.
   const identity=await inspect(entry);
   if(result.exitCode!==0||result.timedOut||result.error||!result.controllerStarted||!result.controllerExitObserved||!identity)throw coded('OWNED_POSTGRES_START_UNVERIFIED');
   return {port,pid:identity.pid};
  },
  async cleanup(){
   const receipt={recordedAt:new Date().toISOString(),disposable:true,outputDirectory:output,scratch,
    clusters:[],removed:false,forcedShutdownUsed:false,verified:false};
   const failures=[];
   for(const entry of [...clusters.values()].reverse()){
    const observation={name:entry.name,attempts:[],statusChecks:[],verifiedStopped:false};receipt.clusters.push(observation);
    try{
     assert.equal(entry.controllerUnverified,false,'A previous owned PostgreSQL controller exit remains unverified');
     await inspect(entry);
     if(await stopped(entry,observation)){observation.verifiedStopped=true;continue;}
     for(const mode of ['fast','immediate']){
      // Recheck ownership before each signal. An unknown/replaced PID is never a cleanup target.
      const identity=await inspect(entry);assert.ok(identity,'Missing postmaster identity before shutdown');
      const result=await control(binary,['-D',entry.directory,'-t',String(stopWaitSeconds),'-w','stop','-m',mode],{timeoutMs:controllerTimeoutMs});
      const attempt={mode,...result,verifiedStopped:false};observation.attempts.push(attempt);
      if(mode==='immediate')receipt.forcedShutdownUsed=true;
      if(result.controllerStarted&&!result.controllerExitObserved){entry.controllerUnverified=true;throw coded('OWNED_POSTGRES_CONTROLLER_EXIT_UNVERIFIED');}
      const verifiedStopped=await stopped(entry,observation);attempt.verifiedStopped=verifiedStopped;
      if(verifiedStopped){observation.verifiedStopped=true;break;}
     }
     assert.ok(observation.verifiedStopped,'Owned PostgreSQL shutdown remains unverified');
    }catch(error){observation.error=error?.code??error?.message??'OWNED_POSTGRES_CLEANUP_FAILED';failures.push(error);}
   }
   if(failures.length===0){
    try{
     await assertScratch();
     for(const entry of clusters.values())assert.equal(await inspect(entry),null,'Postmaster reappeared before removal');
     await rm(scratch,{recursive:true,maxRetries:10,retryDelay:300});
     try{await lstat(scratch);throw coded('OWNED_POSTGRES_DIRECTORY_REMAINS');}catch(error){if(!missing(error))throw error;}
     removed=true;receipt.removed=true;receipt.verified=true;
    }catch(error){receipt.removalError=error?.code??error?.message??'OWNED_POSTGRES_REMOVAL_FAILED';failures.push(error);}
   }
   if(failures.length){const error=new AggregateError(failures,'Owned PostgreSQL cleanup failed; retained data must be reviewed');error.receipt=receipt;throw error;}
   return receipt;
  },
 };
}
