// Offline analysis of existing receipts and explicitly supplied economics inputs.
// No network, database, billing, policy or authorization effects.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,realpath,open} from 'node:fs/promises';
import {resolve,relative,dirname,isAbsolute} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const categories=['infrastructure','storage','ai','scheduling','connector','notification','support'];
const max=BigInt(Number.MAX_SAFE_INTEGER),sha=/^[0-9a-f]{40}$/;
const object=(value,label)=>{assert.ok(value&&typeof value==='object'&&!Array.isArray(value),`${label}: object required`);return value;};
const number=(value,label)=>{assert.ok(typeof value==='number'&&Number.isFinite(value)&&value>=0,`${label}: finite nonnegative number required`);return value;};
const safe=(value,label)=>{assert.ok(Number.isSafeInteger(value)&&value>=0,`${label}: nonnegative safe integer required`);return value;};
const money=(value,label)=>{assert.ok(value>=-max&&value<=max,`${label}: safe integer range exceeded`);return Number(value);};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const contained=(base,file)=>{const part=relative(base,file);return !isAbsolute(part)&&part!=='..'&&!part.startsWith('..\\')&&!part.startsWith('../');};
function provenance(value,label){
 assert.ok(['unavailable','assumption','reported_invoice','reported_contract','reported_measurement'].includes(value.basis),`${label}: explicit basis required`);
 assert.ok(typeof value.sourceRef==='string'&&/^(?:assumption|invoice|contract|measurement|unavailable):[A-Za-z0-9._:/#-]{1,180}$/.test(value.sourceRef)&&!/(?:cg_live_|bearer|password|private[_-]?key|secret[_-]?key)/i.test(value.sourceRef),`${label}: opaque source reference required; no credentials/free text`);
}
function amount(input,label,missing){
 object(input,label);provenance(input,label);
 if(input.value===null){missing.push(label);return null;}
 assert.notEqual(input.basis,'unavailable',`${label}: known value needs a stated basis`);
 return BigInt(safe(input.value,label));
}
function quantity(value,label){
 assert.ok(typeof value==='string'&&/^(?:0|[1-9][0-9]{0,15})(?:\.[0-9]{1,6})?$/.test(value),`${label}: nonnegative decimal string with at most six fractional digits required`);
 const [whole,fraction='']=value.split('.');const result=BigInt(whole)*1_000_000n+BigInt(fraction.padEnd(6,'0'));
 assert.ok(result<=max,`${label}: quantity range exceeded`);return result;
}
const ceilDivide=(value,denominator)=>(value+denominator-1n)/denominator;

// Rates and monthly repetitions are always assumptions. A local trace has no
// invoice, staff time sheet or representative monthly observation interval.
const sampleUnits={
 infrastructure:['decision','decisions'],
 storage:['logical_MiB_month','logicalJsonBytes'],
 scheduling:['step_claim','stepClaims'],
 connector:['connection_month','configuredConnections'],
 notification:['fixture_acceptance','acceptedNotices'],
};
function sampleProjection(line,observations){
 if(line.assumedSamplesPerMonth===undefined)return null;
 const spec=sampleUnits[line.category];
 assert.ok(spec&&spec[0]===line.unit,'Unsupported sample unit for '+line.category);
 assert.ok(line.monthlyQuantity===null&&line.basis==='assumption','Sample projections require a null monthly quantity and explicit assumptions');
 const factor=safe(line.assumedSamplesPerMonth,'assumedSamplesPerMonth');
 assert.ok(factor>0,'Positive assumed sample count required');
 const usage=observations?.metrics?.tenantUsage;
 assert.ok(usage,'Workspace usage snapshot required for projections');
 const measured=safe(usage[spec[1]],spec[1]);
 const units=ceilDivide(BigInt(measured)*BigInt(factor)*1_000_000n,line.category==='storage'?1_048_576n:1n);
 assert.ok(units<=max,'Projected quantity range exceeded');
 return {counter:spec[1],measured,assumedSamplesPerMonth:factor,
  monthlyQuantity:(units/1_000_000n).toString()+'.'+(units%1_000_000n).toString().padStart(6,'0')};
}

/** Values are calculations over declared inputs, never verified invoices or a plan publication. */
export function evaluateEconomics(input,observations){
 object(input,'economics');assert.equal(input.version,1,'Economics version1 required');
 assert.ok(typeof input.currency==='string'&&/^[A-Z]{3}$/.test(input.currency),'One explicit currency code required');
 const missing=[],revenue=amount(input.revenuePerTenantMicros,'revenuePerTenantMicros',missing),tenants=amount(input.activeTenants,'activeTenants',missing);
 assert.ok(tenants===null||tenants>0n,'activeTenants: positive count required');
 assert.ok(Array.isArray(input.fixedMonthlyCosts)&&input.fixedMonthlyCosts.length>0&&input.fixedMonthlyCosts.length<=20,'Explicit fixed costs required, including an explicit zero if intended');
 let fixed=0n;const fixedCosts=input.fixedMonthlyCosts.map((line,index)=>{
  const value=amount(line,`fixedMonthlyCosts[${index}]`,missing);if(value===null)fixed=null;else if(fixed!==null)fixed+=value;
  return {basis:line.basis,sourceRef:line.sourceRef,valueMicros:value===null?null:money(value,'fixed cost')};
 });
 assert.ok(Array.isArray(input.variableCosts)&&input.variableCosts.length===categories.length,'All seven per-tenant cost categories required');
 const seen=new Set();let variable=0n;
 const variableCosts=input.variableCosts.map((line,index)=>{
  object(line,`variableCosts[${index}]`);provenance(line,`variableCosts[${index}]`);
  assert.ok(categories.includes(line.category)&&!seen.has(line.category),'Unknown or duplicate cost category');seen.add(line.category);
  assert.ok(typeof line.unit==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(line.unit),'Explicit unit required');
  const prefix=`variableCosts.${line.category}`;let value=null;
  const projection=sampleProjection(line,observations);
  const monthlyQuantity=projection?.monthlyQuantity??line.monthlyQuantity;
  if(monthlyQuantity===null)missing.push(prefix+'.monthlyQuantity');
  if(line.unitCostMicros===null)missing.push(prefix+'.unitCostMicros');
  const q=monthlyQuantity===null?null:quantity(monthlyQuantity,prefix+'.monthlyQuantity');
  const rate=line.unitCostMicros===null?null:BigInt(safe(line.unitCostMicros,prefix+'.unitCostMicros'));
  if(q!==null||rate!==null)assert.notEqual(line.basis,'unavailable',prefix+': known inputs need a basis');
  if(q!==null&&rate!==null)value=ceilDivide(q*rate,1_000_000n);
  if(value===null)variable=null;else if(variable!==null)variable+=value;
  return {category:line.category,unit:line.unit,monthlyQuantity,projection,unitCostMicros:line.unitCostMicros,basis:line.basis,sourceRef:line.sourceRef,monthlyCostMicros:value===null?null:money(value,prefix)};
 });
 const contribution=revenue===null||variable===null?null:revenue-variable;
 const allocated=fixed===null||variable===null||tenants===null?null:variable+ceilDivide(fixed,tenants);
 const breakEven=fixed===null||contribution===null||contribution<=0n?null:ceilDivide(fixed,contribution);
 const profit=fixed===null||contribution===null||tenants===null?null:tenants*contribution-fixed;
 return {version:1,currency:input.currency,classification:'calculation over declared inputs; actual commercial validation unverified',completeInputs:missing.length===0,missingInputs:missing,
  sourceBasis:'Basis labels and opaque references are supplied by the operator; invoices/contracts are not independently authenticated by this tool.',
  revenueSource:{basis:input.revenuePerTenantMicros.basis,sourceRef:input.revenuePerTenantMicros.sourceRef},
  activeTenantSource:{basis:input.activeTenants.basis,sourceRef:input.activeTenants.sourceRef},
  projectionBasis:variableCosts.some(line=>line.projection)
   ?'Synthetic workspace sample multiplied by declared assumptions. Rates, monthly volumes, contribution and break-even remain unverified.':null,
  fixedCosts,variableCosts,
  monthlyRevenuePerTenantMicros:revenue===null?null:money(revenue,'revenue'),activeTenants:tenants===null?null:money(tenants,'tenants'),
  fixedMonthlyCostMicros:fixed===null?null:money(fixed,'fixed total'),variableMonthlyCostPerTenantMicros:variable===null?null:money(variable,'variable total'),
  contributionPerTenantMicros:contribution===null?null:money(contribution,'contribution'),
  contributionMarginPercent:contribution===null||revenue===0n?null:Math.round(Number(contribution)*100_000_000/Number(revenue))/1_000_000,
  allocatedMonthlyCostPerTenantMicros:allocated===null?null:money(allocated,'allocated cost'),breakEvenTenants:breakEven===null?null:money(breakEven,'break-even'),
  breakEvenUnavailableReason:breakEven!==null?null:contribution!==null&&contribution<=0n?'non-positive contribution':'required cost/revenue inputs unavailable',
  monthlyOperatingProfitMicros:profit===null?null:money(profit,'profit'),
  rounding:'Projected quantities round up to six decimal places. Each variable line and fixed-cost allocation rounds upward to whole currency micros. Percentages are approximate to six decimal places.',
  effects:'None: no price publication, entitlement, invoice, payment, consent, execution or release authority is created.'};
}

export function sampleStats(values){
 assert.ok(Array.isArray(values),'Sample array required');const sorted=values.map(v=>number(v,'sample')).sort((a,b)=>a-b),n=sorted.length;
 if(!n)return {n:0,min:null,median:null,p95:null,max:null,mean:null};
 return {n,min:sorted[0],median:n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2,p95:sorted[Math.ceil(n*.95)-1],max:sorted[n-1],mean:sorted.reduce((a,b)=>a+b,0)/n};
}
const observed=(values)=>({recorded:values!==undefined&&values.length>0,inputRecorded:values!==undefined,inputRows:values?.length??0,eligible:values?.length??0,excludedMissing:0,excludedRescheduled:0,exclusionReasons:{},...sampleStats(values??[])});
function duration(start,end,label){
 if(start===undefined||end===undefined||start===null||end===null)return null;
 assert.ok(typeof start==='string'&&typeof end==='string',label+': timestamp strings required');const value=Date.parse(end)-Date.parse(start);return number(value,label);
}
function recordedTime(value,label){if(value===undefined||value===null)return null;assert.ok(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value)),label+': ISO timestamp required');return value;}
function fieldObservation(rows,key,timestamps,{rescheduledQueue=false}={}){
 if(rows===undefined||rows===null)return observed(undefined);
 assert.ok(Array.isArray(rows),'Measurement rows required');const values=[],exclusionReasons={};let excludedMissing=0,excludedRescheduled=0;
 const exclude=reason=>{exclusionReasons[reason]=(exclusionReasons[reason]??0)+1;};
 for(const raw of rows){
  const row=object(raw,'measurement'),value=row[key];let parsed=null;
  // PostgreSQL NUMERIC may be signed when a reschedule moved current due_at
  // beyond the prior claim. Parse strictly before deciding sample eligibility.
  if(value!==undefined&&value!==null){
   if(typeof value==='string')assert.ok(value.length<=40&&/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(value)&&!/^\-0(?:\.0+)?$/.test(value),key+': canonical decimal required');
   else assert.equal(typeof value,'number',key+': finite numeric sample required');
   parsed=typeof value==='string'?Number(value):value;assert.ok(Number.isFinite(parsed),key+': finite numeric sample required');
  }
  const times=timestamps.map(field=>recordedTime(row[field],key+'.'+field));
  if(parsed!==null&&parsed<0){
   if(rescheduledQueue&&row.status==='scheduled'&&(row.finished_at===null||row.finished_at===undefined)&&times.every(time=>time!==null)&&Date.parse(times[0])>Date.parse(times[1])){
    excludedRescheduled++;exclude('rescheduled_current_due_after_prior_claim');continue;
   }
   number(parsed,key); // Every other negative value remains a schema failure.
  }
  if(parsed===null||times.some(time=>time===null)){
   excludedMissing++;exclude(parsed===null?(times.some(time=>time===null)?'missing_value_and_timestamp':'missing_value'):'missing_timestamp');continue;
  }
  values.push(number(parsed,key));
 }
 return {...observed(values),inputRows:rows.length,excludedMissing,excludedRescheduled,exclusionReasons};
}
function tenantFootprint(value){
 if(value===undefined||value===null)return null;object(value,'tenant footprint');assert.ok(Array.isArray(value.tables)&&value.tables.length<=5,'Bounded logical footprint required');const seen=new Set(),allowed=['agents','events','evidence','workflow_runs','workflow_steps'];
 const count=(raw,label)=>{if(typeof raw==='string'){assert.match(raw,/^(?:0|[1-9][0-9]*)$/,'Integer counter representation required');return safe(Number(raw),label);}return safe(raw,label);};
 const tables=value.tables.map(row=>{object(row,'footprint table');assert.ok(allowed.includes(row.table)&&!seen.has(row.table),'Unknown or duplicate footprint table');seen.add(row.table);return {table:row.table,rows:count(row.rows,'footprint rows'),logicalJsonBytes:count(row.logicalJsonBytes,'logical JSON bytes')};});
 const sum=tables.reduce((total,row)=>total+BigInt(row.logicalJsonBytes),0n);
 return {observedAt:recordedTime(value.observedAt,'footprint observedAt'),tables,completeTables:seen.size===allowed.length,totalLogicalJsonBytes:seen.size===allowed.length?money(sum,'logical JSON total'):null,scope:'Actual supplied workspace-filtered logical JSON representation for five named tables; excludes indexes, shared pages, TOAST allocation, Auth and cloud-billed storage. No monthly growth or cost is inferred.'};
}
function tenantUsage(value,footprint,footprintWorkspace){
 if(value===undefined||value===null)return null;
 object(value,'tenant usage');
 const {workspaceId}=value;
 assert.match(workspaceId??'',/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,'Synthetic workspace UUID required');
 const createdAt=recordedTime(value.createdAt,'workspace createdAt'),observedAt=recordedTime(value.observedAt,'usage observedAt');
 assert.ok(createdAt&&observedAt,'Workspace observation times required');
 duration(createdAt,observedAt,'workspace observation window');
 assert.ok(footprintWorkspace===workspaceId&&footprint?.observedAt===observedAt,'Usage and footprint must belong to the same workspace snapshot');
 const fields=['decisions','protectedActions','stepClaims','ticksWithClaims','configuredConnections','connectorSyncReceipts',
  'acceptedNotices','supportCases','fixtureCallRecords','providerCallRecords','unsettledCalls','heldCostMicros','reportedTokens','reportedCostMicros'];
 const counters=Object.fromEntries(fields.map(key=>[key,safe(value[key],key)]));
 assert.ok(counters.protectedActions<=counters.decisions&&counters.ticksWithClaims<=counters.stepClaims&&
  counters.unsettledCalls<=counters.fixtureCallRecords+counters.providerCallRecords,'Inconsistent workspace usage counts');
 return {workspaceId,createdAt,observedAt,...counters,logicalJsonBytes:footprint.totalLogicalJsonBytes,
  scope:'One synthetic workspace, cumulative counters and current configuration at capture. Step claims include retries. Accepted notices use a loopback fixture. Model usage is reported and unresolved reservations are held separately. Infrastructure allocations, paid provider usage and staff minutes remain unmeasured.'};
}
/** Aggregates only observed scalar fields. Missing observations remain null/recorded:false. */
export function summarizeOperationalEvidence(golden,restore,options={}){
 const result={sourceRevision:null,sourceDirty:null,iwayRevision:null,backend:null,recordedAt:null,metrics:null,restore:null,
  productionCapacity:'UNVERIFIED; no multiplication or extrapolation from local observations',commercialCosts:'UNMEASURED; no provider bill, infrastructure invoice or customer support-time evidence supplied',assurance:'Derived from supplied records; this tool does not independently authenticate HTTP, signatures or business effects. Source-qualified test and receipt verification remain separate.'};
 if(golden!==undefined&&golden!==null){
  object(golden,'golden');assert.match(golden.sourceRevision??'',sha,'Full actual source pin required');assert.match(golden.iwayRevision??'',sha,'Full actual I-WAY pin required');assert.ok(['PostgreSQL','PGlite'].includes(golden.backend),'Explicit local backend required');
  assert.ok(Array.isArray(golden.ticks)&&Array.isArray(golden.gatewayReceipts),'Actual HTTP trace arrays required');
  const authenticated=golden.ticks.filter(t=>t.body?.tick?.recorded===true&&typeof t.body.tick.tick_id==='string'),ids=authenticated.map(t=>t.body.tick.tick_id);assert.equal(new Set(ids).size,ids.length,'Repeated tick IDs would inflate observations');
  const m=golden.measurements??{},gateway=golden.gatewayReceipts.filter(r=>r.path==='/api/v1/decisions'),nonBarrier=gateway.filter(r=>r.includesDeliberateClaimBarrier!==true);
  const statusCounts={};for(const tick of golden.ticks){safe(tick.status,'HTTP status');assert.ok(tick.status>=100&&tick.status<=599,'HTTP status range');statusCounts[tick.status]=(statusCounts[tick.status]??0)+1;}
  const known=authenticated.filter(t=>Number.isSafeInteger(t.body?.workflows?.completed)&&t.body.workflows.completed>=0);
  const classified=known.filter(t=>Object.hasOwn(t.body.workflows,'rescheduled'));
  const reschedules=safe(classified.reduce((sum,t)=>sum+safe(t.body.workflows.rescheduled,'rescheduled step count'),0),'total rescheduled steps');
  const completeClassification=classified.length>0 && classified.length===authenticated.length;
  // Older journals include rescheduled steps in completed. Preserve that
  // historical aggregate and only publish separate counts for complete traces.
  const recordedCompletions=safe(known.reduce((sum,t)=>sum+t.body.workflows.completed,0),'runtime completion count');
  const completions=safe(recordedCompletions+reschedules,'runtime acknowledgment count');
  // The harness supplies its actual monotonic journey duration. SQL/source clocks
  // and HTTP observation clocks can differ, especially in deliberate clock tests.
  // Never infer an elapsed-capacity denominator by mixing those clocks.
  const windowMs=m.durationMs===undefined||m.durationMs===null?null:number(m.durationMs,'recorded monotonic observation window');
  const footprint=tenantFootprint(m.tenantFootprint);
  result.sourceRevision=golden.sourceRevision;result.sourceDirty=typeof golden.sourceDirty==='boolean'?golden.sourceDirty:null;
  result.iwayRevision=golden.iwayRevision;result.backend=golden.backend;result.recordedAt=recordedTime(golden.recordedAt,'recordedAt');
  result.metrics={scheduler:{httpRequests:golden.ticks.length,authenticatedReceipts:authenticated.length,statusCounts,httpLatencyMs:observed(authenticated.map(t=>number(t.latencyMs,'tick latency'))),knownCompletionReceipts:known.length,acknowledgedRuntimeCompletions:completions,observationWindowMs:windowMs,
    terminalStepAcknowledgments:completeClassification?recordedCompletions:null,rescheduledStepAcknowledgments:completeClassification?reschedules:null,
    observedRuntimeCompletionsPerSecond:windowMs>0&&known.length===authenticated.length?completions/(windowMs/1000):null,
    meaning:'Existing runtime acknowledgments, including rescheduling semantics; not business transactions or capacity. Denominator is the explicitly recorded monotonic journey duration, including fixture-human waits/faults.'},
   decisionHttpMs:observed(nonBarrier.map(r=>number(r.durationMs,'decision duration'))),excludedDeliberateDecisionBarriers:gateway.length-nonBarrier.length,
   queueLagMs:fieldObservation(m.stepTimings,'queue_lag_ms',['due_at','last_claim_at'],{rescheduledQueue:true}),claimExecutionMs:fieldObservation(m.stepTimings,'observed_execution_ms',['last_claim_at','finished_at']),
   containmentAckMs:fieldObservation(m.containmentTimings,'ack_latency_ms',['local_block_at','connector_ack_at']),notificationQueueToFixtureAcceptanceMs:fieldObservation(m.notificationTimings,'queueToProviderAcceptanceMs',['queuedAt','acceptedAt']),
   lifecycleElapsedMs:{recordedJourney:duration(m.startedAt,m.completedAt,'journey'),onboardingToMonitoring:duration(m.onboardingStartedAt,m.monitoringReadyAt,'monitoring'),onboardingToReviewedProtection:duration(m.onboardingStartedAt,m.protectionReadyAt,'protection'),onboardingToSignedAudit:duration(m.onboardingStartedAt,m.auditCompletedAt,'audit')},
   finalQueue:m.finalQueue===undefined||m.finalQueue===null?null:Object.fromEntries(['queue_depth','due','scheduled','leased','expired_leases','retries','dead_letters','approval_waiting'].map(key=>{const runtime=m.finalQueue.runtime??m.finalQueue;return [key,runtime[key]===undefined||runtime[key]===null?null:safe(runtime[key],key)];})),
   scheduledHarnessDelayMs:m.scheduledHarnessDelayMs===undefined?null:number(m.scheduledHarnessDelayMs,'harness interval'),
   tenantFootprint:footprint,tenantUsage:tenantUsage(m.tenantUsage,footprint,m.tenantFootprint?.workspaceId),providerChargedCost:null,customerEffortMinutes:null};
 }
 if(restore!==undefined&&restore!==null){
  object(restore,'restore');assert.match(options.restoreSource??'',sha,'Restore requires its actual execution source pin; never default to current HEAD');
  assert.equal(restore.recovery?.restoredAuthority,'fenced','Restore must retain its fenced authority result');
  result.restore={sourceRevision:options.restoreSource,environment:typeof restore.environment==='string'&&/loopback/i.test(restore.environment)?'reported isolated loopback receipt':'unspecified supplied environment',measuredAt:recordedTime(restore.measuredAt,'restore measuredAt'),archiveBytes:safe(restore.backup?.bytes,'archive bytes'),archiveSha256:restore.backup?.archiveSha256,
   backupMs:number(restore.backup?.durationMs,'backup duration'),restoreToFencedReviewMs:number(restore.recovery?.measuredRecoveryToFencedReviewMs,'restore duration'),evidenceRowsRecovered:safe(restore.recovery?.evidenceRowsRecovered,'restored rows'),
   scope:'Single synthetic local archive/restore and quarantine observation; no production RTO/RPO or hosted failover claim'};
  assert.match(result.restore.archiveSha256??'',/^[0-9a-f]{64}$/,'Archive digest required');
 }
 return result;
}

