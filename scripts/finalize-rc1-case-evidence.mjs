// Receipt-driven documentation only. Do not run before the root's capture freeze.
// Preview: node scripts/finalize-rc1-case-evidence.mjs --source=<40hex> --iway=<40hex>
// Apply:   same command with --apply. No product, test, release, or manifest writes.
import {readFileSync,readdirSync,writeFileSync,renameSync} from 'node:fs';
import {resolve,relative,basename,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const paths={matrix:resolve(root,'kit/Test_Matrix.csv'),log:resolve(root,'kit/Evidence_Log.csv'),register:resolve(root,'docs/rc1/RC03_T_CASE_ACCEPTANCE.md')};
const args=process.argv.slice(2),apply=args.includes('--apply');
assert(args.every(a=>a==='--apply'||/^--(?:source|iway)=[a-f0-9]{40}$/.test(a)||/^--evidence-root=docs\/rc1\/gap-closure\/evidence\/[a-zA-Z0-9_./-]+$/.test(a)),'Use --source=<40hex> --iway=<40hex> --evidence-root=docs/rc1/gap-closure/evidence/<version>/<run> [--apply]');
const option=name=>args.find(a=>a.startsWith(`--${name}=`))?.slice(name.length+3);
const source=option('source'),iway=option('iway');
assert(source&&iway,'Explicit captured Cybergents and I-WAY revisions are required; current Git HEAD is never substituted.');
const caseIds=Array.from({length:37},(_,i)=>`T${String(i+1).padStart(2,'0')}`);
const special={
 T24:{disposition:'OWNER_APPROVED_SCOPE_DEFERRAL',reason:'Owner approved deferring optional Ask from RC1; original requirement/conditional applicability preserved, NOT RUN and not N/A. Advisory specialists do not substitute for the original stimulus. See gap-closure/OWNER_SCOPE_DECISIONS.json.'},
 T28:{disposition:'BLOCKED_HUMANS',reason:'Actual business-owner/operator reproduction, human fallback and attributable sign-off remain unperformed; see EXT-07 and RC09 UAT.'},
 T30:{disposition:'OWNER_APPROVED_SCOPE_DEFERRAL',reason:'Owner approved Option B: defer governed MCP from RC1; original requirement and R05/R16 preserved, NOT RUN and not N/A. SDK/REST evidence is not MCP security coverage. See gap-closure/OWNER_SCOPE_DECISIONS.json.'},
};

function parseCsv(text){
 text=text.replace(/^\uFEFF/,'');const records=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
  else if(c===','&&!quoted){row.push(field);field='';}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(Boolean))records.push(row);row=[];field='';}
  else field+=c;
 }
 assert(!quoted,'Unclosed CSV quote');if(field||row.length){row.push(field);records.push(row);}
 const header=records.shift();assert(header?.length,'CSV header required');assert(new Set(header).size===header.length,'Duplicate CSV column');
 assert(records.every(r=>r.length===header.length),'CSV row/header length mismatch');
 return {header,rows:records.map(r=>Object.fromEntries(header.map((key,i)=>[key,r[i]])))};
}
function csv(table){const cell=value=>'"'+String(value??'').replaceAll('"','""')+'"';return [table.header,...table.rows.map(r=>table.header.map(k=>r[k]))].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';}
const read=p=>readFileSync(p,'utf8');
const originals={matrix:read(paths.matrix),log:read(paths.log),register:read(paths.register).replaceAll('\r\n','\n')};
const matrix=parseCsv(originals.matrix),log=parseCsv(originals.log);
assert.deepEqual(matrix.rows.map(r=>r['Test ID']),caseIds,'Preserve exactly T01–T37 in original order');
for(const column of ['Status','Actual result','Evidence IDs','Run date'])assert(matrix.header.includes(column),`Missing matrix column ${column}`);
for(const column of ['Evidence ID','Test ID','Source','Classification','Reference','Reviewer','Notes'])assert(log.header.includes(column),`Missing evidence column ${column}`);
const immutable=matrix.header.filter(k=>!['Status','Actual result','Evidence IDs','Run date'].includes(k));
const originalCells=matrix.rows.map(r=>Object.fromEntries(immutable.map(k=>[k,r[k]])));
const originalWording=[...originals.register.matchAll(/^- \*\*(?:Original setup\/stimulus \(verbatim\)|Expected result \(verbatim\)|Required original evidence \(verbatim\)):\*\*.*$/gm)].map(m=>m[0]);
assert.equal(originalWording.length,111,'Expected three preserved original wording fields per case');

const requested=option('evidence-root');assert(requested,'Explicit versioned --evidence-root is required; historical raw receipts are immutable');
const evidenceRoot=resolve(root,requested),captureRelative=relative(root,evidenceRoot).replaceAll('\\','/');
assert(!isAbsolute(captureRelative)&&captureRelative.startsWith('docs/rc1/gap-closure/evidence/')&&!captureRelative.includes('..'),'Invalid evidence root');
const directory=resolve(evidenceRoot,'cases'),receipts=[];
for(const filename of readdirSync(directory).filter(f=>f.endsWith('.json')).sort()){
 const path=resolve(directory,filename),raw=read(path),r=JSON.parse(raw);
 assert(typeof r.caseId==='string'&&basename(filename,'.json')===r.caseId,`Receipt ID/filename mismatch: ${filename}`);
 const ids=r.caseId==='T26-T32'?['T26','T32']:[r.caseId];
 assert(ids.every(id=>caseIds.includes(id)),`Unknown original ID: ${r.caseId}`);
 assert(r.sourceRevision===source&&r.iwayRevision===iway,`Receipt ${filename} is not the explicit frozen source pair`);
 assert(typeof r.recordedAt==='string'&&/^\d{4}-\d\d-\d\dT.*Z$/.test(r.recordedAt)&&Number.isFinite(Date.parse(r.recordedAt)),`Missing UTC capture time: ${filename}`);
 assert(['LOCAL_PASS','PARTIAL','UNMET','NOT RUN','NOTRUN'].includes(r.localVerification),`Unknown local status: ${filename}`);
 assert(typeof r.environment==='string'&&r.environment.length>10,`Missing environment: ${filename}`);
 assert(typeof r.expected==='string'&&r.expected.length>0,`Missing expected criterion: ${filename}`);
 assert(Array.isArray(r.steps)&&r.steps.length>0&&r.steps.every(s=>typeof s==='string'),`Missing ordered stimulus: ${filename}`);
 assert(r.actual&&typeof r.actual==='object'&&!Array.isArray(r.actual)&&Object.keys(r.actual).length,`Missing actual observations: ${filename}`);
 assert(r.hosted==='NOT RUN'&&r.humanUat==='NOT RUN',`External acceptance must not be inferred by this local-only finalizer: ${filename}`);
 assert(Array.isArray(r.limitations)&&r.limitations.length,`Missing scope limitations: ${filename}`);
 receipts.push({r,ids,path,hash:createHash('sha256').update(raw).digest('hex'),reference:relative(root,path).replaceAll('\\','/')});
}
assert(receipts.length,'No captured original-case receipts; no output generated');
// Current status may cite a new receipt; all earlier receipts and Evidence_Log rows remain immutable.
// A direct case receipt supersedes only the partial shared T26/T32 characterization.
// Never pick an arbitrary timestamp or test title to resolve duplicate direct evidence.
const selected=new Map();
for(const id of caseIds){const direct=receipts.filter(x=>x.r.caseId===id),shared=receipts.filter(x=>x.r.caseId==='T26-T32'&&x.ids.includes(id));assert(direct.length<=1&&shared.length<=1,`Ambiguous receipts for ${id}`);if(direct[0]??shared[0])selected.set(id,direct[0]??shared[0]);}
for(const id of Object.keys(special))assert(!selected.has(id),`${id} needs an explicit new applicability/human review before this finalizer may ingest a receipt`);

const normal=value=>String(value).replace(/\s+/g,' ').trim();
const statuses=new Map();
for(const id of caseIds){const item=selected.get(id);let status=item?.r.localVerification?.replace('NOTRUN','NOT RUN')??'NOT RUN';if(id==='T32'&&status==='LOCAL_PASS')status='PARTIAL';statuses.set(id,status);}
const currentEvidence=new Map(),newLogRows=[];
const iso=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT.*Z$/.test(value)&&Number.isFinite(Date.parse(value))?value:'';
const text=value=>typeof value==='string'||typeof value==='number'?String(value):'';
const first=(object,paths)=>{for(const path of paths){let value=object;for(const key of path.split('.'))value=value&&typeof value==='object'?value[key]:undefined;const found=text(value);if(found)return found;}return '';};
for(const id of caseIds){
 const item=selected.get(id);if(!item)continue;const {r,hash,reference}=item,status=statuses.get(id),evidenceId=`RC1-${id}-${hash.slice(0,16)}`;
 const entry=Object.fromEntries(log.header.map(k=>[k,''])),actual=r.actual;
 Object.assign(entry,{'Evidence ID':evidenceId,'Test ID':id,Environment:r.environment,
  'Agent ID':first(actual,['agentId','agent_id','links.agent_id']),
  'Deployment ID':first(actual,['deploymentId','governedDeploymentId','links.governed_deployment_id','deployment.id']),
  'Assignment ID':first(actual,['assignmentId','links.assignment_id']),
  'Run ID':first(actual,['assignmentRunId','links.assignment_run_id']),
  'Action ID':first(actual,['requestId','request.id','final.request.id','afterIndependent.request.id','allowed.request.id']),
  'Attempt ID':first(actual,['issued.attemptId','grant.attemptId','claim.attemptId']),
  'Policy version':first(actual,['policyVersion']),
  Source:`Controlled local original-case receipt; Cybergents ${r.sourceRevision}; I-WAY ${r.iwayRevision}`,
  'Occurred at UTC':iso(r.occurredAt??r.startedAt),'Received at UTC':r.recordedAt,
  Classification:`CONTROLLED_LOCAL_${status.replaceAll(' ','_')}`,
  Reference:reference,'Redaction or access restriction':'Synthetic records and fixture identities; inspect receipt limitations; no live credentials or actual human acceptance.',
  Reviewer:'PENDING — no human acceptance recorded',
  Notes:`SHA-256 ${hash}. Receipt status ${r.localVerification}; effective local status ${status}. Hosted NOT RUN; human UAT NOT RUN; external acceptance/review PENDING. Missing identity/timing cells are intentionally blank; capture time is not an invented action-occurrence time. ${id==='T32'?'OWNER LOCK: T32 remains UNACCEPTED; local proof never closes its release gate. ':''}${r.caseId!==id?`Shared ${r.caseId} characterization; not an independent full ${id} execution. `:''}${r.limitations.map(normal).join(' ')}`,
 });
 const existing=log.rows.find(row=>row['Evidence ID']===evidenceId);if(existing)assert.deepEqual(existing,entry,`Immutable evidence ID collision: ${evidenceId}`);else newLogRows.push(entry);
 currentEvidence.set(id,{item,evidenceId});
}
log.rows.push(...newLogRows);

function missingReason(id){return special[id]?.reason??'No complete captured original-case receipt exists for this frozen pair. Local execution/capture remains NOT RUN; no external credential blocker is inferred.';}
const runDate=stamp=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));
for(const row of matrix.rows){
 const id=row['Test ID'],entry=currentEvidence.get(id),status=statuses.get(id);row.Status=status;
 if(entry){const {r}=entry.item;row['Actual result']=`${status}: controlled local predicates only; ${r.backend??'recorded backend'}; captured ${r.recordedAt}; Cybergents ${r.sourceRevision}; I-WAY ${r.iwayRevision}. ${id==='T32'?'UNACCEPTED per owner; local fencing proof does not accept T32. ':''}${status==='UNMET'?'Original predicates remain unmet; inspect actual diagnostics. ':status==='PARTIAL'?'Only partial original-case proof; inspect missing predicates. ':''}Hosted NOT RUN; human UAT NOT RUN; external acceptance/review PENDING.`;const prior=row['Evidence IDs'].split(';').map(s=>s.trim()).filter(Boolean);row['Evidence IDs']=[...new Set([...prior,entry.evidenceId])].join(';');row['Run date']=runDate(r.recordedAt);}
 else{row['Actual result']=`${special[id]?.disposition??'LOCAL_NOT_RUN'}: ${missingReason(id)} Hosted NOT RUN; human UAT NOT RUN.`;row['Run date']='';}
}
assert.deepEqual(matrix.rows.map(r=>Object.fromEntries(immutable.map(k=>[k,r[k]]))),originalCells,'Original wording/IDs/owners/applicability changed');

