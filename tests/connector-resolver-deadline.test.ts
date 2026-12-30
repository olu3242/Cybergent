import {afterEach,describe,expect,it,vi} from "vitest";
import {collectProviderSnapshot} from "@/lib/connectors/providers";
import {connectorManifest,type ConnectorCredential,type ProviderConfig,type ProviderSnapshot} from "@/lib/connectors/contracts";
const scopes=[...connectorManifest('microsoft365').requiredScopes];
const config:ProviderConfig={workspaceId:'98570000-0000-4000-8000-000000000001',connectionId:'98570000-0000-4000-8000-000000000002',provider:'microsoft365',expectedTenant:'fixture-tenant',credentialRef:'FIXTURE_VAULT',approvedScopes:scopes,approvedUserIds:[]};
afterEach(()=>vi.useRealTimers());
describe('connector credential resolver deadline; controlled vault faults only',()=>{
 it('settles a never-resolving credential lookup within the bounded observation deadline without a provider GET',async()=>{
  vi.useFakeTimers();const transport=vi.fn(async()=>Response.json({}));let observed:ProviderSnapshot|undefined;
  const pending=collectProviderSnapshot(config,async()=>new Promise<never>(()=>{}),transport).then(value=>{observed=value;});
  await vi.advanceTimersByTimeAsync(20001);
  expect(observed).toMatchObject({status:'provider_unavailable',candidates:[],complete:false,mode:'monitor_only',providerRevocation:'unverified'});
  expect(transport).not.toHaveBeenCalled();await pending;
 });
 it('does not issue a delayed provider request when a vault lookup returns after the handler deadline',async()=>{
  vi.useFakeTimers();let resolveVault!:(value:ConnectorCredential)=>void;
  const credential=new Promise<ConnectorCredential>(resolve=>{resolveVault=resolve;});const transport=vi.fn(async()=>Response.json({}));let observed:ProviderSnapshot|undefined;
  const pending=collectProviderSnapshot(config,async()=>credential,transport).then(value=>{observed=value;});
  await vi.advanceTimersByTimeAsync(20001);expect(observed?.status).toBe('provider_unavailable');
  resolveVault({accessToken:'controlled-nonlive-token',expiresAt:new Date(Date.now()+3600000).toISOString(),grantedScopes:scopes});
  await Promise.resolve();await Promise.resolve();expect(transport).not.toHaveBeenCalled();await pending;
 });
});