async function main(){
 const entries=process.argv.slice(2).map(arg=>{const match=arg.match(/^--(golden|restore|restore-source|assumptions|output)=(.+)$/);assert.ok(match,'Use --golden=, --restore=, --restore-source=, --assumptions= and --output=');return [match[1],match[2]];});assert.equal(new Set(entries.map(entry=>entry[0])).size,entries.length,'Duplicate argument');const args=Object.fromEntries(entries);
 assert.ok(args.golden||args.restore||args.assumptions,'At least one existing receipt or explicit assumptions file required');
 const root=await realpath(process.cwd()),provenance=[];
 async function read(name){if(!args[name])return undefined;const file=await realpath(resolve(root,args[name])),part=relative(root,file);assert.ok(contained(root,file),'Input must be inside the repository');const handle=await open(file,'r');let bytes;try{const info=await handle.stat();assert.ok(info.isFile()&&info.size<=16*1024*1024,'Regular input at most16MiB required');const buffer=Buffer.alloc(info.size+1);let used=0;while(used<buffer.length){const chunk=await handle.read(buffer,used,buffer.length-used,null);if(!chunk.bytesRead)break;used+=chunk.bytesRead;}assert.ok(used<=info.size,'Input changed while reading');bytes=buffer.subarray(0,used);}finally{await handle.close();}provenance.push({kind:name,file:part.replaceAll('\\','/'),bytes:bytes.length,sha256:digest(bytes)});return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));}
 const golden=await read('golden'),restore=await read('restore'),assumptions=await read('assumptions');
 const toolPath=fileURLToPath(import.meta.url),toolBytes=await readFile(toolPath),head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();assert.ok(contained(root,toolPath),'Analysis tool must belong to the current repository');
 let committedAtHead=false;try{const committed=execFileSync('git',['show',`${head}:${relative(root,toolPath).replaceAll('\\','/')}`],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});committedAtHead=committed.toString('utf8').replaceAll('\r\n','\n')===toolBytes.toString('utf8').replaceAll('\r\n','\n');}catch{/* A development invocation is explicitly marked uncommitted below. */}
 const observations=summarizeOperationalEvidence(golden,restore,{restoreSource:args['restore-source']});
 const output={version:1,generatedAt:new Date().toISOString(),analysisTool:{workingHead:head,file:relative(root,toolPath).replaceAll('\\','/'),sha256:digest(toolBytes),committedAtHead},inputs:provenance,
  observations,economics:assumptions?evaluateEconomics(assumptions,observations):null,
  acceptance:{hosted:'NOT INFERRED',human:'NOT INFERRED',independentSecurity:'NOT INFERRED',pilot:'NO-GO',liveEnforcement:'NO-GO',production:'NO-GO'}};
 const bytes=JSON.stringify(output,null,2)+'\n';
 if(args.output){const destination=resolve(root,args.output);assert.ok(contained(root,destination),'Output must be inside the repository');let ancestor=dirname(destination);for(;;){try{assert.ok(contained(root,await realpath(ancestor)),'Output ancestor escaped repository');break;}catch(error){if(error.code!=='ENOENT')throw error;ancestor=dirname(ancestor);}}await mkdir(dirname(destination),{recursive:true});assert.ok(contained(root,await realpath(dirname(destination))),'Output ancestor escaped repository');await writeFile(destination,bytes,{flag:'wx'});}
 else process.stdout.write(bytes);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{await main();}catch{process.stderr.write('Operating analysis failed; check input schema, source provenance, repository bounds and output availability. No successful result is claimed.\n');process.exitCode=1;}}