let register=originals.register;
register=register.replace(/^The original wording below comes verbatim.*$/m,'The original wording below comes verbatim from [kit/Test_Matrix.csv](../../kit/Test_Matrix.csv). All 37 IDs, original requirement mappings, stimuli, criteria and evidence obligations are preserved. Current local statuses come only from the actual case receipts referenced in [Evidence_Log.csv](../../kit/Evidence_Log.csv). **LOCAL_PASS means controlled local predicates only; hosted, actual human UAT and external acceptance remain NOT RUN/PENDING.** A partial or unmet predicate is not accepted because its characterization test passed.');
register=register.replace(/Issued-capability characterization RC02-L01[^\n]*External\/provider\/human dependencies remain in \[EXTERNAL_BLOCKERS\.md\]\(EXTERNAL_BLOCKERS\.md\)\./,'Current final-admission/fencing proof is scoped to the captured pair; T32 remains owner-unaccepted regardless of a local result. External/provider/human dependencies remain in [EXTERNAL_BLOCKERS.md](EXTERNAL_BLOCKERS.md).');
const escapes=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function bullet(section,label,value){const pattern=new RegExp(`^- \\*\\*${escapes(label)}:\\*\\*.*$`,'m');assert(pattern.test(section),`Missing case field: ${label}`);return section.replace(pattern,`- **${label}:** ${value}`);}
function md(value){return normal(value).replaceAll('|','\\|').replaceAll('<','&lt;').replaceAll('>','&gt;');}
for(const id of caseIds){
 const entry=currentEvidence.get(id),status=statuses.get(id),start=register.indexOf(`## ${id}\n`);assert(start>=0,`Missing ${id} section`);
 const next=register.indexOf('\n## T',start+5),end=next<0?register.length:next;let section=register.slice(start,end);
 section=section.replace(new RegExp(`\n<!-- RC03_RECEIPT_${id}_START -->[\\s\\S]*?<!-- RC03_RECEIPT_${id}_END -->\n?`),'');
 const originalRow=matrix.rows.find(r=>r['Test ID']===id);
 if(entry){
  const {r,hash}=entry.item,link=`[${r.caseId} receipt](${relative(resolve(root,'docs/rc1'),entry.item.path).replaceAll('\\','/')})`,ownerLock=id==='T32'?' **UNACCEPTED per owner; no release acceptance is inferred.**':'';
  section=bullet(section,'Environment / exact revision',`${md(r.environment)}; ${md(r.backend??'recorded backend')}; exact Cybergents \`${r.sourceRevision}\` / I-WAY \`${r.iwayRevision}\`; captured ${r.recordedAt}. No hosted or actual human run is inferred.`);
  section=bullet(section,'Actual executed supporting result',`${link} records **${status}**, with actual persisted-state/diagnostic values under \`actual\`. Inspect those observations against the preserved original criterion; test titles/counts are not acceptance evidence.${ownerLock}`);
  section=bullet(section,'Evidence classification',`CONTROLLED_LOCAL_${status.replaceAll(' ','_')}; ${md(r.evidenceClass??r.environment)}. External acceptance remains NOT RUN/PENDING.`);
  const disposition=status==='LOCAL_PASS'?'LOCAL_CAPTURE_RECORDED':status==='UNMET'?'CONFIRMED_LOCAL_PREDICATE_UNMET':status==='PARTIAL'?'PARTIAL_LOCAL_PROOF':'LOCAL_NOT_RUN';
  section=bullet(section,'Remaining work disposition',`${disposition} — ${status==='LOCAL_PASS'?'Review the retained exact-pair original-case observations; do not substitute them for hosted, actual human or external acceptance.':status==='UNMET'?'Inspect captured false predicates/source diagnostics and the current findings register. This is not automatically an external-access blocker.':'Inspect missing original predicates and receipt limitations; no complete original acceptance is inferred.'}${ownerLock}`);
  section=bullet(section,'Missing observations / next action',`${status==='LOCAL_PASS'?'Controlled local predicates have a retained receipt; acceptance review and remaining hosted/human/external gates stay separate.':'Resolve the exact missing/unmet original predicates in the retained receipt; preserve the observed negative result.'}${ownerLock}`);
  section=bullet(section,'Original acceptance / actual case receipt',`**${status} — controlled local predicates only** / ${link}; Evidence ID \`${entry.evidenceId}\`. Original external/human acceptance NOT RUN; reviewer PENDING.${ownerLock}`);
  section=bullet(section,'Local engineering / CI / hosted / human acceptance',`Captured local status ${status} at the exact source pair above. CI is not inferred from a local receipt; consult the canonical register. Hosted ${r.hosted}; actual human UAT ${r.humanUat}; independent external review/acceptance PENDING.${ownerLock}`);
  const expectedMatches=normal(r.expected)===normal(originalRow['Pass criteria']);
  section+=`\n<!-- RC03_RECEIPT_${id}_START -->\n- **Current exact receipt:** ${link}; SHA-256 \`${hash}\`; Evidence ID \`${entry.evidenceId}\`.\n- **Captured ordered steps:** ${r.steps.map((step,i)=>`${i+1}) ${md(step)}`).join(' ')}\n- **Captured criterion text:** ${md(r.expected)}${expectedMatches?'':' The receipt criterion is worded differently from the preserved original above; this finalizer does not decide semantic equivalence.'}\n- **Receipt limitations:** ${r.limitations.map(md).join(' ')}\n- **Actual human reviewer/sign-off:** PENDING; no named person, signature, hosted result or release approval was generated.\n<!-- RC03_RECEIPT_${id}_END -->\n`;
 }else{
  const disposition=special[id]?.disposition??'LOCAL_NOT_RUN',reason=missingReason(id);
  section=bullet(section,'Remaining work disposition',`${disposition} — ${reason} No N/A or owner acceptance is inferred.`);
  section=bullet(section,'Missing observations / next action',`${reason} See [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md) and the canonical/external registers as applicable.`);
  section=bullet(section,'Original acceptance / actual case receipt','**NOT RUN** / no actual original-case receipt for the frozen pair; no Evidence_Log row was fabricated.');
 }
 register=register.slice(0,start)+section.trimEnd()+'\n\n'+register.slice(end).replace(/^\n/,'');
 const tablePattern=new RegExp(`^\\|\\[${id}\\]\\(#${id.toLowerCase()}\\)\\|.*$`,'m');assert(tablePattern.test(register),`Missing ${id} inventory row`);
 register=register.replace(tablePattern,`|[${id}](#${id.toLowerCase()})|${entry?`CONTROLLED LOCAL ${status}`:special[id]?.disposition??'LOCAL NOT RUN'}|${status}${id==='T32'?'; UNACCEPTED per owner':''}; hosted/human acceptance NOT RUN|`);
}
const totals=Object.fromEntries(['LOCAL_PASS','PARTIAL','UNMET','NOT RUN'].map(status=>[status,[...statuses.values()].filter(s=>s===status).length]));
const disposition=`## Remaining-work disposition audit\n\nThis register covers **37 original IDs**, not a unit-test count. At the explicit captured pair Cybergents \`${source}\` / I-WAY \`${iway}\`, controlled local receipt dispositions are **${totals.LOCAL_PASS} LOCAL_PASS, ${totals.PARTIAL} PARTIAL, ${totals.UNMET} UNMET and ${totals['NOT RUN']} NOT RUN**. ${selected.size} original IDs have retained receipts referenced in Evidence_Log. LOCAL_PASS describes captured local predicates only; no hosted, actual human UAT, independent external acceptance or release approval is inferred.\n\nT24 and T30 have owner-approved RC1 scope deferrals; both remain NOT RUN with original requirements preserved and no N/A or scenario acceptance. T28 requires actual human reproduction/sign-off. See [remaining applicability/human audit](RC03_REMAINING_APPLICABILITY.md). T32 remains **UNACCEPTED per owner**, even if local fencing proof passes. UNMET/PARTIAL cases keep their captured limitations and local findings; missing local work is not relabeled a credentials blocker. See [canonical status](../B01-B20_IMPLEMENTATION_REGISTER.md) and the [single external blocker register](EXTERNAL_BLOCKERS.md).\n\n`;
assert(/## Remaining-work disposition audit\n[\s\S]*?(?=## T01\n)/.test(register),'Missing disposition section');
register=register.replace(/## Remaining-work disposition audit\n[\s\S]*?(?=## T01\n)/,disposition);
assert.deepEqual([...register.matchAll(/^- \*\*(?:Original setup\/stimulus \(verbatim\)|Expected result \(verbatim\)|Required original evidence \(verbatim\)):\*\*.*$/gm)].map(m=>m[0]),originalWording,'Original Markdown stimulus/criterion/evidence changed');
assert.deepEqual([...register.matchAll(/^## (T\d\d)$/gm)].map(m=>m[1]),caseIds,'Original Markdown IDs/order changed');
assert(statuses.get('T32')!=='LOCAL_PASS','T32 owner acceptance lock violated');
const outputs={matrix:csv(matrix),log:csv(log),register};
// All parsing/provenance/immutability checks finish before any destination changes.
if(apply){for(const key of Object.keys(paths))writeFileSync(paths[key]+'.rc03.tmp',outputs[key]);for(const key of Object.keys(paths))renameSync(paths[key]+'.rc03.tmp',paths[key]);}
console.log(JSON.stringify({mode:apply?'APPLIED':'PREVIEW_ONLY',sourceRevision:source,iwayRevision:iway,originalCaseCount:37,receiptFileCount:receipts.length,originalIdsWithReceipts:selected.size,localStatusCounts:totals,unexecutedOriginalIds:caseIds.filter(id=>!selected.has(id)),ownerApprovedScopeDeferrals:['T24','T30'],applicabilityPending:[],actualHumansPending:['T28'],t32Acceptance:'UNACCEPTED',newEvidenceLogRows:newLogRows.length,externalAcceptance:'NOT RUN / PENDING',files:Object.values(paths).map(p=>relative(root,p).replaceAll('\\','/'))},null,2));
