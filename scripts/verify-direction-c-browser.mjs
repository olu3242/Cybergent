// Isolated, read-only visual regression of the Direction C shell. No hosted or live data.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const origin = "http://127.0.0.1:3117";
const environment = { ...process.env, CG_DEPLOYMENT_MODE: "protected_preview", NEXT_PUBLIC_CG_DEPLOYMENT_MODE: "protected_preview", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "", NEXT_TELEMETRY_DISABLED: "1" };
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","3117"], { env: environment, stdio: ["ignore","ignore","inherit"] });
const modules = ["overview","setup","agents","verification","passports","posture","policies","approvals","automations","workforce","activity","incidents","notifications","evidence","integrations","keys","people","billing","support","settings"];
const views = ["/","/login","/onboarding","/onboarding/invitation","/direction-c-missing",...modules.map(x=>"/w/demo/"+x),"/w/demo/agents/AGT-104","/w/demo/approvals/REQ-104"];
const report = { mode:"protected_preview", checks:[], complete:false, failures:[] };
let browser;
try {
  const started=Date.now();
  while (true) {
    try { if ((await fetch(origin+"/api/health",{signal:AbortSignal.timeout(1500)})).ok) break; } catch {}
    if (Date.now()-started>30000) throw new Error("Local protected preview did not start");
    await new Promise(r=>setTimeout(r,250));
  }
  const health = await (await fetch(origin+"/api/health")).json();
  assert.equal(health.mode,"protected_preview");
  assert.equal(health.backend.status,"disabled");
  assert.equal(health.releaseDecision,"NO-GO");
  browser=await chromium.launch({headless:true,...(process.env.CG_CHROMIUM_EXECUTABLE?{executablePath:process.env.CG_CHROMIUM_EXECUTABLE}:{})});
  const context=await browser.newContext({viewport:{width:1440,height:1000},colorScheme:"light",reducedMotion:"reduce",timezoneId:"UTC"});
  await context.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  for (const path of views) {
    const errors=[];const onError=e=>errors.push(e.message);page.on("pageerror",onError);
    const response=await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:20000});
    const status=response?.status();const expected=path==="/direction-c-missing"?404:200;
    if (status!==expected) report.failures.push({path,status,expected});
    if (path.startsWith("/w/demo/")) await page.locator(".cg-sidebar").waitFor();
    await page.locator("main h1").first().waitFor();
    for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
      await page.setViewportSize(viewport);
      await page.evaluate(async()=>{await document.fonts.ready;for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight){scrollTo(0,y);await new Promise(requestAnimationFrame);}scrollTo(0,0);});
      const metrics=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,background:getComputedStyle(document.body).backgroundColor,heading:getComputedStyle(document.querySelector("main h1")).color}));
      const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      const violations=axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}));
      const check={path,width:viewport.width,status,...metrics,violations};report.checks.push(check);
      if(metrics.overflow||violations.length)report.failures.push(check);
      if(["/","/login","/w/demo/overview","/w/demo/approvals","/w/demo/evidence"].includes(path)){await mkdir(".verification/direction-c",{recursive:true});await page.screenshot({path:".verification/direction-c/"+(path==="/"?"landing":path.replaceAll("/","-").slice(1))+"-"+viewport.width+".png",fullPage:true,timeout:10000});}
      console.log(JSON.stringify({path,width:viewport.width,status,overflow:metrics.overflow,violations:violations.map(v=>v.id)}));
    }
    if(errors.length)report.failures.push({path,errors});
    page.off("pageerror",onError);
  }
  await page.goto(origin+"/w/demo/overview");
  await page.setViewportSize({width:1440,height:1000});
  // Persona changes appearance, not the sample authorization boundary.
  await page.locator("#persona-ws").selectOption("approver");
  assert.equal(await page.locator("html").getAttribute("data-persona"),"approver");
  assert.match(await page.locator("body").innerText(),/access is always enforced by the server/i);
  assert.match(await page.locator("body").innerText(),/Sample data/i);
  report.personaAppearance=true;
  report.complete=report.failures.length===0;
  if(!report.complete)process.exitCode=1;
} catch(error) {report.failures.push({error:error.message});process.exitCode=1;}
finally {await browser?.close();child.kill("SIGTERM");await mkdir(".verification/direction-c",{recursive:true});await writeFile(".verification/direction-c/report.json",JSON.stringify(report,null,2));console.log(JSON.stringify({complete:report.complete,checks:report.checks.length,failures:report.failures.length}));}
