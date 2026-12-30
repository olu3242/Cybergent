import {describe,expect,it,vi} from "vitest";
const auth=vi.hoisted(()=>vi.fn());
vi.mock("server-only",()=>({}));
vi.mock("@/lib/server/gateway",()=>({authenticateGateway:auth}));
import {POST as resume} from "@/app/api/v1/requests/[ref]/resume/route";
import {POST as admit} from "@/app/api/v1/requests/[ref]/admit/route";

describe("Execution protocol upgrade gate",()=>{
 it("refuses missing or legacy contract headers before authentication or claim/admission calls",async()=>{
  for(const version of [null,"1","2","03","3.0","4"]){
   for(const endpoint of [resume,admit]){
    auth.mockClear();const headers:Record<string,string>={"content-type":"application/json"};if(version!==null)headers["cg-contract"]=version;
    const response=await endpoint(new Request("https://example.invalid/request",{method:"POST",headers,body:"{}"}),{params:Promise.resolve({ref:"REQ-SYNTHETIC"})});
    expect(response.status).toBe(426);expect(await response.json()).toMatchObject({proceed:false});expect(auth).not.toHaveBeenCalled();
   }
  }
 });
});
