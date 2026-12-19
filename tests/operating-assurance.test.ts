import {describe,expect,it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,readFile,rm,access} from 'node:fs/promises';
import {resolve,join,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
import {evaluateEconomics,sampleStats,summarizeOperationalEvidence} from '../scripts/operating-assurance.mjs';

const categories=['infrastructure','storage','ai','scheduling','connector','notification','support'];
const declared=(value:number|null)=>({value,basis:value===null?'unavailable':'assumption',sourceRef:'assumption:controlled-unit-fixture'});
function model(){return {version:1,currency:'USD',revenuePerTenantMicros:declared(100_000_000),activeTenants:declared(10),fixedMonthlyCosts:[declared(150_000_000)],
 variableCosts:categories.map(category=>({category,unit:'unit',monthlyQuantity:'1',unitCostMicros:5_000_000,basis:'assumption',sourceRef:'assumption:controlled-unit-fixture'}))};}
const cg='a'.repeat(40),iw='b'.repeat(40),restoreSource='c'.repeat(40);
function trace(){return {sourceRevision:cg,iwayRevision:iw,backend:'PostgreSQL',recordedAt:'2026-12-15T20:00:02Z',
 ticks:[{status:401,latencyMs:1,body:{error:'Unauthorized'}},
  {status:200,latencyMs:40,body:{tick:{recorded:true,tick_id:'first',started_at:'2026-12-15T20:00:00Z',finished_at:'2026-12-15T20:00:01Z'},workflows:{completed:3}}},
  {status:503,latencyMs:80,body:{tick:{recorded:true,tick_id:'second',started_at:'2026-12-15T20:00:01Z',finished_at:'2026-12-15T20:00:02Z'},workflows:{completed:1}}}],
 gatewayReceipts:[{path:'/api/v1/decisions',durationMs:10,status:200},{path:'/api/v1/decisions',durationMs:999,status:200,includesDeliberateClaimBarrier:true}],
 measurements:{startedAt:'2026-12-15T20:00:00Z',completedAt:'2026-12-15T20:00:02Z',durationMs:2000}};}

describe('B62/B71 offline operating measurement and declared-input economics',()=>{
 it('retains unknown costs and revenue as unavailable instead of zero',()=>{
  const input=model();input.revenuePerTenantMicros=declared(null);input.variableCosts[0]!.monthlyQuantity=null as unknown as string;
  const result=evaluateEconomics(input);expect(result.completeInputs).toBe(false);expect(result.missingInputs).toContain('variableCosts.infrastructure.monthlyQuantity');
  expect(result.variableMonthlyCostPerTenantMicros).toBeNull();expect(result.contributionPerTenantMicros).toBeNull();expect(result.breakEvenTenants).toBeNull();expect(result.monthlyOperatingProfitMicros).toBeNull();
 });
 it('calculates declared contribution and break-even without publishing prices or changing billing',()=>{
  const result=evaluateEconomics(model());expect(result).toMatchObject({completeInputs:true,fixedMonthlyCostMicros:150_000_000,variableMonthlyCostPerTenantMicros:35_000_000,
   contributionPerTenantMicros:65_000_000,contributionMarginPercent:65,breakEvenTenants:3,allocatedMonthlyCostPerTenantMicros:50_000_000,monthlyOperatingProfitMicros:500_000_000});
  expect(result.classification).toContain('actual commercial validation unverified');expect(result.effects).toContain('None:');
 });
 it('rounds fractional-unit costs upward and handles non-positive contribution honestly',()=>{
  const input=model();input.variableCosts[0]!.monthlyQuantity='0.000001';input.variableCosts[0]!.unitCostMicros=1;
  expect(evaluateEconomics(input).variableCosts[0]!.monthlyCostMicros).toBe(1);
  input.revenuePerTenantMicros=declared(0);expect(evaluateEconomics(input)).toMatchObject({contributionMarginPercent:null,breakEvenTenants:null,breakEvenUnavailableReason:'non-positive contribution'});
 });
 it('rejects incomplete category denominators, unsafe arithmetic and undeclared input provenance',()=>{
  const incomplete=model();incomplete.variableCosts.pop();expect(()=>evaluateEconomics(incomplete)).toThrow(/seven/);
  const duplicate=model();duplicate.variableCosts[1]!.category='infrastructure';expect(()=>evaluateEconomics(duplicate)).toThrow(/duplicate/);
  const overflow=model();overflow.variableCosts[0]!.monthlyQuantity='9007199254';overflow.variableCosts[0]!.unitCostMicros=Number.MAX_SAFE_INTEGER;expect(()=>evaluateEconomics(overflow)).toThrow(/range/);
  const unstated=model();unstated.fixedMonthlyCosts[0]!.basis='unavailable';expect(()=>evaluateEconomics(unstated)).toThrow(/basis/);
  const zero=model();zero.activeTenants=declared(0);expect(()=>evaluateEconomics(zero)).toThrow(/positive/);
 });
 it('uses explicit source pins, authenticated tick receipts and actual elapsed denominator',()=>{
  const result=summarizeOperationalEvidence(trace());expect(result.sourceRevision).toBe(cg);expect(result.metrics?.scheduler).toMatchObject({httpRequests:3,authenticatedReceipts:2,acknowledgedRuntimeCompletions:4,observationWindowMs:2000,observedRuntimeCompletionsPerSecond:2});
  expect(result.metrics?.scheduler.httpLatencyMs).toMatchObject({n:2,median:60,p95:80});expect(result.metrics?.decisionHttpMs).toMatchObject({n:1,max:10});
  expect(result.metrics?.queueLagMs).toMatchObject({recorded:false,n:0,p95:null});expect(result.metrics?.lifecycleElapsedMs.onboardingToMonitoring).toBeNull();
  expect(result.metrics?.providerChargedCost).toBeNull();expect(result.metrics?.customerEffortMinutes).toBeNull();
 });
 it('separates new terminal and rescheduled acknowledgments without reclassifying legacy journals',()=>{
  const source=trace();
  const scheduler=()=>summarizeOperationalEvidence(source).metrics!.scheduler;
  expect(scheduler()).toMatchObject({acknowledgedRuntimeCompletions:4,terminalStepAcknowledgments:null,rescheduledStepAcknowledgments:null});
  Object.assign(source.ticks[1]!.body.workflows!,{rescheduled:2});
  expect(scheduler()).toMatchObject({acknowledgedRuntimeCompletions:6,terminalStepAcknowledgments:null,rescheduledStepAcknowledgments:null});
  Object.assign(source.ticks[2]!.body.workflows!,{rescheduled:0});
  expect(scheduler()).toMatchObject({acknowledgedRuntimeCompletions:6,terminalStepAcknowledgments:4,rescheduledStepAcknowledgments:2});
 });
 it('refuses duplicate receipts, fabricated source identifiers and reversed lifecycle clocks',()=>{
  const repeated=trace();repeated.ticks[2]!.body.tick=repeated.ticks[1]!.body.tick;expect(()=>summarizeOperationalEvidence(repeated)).toThrow(/Repeated tick/);
  const fake=trace();fake.sourceRevision='latest';expect(()=>summarizeOperationalEvidence(fake)).toThrow(/source pin/);
  const reversed=trace();reversed.measurements.completedAt='2026-12-15T19:59:59Z';expect(()=>summarizeOperationalEvidence(reversed)).toThrow(/nonnegative/);
 });
 it('accepts actual PostgreSQL decimal timings without coercing missing observations to zero',()=>{
  const input={...trace(),measurements:{...trace().measurements,stepTimings:[{queue_lag_ms:'0.000',observed_execution_ms:'1.250',due_at:'2026-12-15T20:00:00Z',last_claim_at:'2026-12-15T20:00:00Z',finished_at:'2026-12-15T20:00:01Z'}],containmentTimings:[{ack_latency_ms:'38.348000',local_block_at:'2026-12-15T20:00:00Z',connector_ack_at:'2026-12-15T20:00:01Z'}],tenantFootprint:{observedAt:'2026-12-15T20:00:02Z',tables:[{table:'agents',rows:'2',logicalJsonBytes:'16'}]}}};
  expect(summarizeOperationalEvidence(input).metrics?.queueLagMs).toMatchObject({recorded:true,n:1,mean:0});
  expect(summarizeOperationalEvidence(input).metrics?.tenantFootprint).toMatchObject({completeTables:false,totalLogicalJsonBytes:null,tables:[{table:'agents',rows:2,logicalJsonBytes:16}]});
  input.measurements.stepTimings[0]!.queue_lag_ms='';expect(()=>summarizeOperationalEvidence(input)).toThrow(/canonical/);
 });
 it('accounts for rescheduled prior claims and missing ACK/completion/provider timestamps without measuring them as zero',()=>{
  const start='2026-12-16T02:48:33.001Z',finish='2026-12-16T02:48:33.101Z';
  const input={...trace(),measurements:{...trace().measurements,
   stepTimings:[{status:'done',due_at:start,last_claim_at:start,finished_at:finish,queue_lag_ms:'0.000000',observed_execution_ms:'100.000000'},
    {status:'scheduled',due_at:'2026-12-16T03:03:33.023Z',last_claim_at:start,finished_at:null,queue_lag_ms:'-900022.056000',observed_execution_ms:null},
    {status:'scheduled',due_at:'2026-12-16T14:48:33.028Z',last_claim_at:start,finished_at:null,queue_lag_ms:'-43200026.695000',observed_execution_ms:null}],
   containmentTimings:[{local_block_at:start,connector_ack_at:null,ack_latency_ms:null},{local_block_at:start,connector_ack_at:finish,ack_latency_ms:'100.000000'}],
   notificationTimings:[{queuedAt:start,acceptedAt:null,queueToProviderAcceptanceMs:0},{queuedAt:start,acceptedAt:finish,queueToProviderAcceptanceMs:100}],
   finalQueue:{runtime:{queue_depth:7,due:0,scheduled:7,leased:0,expired_leases:0,retries:0,dead_letters:0,approval_waiting:0}},
  }};
  const result=summarizeOperationalEvidence(input).metrics;
  expect(result?.queueLagMs).toMatchObject({recorded:true,inputRecorded:true,inputRows:3,eligible:1,n:1,excludedMissing:0,excludedRescheduled:2,exclusionReasons:{rescheduled_current_due_after_prior_claim:2},mean:0});
  expect(result?.claimExecutionMs).toMatchObject({inputRows:3,eligible:1,excludedMissing:2,excludedRescheduled:0,exclusionReasons:{missing_value_and_timestamp:2},mean:100});
  expect(result?.containmentAckMs).toMatchObject({inputRows:2,eligible:1,excludedMissing:1,mean:100});
  expect(result?.notificationQueueToFixtureAcceptanceMs).toMatchObject({inputRows:2,eligible:1,excludedMissing:1,exclusionReasons:{missing_timestamp:1},mean:100});
  expect(result?.finalQueue).toMatchObject({queue_depth:7,due:0,scheduled:7,leased:0});
 });
 it('reports all missing samples as unmeasured with complete exclusion denominators',()=>{
  const input={...trace(),measurements:{...trace().measurements,stepTimings:[{queue_lag_ms:null,observed_execution_ms:null,due_at:null,last_claim_at:null,finished_at:null}],containmentTimings:[{local_block_at:null,connector_ack_at:null,ack_latency_ms:null}],notificationTimings:[{queuedAt:null,acceptedAt:null,queueToProviderAcceptanceMs:null}]}};
  const result=summarizeOperationalEvidence(input).metrics;
  for(const metric of [result?.queueLagMs,result?.claimExecutionMs,result?.containmentAckMs,result?.notificationQueueToFixtureAcceptanceMs])expect(metric).toMatchObject({recorded:false,inputRecorded:true,inputRows:1,eligible:0,n:0,excludedMissing:1,excludedRescheduled:0,mean:null,p95:null,exclusionReasons:{missing_value_and_timestamp:1}});
 });
 it('still rejects completed/current-eligible negative samples and noncanonical PostgreSQL decimals',()=>{
  const start='2026-12-16T02:48:33.001Z',later='2026-12-16T03:03:33.023Z';
  for(const row of [{status:'done',due_at:later,last_claim_at:start,finished_at:later,queue_lag_ms:'-1.000',observed_execution_ms:'1.0'},
   {status:'scheduled',due_at:start,last_claim_at:later,finished_at:null,queue_lag_ms:-1,observed_execution_ms:null},
   {status:'scheduled',due_at:later,last_claim_at:start,finished_at:later,queue_lag_ms:'-1.0',observed_execution_ms:'1.0'},
   {status:'done',due_at:start,last_claim_at:start,finished_at:later,queue_lag_ms:'1.0',observed_execution_ms:'-1.0'}]){
   expect(()=>summarizeOperationalEvidence({...trace(),measurements:{...trace().measurements,stepTimings:[row]}})).toThrow(/nonnegative/);
  }
  for(const value of ['', '1e3','+1',' 1','01','-0.000','NaN'])expect(()=>summarizeOperationalEvidence({...trace(),measurements:{...trace().measurements,stepTimings:[{due_at:start,last_claim_at:start,finished_at:later,queue_lag_ms:value,observed_execution_ms:'1'}]}})).toThrow(/canonical/);
 });
 it('does not manufacture missing completion counts or a current restore source',()=>{
  const partial=trace();delete (partial.ticks[2]!.body as {workflows?:unknown}).workflows;expect(summarizeOperationalEvidence(partial).metrics?.scheduler.observedRuntimeCompletionsPerSecond).toBeNull();
  const restore={environment:'synthetic loopback',backup:{bytes:12,durationMs:2,archiveSha256:'d'.repeat(64)},recovery:{restoredAuthority:'fenced',measuredRecoveryToFencedReviewMs:3,evidenceRowsRecovered:4}};
  expect(()=>summarizeOperationalEvidence(undefined,restore)).toThrow(/actual execution source/);
  expect(summarizeOperationalEvidence(undefined,restore,{restoreSource}).restore).toMatchObject({sourceRevision:restoreSource,restoreToFencedReviewMs:3});
  const noDuration=trace();delete (noDuration.measurements as {durationMs?:number}).durationMs;expect(summarizeOperationalEvidence(noDuration).metrics?.scheduler.observationWindowMs).toBeNull();
 });
 it('reports empty/zero samples distinctly and rejects invalid timing data',()=>{
  expect(sampleStats([])).toEqual({n:0,min:null,median:null,p95:null,max:null,mean:null});expect(sampleStats([0,0])).toMatchObject({n:2,mean:0});
  expect(()=>sampleStats([NaN])).toThrow(/finite/);expect(()=>sampleStats([-1])).toThrow(/nonnegative/);
 });
 it('writes source-qualified analysis once and refuses overwrite or repository escape',async()=>{
  const root=resolve(import.meta.dirname,'..'),base=resolve(root,'.verification');await mkdir(base,{recursive:true});const directory=await mkdtemp(join(base,'operating-assurance-'));
  const input=join(directory,'inputs.json'),output=join(directory,'result.json'),outside=resolve(root,'..','operating-assurance-denied-'+randomUUID()+'.json');
  try{
   await writeFile(input,JSON.stringify(model()));
   const invoke=(destination:string)=>execFileSync(process.execPath,['scripts/operating-assurance.mjs','--assumptions='+input,'--output='+destination],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
   invoke(output);const bytes=await readFile(output),result=JSON.parse(bytes.toString());
   expect(result.economics.breakEvenTenants).toBe(3);expect(result.analysisTool).toMatchObject({workingHead:expect.stringMatching(/^[a-f0-9]{40}$/),sha256:expect.stringMatching(/^[a-f0-9]{64}$/),committedAtHead:expect.any(Boolean)});
   expect(()=>invoke(output)).toThrow();expect(await readFile(output)).toEqual(bytes);
   expect(()=>invoke(outside)).toThrow();await expect(access(outside)).rejects.toThrow();
  }finally{
   if(!resolve(directory).startsWith(base+sep+'operating-assurance-'))throw new Error('Unexpected generated test cleanup target');
   await rm(directory,{recursive:true,force:true});
  }
 });
});
