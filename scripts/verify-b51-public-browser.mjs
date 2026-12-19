// Hydrated public UI on a private loopback Next server. All backend/provider
// configuration is disabled; this never submits email/payment/customer actions.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,relative,join} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const root=resolve(import.meta.dirname,'..'),sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
if(process.env.CG_EXPECTED_SOURCE)assert.equal(sha,process.env.CG_EXPECTED_SOURCE);
const sourceDirty=execFileSync('git',['status','--porcelain','--untracked-files=normal','--','app','components','lib','tests','scripts','supabase','sdk','.github','middleware.ts','instrumentation.ts','vitest.config.mts','.env.example','.gitattributes','vercel.json','package.json','package-lock.json','public','styles','types','brand/colors.json','tsconfig.json','next.config.ts','next.config.mjs','next.config.js','tailwind.config.ts','postcss.config.mjs','postcss.config.js','eslint.config.mjs','eslint.config.js'],{cwd:root,encoding:'utf8'}).trim()!=='';
if(process.env.CG_REQUIRE_CLEAN_SOURCE==='1')assert.equal(sourceDirty,false,'Frozen source required for public browser proof');
const requested=process.env.CG_B51_EVIDENCE_ROOT??`docs/rc1/b51-b75/evidence/${sha}/run-${process.env.GITHUB_RUN_ID??'01'}-${process.env.GITHUB_RUN_ATTEMPT??'1'}`;
const output=resolve(root,requested);assert.match(relative(root,output).replaceAll('\\','/'),new RegExp(`^docs/rc1/b51-b75/evidence/${sha}/run-[a-zA-Z0-9-]+$`));
const directory=join(output,'public-browser');await mkdir(directory,{recursive:true});
const processEnv={...process.env};
// Names come from the committed template; no user secret file is inspected.
for(const match of (await readFile(join(root,'.env.example'),'utf8')).matchAll(/^([A-Z][A-Z0-9_]+)=/gm))processEnv[match[1]]='';
Object.assign(processEnv,{CG_DEPLOYMENT_MODE:'protected_preview',NEXT_PUBLIC_CG_DEPLOYMENT_MODE:'protected_preview',NEXT_PUBLIC_SITE_URL:'http://127.0.0.1:3100',NEXT_TELEMETRY_DISABLED:'1'});
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3100'],{cwd:root,env:processEnv,windowsHide:true,stdio:['ignore','pipe','pipe']});
let outputLog='';for(const stream of [child.stdout,child.stderr])stream.on('data',bytes=>{outputLog=(outputLog+bytes).slice(-128000);});
let browserServer,browser,currentContext,closing;const abort=new AbortController();
const delay=ms=>new Promise(done=>setTimeout(done,ms));
async function bounded(label,promise,ms){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} exceeded ${ms}ms`)),ms);})]);}finally{clearTimeout(timer);}}
async function settledReveals(page){
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-reveal]')].every(node=>{const style=getComputedStyle(node);return style.opacity==='1'&&(style.transform==='none'||new DOMMatrixReadOnly(style.transform).isIdentity);}),undefined,{timeout:10000});
 return page.evaluate(()=>{const nodes=[...document.querySelectorAll('[data-reveal]')];return{observed:nodes.length,settled:nodes.filter(node=>{const style=getComputedStyle(node);return style.opacity==='1'&&(style.transform==='none'||new DOMMatrixReadOnly(style.transform).isIdentity);}).length};});
}
async function cleanup(){return closing??=(async()=>{
 abort.abort();if(currentContext)await bounded('context cleanup',currentContext.close(),3000).catch(()=>undefined);
 if(browserServer)await bounded('browser cleanup',browserServer.close(),3000).catch(()=>bounded('owned browser kill',browserServer.kill(),5000).catch(()=>browserServer.process().kill('SIGKILL')));
 if(child.exitCode===null){child.kill('SIGTERM');await bounded('owned Next cleanup',new Promise(done=>child.once('exit',done)),5000).catch(()=>child.kill('SIGKILL'));}
})();}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void cleanup().finally(()=>process.exit(1));});
const report={sourceRevision:sha,sourceDirty,startedAt:new Date().toISOString(),mode:'protected_preview',transport:'actual hydrated loopback Next production server; backend disabled; no actual Auth/MFA',views:[],readiness:null,complete:false,limitations:['Public pages and labeled client-side demonstration interaction only.','No sign-in submission, actual human/provider identity, workspace access or hosted enforcement is established.','Readiness is reported separately from application HTTP availability.']};
try{
 const readyStart=Date.now();while(true){if(abort.signal.aborted)throw new Error('Capture aborted');if(child.exitCode!==null)throw new Error('Owned Next server exited before readiness');try{const r=await fetch('http://127.0.0.1:3100/login',{signal:AbortSignal.timeout(2000)});if(r.status===200)break;}catch{}if(Date.now()-readyStart>60000)throw new Error('Loopback Next readiness deadline');await delay(250);}
 browserServer=await chromium.launchServer({...(process.env.CG_BROWSER_CHANNEL==='bundled'?{}:{channel:'chrome'}),headless:true,timeout:30000});browser=await chromium.connect(browserServer.wsEndpoint(),{timeout:10000});
 for(const item of [{name:'landing',path:'/',status:200,text:'Cybergents'},{name:'sign-in',path:'/login',status:200,text:'Sign in to your workspace'},{name:'onboarding-unavailable',path:'/onboarding',status:200,text:'protected preview'},{name:'not-found',path:'/b51-intentionally-missing',status:404,text:'Nothing here, or nothing you can see.'}]){
  currentContext=await browser.newContext({viewport:{width:1440,height:1050},colorScheme:'light',reducedMotion:'reduce',timezoneId:'UTC'});
  const page=await currentContext.newPage();page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(20000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message.slice(0,300)));
  const response=await page.goto('http://127.0.0.1:3100'+item.path);assert.equal(response.status(),item.status);assert.ok((await page.locator('body').innerText()).toLowerCase().includes(item.text.toLowerCase()));
  const fonts=await bounded('public fonts',page.evaluate(async()=>{const names=['Instrument Sans Variable','Bricolage Grotesque Variable'];for(const n of names)await document.fonts.load(`16px "${n}"`);await document.fonts.ready;return names.map(family=>({family,loaded:[...document.fonts].some(f=>f.family.replaceAll('"','')===family&&f.status==='loaded')}));}),10000);assert.ok(fonts.every(f=>f.loaded));
  // Visiting each viewport triggers the real app's IntersectionObserver reveals.
  // Hydration is also proved by an actual, explicitly labeled sample-only button.
  let hydrationInteraction=null;
  if(item.name==='landing'){
   const approval=page.getByRole('group',{name:'Choose a scenario'}).getByRole('button',{name:'Approval Required'});await approval.scrollIntoViewIfNeeded();await approval.click();await page.waitForFunction(()=>document.querySelector('[role="group"][aria-label="Choose a scenario"] button[aria-pressed="true"]')?.textContent?.includes('Approval Required'));const sample=page.getByRole('region',{name:'Security decision scenarios'});await sample.getByRole('button',{name:'Approve',exact:true}).click();await sample.getByText('Approved — request may proceed',{exact:true}).waitFor();await sample.getByRole('button',{name:'Run scenario again'}).click();await sample.getByRole('button',{name:'Block',exact:true}).click();await sample.getByText('Blocked — request denied',{exact:true}).waitFor();hydrationInteraction={kind:'sample scenario decision',approvalObserved:true,blockObserved:true,businessEffect:false};
  }
  const observations=[];
  for(const viewport of [{width:1440,height:1050},{width:390,height:844}]){
   await page.setViewportSize(viewport);await page.evaluate(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight*.8){scrollTo(0,y);await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));}scrollTo(0,0);});
   // Observe the finite real transition for every reveal; do not alter motion.
   const reveals=await settledReveals(page);assert.equal(reveals.settled,reveals.observed);if(item.name==='landing')assert.ok(reveals.observed>0,'Landing reveal markers must be present');
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false,'Public horizontal overflow');
   const axe=await bounded('public accessibility',new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze(),45000);
   if(axe.violations.length){const artifact=item.name+'-'+viewport.width+'-accessibility-failure.json';await writeFile(join(directory,artifact),JSON.stringify({view:item.name,path:item.path,viewport,recordedAt:new Date().toISOString(),reveals,violations:axe.violations,documentHtml:await page.content()},null,2)+'\n',{flag:'wx'});report.accessibilityFailure={artifact,view:item.name,viewport};}
   assert.equal(axe.violations.length,0,JSON.stringify(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));
   const name=item.name+(viewport.width===390?'-mobile':'')+'.png',bytes=await page.screenshot({fullPage:true});await writeFile(join(directory,name),bytes,{flag:'wx'});observations.push({viewport,reveals,horizontalOverflow:overflow,axeViolations:axe.violations.length,axePasses:axe.passes.length,axeIncomplete:axe.incomplete.length,screenshot:name,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  assert.deepEqual(errors,[]);const view={...item,observedStatus:response.status(),fonts,hydrationInteraction,observations};report.views.push(view);await writeFile(join(directory,item.name+'.result.json'),JSON.stringify(view,null,2)+'\n',{flag:'wx'});await bounded('public view cleanup',currentContext.close(),3000);currentContext=undefined;
 }
 const health=await fetch('http://127.0.0.1:3100/api/health',{signal:AbortSignal.timeout(5000)}),readiness=await health.json();assert.equal(health.status,200);assert.equal(readiness.application,'available');assert.equal(readiness.mode,'protected_preview');assert.equal(readiness.backend.status,'disabled');assert.equal(readiness.backend.verified,false);assert.equal(readiness.gatewayApi,false);assert.equal(readiness.releaseDecision,'NO-GO');
 const rejectedMutations=[];for(const path of ['/api/internal/reliability','/api/v1/decisions']){const response=await fetch('http://127.0.0.1:3100'+path,{method:'POST',headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)}),body=await response.json();assert.equal(response.status,503);assert.equal(body.code,'PREVIEW_BACKEND_DISABLED');rejectedMutations.push({path,status:response.status,code:body.code});}
 report.readiness={httpStatus:health.status,body:readiness,rejectedMutations,interpretation:'Actual protected-preview readiness and disabled mutation responses, distinct from successful public page rendering'};report.complete=true;
}catch(error){report.failure=error instanceof Error?error.message.slice(0,2000):'Unknown public capture failure';process.exitCode=1;}
finally{await cleanup();const ownedBrowser=browserServer?.process();report.cleanup={browserPid:ownedBrowser?.pid??null,browserExitObserved:ownedBrowser?ownedBrowser.exitCode!==null||ownedBrowser.signalCode!==null:null,nextPid:child.pid,nextExitObserved:child.exitCode!==null||child.signalCode!==null};if(report.complete&&(report.cleanup.browserExitObserved!==true||!report.cleanup.nextExitObserved)){report.complete=false;report.failure='Owned public browser or Next server exit was not confirmed';process.exitCode=1;}report.completedAt=new Date().toISOString();await writeFile(join(directory,'public-browser-result.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});await writeFile(join(directory,'next-runtime.log'),outputLog,{flag:'wx'});console.log(JSON.stringify({sourceRevision:sha,complete:report.complete,views:report.views.length,failure:report.failure??null}));}
