// Isolated, read-only visual regression of the Direction C shell. No hosted or live data.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import {resolve,relative,join} from "node:path";
import {createServer} from "node:net";
import {randomUUID} from "node:crypto";
import {requireBuildReceipt} from "./browser-build-provenance.mjs";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

let origin;
const environment = { ...process.env, CG_DEPLOYMENT_MODE: "protected_preview", NEXT_PUBLIC_CG_DEPLOYMENT_MODE: "protected_preview", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "", NEXT_TELEMETRY_DISABLED: "1" };
const modules = ["overview","setup","agents","verification","passports","posture","policies","approvals","automations","workforce","activity","incidents","notifications","evidence","integrations","keys","people","billing","support","settings"];
const views = ["/","/login","/onboarding","/onboarding/invitation","/direction-c-missing",...modules.map(x=>"/w/demo/"+x),"/w/demo/agents/AGT-104","/w/demo/approvals/REQ-104"];
const source=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
if(process.env.CG_EXPECTED_SOURCE&&process.env.CG_EXPECTED_SOURCE!==source)throw new Error("Direction C source revision mismatch");
const dirty=execFileSync("git",["status","--porcelain","--untracked-files=normal","--","app","components","lib","tests","scripts","supabase","sdk",".github","middleware.ts",".env.example",".gitattributes","vercel.json","package.json","package-lock.json","public","lib/theme.ts","tailwind.config.ts"],{encoding:"utf8"}).trim()!=="";
if(process.env.CG_REQUIRE_CLEAN_SOURCE==="1"&&dirty)throw new Error("Direction C verification requires frozen source");
const report = { sourceRevision:source,sourceDirty:dirty,startedAt:new Date().toISOString(),mode:"protected_preview", checks:[], complete:false, failures:[],limitations:["Demo persona appearance does not grant server permissions; actual role boundaries are tested separately.","Automated axe and keyboard checks do not establish complete human accessibility acceptance, real Auth/MFA or hosted backend operation."] };
const output=resolve(".verification/direction-c",source,"run-"+Date.now()+"-"+randomUUID());
await mkdir(resolve(".verification/direction-c",source),{recursive:true});await mkdir(output);
report.outputDirectory=relative(process.cwd(),output).replaceAll("\\","/");
const overall=new AbortController();let child,childExited,browserServer,browser,browserExited,portReservation,closing,ready=false,nextLog="";
const exited=process=>{if(process.exitCode!==null||process.signalCode!==null)return Promise.resolve({code:process.exitCode,signal:process.signalCode});return new Promise(done=>{process.once("exit",(code,signal)=>done({code,signal}));process.once("error",()=>done({spawnFailed:true}));});};
const bounded=async(label,promise,ms,cleanup=false)=>{let timer,onAbort;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+" deadline exceeded")),ms);if(!cleanup){onAbort=()=>reject(new Error("Direction C overall deadline or signal"));overall.signal.addEventListener("abort",onAbort,{once:true});if(overall.signal.aborted)onAbort();}})]);}finally{clearTimeout(timer);if(onAbort)overall.signal.removeEventListener("abort",onAbort);}};
async function cleanup(){return closing??=(async()=>{
 if(portReservation?.listening)await bounded("owned port reservation close",new Promise((done,reject)=>portReservation.close(error=>error?reject(error):done())),3000,true);
 if(browserServer){try{await bounded("owned browser close",browserServer.close(),5000,true);}catch{try{await bounded("owned browser kill",browserServer.kill(),3000,true);}catch{browserServer.process().kill("SIGKILL");}}}
 let browserExit;if(browserServer)try{browserExit=await bounded("owned browser exit",browserExited,3000,true);}catch{browserServer.process().kill("SIGKILL");try{browserExit=await bounded("forced owned browser exit",browserExited,3000,true);}catch{}}
 let nextExit;if(child){if(child.exitCode===null&&child.signalCode===null)child.kill("SIGTERM");try{nextExit=await bounded("owned Next exit",childExited,5000,true);}catch{child.kill("SIGKILL");try{nextExit=await bounded("forced owned Next exit",childExited,3000,true);}catch{}}}
 report.cleanup={ownedBrowserPid:browserServer?.process().pid??null,ownedBrowserExitObserved:Boolean(browserExit)&&!browserExit.spawnFailed,browserExit,ownedNextPid:child?.pid??null,ownedNextExitObserved:Boolean(nextExit)&&!nextExit.spawnFailed,nextExit};
 if(browserServer&&!report.cleanup.ownedBrowserExitObserved)throw new Error("Owned browser process exit unconfirmed");if(child&&!report.cleanup.ownedNextExitObserved)throw new Error("Owned Next process exit unconfirmed");
})();}
const stop=()=>{overall.abort();void cleanup().catch(()=>{});};for(const signal of ["SIGINT","SIGTERM"])process.once(signal,stop);
const overallTimer=setTimeout(stop,12*60_000);
try {
  const build=await requireBuildReceipt(process.env.CG_DIRECTION_C_BUILD_RECEIPT);
  assert.equal(build.receipt.sourceRevision,source);assert.equal(build.receipt.sourceDirty,dirty);
  report.buildProvenance={receipt:build.path,receiptSha256:build.sha256,buildId:build.receipt.build.buildId,buildDigest:build.receipt.build.digest,sourceInputDigest:build.receipt.sourceInputDigest,assurance:"Successful build wrapper and current byte hashes; not independent bundle or hosted attestation"};
  await writeFile(join(output,"build-receipt.json"),build.bytes,{flag:"wx"});
  // The OS selects an available loopback-only port; require this child's own
  // Ready output before probing, so another listener cannot satisfy readiness.
  const reservation=portReservation=createServer();await bounded("fresh loopback port",new Promise((done,reject)=>{reservation.once("error",reject);reservation.listen(0,"127.0.0.1",()=>{if(overall.signal.aborted||closing)reservation.close();done();});}),3000);const port=reservation.address().port;await bounded("port reservation release",new Promise((done,reject)=>reservation.close(error=>error?reject(error):done())),3000);
  origin="http://127.0.0.1:"+port;environment.VERCEL_GIT_COMMIT_SHA=source;
  child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:environment,windowsHide:true,stdio:["ignore","pipe","pipe"]});childExited=exited(child);
  for(const stream of [child.stdout,child.stderr])stream.on("data",bytes=>{const text=bytes.toString();nextLog=(nextLog+text).slice(-128000);if(/Ready in/.test(nextLog.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g,"")))ready=true;});
  const started=Date.now();while(!ready){if(child.exitCode!==null||child.signalCode!==null)throw new Error("Owned Next process exited before readiness");if(Date.now()-started>30000)throw new Error("Owned Next startup deadline exceeded");await bounded("Next readiness",new Promise(done=>setTimeout(done,100)),1000);}
  const health=await bounded("health JSON",(async()=>{const response=await fetch(origin+"/api/health",{signal:AbortSignal.any([overall.signal,AbortSignal.timeout(3000)])});assert.equal(response.status,200);return await response.json();})(),3500);
  assert.equal(child.exitCode,null);assert.equal(child.signalCode,null);report.startup={ownedNextPid:child.pid,ownReadyOutput:true,loopbackPort:port,healthObserved:true};
  assert.equal(health.mode,"protected_preview");assert.equal(health.backend.status,"disabled");assert.equal(health.releaseDecision,"NO-GO");assert.equal(health.sourceRevision,source);
  const launch=chromium.launchServer({headless:true,timeout:20000,...(process.env.CG_CHROMIUM_EXECUTABLE?{executablePath:process.env.CG_CHROMIUM_EXECUTABLE}:{})});
  void launch.then(server=>{if(overall.signal.aborted||closing)void bounded("late owned browser kill",server.kill(),3000,true).catch(()=>{server.process().kill("SIGKILL");});},()=>{});
  browserServer=await bounded("owned browser launch",launch,22000);browserExited=exited(browserServer.process());browser=await bounded("owned browser connect",chromium.connect(browserServer.wsEndpoint()),10000);
  const context=await bounded("owned browser context",browser.newContext({viewport:{width:1440,height:1000},colorScheme:"light",reducedMotion:"reduce",timezoneId:"UTC"}),10000);
  await context.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
  const page=await bounded("owned browser page",context.newPage(),10000);
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(20000);
  for (const path of views) {
    const errors=[];const onError=e=>errors.push(e.message);page.on("pageerror",onError);
    const response=await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:20000});
    const status=response?.status();const expected=path==="/direction-c-missing"?404:200;
    if (status!==expected) report.failures.push({path,status,expected});
    if (path.startsWith("/w/demo/")) await page.locator(".cg-sidebar").waitFor();
    await page.locator("main h1").first().waitFor();
    for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
      await page.setViewportSize(viewport);
      await bounded("fonts and full-page scroll",page.evaluate(async()=>{await document.fonts.ready;for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight){scrollTo(0,y);await new Promise(requestAnimationFrame);}scrollTo(0,0);}),15000);
      const metrics=await bounded("layout metrics",page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,background:getComputedStyle(document.body).backgroundColor,heading:getComputedStyle(document.querySelector("main h1")).color})),5000);
      const axe=await bounded("desktop/mobile axe",new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze(),25000);
      const violations=axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}));
      const check={path,width:viewport.width,status,...metrics,violations};report.checks.push(check);
      if(metrics.overflow||violations.length)report.failures.push(check);
      if(["/","/login","/w/demo/overview","/w/demo/approvals","/w/demo/evidence"].includes(path)){await writeFile(join(output,(path==="/"?"landing":path.replaceAll("/","-").slice(1))+"-"+viewport.width+".png"),await page.screenshot({fullPage:true,timeout:10000}),{flag:"wx"});}
      console.log(JSON.stringify({path,width:viewport.width,status,overflow:metrics.overflow,violations:violations.map(v=>v.id)}));
    }
    if(errors.length)report.failures.push({path,errors});
    page.off("pageerror",onError);
  }
  await page.goto(origin+"/w/demo/overview");
  await page.setViewportSize({width:1440,height:1000});
  // Exercise all eight appearance choices; server-role evidence is separate.
  const personas=["platform-admin","owner","security-admin","analyst","approver","integration-admin","auditor","external-owner"];
  const selector=page.locator("#persona-ws");
  const options=await bounded("persona options",selector.locator("option").evaluateAll(nodes=>nodes.map(node=>node.value).filter(Boolean)),5000);
  assert.deepEqual([...options].sort(),[...personas].sort());
  report.personas=[];
  for(const persona of personas){
    await selector.selectOption(persona);
    await page.waitForFunction(expected=>document.documentElement.getAttribute("data-persona")===expected,persona);
    assert.equal(await page.locator("html").getAttribute("data-persona"),persona);
    report.personas.push({key:persona,appearanceObserved:true,authorityGranted:false});
  }
  await selector.focus();await page.keyboard.press("Home");
  // Home selects the explicit default-theme option before the eight personas.
  assert.equal(await selector.inputValue(),"");
  await page.waitForFunction(()=>document.documentElement.getAttribute("data-persona")===null);
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(()=>document.documentElement.getAttribute("data-persona")==="platform-admin");
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(()=>document.documentElement.getAttribute("data-persona")==="owner");
  await page.keyboard.press("Tab");
  report.keyboard={nativeSelectorChanged:true,tabMovedFocus:await bounded("keyboard focus",selector.evaluate(element=>document.activeElement!==element),5000)};
  assert.equal(report.keyboard.tabMovedFocus,true);
  assert.match(await page.locator("body").innerText(),/access is always enforced by the server/i);
  assert.match(await page.locator("body").innerText(),/Sample data/i);
  report.personaAppearance=true;
  await requireBuildReceipt(process.env.CG_DIRECTION_C_BUILD_RECEIPT);
  report.complete=report.failures.length===0;
  if(!report.complete)process.exitCode=1;
} catch(error) {report.failures.push({error:error.message});process.exitCode=1;}
finally {
  clearTimeout(overallTimer);for(const signal of ["SIGINT","SIGTERM"])process.off(signal,stop);
  try{await cleanup();}catch{report.complete=false;report.failures.push({error:"Owned browser or Next cleanup was not acknowledged"});process.exitCode=1;}
  report.completedAt=new Date().toISOString();
  await writeFile(join(output,"next-runtime.log"),nextLog,{flag:"wx"});await writeFile(join(output,"report.json"),JSON.stringify(report,null,2),{flag:"wx"});console.log(JSON.stringify({output:report.outputDirectory,complete:report.complete,checks:report.checks.length,failures:report.failures.length}));
}
