// Authorized protected-preview inspection. The temporary share URL arrives only
// through a bounded stdin line and is never stored in artifacts or environment.
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile,lstat,realpath} from 'node:fs/promises';
import {resolve,relative,dirname,join,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const root=resolve(import.meta.dirname,'..'),limit=16384;
/** An operator must explicitly select the backend contract. Neither mode proves connectivity. */
export function previewReadiness(health, expectedSource, expectedBackend = 'disabled') {
 const body = health?.body;
 const disabled = expectedBackend === 'disabled';
 requireFact(disabled || expectedBackend === 'configured_unverified', 'Unknown preview backend contract');
 requireFact(/^[a-f0-9]{40}$/.test(expectedSource) && health?.status === 200 && body?.ok === true
   && body.application === 'available' && body.sourceRevision === expectedSource
   && body.mode === (disabled ? 'protected_preview' : 'backend-configured')
   && body.backend?.status === expectedBackend && body.backend.verified === false
   && (disabled ? body.gatewayApi === false : typeof body.gatewayApi === 'boolean')
   && body.hostedCertification === 'UNVERIFIED' && body.releaseDecision === 'NO-GO',
   'Preview health, source or backend contract mismatch');
 return {status:health.status, application:body.application, mode:body.mode,
   backend:{status:expectedBackend, verified:false}, gatewayApi:body.gatewayApi,
   hostedCertification:body.hostedCertification, releaseDecision:body.releaseDecision, sourceRevision:expectedSource};
}
/** Only retain tokenless facts from an observed deployment-protection response. */
export function recognizeVercelProtection(status,location,expectedOrigin){
 const rejected={anonymousHttpStatus:status,barrierObserved:false,barrierKind:'unrecognized'};
 let expected;try{expected=new URL(expectedOrigin);}catch{return rejected;}
 if(expected.protocol!=='https:'||expected.origin!==expectedOrigin||expected.pathname!=='/'||expected.search||expected.hash||expected.username||expected.password||!/^cybergents-staging-[a-z0-9-]+-eduradiusllc\.vercel\.app$/.test(expected.hostname))return rejected;
 if(status===401||status===403)return{...rejected,barrierObserved:true,barrierKind:'http_denial'};
 if(![302,303,307,308].includes(status)||typeof location!=='string'||location.length>16384||location.includes('#')||location.includes('\\')||/[\u0000-\u0020\u007f]/.test(location))return rejected;
 let redirect;try{redirect=new URL(location);}catch{return rejected;}
 if(redirect.origin!=='https://vercel.com'||redirect.pathname!=='/sso-api'||redirect.username||redirect.password||redirect.hash)return rejected;
 const entries=[...redirect.searchParams];
 if(entries.some(([key,value])=>!['url','nonce'].includes(key)||!value||value.length>8192||/[\u0000-\u001f\u007f]/.test(value))||new Set(entries.map(([key])=>key)).size!==entries.length||redirect.searchParams.getAll('url').length!==1||redirect.searchParams.get('url')!==expectedOrigin+'/')return rejected;
 return{anonymousHttpStatus:status,barrierObserved:true,barrierKind:'vercel_sso_redirect',redirectOrigin:redirect.origin,redirectPath:redirect.pathname,targetOrigin:expected.origin};
}
const harnessPaths=new Set(['scripts/verify-protected-preview.mjs','scripts/verify-protected-preview.d.mts','tests/protected-preview-verifier.test.ts','scripts/summarize-verification.mjs','scripts/operating-assurance.mjs','scripts/operating-assurance.d.mts','tests/operating-assurance.test.ts']);
/** A new verifier may inspect an unchanged deployed app; all other deltas fail closed. */
export function reviewVerifierDelta(paths){
 if(!Array.isArray(paths)||paths.some(path=>typeof path!=='string'||!path||path.includes('\\')||/(?:^|\/)\.{1,2}(?:\/|$)/.test(path)||!(path.startsWith('docs/')&&path.length>5||harnessPaths.has(path))))throw new Error('Verifier revision changes files outside the approved documentation and verifier harness');
 return{applicationRuntimeByteIdentical:true,reviewedHarnessDelta:paths.map(path=>({path,kind:path.startsWith('docs/')?'documentation':'verifier_harness'}))};
}
async function inputLine(){return new Promise((done,fail)=>{
 const rawBefore=process.stdin.isRaw;
 if(process.stdin.isTTY)process.stdin.setRawMode(true);
 let value='';const timer=setTimeout(()=>finish(new Error('Verifier input deadline')),60000);
 function finish(error,result){clearTimeout(timer);process.stdin.off('data',data);process.stdin.off('end',end);if(process.stdin.isTTY)process.stdin.setRawMode(Boolean(rawBefore));process.stdin.pause();if(error)fail(error);else done(result);}
 function end(){finish(new Error('One newline-terminated verifier input is required'));}
 function data(chunk){const index=chunk.indexOf('\n'),part=index<0?chunk:chunk.slice(0,index);if(Buffer.byteLength(value)+Buffer.byteLength(part)>limit)return finish(new Error('Verifier input exceeds16KiB'));value+=part;if(index>=0){if(chunk.slice(index+1).trim())return finish(new Error('Only one verifier input line is allowed'));finish(null,value.replace(/\r$/,''));}}
 process.stdin.setEncoding('utf8');process.stdin.on('data',data);process.stdin.once('end',end);process.stdin.resume();
});}
async function bounded(label,promise,ms){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} deadline exceeded`)),ms);})]);}finally{clearTimeout(timer);}}
async function settledReveals(page){
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-reveal]')].every(node=>{const style=getComputedStyle(node);return style.opacity==='1'&&(style.transform==='none'||new DOMMatrixReadOnly(style.transform).isIdentity);}),undefined,{timeout:10000});
 return page.evaluate(()=>{const nodes=[...document.querySelectorAll('[data-reveal]')];return{observed:nodes.length,settled:nodes.filter(node=>{const style=getComputedStyle(node);return style.opacity==='1'&&(style.transform==='none'||new DOMMatrixReadOnly(style.transform).isIdentity);}).length};});
}
function requireFact(condition,message){if(!condition)throw new Error(message);}
const slash=value=>value.split(sep).join('/');
async function run(){
 // Playwright debug logging could otherwise print the temporary navigation URL.
 delete process.env.DEBUG;delete process.env.PWDEBUG;
 console.log(JSON.stringify({state:'awaiting_preview_verification_input'}));
 let input;try{input=JSON.parse(await inputLine());}catch{throw new Error('Invalid or missing protected preview verifier input');}
 requireFact(input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).every(key=>['url','expectedSource','deploymentId','output','expectedBackend'].includes(key))&&['url','expectedSource','deploymentId','output'].every(key=>typeof input[key]==='string'),'Invalid protected preview verifier fields');
 const expectedBackend=input.expectedBackend===undefined?'disabled':input.expectedBackend;
 requireFact(['disabled','configured_unverified'].includes(expectedBackend),'Invalid protected preview backend contract');
 const disabled=expectedBackend==='disabled';
 requireFact(/^[a-f0-9]{40}$/.test(input.expectedSource)&&/^dpl_[A-Za-z0-9]{8,80}$/.test(input.deploymentId),'Invalid protected preview source or deployment identifier');
 let target;try{target=new URL(input.url);}catch{throw new Error('Invalid protected preview address');}
 requireFact(target.protocol==='https:'&&!target.username&&!target.password&&!target.port&&!target.hash&&target.pathname==='/'&&/^cybergents-staging-[a-z0-9-]+-eduradiusllc\.vercel\.app$/.test(target.hostname),'Protected preview address is outside the approved deployment host');
 requireFact(target.searchParams.size>0&&[...target.searchParams].every(([key,value])=>/^[A-Za-z0-9_-]{1,80}$/.test(key)&&value.length<=8192),'Temporary protected share query is required');
 const origin=target.origin,secrets=[...target.searchParams.values()].filter(value=>value.length>=8);
 const sanitize=value=>{let text=String(value);for(const secret of secrets)for(const variant of [secret,encodeURIComponent(secret),encodeURIComponent(encodeURIComponent(secret))])text=text.split(variant).join('[redacted]');return text.replace(/https?:\/\/[^\s<>"'`]+/g,url=>{try{const parsed=new URL(url);return parsed.origin+parsed.pathname;}catch{return '[redacted URL]';}}).slice(0,1600);};
 const output=resolve(root,input.output),part=slash(relative(root,output));
 const evidenceRoot=part.startsWith('docs/rc1/b31-b40/evidence/')?'docs/rc1/b31-b40/evidence/':'docs/rc1/b51-b75/evidence/';
 requireFact(!isAbsolute(relative(root,output))&&new RegExp(`^${evidenceRoot}${input.expectedSource}/run-[A-Za-z0-9-]+/hosted-preview$`).test(part),'Fresh source-bound hosted-preview output required');
 for(let parent=dirname(output);parent!==root;parent=dirname(parent)){try{const item=await lstat(parent);requireFact(item.isDirectory()&&!item.isSymbolicLink(),'Evidence ancestor must be a regular directory');}catch(error){if(error.code!=='ENOENT')throw error;}}
 await mkdir(dirname(output),{recursive:true});requireFact(slash(relative(await realpath(root),await realpath(dirname(output)))).startsWith(evidenceRoot),'Evidence parent resolved outside workspace');await mkdir(output);
 const report={type:'authorized-protected-preview-browser-verification',expectedSource:input.expectedSource,deploymentId:input.deploymentId,origin,startedAt:new Date().toISOString(),complete:false,status:'FAILED',views:[],readiness:null,networkIsolation:{enforced:true,blockedOrigins:[],blockedRequestCount:0},limitations:['Temporary deployment-protection sharing is not application authentication or human MFA.','Protected preview backend is disabled; demonstration records are samples.','No email, payment, actual customer submission, hosted enforcement or T28/T32 acceptance is established.']};
 if(!disabled)report.limitations[1]='Read-only configured Preview. Backend connectivity and workspace authentication remain unverified. Demo records are samples.';
 Object.assign(report,{expectedBackend,expectedDeploymentSource:input.expectedSource,actualVerifierSource:null,applicationRuntimeByteIdentical:null,reviewedHarnessDelta:null});
 let browserServer,context,anonymous,closing,timedOut=false,phase='source check',firstSharedNavigation=true;
 const close=()=>closing??=(async()=>{
  if(anonymous)await bounded('anonymous request cleanup',anonymous.dispose(),3000).catch(()=>undefined);
  if(context)await bounded('preview context cleanup',context.close(),3000).catch(()=>undefined);
  if(browserServer)await bounded('preview browser cleanup',browserServer.close(),3000).catch(()=>bounded('owned preview browser kill',browserServer.kill(),5000).catch(()=>browserServer.process().kill('SIGKILL')));
 })();
 const overall=setTimeout(()=>{timedOut=true;void close();},240000);
 const signal=()=>{timedOut=true;void close();};process.once('SIGINT',signal);process.once('SIGTERM',signal);
 try{
  const actualVerifierSource=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();requireFact(/^[a-f0-9]{40}$/.test(actualVerifierSource),'Invalid actual verifier source');
  report.actualVerifierSource=actualVerifierSource;
  const changedPaths=execFileSync('git',['diff','--no-renames','--name-only','-z',`${input.expectedSource}..${actualVerifierSource}`,'--'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
  const reviewedDelta=reviewVerifierDelta(changedPaths);
  const dirty=execFileSync('git',['status','--porcelain','--untracked-files=normal','--','app','components','lib','tests','scripts','supabase','sdk','.github','middleware.ts','instrumentation.ts','vitest.config.mts','.env.example','.gitattributes','vercel.json','package.json','package-lock.json','public','styles','types','brand/colors.json','tsconfig.json','next.config.ts','next.config.mjs','next.config.js','tailwind.config.ts','postcss.config.mjs','postcss.config.js','eslint.config.mjs','eslint.config.js'],{cwd:root,encoding:'utf8'}).trim();requireFact(dirty==='','Clean frozen source required for protected preview verification');
  report.actualVerifierSource=actualVerifierSource;report.expectedDeploymentSource=input.expectedSource;Object.assign(report,reviewedDelta);report.sourceDirty=false;
  const {chromium,request}=await import('@playwright/test'),{default:AxeBuilder}=await import('@axe-core/playwright');
  phase='anonymous protection barrier';anonymous=await request.newContext({ignoreHTTPSErrors:false});const barrier=await anonymous.get(origin+'/',{timeout:10000,maxRedirects:0});report.protection=recognizeVercelProtection(barrier.status(),barrier.headers().location,origin);requireFact(report.protection.barrierObserved,'Anonymous deployment protection barrier was not observed');await anonymous.dispose();anonymous=undefined;
  phase='owned Chrome launch';browserServer=await chromium.launchServer({channel:'chrome',headless:true,timeout:30000});if(timedOut){await browserServer.kill();throw new Error('Overall verification deadline exceeded');}
  const browser=await chromium.connect(browserServer.wsEndpoint(),{timeout:10000});context=await browser.newContext({viewport:{width:1440,height:1050},colorScheme:'dark',reducedMotion:'reduce',timezoneId:'UTC',serviceWorkers:'block'});
  const blocked=new Set();let blockedCount=0;
  await context.route('**/*',async route=>{const request=route.request();let url;try{url=new URL(request.url());}catch{await route.abort('blockedbyclient');return;}
   if(url.protocol==='about:'||url.protocol==='data:'||url.protocol==='blob:'){await route.continue();return;}
   if(url.origin!==origin||(!disabled&&!['GET','HEAD'].includes(request.method()))){blocked.add(url.origin);blockedCount++;await route.abort('blockedbyclient');return;}
   const containsShare=[...target.searchParams].some(([key,value])=>url.searchParams.getAll(key).includes(value));
   if(containsShare){if(!firstSharedNavigation||!request.isNavigationRequest()||url.href!==target.href){blockedCount++;await route.abort('blockedbyclient');return;}firstSharedNavigation=false;}
   const headers=request.headers();if(headers.referer)headers.referer=origin+'/';await route.continue({headers});
  });
  if(typeof context.routeWebSocket==='function')await context.routeWebSocket('**/*',socket=>{blockedCount++;try{blocked.add(new URL(socket.url()).origin);}catch{}socket.close({code:1008,reason:'Read-only verifier network isolation'});});
  phase='protected share bootstrap';const bootstrap=await context.newPage(),bootstrapResponse=await bootstrap.goto(target.href,{waitUntil:'domcontentloaded',timeout:25000});report.protection.sharedHttpStatus=bootstrapResponse?.status()??null;requireFact(bootstrapResponse?.status()===200,'Temporary share bootstrap did not return200');requireFact(new URL(bootstrap.url()).origin===origin,'Protection bootstrap left the approved origin');await bootstrap.close();
  const jsonRequest=async(path,method='GET')=>{requireFact(path.startsWith('/')&&!path.startsWith('//')&&!path.includes('?'),'Fixed tokenless preview request path required');const response=await context.request.fetch(origin+path,{method,data:method==='POST'?'{}':undefined,headers:{'content-type':'application/json',referer:origin+'/'},timeout:10000,maxRedirects:0});let body;try{body=await response.json();}catch{throw new Error('Preview endpoint returned a non-JSON response');}return{status:response.status(),body};};
  phase='preview readiness';report.readiness=previewReadiness(await jsonRequest('/api/health'),input.expectedSource,expectedBackend);
  const views=[{name:'landing',path:'/',status:200,text:'Cybergents'},{name:'sign-in',path:'/login',status:200,text:'Sign in to your workspace'},{name:'onboarding-unavailable',path:'/onboarding',status:200,text:'protected preview'},{name:'demo-overview',path:'/w/demo/overview',status:200,text:'Sample data'},{name:'not-found',path:'/b51-intentionally-missing',status:404,text:'Nothing here, or nothing you can see.'}];
  if(!disabled)views[2]={name:'onboarding-sign-in',path:'/onboarding',status:200,text:'Sign in to your workspace'};
  for(const item of views){phase=item.name;const page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(20000);page.on('pageerror',error=>errors.push(sanitize(error.message)));
   const response=await page.goto(origin+item.path,{waitUntil:'domcontentloaded'});requireFact(response?.status()===item.status,'Preview page HTTP status mismatch');
   const current=new URL(page.url());
   const expectedPath=!disabled&&item.path==='/onboarding'?'/login?next=/onboarding':item.path;
   requireFact(current.origin===origin&&!current.hash&&current.pathname+current.search===expectedPath,'Unexpected preview destination');
   requireFact((await page.locator('body').innerText()).toLowerCase().includes(item.text.toLowerCase()),'Required preview page text missing');
   const fonts=await bounded('preview fonts',page.evaluate(async()=>{const names=['Instrument Sans Variable','Bricolage Grotesque Variable'];for(const family of names)await document.fonts.load(`16px "${family}"`);await document.fonts.ready;return names.map(family=>({family,loaded:[...document.fonts].some(font=>font.family.replaceAll('"','')===family&&font.status==='loaded')}));}),10000);requireFact(fonts.every(font=>font.loaded),'Approved preview typography was not loaded');
   const observations=[];for(const viewport of [{width:1440,height:1050},{width:390,height:844}]){phase=item.name+'-'+viewport.width;await page.setViewportSize(viewport);await page.evaluate(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight*.8){scrollTo(0,y);await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));}scrollTo(0,0);});
    const reveals=await settledReveals(page);requireFact(reveals.settled===reveals.observed&&(item.name!=='landing'||reveals.observed>0),'Preview reveals did not reach their actual completed state');
    const text=await page.locator('body').innerText();requireFact(!secrets.some(secret=>text.includes(secret)||text.includes(encodeURIComponent(secret))),'Temporary share material unexpectedly appeared in rendered content');
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);requireFact(!overflow,'Preview has horizontal viewport overflow');const axe=await bounded('preview accessibility',new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze(),45000);requireFact(axe.violations.length===0,'Preview accessibility violations: '+axe.violations.map(value=>value.id).join(','));
    const name=item.name+(viewport.width===390?'-mobile':'')+'.png',bytes=await page.screenshot({fullPage:true,timeout:15000});await writeFile(join(output,name),bytes,{flag:'wx'});observations.push({viewport,reveals,horizontalOverflow:overflow,axeViolations:axe.violations.length,axePasses:axe.passes.length,axeIncomplete:axe.incomplete.length,screenshot:name,sha256:createHash('sha256').update(bytes).digest('hex')});
   }
   requireFact(errors.length===0,'Preview page emitted errors: '+errors.join(';'));const view={...item,observedStatus:response.status(),url:origin+item.path,fonts,observations,pageErrors:errors};report.views.push(view);await writeFile(join(output,item.name+'.result.json'),JSON.stringify(view,null,2)+'\n',{flag:'wx'});await page.close();
  }
  phase='unauthorized workspace redirect';const unauthorized=await context.newPage();await unauthorized.goto(origin+'/w/b51-unauthorized/overview',{waitUntil:'domcontentloaded',timeout:20000});requireFact(new URL(unauthorized.url()).origin===origin&&new URL(unauthorized.url()).pathname==='/login','Unauthorized workspace did not redirect to login');report.unauthorizedWorkspace={requestedPath:'/w/b51-unauthorized/overview',finalPath:'/login',redirectObserved:true,applicationAuthentication:false};await unauthorized.close();
  if(disabled){
   phase='disabled mutation routes';report.disabledMutationRoutes=[];for(const path of ['/api/internal/reliability','/api/v1/decisions']){const response=await jsonRequest(path,'POST');requireFact(response.status===503&&response.body.code==='PREVIEW_BACKEND_DISABLED','Protected preview mutation endpoint did not fail closed');report.disabledMutationRoutes.push({path,status:response.status,code:response.body.code});}
  }else report.mutationChecks='NOT RUN — configured backend';
  report.networkIsolation.blockedOrigins=[...blocked].map(sanitize);report.networkIsolation.blockedRequestCount=blockedCount;requireFact(!timedOut,'Overall verification deadline exceeded');report.complete=true;report.status='PASSED';
 }catch(error){report.failure={phase,reason:sanitize(timedOut?'Overall verification deadline exceeded':error instanceof Error?error.message:'Unknown verifier failure')};process.exitCode=1;}
 finally{clearTimeout(overall);process.off('SIGINT',signal);process.off('SIGTERM',signal);await close();const owned=browserServer?.process();report.cleanup={ownedBrowserPid:owned?.pid??null,browserExitObserved:owned?owned.exitCode!==null||owned.signalCode!==null:null};if(report.complete&&report.cleanup.browserExitObserved!==true){report.complete=false;report.status='FAILED';report.failure={phase:'cleanup',reason:'Owned browser exit was not observed'};process.exitCode=1;}report.completedAt=new Date().toISOString();await writeFile(join(output,'protected-preview-result.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});if(!report.complete)await writeFile(join(output,'protected-preview-failure.json'),JSON.stringify({expectedSource:input.expectedSource,deploymentId:input.deploymentId,origin,...report.failure,recordedAt:report.completedAt},null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({complete:report.complete,status:report.status,sourceRevision:input.expectedSource,deploymentId:input.deploymentId,views:report.views.length,output:part}));}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await run().catch(()=>{console.error('Protected preview verifier rejected its input or could not create fresh evidence');process.exitCode=1;});
