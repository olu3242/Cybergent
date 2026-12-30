import {afterEach,describe,expect,it} from 'vitest';
import {mkdtemp,mkdir,readFile,realpath,rm,stat,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,dirname,join} from 'node:path';
import {createOwnedPostgresWorkspace,runPostgresControl,type PostgresControlResult,type PostgresCleanupReceipt} from '../scripts/owned-postgres-cluster.mjs';

const roots:string[]=[];
type StopMode='fast'|'immediate';
type SimulatedResult=Omit<PostgresControlResult,'controllerStarted'|'controllerExitObserved'>&Partial<Pick<PostgresControlResult,'controllerStarted'|'controllerExitObserved'>>;
type StopBehavior=(context:{directory:string;name:string;mode:StopMode})=>Promise<SimulatedResult>;
const observed={controllerStarted:true,controllerExitObserved:true};
async function fixture(behavior?:StopBehavior){
 const root=await mkdtemp(join(tmpdir(),'cg-owned-postgres-'));roots.push(root);
 const calls:Array<{directory:string;action:string;mode:string|undefined}>=[];
 const simulate=async(_binary:string,args:string[]):Promise<SimulatedResult>=>{
  const directory=args[args.indexOf('-D')+1]!,action=args.includes('start')?'start':args.includes('stop')?'stop':'status';
  const mode=args.includes('-m')?args[args.indexOf('-m')+1]:undefined;calls.push({directory,action,mode});
  if(action==='start'){
   await writeFile(join(directory,'postmaster.pid'),`4242\n${directory}\n${Math.floor(Date.now()/1000)}\n5432\n`);
   return{exitCode:0,timedOut:false};
  }
  if(action==='status'){
   try{await stat(join(directory,'postmaster.pid'));return{exitCode:0,timedOut:false};}catch{return{exitCode:3,timedOut:false};}
  }
  if(behavior)return behavior({directory,name:basename(directory),mode:mode as StopMode});
  await rm(join(directory,'postmaster.pid'));return{exitCode:0,timedOut:false};
 };
 const control=async(binary:string,args:string[]):Promise<PostgresControlResult>=>({...observed,...await simulate(binary,args)});
 const workspace=await createOwnedPostgresWorkspace({outputDirectory:root,control,stopWaitSeconds:1,controllerTimeoutMs:2000});
 async function start(name:string){const directory=workspace.registerCluster(name);await mkdir(directory);await workspace.start(name,{port:5432});return directory;}
 return{root,workspace,start,calls};
}
afterEach(async()=>{
 for(const root of roots.splice(0)){
  expect(await realpath(dirname(root))).toBe(await realpath(tmpdir()));
  expect(basename(root)).toMatch(/^cg-owned-postgres-[A-Za-z0-9]+$/);
  await rm(root,{recursive:true,force:true});
 }
});

