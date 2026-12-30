// Reproducible disposable-cluster wrapper. The existing test:pg command still targets only an explicit loopback database.
import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {mkdir,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {basename,join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {createOwnedPostgresWorkspace} from './owned-postgres-cluster.mjs';

const usage='Usage: node scripts/verify-owned-postgres.mjs tests|recovery\nCreates one fresh synthetic loopback-only PostgreSQL cluster, runs the existing verifier, then records verified cleanup. Never adopts an existing cluster.';
if(process.argv.length===3&&process.argv[2]==='--help'){console.log(usage);process.exit(0);}
assert.ok(process.argv.length===3&&['tests','recovery'].includes(process.argv[2]),usage);
const mode=process.argv[2],output=resolve('.verification');
await mkdir(output,{recursive:true});
const bin=process.env.CG_PG_BIN??(process.platform==='win32'?'C:/Program Files/PostgreSQL/18/bin':'');
const binary=name=>bin?join(bin,name+(process.platform==='win32'?'.exe':'')):name;
const run=promisify(execFile);
const source=(await run('git',['rev-parse','HEAD'],{windowsHide:true,timeout:5000})).stdout.trim();
const workspace=await createOwnedPostgresWorkspace({outputDirectory:output,pgBin:bin,prefix:'native-'});
const directory=workspace.registerCluster('cluster'),password=randomBytes(32).toString('hex'),user='cybergents_test';
const passwordFile=join(workspace.scratch,'initial-password'),startedAt=new Date().toISOString();
const receiptFile=join(output,basename(workspace.scratch)+'-execution.json');
const command=mode==='tests'?'scripts/verify-postgres.mjs':'scripts/verify-backup-recovery.mjs';
let cleanup,childExitCode=null;
const failures=[];
try{
 await writeFile(passwordFile,password+'\n',{flag:'wx',mode:0o600});
 await run(binary('initdb'),['-D',directory,'-U',user,'-A','scram-sha-256','--pwfile='+passwordFile,'--encoding=UTF8','--locale=C'],{windowsHide:true,timeout:120_000});
 await rm(passwordFile);
 const reservation=createServer();
 await new Promise((ok,fail)=>reservation.once('error',fail).listen(0,'127.0.0.1',ok));
 const port=reservation.address().port;await new Promise(ok=>reservation.close(ok));
 await workspace.start('cluster',{port});
 console.log(JSON.stringify({source,mode,startedAt,receiptFile,environment:'fresh disposable synthetic loopback PostgreSQL; fixture Auth'}));
 childExitCode=await new Promise((ok,fail)=>{
  const child=spawn(process.execPath,[command],{windowsHide:true,stdio:'inherit',env:{...process.env,
   CG_TEST_DATABASE_URL:`postgresql://${user}:${password}@127.0.0.1:${port}/postgres`,CG_PG_BIN:bin,
   CG_TEST_MAX_WORKERS:process.env.CG_TEST_MAX_WORKERS??'2'}});
  child.once('error',fail);child.once('close',code=>ok(code));
 });
 if(childExitCode!==0)throw new Error('Owned PostgreSQL verifier failed: '+childExitCode);
}catch(error){failures.push(error);}
finally{
 try{cleanup=await workspace.cleanup();}catch(error){cleanup=error.receipt;failures.push(error);}
 await writeFile(receiptFile,JSON.stringify({source,mode,startedAt,finishedAt:new Date().toISOString(),command,
  childExitCode,status:failures.length?'FAILED':'PASS',cleanup,
  limitations:['Synthetic local infrastructure and fixture Auth only; no hosted/provider/human acceptance.','A forced shutdown, if used, is retained separately from successful graceful shutdown.']},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({receiptFile,childExitCode,cleanupVerified:cleanup?.verified??false,forcedShutdownUsed:cleanup?.forcedShutdownUsed??false,status:failures.length?'FAILED':'PASS'}));
}
if(failures.length)throw new AggregateError(failures,'Owned PostgreSQL verification did not complete cleanly');
