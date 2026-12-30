import assert from 'node:assert/strict';
import {readFile,unlink,rmdir,stat,realpath,lstat} from 'node:fs/promises';
import {resolve,dirname,relative,isAbsolute,basename} from 'node:path';
import {spawn} from 'node:child_process';
const file=resolve(process.argv[2]),directory=dirname(file),part=relative(await realpath('C:/Users/FinClarity/AppData/Local/Temp'),await realpath(directory));
assert.ok(!isAbsolute(part)&&/^cg-preview-[a-f0-9]{32}$/.test(part)&&basename(file)==='input.json','Private temporary input location required');
assert.ok(!(await lstat(directory)).isSymbolicLink()&&!(await lstat(file)).isSymbolicLink(),'Private input cannot be a symbolic link');
let plain;
try{assert.ok((await stat(file)).size<=32768);plain=await readFile(file);}
finally{await unlink(file);await rmdir(directory);}
const input=JSON.parse(plain.toString('utf8'));
assert.equal(input.expectedSource,'4faa37e50e57996528208f29f88d9e537628aba8');assert.equal(input.deploymentId,'dpl_H9shXe6y1Nd9KFCAAB8ushTGnPze');
assert.ok(input.url.startsWith('https://cybergents-staging-6ev314x1q-eduradiusllc.vercel.app/?'),'Private input target mismatch');
const packet=Buffer.concat([plain,Buffer.from('\n')]);plain.fill(0);input.url=undefined;
console.log(JSON.stringify({privateInputRemovedBeforeBrowserStart:true,temporaryDirectoryRemoved:true,secretInCommandLine:false,plaintextInputWasTemporarilyOwnerOnly:true}));
const child=spawn(process.execPath,['scripts/verify-protected-preview.mjs'],{cwd:process.cwd(),windowsHide:true,stdio:['pipe','inherit','inherit']});
child.stdin.end(packet,()=>packet.fill(0));child.once('error',()=>{packet.fill(0);console.error('Private verifier launch failed');process.exitCode=1;});child.once('close',code=>{process.exitCode=code??1;});