describe('owned disposable PostgreSQL cleanup; controlled local infrastructure, no hosted acceptance',()=>{
 it('removes a fresh cluster only after fast shutdown and independent stopped status',async()=>{
  const {workspace,start,calls}=await fixture();await start('cluster');
  const receipt=await workspace.cleanup();expect(receipt.verified).toBe(true);expect(receipt.removed).toBe(true);
  expect(receipt.forcedShutdownUsed).toBe(false);expect(receipt.clusters[0]!.attempts).toEqual([{mode:'fast',exitCode:0,timedOut:false,...observed,verifiedStopped:true}]);
  expect(receipt.clusters[0]!.statusChecks).toEqual([{pidFileAbsent:true,exitCode:3,timedOut:false,...observed}]);
  expect(calls.some(call=>call.action==='status')).toBe(true);await expect(stat(workspace.scratch)).rejects.toMatchObject({code:'ENOENT'});
 });
 it('retains the failed graceful attempt when an owned immediate stop is verified',async()=>{
  const {workspace,start}=await fixture(async({directory,mode})=>{
   if(mode==='fast')return{exitCode:null,timedOut:true,error:'PG_CONTROL_PROCESS_TIMEOUT'};
   await rm(join(directory,'postmaster.pid'));return{exitCode:0,timedOut:false};
  });await start('cluster');
  const receipt=await workspace.cleanup();expect(receipt.verified).toBe(true);expect(receipt.forcedShutdownUsed).toBe(true);
  expect(receipt.clusters[0]!.attempts).toEqual([{mode:'fast',exitCode:null,timedOut:true,error:'PG_CONTROL_PROCESS_TIMEOUT',...observed,verifiedStopped:false},{mode:'immediate',exitCode:0,timedOut:false,...observed,verifiedStopped:true}]);
 });
 it('retains data and fails when shutdown remains unverified',async()=>{
  const {workspace,start}=await fixture(async()=>({exitCode:1,timedOut:false}));const directory=await start('cluster');
  let receipt:PostgresCleanupReceipt|undefined;
  await expect(workspace.cleanup().catch(error=>{receipt=error.receipt;throw error;})).rejects.toThrow(/cleanup failed/);
  expect(receipt?.verified).toBe(false);expect(receipt?.removed).toBe(false);expect(receipt?.clusters[0]!.attempts).toHaveLength(2);
  expect(await readFile(join(directory,'postmaster.pid'),'utf8')).toContain('4242');
 });
 it('attempts both owned clusters even when the first cannot stop, retaining the whole workspace',async()=>{
  const {workspace,start,calls}=await fixture(async({directory,name})=>{
   if(name==='restored')return{exitCode:1,timedOut:false};await rm(join(directory,'postmaster.pid'));return{exitCode:0,timedOut:false};
  });await start('source');await start('restored');
  let receipt:PostgresCleanupReceipt|undefined;
  await workspace.cleanup().catch(error=>{receipt=error.receipt;});
  expect(receipt?.clusters.map(cluster=>[cluster.name,cluster.verifiedStopped])).toEqual([['restored',false],['source',true]]);
  expect(calls.some(call=>basename(call.directory)==='source'&&call.action==='stop')).toBe(true);
  expect(receipt?.removed).toBe(false);expect((await stat(workspace.scratch)).isDirectory()).toBe(true);
 });
 it('refuses an outside data directory in the PID file without signaling it',async()=>{
  const {root,workspace,start,calls}=await fixture();const directory=await start('cluster'),foreign=join(root,'foreign');await mkdir(foreign);
  await writeFile(join(directory,'postmaster.pid'),`4242\n${foreign}\n${Math.floor(Date.now()/1000)}\n5432\n`);
  await expect(workspace.cleanup()).rejects.toThrow(/cleanup failed/);expect(calls.filter(call=>call.action==='stop')).toHaveLength(0);
  expect((await stat(directory)).isDirectory()).toBe(true);expect((await stat(foreign)).isDirectory()).toBe(true);
 });
 it('refuses a replaced PID before immediate fallback and preserves the failed fast receipt',async()=>{
  const {workspace,start,calls}=await fixture(async({directory})=>{
   await writeFile(join(directory,'postmaster.pid'),`9999\n${directory}\n${Math.floor(Date.now()/1000)}\n5432\n`);return{exitCode:1,timedOut:false};
  });await start('cluster');let receipt:PostgresCleanupReceipt|undefined;
  await workspace.cleanup().catch(error=>{receipt=error.receipt;});
  expect(calls.filter(call=>call.action==='stop').map(call=>call.mode)).toEqual(['fast']);
  expect(receipt?.clusters[0]!.attempts).toEqual([{mode:'fast',exitCode:1,timedOut:false,...observed,verifiedStopped:false}]);expect(receipt?.removed).toBe(false);
 });
 it('refuses path traversal and an existing postmaster rather than adopting it',async()=>{
  const {workspace,calls}=await fixture();expect(()=>workspace.registerCluster('../foreign')).toThrow();
  const directory=workspace.registerCluster('cluster');await mkdir(directory);await writeFile(join(directory,'postmaster.pid'),'existing');
  await expect(workspace.start('cluster',{port:5432})).rejects.toThrow(/POSTMASTER_ALREADY_PRESENT/);
  await expect(workspace.cleanup()).rejects.toThrow(/cleanup failed/);expect(calls).toHaveLength(0);
 });
 it('refuses a substituted data-directory junction without deleting its target',async()=>{
  const {root,workspace,start,calls}=await fixture();const directory=await start('cluster'),foreign=join(root,'foreign');
  await mkdir(foreign);await writeFile(join(foreign,'retain.txt'),'foreign fixture');await rm(directory,{recursive:true});
  await symlink(foreign,directory,process.platform==='win32'?'junction':'dir');
  await expect(workspace.cleanup()).rejects.toThrow(/cleanup failed/);expect(calls.filter(call=>call.action==='stop')).toHaveLength(0);
  expect(await readFile(join(foreign,'retain.txt'),'utf8')).toBe('foreign fixture');
 });
 it('bounds an unresponsive controller process without signaling a database PID',async()=>{
  const started=performance.now();
  const result=await runPostgresControl(process.execPath,['-e','setInterval(()=>{},1000)'],{timeoutMs:100});
  expect(result).toMatchObject({timedOut:true,error:'PG_CONTROL_PROCESS_TIMEOUT',controllerStarted:true,controllerExitObserved:true,terminationRequested:true});expect(performance.now()-started).toBeLessThan(10_000);
 });
 it('retains data and never starts an immediate controller when a timed-out controller exit is unobserved',async()=>{
  const {workspace,start,calls}=await fixture(async()=>({exitCode:null,timedOut:true,controllerStarted:true,controllerExitObserved:false,error:'PG_CONTROL_EXIT_UNVERIFIED'}));
  const directory=await start('cluster');let receipt:PostgresCleanupReceipt|undefined;
  await workspace.cleanup().catch(error=>{receipt=error.receipt;});
  expect(calls.filter(call=>call.action==='stop').map(call=>call.mode)).toEqual(['fast']);
  expect(receipt?.clusters[0]!.attempts[0]).toMatchObject({timedOut:true,controllerExitObserved:false,verifiedStopped:false});
  expect(receipt?.removed).toBe(false);expect((await stat(directory)).isDirectory()).toBe(true);
 });
});
