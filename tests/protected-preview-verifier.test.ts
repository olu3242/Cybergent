import {describe,expect,it} from "vitest";
import {previewReadiness,recognizeVercelProtection,reviewVerifierDelta} from "../scripts/verify-protected-preview.mjs";

const origin="https://cybergents-staging-abc123def-eduradiusllc.vercel.app";
const sso=(target=origin+"/")=>"https://vercel.com/sso-api?url="+encodeURIComponent(target)+"&nonce=synthetic-private-nonce";

describe("protected preview verifier boundaries",()=>{
 const sourceRevision="d".repeat(40);
 const body={ok:true,application:"available",mode:"backend-configured",gatewayApi:true,backend:{status:"configured_unverified",verified:false},hostedCertification:"UNVERIFIED",releaseDecision:"NO-GO",sourceRevision};
 it("requires explicit configured read-only checks and retains only allowed health fields",()=>{
  const health={status:200,body:{...body,privateDetail:"must be omitted"}};
  expect(()=>previewReadiness(health,sourceRevision)).toThrow();
  const receipt=previewReadiness(health,sourceRevision,"configured_unverified");
  expect(receipt).toMatchObject({backend:{status:"configured_unverified",verified:false},sourceRevision,releaseDecision:"NO-GO"});
  expect(receipt).not.toHaveProperty("privateDetail");
  const disabled={...body,mode:"protected_preview",gatewayApi:false,backend:{status:"disabled",verified:false}};
  expect(previewReadiness({status:200,body:disabled},sourceRevision).gatewayApi).toBe(false);
  expect(()=>previewReadiness({status:200,body:{...disabled,gatewayApi:true}},sourceRevision)).toThrow();
 });
 it("refuses mismatched source, backend mode and unsupported release claims",()=>{
  for(const change of [{ok:false},{sourceRevision:"a".repeat(40)},{mode:"sample-only"},{gatewayApi:null},{backend:{...body.backend,verified:true}},{releaseDecision:"GO"},{hostedCertification:"VERIFIED"}]){
   expect(()=>previewReadiness({status:200,body:{...body,...change}},sourceRevision,"configured_unverified")).toThrow();
  }
 });
 it("recognizes denial and exact Vercel SSO responses without retaining their nonce",()=>{
  for(const status of [401,403])expect(recognizeVercelProtection(status,undefined,origin)).toMatchObject({barrierObserved:true,barrierKind:"http_denial"});
  for(const status of [302,303,307,308]){
   const result=recognizeVercelProtection(status,sso(),origin);
   expect(result).toEqual({anonymousHttpStatus:status,barrierObserved:true,barrierKind:"vercel_sso_redirect",redirectOrigin:"https://vercel.com",redirectPath:"/sso-api",targetOrigin:origin});
   expect(JSON.stringify(result)).not.toMatch(/nonce|synthetic-private/);
  }
 });
 it("rejects unrelated hosts, protocols, paths, credentials and fragments",()=>{
  const locations=[sso().replace("https:","http:"),sso().replace("vercel.com/","vercel.com.evil.invalid/"),sso().replace("vercel.com/","attacker@vercel.com/"),sso().replace("vercel.com/","attacker:secret@vercel.com/"),sso().replace("/sso-api?","/other?"),sso()+"#fragment","/sso-api?url="+encodeURIComponent(origin+"/"),"not a URL",sso()+"\n"];
  for(const location of locations)expect(recognizeVercelProtection(302,location,origin).barrierObserved,location).toBe(false);
 });
 it("rejects alternate targets and ambiguous redirect parameters",()=>{
  const locations=[sso("https://other.invalid/"),sso(origin+"/login"),sso(origin+"/?share=private"),sso(origin+"/#fragment"),sso()+"&url="+encodeURIComponent(origin+"/"),sso()+"&%75rl="+encodeURIComponent("https://other.invalid/"),sso()+"&nonce=second",sso()+"&redirect="+encodeURIComponent("https://other.invalid/"),sso().replace("url=","URL="),sso().replace("url=","url=&unused="),"https://vercel.com/sso-api?nonce=synthetic"];
  for(const location of locations)expect(recognizeVercelProtection(302,location,origin).barrierObserved,location).toBe(false);
 });
 it("never interprets public success, other statuses or missing redirects as protection",()=>{
  for(const status of [200,301,404,500])expect(recognizeVercelProtection(status,sso(),origin).barrierObserved).toBe(false);
  for(const status of [302,303,307,308])expect(recognizeVercelProtection(status,undefined,origin).barrierObserved).toBe(false);
  expect(recognizeVercelProtection(302,sso(),"https://other.invalid").barrierObserved).toBe(false);
 });
 it("allows documentation and the four original reviewed harness paths between source pins",()=>{
  const paths=["docs/rc1/b51-b75/HANDOFF.md","scripts/verify-protected-preview.mjs","scripts/verify-protected-preview.d.mts","tests/protected-preview-verifier.test.ts","scripts/summarize-verification.mjs"];
  expect(reviewVerifierDelta(paths)).toEqual({applicationRuntimeByteIdentical:true,reviewedHarnessDelta:paths.map(path=>({path,kind:path.startsWith("docs/")?"documentation":"verifier_harness"}))});
  expect(reviewVerifierDelta([])).toEqual({applicationRuntimeByteIdentical:true,reviewedHarnessDelta:[]});
 });
 it("permits the three exact reviewed operating measurement tool paths without granting runtime changes",()=>{
  const paths=["scripts/operating-assurance.mjs","scripts/operating-assurance.d.mts","tests/operating-assurance.test.ts"];
  expect(reviewVerifierDelta(paths)).toEqual({applicationRuntimeByteIdentical:true,reviewedHarnessDelta:paths.map(path=>({path,kind:"verifier_harness"}))});
  for(const path of ["scripts/operating-assurance-other.mjs","scripts/operating-assurance.ts","tests/operating-assurance-extra.test.ts","lib/operating-assurance.ts"]){
   expect(()=>reviewVerifierDelta([...paths,path]),path).toThrow(/outside the approved/);
  }
 });
 it("rejects application, SQL, environment, workflow and disguised source changes",()=>{
  for(const path of ["app/page.tsx","lib/env.ts","supabase/migrations/055.sql",".env.example",".github/workflows/browser-assurance.yml","scripts/other.mjs","tests/other.test.ts","vercel.json","docs-other/fake.md","docs/../app/page.tsx","docs\\fake.md",""]){
   expect(()=>reviewVerifierDelta(["docs/allowed.md",path]),path).toThrow(/outside the approved/);
  }
 });
});
