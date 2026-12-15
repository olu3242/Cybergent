import {createServer} from "node:http";
import {createHash} from "node:crypto";
import {mkdir,readFile,readdir,writeFile} from "node:fs/promises";
import {resolve,relative} from "node:path";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {chromium} from "@playwright/test";
import {rc1CaptureRoot} from "./rc1-capture";

export function renderActualPage(node:ReactNode){
 const navigation=()=>{throw new Error("Static local fixture must not invoke client navigation");};
 const router:AppRouterInstance={back:navigation,forward:navigation,refresh:navigation,push:navigation,replace:navigation,prefetch:navigation};
 return renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:router},node));
}
/** Actual page HTML/CSS, real Chromium rendering, SQL-backed readers supplied by caller.
 * Fixture Auth and SSR transport are explicit: this is not a hydrated/hosted/human login. */
export async function captureActualBrowser(caseId:string,pages:{name:string;html:string;requiredText:string[]}[]){
 if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1")return [];
 const root=resolve(import.meta.dirname,".."),directory=resolve(rc1CaptureRoot(),"browser",caseId);await mkdir(directory,{recursive:true});
 const cssDirectory=resolve(root,".next/static/css"),cssFiles=(await readdir(cssDirectory)).filter(name=>name.endsWith(".css"));
 if(!cssFiles.length)throw new Error("Build the actual application CSS before browser evidence capture");
 const css=(await Promise.all(cssFiles.map(name=>readFile(resolve(cssDirectory,name),"utf8")))).join("\n");
 const document=(html:string)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${css}</style></head><body class="bg-void text-ink"><aside class="border-b border-line p-4 text-sm">Controlled local evidence: actual application server components and SQL readers; fixture Auth/MFA; static SSR transport. No hosted, hydrated login or human acceptance.</aside><main class="mx-auto max-w-6xl p-8">${html}</main></body></html>`;
 const server=createServer((req,res)=>{const page=pages.find(p=>req.url===`/${encodeURIComponent(p.name)}`);res.writeHead(page?200:404,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"});res.end(page?document(page.html):"Missing fixture view");});
 await new Promise<void>(done=>server.listen(0,"127.0.0.1",done));
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1050},timezoneId:"UTC",colorScheme:"dark"}),results=[];
  for(const item of pages){
   const response=await page.goto(`${base}/${encodeURIComponent(item.name)}`);if(response?.status()!==200)throw new Error("Actual application fixture response failed");
   for(const text of item.requiredText)if(!(await page.locator("main").innerText()).includes(text))throw new Error(`Actual browser did not render ${text}`);
   const htmlPath=resolve(directory,item.name+".html"),pngPath=resolve(directory,item.name+".png");
   await writeFile(htmlPath,document(item.html),{flag:"wx"});
   // Never silently overwrite an earlier screenshot.
   await writeFile(pngPath,await page.screenshot({fullPage:true}),{flag:"wx"});
   results.push({name:item.name,urlPath:`/${item.name}`,html:relative(root,htmlPath).replaceAll("\\","/"),screenshot:relative(root,pngPath).replaceAll("\\","/"),sha256:createHash("sha256").update(await readFile(pngPath)).digest("hex"),assertedText:item.requiredText,transport:"real Chromium, actual SSR application components, SQL/RLS readers, synthetic Auth fixture; no client hydration or human acceptance"});
  }
  return results;
 }finally{await browser.close();await new Promise<void>((done,reject)=>server.close(error=>error?reject(error):done()));}
}
