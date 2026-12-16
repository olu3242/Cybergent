import {createServer} from "node:http";
import {createHash} from "node:crypto";
import {mkdir,readFile,readdir,writeFile} from "node:fs/promises";
import {resolve,relative} from "node:path";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {PathnameContext} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import {chromium,type BrowserServer,type BrowserContext,type Page} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {rc1CaptureRoot} from "./rc1-capture";

export function renderActualPage(node:ReactNode,pathname="/"){
 const navigation=()=>{throw new Error("Static local fixture must not invoke client navigation");};
 const router:AppRouterInstance={back:navigation,forward:navigation,refresh:navigation,push:navigation,replace:navigation,prefetch:navigation};
 return renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:router},createElement(PathnameContext.Provider,{value:pathname},node)));
}
const activeCaptures=new Set<()=>Promise<void>>();
/** Fixture teardown calls this even when Vitest times out an optional capture.
 * Only Playwright browser servers created by this module are ever terminated. */
export async function closeActiveCaptureBrowsers(){await Promise.allSettled([...activeCaptures].map(close=>close()));}
export const activeCaptureCount=()=>activeCaptures.size;
async function bounded<T>(label:string,work:Promise<T>,ms:number,onTimeout?:()=>void):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([work,new Promise<never>((_,reject)=>{timer=setTimeout(()=>{onTimeout?.();reject(new Error(`Capture ${label} exceeded its ${ms}ms browser-only deadline`));},ms);})]);}
 finally{if(timer)clearTimeout(timer);}
}
async function inspectLayout(page:Page){return page.evaluate(()=>({
 viewport:{width:innerWidth,height:innerHeight},documentWidth:document.documentElement.scrollWidth,
 outsideViewport:[...document.querySelectorAll("body *")].filter(node=>{const rect=node.getBoundingClientRect();return rect.width>0&&(rect.right>innerWidth+1||rect.left< -1);}).slice(0,80).map(node=>{
  const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
  return{tag:node.tagName,id:node.id,class:node.getAttribute("class"),left:rect.left,right:rect.right,width:rect.width,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,minWidth:style.minWidth,overflowX:style.overflowX,whiteSpace:style.whiteSpace,text:node.textContent?.trim().slice(0,120)};
 })
}));}
/** Actual page HTML/CSS, real Chromium rendering, SQL-backed readers supplied by caller.
 * Fixture Auth and SSR transport are explicit: this is not a hydrated/hosted/human login. */
