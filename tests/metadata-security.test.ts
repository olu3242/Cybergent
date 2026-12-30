import {it,expect} from "vitest";
import {safeOperationalMetadata,boundedJson} from "@/lib/security/metadata";
it("rejects nested reusable credentials and excessive nesting without rejecting ordinary business references",()=>{
 expect(safeOperationalMetadata({loadId:"synthetic-1042",evidenceReference:"E-123",approved:false})).toBe(true);
 for(const v of [{nested:{password:"secret"}},{note:"Bearer reusable-credential"},{key:"-----BEGIN PRIVATE KEY-----"},{token:"eyJabc.eyJdef.signature"}])expect(safeOperationalMetadata(v)).toBe(false);
 let value:unknown={};for(let i=0;i<25;i++)value={nested:value};expect(safeOperationalMetadata(value)).toBe(false);
});
it("bounds streamed JSON independently of Content-Length",async()=>{
 const request=new Request("https://local.invalid",{method:"POST",headers:{"content-length":"1"},body:JSON.stringify({data:"x".repeat(200000)})});
 expect(await boundedJson(request)).toBeNull();
 expect(await boundedJson(new Request("https://local.invalid",{method:"POST",body:'{"safe":true}'}))).toEqual({safe:true});
});
