// Real PostgreSQL verification never silently falls back to PGlite or targets a customer database.
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
if(!process.env.CG_TEST_DATABASE_URL)throw new Error('Set CG_TEST_DATABASE_URL to an isolated loopback PostgreSQL admin database');
const target=new URL(process.env.CG_TEST_DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||!['/postgres','/template1'].includes(target.pathname))throw new Error('Only an isolated loopback admin database is supported');
await mkdir('.verification',{recursive:true});
function run(args){return new Promise((done,fail)=>{
 const child=spawn(process.execPath,args,{env:process.env,windowsHide:true,stdio:'inherit'});
 child.on('error',fail);child.on('close',code=>code===0?done():fail(new Error('PostgreSQL verification command failed: '+code)));
});}
await run(['scripts/verify-migrations.mjs']);
await run(['node_modules/vitest/vitest.mjs','run','--reporter=default','--reporter=json','--outputFile=.verification/regression-postgresql.json']);