export async function captureActualBrowser(caseId:string,pages:{name:string;html:string;requiredText:string[]}[],options?:{outputRoot:string;enabled:boolean}){
 if(!(options?.enabled??process.env.CG_CAPTURE_RC1_EVIDENCE==="1"))return [];
 const root=resolve(import.meta.dirname,".."),outputRoot=options?resolve(root,options.outputRoot):rc1CaptureRoot();
 if(options&&![/^docs\/rc1\/three-os\/evidence\//,/^docs\/rc1\/b21-b50\/evidence\//,/^docs\/rc1\/b51-b75\/evidence\//].some(pattern=>pattern.test(relative(root,outputRoot).replaceAll("\\","/"))))throw new Error("Operational browser evidence requires a versioned workspace evidence directory");
 if(!/^[A-Za-z0-9-]+$/.test(caseId)||pages.length>32||pages.some(p=>!/^[a-z0-9-]+$/.test(p.name))||new Set(pages.map(p=>p.name)).size!==pages.length)throw new Error("Bounded unique browser capture names required");
 const directory=resolve(outputRoot,"browser",caseId);await mkdir(directory,{recursive:true});
 const cssDirectory=resolve(root,".next/static/css"),cssFiles=(await readdir(cssDirectory)).filter(name=>name.endsWith(".css"));
 if(!cssFiles.length)throw new Error("Build the actual application CSS before browser evidence capture");
 const css=(await Promise.all(cssFiles.map(name=>readFile(resolve(cssDirectory,name),"utf8")))).join("\n");
 const fontUrls=[...new Set([...css.matchAll(/url\((\/_next\/static\/media\/[a-zA-Z0-9_.-]+\.woff2)\)/g)].map(match=>match[1]!))];
 const fontAssets=new Map(await Promise.all(fontUrls.map(async url=>[url,await readFile(resolve(root,".next/static/media",url.split("/").at(-1)!))] as const)));
 // Full WorkspaceLayout snapshots own their main landmark and spacing. Legacy
 // component-only snapshots retain the original padded main wrapper.
 const content=(html:string)=>/<main(?:\s|>)/i.test(html)?`<div data-capture-layout="full-page">${html}</div>`:`<main class="mx-auto max-w-6xl p-8">${html}</main>`;
 const document=(html:string)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cybergents operational evidence</title><style>${css}</style></head><body class="bg-void text-ink"><aside aria-label="Controlled local evidence context" class="border-b border-line p-4 text-sm">Controlled local evidence: actual application server components and SQL readers; fixture Auth/MFA; static SSR transport. No hosted, hydrated login or human acceptance.</aside>${content(html)}</body></html>`;
 // Preserve every source view before Chrome starts, including views not reached
 // after cancellation or browser death. Evidence is never silently overwritten.
 for(const item of pages)await writeFile(resolve(directory,item.name+".html"),document(item.html),{flag:"wx"});
 const server=createServer((req,res)=>{const font=fontAssets.get(req.url??"");if(font){res.writeHead(200,{"content-type":"font/woff2","cache-control":"no-store"});res.end(font);return;}const page=pages.find(p=>req.url===`/${encodeURIComponent(p.name)}`);res.writeHead(page?200:404,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"});res.end(page?document(page.html):"Missing fixture view");});
 await new Promise<void>(done=>server.listen(0,"127.0.0.1",done));
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 let browserServer:BrowserServer|undefined,context:BrowserContext|undefined,closing:Promise<void>|undefined;
 const controller=new AbortController();
 const close=()=>closing??=(async()=>{
  controller.abort();
  // Closing a context cancels hanging page/axe operations. A bounded graceful
  // close falls back to the owned BrowserServer's process-tree kill.
  if(context)await bounded("context cleanup",context.close(),3000).catch(()=>undefined);
  if(browserServer)await bounded("browser cleanup",browserServer.close(),3000).catch(()=>bounded("owned browser kill",browserServer!.kill(),5000).catch(()=>{browserServer!.process().kill("SIGKILL");}));
 })();
 activeCaptures.add(close);
 let currentPage="launch",phase="launch",allViewChecksFinished=false;
 let accessibilityFailure:{artifact:string;viewport:{width:number;height:number};violationIds:string[]}|null=null;
 const failedViews:{name:string;phase:string;reason:string;artifact:string}[]=[];
 let attemptedViews=0;
 try{
  browserServer=await chromium.launchServer({...(process.env.CG_BROWSER_CHANNEL==="bundled"?{}:{channel:"chrome"}),headless:true,timeout:30_000});
  if(controller.signal.aborted){await browserServer.kill();throw new Error("Browser launch cancelled during fixture teardown");}
  const browser=await chromium.connect(browserServer.wsEndpoint(),{timeout:10_000});
  const results=[];
  for(const item of pages){
   if(controller.signal.aborted)throw new Error("Browser capture cancelled during fixture teardown");
   currentPage=item.name;phase="navigation";accessibilityFailure=null;const startedAt=new Date().toISOString(),pageStarted=performance.now();
   attemptedViews++;
   try{
   // A fresh context per view releases DOM/axe memory before the next surface.
   context=await browser.newContext({viewport:{width:1440,height:1050},timezoneId:"UTC",colorScheme:"dark",reducedMotion:"reduce"});
   const page=await context.newPage();page.setDefaultTimeout(15_000);page.setDefaultNavigationTimeout(20_000);
   const pageErrors:string[]=[];page.on("pageerror",error=>pageErrors.push(error.message.slice(0,300)));
   const response=await page.goto(`${base}/${encodeURIComponent(item.name)}`);if(response?.status()!==200)throw new Error("Actual application fixture response failed");
   phase="fonts";
   const fontsLoaded=options?await bounded("font loading",page.evaluate(async()=>{
    const families=["Instrument Sans Variable","Bricolage Grotesque Variable"];
    for(const family of families)await globalThis.document.fonts.load(`16px "${family}"`);
    await globalThis.document.fonts.ready;
    return families.map(family=>({family,loaded:[...globalThis.document.fonts].some(face=>face.family.replaceAll('"','')===family&&face.status==="loaded")}));
   }),10_000,()=>void context?.close().catch(()=>undefined)):[];
   if(options&&fontsLoaded.some(font=>!font.loaded))throw new Error("Approved bundled typography was not loaded");
   for(const text of item.requiredText)if(!(await page.locator("main").innerText()).includes(text))throw new Error(`Actual browser did not render ${text}`);
   const htmlPath=resolve(directory,item.name+".html"),pngPath=resolve(directory,item.name+".png");
   // Never silently overwrite an earlier screenshot.
   await writeFile(pngPath,await page.screenshot({fullPage:true}),{flag:"wx"});
   let responsive:unknown=null,desktopAccessibility:unknown=null;
   if(options){
    phase="desktop accessibility";
    const axe=await bounded(phase,new AxeBuilder({page:page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"]}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze(),45_000,()=>void context?.close().catch(()=>undefined));
    if(axe.violations.length){
     const artifact=item.name+"-desktop-accessibility-failure.json",viewport={width:1440,height:1050};
     await writeFile(resolve(directory,artifact),JSON.stringify({page:item.name,viewport,recordedAt:new Date().toISOString(),violations:axe.violations,documentHtml:await page.content(),transport:"Controlled synthetic scoped SSR; no actual hosted Auth or human acceptance"},null,2)+"\n",{flag:"wx"});
     accessibilityFailure={artifact,viewport,violationIds:axe.violations.map(v=>v.id)};
     throw new Error(`Operational accessibility violations: ${axe.violations.map(v=>v.id).join(",")}`);
    }
    phase="desktop layout";const desktopLayout=await inspectLayout(page),desktopOverflow=desktopLayout.documentWidth>desktopLayout.viewport.width;
    if(desktopOverflow){await writeFile(resolve(directory,item.name+"-desktop-layout-failure.json"),JSON.stringify({page:item.name,recordedAt:new Date().toISOString(),html:item.name+".html",...desktopLayout},null,2)+"\n",{flag:"wx"});throw new Error("Operational workspace has horizontal desktop overflow");}
    desktopAccessibility={viewport:{width:1440,height:1050},horizontalOverflow:desktopOverflow,axeViolations:axe.violations.length,axePasses:axe.passes.length,axeIncomplete:axe.incomplete.length,tags:["wcag2a","wcag2aa","wcag21a","wcag21aa"]};
    phase="mobile layout";await page.setViewportSize({width:390,height:844});
    const mobileLayout=await inspectLayout(page),overflow=mobileLayout.documentWidth>mobileLayout.viewport.width;
    if(overflow){await writeFile(resolve(directory,item.name+"-mobile-layout-failure.json"),JSON.stringify({page:item.name,recordedAt:new Date().toISOString(),html:item.name+".html",...mobileLayout},null,2)+"\n",{flag:"wx"});throw new Error("Operational workspace has horizontal mobile overflow");}
    phase="mobile accessibility";
    const mobileAxe=await bounded(phase,new AxeBuilder({page:page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"]}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze(),45_000,()=>void context?.close().catch(()=>undefined));
    if(mobileAxe.violations.length){
     const artifact=item.name+"-mobile-accessibility-failure.json",viewport={width:390,height:844};
     await writeFile(resolve(directory,artifact),JSON.stringify({page:item.name,viewport,recordedAt:new Date().toISOString(),violations:mobileAxe.violations,documentHtml:await page.content(),transport:"Controlled synthetic scoped SSR; no actual hosted Auth or human acceptance"},null,2)+"\n",{flag:"wx"});
     accessibilityFailure={artifact,viewport,violationIds:mobileAxe.violations.map(v=>v.id)};
     throw new Error(`Operational mobile accessibility violations: ${mobileAxe.violations.map(v=>v.id).join(",")}`);
    }
    const mobile=resolve(directory,item.name+"-mobile.png");
    await writeFile(mobile,await page.screenshot({fullPage:true}),{flag:"wx"});
    responsive={viewport:{width:390,height:844},horizontalOverflow:overflow,screenshot:relative(root,mobile).replaceAll("\\","/"),sha256:createHash("sha256").update(await readFile(mobile)).digest("hex"),axeViolations:mobileAxe.violations.length,axePasses:mobileAxe.passes.length,axeIncomplete:mobileAxe.incomplete.length,tags:["wcag2a","wcag2aa","wcag21a","wcag21aa"]};
    await page.setViewportSize({width:1440,height:1050});
   }
   if(pageErrors.length)throw new Error("Actual browser emitted page errors: "+pageErrors.join(";"));
   const observation={name:item.name,urlPath:`/${item.name}`,startedAt,completedAt:new Date().toISOString(),durationMs:performance.now()-pageStarted,html:relative(root,htmlPath).replaceAll("\\","/"),screenshot:relative(root,pngPath).replaceAll("\\","/"),sha256:createHash("sha256").update(await readFile(pngPath)).digest("hex"),assertedText:item.requiredText,...(options?{desktopAccessibility,responsive,fontsLoaded,fontAssets:[...fontAssets].map(([url,bytes])=>({url,sha256:createHash("sha256").update(bytes).digest("hex")}))}:{}),transport:"real Chromium, actual SSR application components, SQL/RLS readers, synthetic Auth fixture; no client hydration or human acceptance"};
   await writeFile(resolve(directory,item.name+".result.json"),JSON.stringify(observation,null,2)+"\n",{flag:"wx"});results.push(observation);
   }catch(error){
    const reason=error instanceof Error?error.message.slice(0,1000):"Unknown view capture error",artifact=item.name+"-capture-failure.json";
    const failure={status:"FAILED",name:item.name,phase,reason,artifact,recordedAt:new Date().toISOString(),durationMs:performance.now()-pageStarted,html:item.name+".html",accessibilityFailure,completedPackage:false};
    await writeFile(resolve(directory,artifact),JSON.stringify(failure,null,2)+"\n",{flag:"wx"});failedViews.push({name:item.name,phase,reason,artifact});
    // Assertion failures are independent across scoped views. Cancellation or
    // a dead browser terminates the run immediately rather than fabricating
    // further observations or launching a replacement process.
    if(controller.signal.aborted||!browser.isConnected())throw error;
   }finally{
    if(context){await bounded("view cleanup",context.close(),3000);context=undefined;}
   }
  }
  if(failedViews.length)throw new Error(`Operational browser checks failed for ${failedViews.length}/${pages.length} views: ${failedViews.map(view=>view.name).join(",")}`);
  allViewChecksFinished=true;return results;
 }catch(error){await writeFile(resolve(directory,"capture-failure.json"),JSON.stringify({status:"FAILED",page:currentPage,phase,recordedAt:new Date().toISOString(),reason:error instanceof Error?error.message.slice(0,1000):"Unknown capture error",accessibilityFailure,attemptedViews,totalViews:pages.length,failedViews,completedPackage:false},null,2)+"\n",{flag:"wx"});throw error;}
 finally{
  try{await close();}finally{activeCaptures.delete(close);server.closeAllConnections();await new Promise<void>((done,reject)=>server.close(error=>error?reject(error):done()));}
  const ownedProcess=browserServer?.process(),browserExitObserved=ownedProcess?ownedProcess.exitCode!==null||ownedProcess.signalCode!==null:null;
  await writeFile(resolve(directory,"capture-cleanup.json"),JSON.stringify({recordedAt:new Date().toISOString(),ownedBrowserPid:ownedProcess?.pid??null,browserExitCode:ownedProcess?.exitCode??null,browserExitSignal:ownedProcess?.signalCode??null,browserExitObserved,httpServerListening:server.listening,allViewChecksFinished,attemptedViews,totalViews:pages.length,failedViewCount:failedViews.length,cleanupPassed:browserExitObserved===true&&!server.listening},null,2)+"\n",{flag:"wx"});
  if(browserServer&&browserExitObserved!==true)throw new Error("Owned browser exit could not be confirmed after capture cleanup");
 }
}
