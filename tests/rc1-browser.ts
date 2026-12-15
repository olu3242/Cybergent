import {createServer} from "node:http";
import {createHash} from "node:crypto";
import {mkdir,readFile,readdir,writeFile} from "node:fs/promises";
import {resolve,relative} from "node:path";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {chromium} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {rc1CaptureRoot} from "./rc1-capture";

export function renderActualPage(node:ReactNode){
 const navigation=()=>{throw new Error("Static local fixture must not invoke client navigation");};
 const router:AppRouterInstance={back:navigation,forward:navigation,refresh:navigation,push:navigation,replace:navigation,prefetch:navigation};
 return renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:router},node));
}
/** Actual page HTML/CSS, real Chromium rendering, SQL-backed readers supplied by caller.
 * Fixture Auth and SSR transport are explicit: this is not a hydrated/hosted/human login. */
export async function captureActualBrowser(caseId:string,pages:{name:string;html:string;requiredText:string[]}[],options?:{outputRoot:string;enabled:boolean}){
 if(!(options?.enabled??process.env.CG_CAPTURE_RC1_EVIDENCE==="1"))return [];
 const root=resolve(import.meta.dirname,".."),outputRoot=options?resolve(root,options.outputRoot):rc1CaptureRoot();
 if(options&&![/^docs\/rc1\/three-os\/evidence\//,/^docs\/rc1\/b21-b50\/evidence\//].some(pattern=>pattern.test(relative(root,outputRoot).replaceAll("\\","/"))))throw new Error("Operational browser evidence requires a versioned workspace evidence directory");
 const directory=resolve(outputRoot,"browser",caseId);await mkdir(directory,{recursive:true});
 const cssDirectory=resolve(root,".next/static/css"),cssFiles=(await readdir(cssDirectory)).filter(name=>name.endsWith(".css"));
 if(!cssFiles.length)throw new Error("Build the actual application CSS before browser evidence capture");
 const css=(await Promise.all(cssFiles.map(name=>readFile(resolve(cssDirectory,name),"utf8")))).join("\n");
 const fontUrls=[...new Set([...css.matchAll(/url\((\/_next\/static\/media\/[a-zA-Z0-9_.-]+\.woff2)\)/g)].map(match=>match[1]!))];
 const fontAssets=new Map(await Promise.all(fontUrls.map(async url=>[url,await readFile(resolve(root,".next/static/media",url.split("/").at(-1)!))] as const)));
 const document=(html:string)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cybergents operational evidence</title><style>${css}</style></head><body class="bg-void text-ink"><aside class="border-b border-line p-4 text-sm">Controlled local evidence: actual application server components and SQL readers; fixture Auth/MFA; static SSR transport. No hosted, hydrated login or human acceptance.</aside><main class="mx-auto max-w-6xl p-8">${html}</main></body></html>`;
 const server=createServer((req,res)=>{const font=fontAssets.get(req.url??"");if(font){res.writeHead(200,{"content-type":"font/woff2","cache-control":"no-store"});res.end(font);return;}const page=pages.find(p=>req.url===`/${encodeURIComponent(p.name)}`);res.writeHead(page?200:404,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"});res.end(page?document(page.html):"Missing fixture view");});
 await new Promise<void>(done=>server.listen(0,"127.0.0.1",done));
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1050},timezoneId:"UTC",colorScheme:"dark"});
  const page=await context.newPage(),results=[];
  for(const item of pages){
   const response=await page.goto(`${base}/${encodeURIComponent(item.name)}`);if(response?.status()!==200)throw new Error("Actual application fixture response failed");
   const fontsLoaded=options?await page.evaluate(async()=>{
    const families=["Instrument Sans Variable","Bricolage Grotesque Variable"];
    for(const family of families)await globalThis.document.fonts.load(`16px "${family}"`);
    await globalThis.document.fonts.ready;
    return families.map(family=>({family,loaded:[...globalThis.document.fonts].some(face=>face.family.replaceAll('"','')===family&&face.status==="loaded")}));
   }):[];
   if(options&&fontsLoaded.some(font=>!font.loaded))throw new Error("Approved bundled typography was not loaded");
   for(const text of item.requiredText)if(!(await page.locator("main").innerText()).includes(text))throw new Error(`Actual browser did not render ${text}`);
   const htmlPath=resolve(directory,item.name+".html"),pngPath=resolve(directory,item.name+".png");
   await writeFile(htmlPath,document(item.html),{flag:"wx"});
   // Never silently overwrite an earlier screenshot.
   await writeFile(pngPath,await page.screenshot({fullPage:true}),{flag:"wx"});
   let responsive:unknown=null,desktopAccessibility:unknown=null;
   if(options){
    const axe=await new AxeBuilder({page:page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"]}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    if(axe.violations.length)throw new Error(`Operational accessibility violations: ${axe.violations.map(v=>v.id).join(",")}`);
    desktopAccessibility={viewport:{width:1440,height:1050},axeViolations:axe.violations.length,axePasses:axe.passes.length,tags:["wcag2a","wcag2aa","wcag21a","wcag21aa"]};
    await page.setViewportSize({width:390,height:844});
    const overflow=await page.evaluate(()=>globalThis.document.documentElement.scrollWidth>window.innerWidth);
    if(overflow)throw new Error("Operational workspace has horizontal mobile overflow");
    const mobileAxe=await new AxeBuilder({page:page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"]}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    if(mobileAxe.violations.length)throw new Error(`Operational mobile accessibility violations: ${mobileAxe.violations.map(v=>v.id).join(",")}`);
    const mobile=resolve(directory,item.name+"-mobile.png");
    await writeFile(mobile,await page.screenshot({fullPage:true}),{flag:"wx"});
    responsive={viewport:{width:390,height:844},horizontalOverflow:overflow,screenshot:relative(root,mobile).replaceAll("\\","/"),sha256:createHash("sha256").update(await readFile(mobile)).digest("hex"),axeViolations:mobileAxe.violations.length,axePasses:mobileAxe.passes.length,tags:["wcag2a","wcag2aa","wcag21a","wcag21aa"]};
    await page.setViewportSize({width:1440,height:1050});
   }
   results.push({name:item.name,urlPath:`/${item.name}`,html:relative(root,htmlPath).replaceAll("\\","/"),screenshot:relative(root,pngPath).replaceAll("\\","/"),sha256:createHash("sha256").update(await readFile(pngPath)).digest("hex"),assertedText:item.requiredText,...(options?{desktopAccessibility,responsive,fontsLoaded,fontAssets:[...fontAssets].map(([url,bytes])=>({url,sha256:createHash("sha256").update(bytes).digest("hex")}))}:{}),transport:"real Chromium, actual SSR application components, SQL/RLS readers, synthetic Auth fixture; no client hydration or human acceptance"});
  }
  return results;
 }finally{await browser.close();await new Promise<void>((done,reject)=>server.close(error=>error?reject(error):done()));}
}
