// Ephemeral confidential transport into the unchanged committed verifier.
// Only a public key and authenticated ciphertext cross the workspace boundary.
import {generateKeyPairSync,privateDecrypt,createDecipheriv,constants} from 'node:crypto';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
const root=process.cwd(),base=resolve('.verification/b51-b75/preview-bridge-01');
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
await writeFile(base+'.public.pem',publicKey.export({type:'spki',format:'pem'}),{flag:'wx'});
console.log(JSON.stringify({state:'awaiting_encrypted_private_input'}));
const deadline=Date.now()+120000;
for(;;){try{await stat(base+'.encrypted.json');break;}catch{if(Date.now()>deadline)throw new Error('Private input deadline');await new Promise(done=>setTimeout(done,100));}}
const packetBytes=await readFile(base+'.encrypted.json');if(packetBytes.length>32768)throw new Error('Private input size');
const packet=JSON.parse(packetBytes),key=privateDecrypt({key:privateKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},Buffer.from(packet.wrappedKey,'base64'));
const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(packet.nonce,'base64'));decipher.setAAD(Buffer.from('Cybergents e14e50c protected preview verifier input/1'));decipher.setAuthTag(Buffer.from(packet.tag,'base64'));
const plain=Buffer.concat([decipher.update(Buffer.from(packet.ciphertext,'base64')),decipher.final()]);key.fill(0);
const input=JSON.parse(plain.toString());if(input.expectedSource!=='e14e50c9925e95936a37967dd20f9fa81c3d8acf'||input.deploymentId!=='dpl_BQM7PGkZnUG4N7Gyyw8TD3E694Db'||!input.url.startsWith('https://cybergents-staging-9el6lkwtl-eduradiusllc.vercel.app/?'))throw new Error('Private input target mismatch');
const child=spawn(process.execPath,['scripts/verify-protected-preview.mjs'],{cwd:root,windowsHide:true,stdio:['pipe','inherit','inherit']});
child.stdin.end(Buffer.concat([plain,Buffer.from('\n')]));plain.fill(0);input.url=undefined;
child.once('error',()=>{console.error('Private verifier launch failed');process.exitCode=1;});
child.once('close',code=>{process.exitCode=code??1;});
