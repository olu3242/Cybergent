import {beforeEach,describe,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({signed:true,foreign:false,rpc:vi.fn(),limited:false}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/server',()=>({supabaseServer:async()=>({auth:{getUser:async()=>({data:{user:state.signed?{id:'b5560000-0000-4000-8000-000000000001'}:null}})},from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:state.foreign?null:{id:'b5560000-0000-4000-8000-000000000004'}})}),rpc:state.rpc})}));
vi.mock('@/lib/server/protected-rate-limit',()=>({protectRateLimit:async()=>state.limited?Response.json({error:'Limited'},{status:429}):null}));
import {POST} from '@/app/api/v1/workspaces/[slug]/provider-actions/route';
const params={params:Promise.resolve({slug:'synthetic'})};
const body={operation:'propose',connectionId:'b5560000-0000-4000-8000-000000000002',externalId:'synthetic-user:synthetic-client',writeCredentialRef:'GOOGLE_WRITER'};
const request=(payload:unknown=body,origin='https://fixture.example')=>new Request('https://fixture.example/api/v1/workspaces/synthetic/provider-actions',{method:'POST',headers:{origin,host:'fixture.example','content-type':'application/json'},body:JSON.stringify(payload)});
beforeEach(()=>{state.signed=true;state.foreign=false;state.limited=false;state.rpc.mockReset();});
describe('provider-action HTTP authority boundary',()=>{
 it('rejects cross-origin and unsigned callers before privileged RPC dispatch',async()=>{expect((await POST(request(body,'https://foreign.example'),params)).status).toBe(403);state.signed=false;expect((await POST(request(),params)).status).toBe(401);expect(state.rpc).not.toHaveBeenCalled();});
 it('refuses proof uploads and raw credentials instead of accepting caller-supplied completion',async()=>{expect((await POST(request({...body,providerProof:{grantAbsent:true}}),params)).status).toBe(422);expect((await POST(request({...body,writeCredentialRef:'Bearer synthetic-secret'}),params)).status).toBe(422);expect(state.rpc).not.toHaveBeenCalled();});
 it('enforces workspace visibility and the existing protected rate limit',async()=>{state.foreign=true;expect((await POST(request(),params)).status).toBe(404);state.foreign=false;state.limited=true;expect((await POST(request(),params)).status).toBe(429);expect(state.rpc).not.toHaveBeenCalled();});
});
