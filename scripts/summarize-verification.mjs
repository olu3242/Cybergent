// Summarize actual reporter receipts; repeated/backend runs are never added together as unique coverage.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {basename,dirname} from 'node:path';
const unit=new Set(['approval-freshness.test.ts','audit-classifications.test.ts','audit-route.test.ts','auth-callback.test.ts','engine.test.ts','execution-contract.test.ts','fencing-protocol.test.ts','reported-outcome-label.test.ts','governance-ingress.test.ts','handshake.test.ts','handshake-fetch.test.ts','installation-billing.test.ts','integration-adapter.test.ts','metadata-security.test.ts','personas.test.ts','supply-chain.test.ts','connectors.test.ts','connector-conformance.test.ts','recovery-protocol.test.ts','commercial-billing-route.test.ts']);
function category(file,test){
 if(['pilot-rehearsal.test.ts','release-readiness.test.ts'].includes(file))return 'unit';
 if(['deployment-mode.test.ts','transport-deadlines.test.ts','operating-assurance.test.ts','provider-actions-route.test.ts','provider-revocation.test.ts','microsoft365-permissions.test.ts','protected-preview-verifier.test.ts'].includes(file))return 'unit';
 if(['iway-enforcement.e2e.test.ts','three-os-service.e2e.test.ts','b21-b50-service.e2e.test.ts'].includes(file))return 'crossApplication';
 if(file==='runtime-worker.test.ts'||file==='automation-operations.test.ts')return 'unit';
 if(file==='performance.e2e.test.ts')return 'performance';
 if(file==='workforce.test.ts'||file==='workforce-provider.test.ts'||file==='workforce-deadline.test.ts')return 'controlledAiEvaluation';
 if(unit.has(file)||file==='passport-discovery.test.ts'&&test.fullName.includes('independently verifiable Security Passport')||file==='audit-package.test.ts'&&test.fullName.includes('signed accountability packages'))return 'unit';
 return 'databaseAndWorkflowIntegration';
}
async function summarize(path,backend){
 const raw=JSON.parse(await readFile(path,'utf8')),groups={};
 for(const suite of raw.testResults??[])for(const test of suite.assertionResults??[]){
  const key=category(basename(suite.name),test),g=groups[key]??={passed:0,failed:0,skipped:0};
  if(test.status==='passed')g.passed++;else if(test.status==='failed')g.failed++;else g.skipped++;
 }
 return {backend,reporter:path,success:raw.success,passed:raw.numPassedTests,failed:raw.numFailedTests,skipped:raw.numPendingTests,groups};
}
const runs=await Promise.all([summarize('.verification/regression-default.json','PGlite'),summarize('.verification/regression-postgresql.json','real local PostgreSQL18')]);
const result={generatedAt:new Date().toISOString(),runs,limitations:['Backend runs overlap and must not be summed as unique tests. Original T01–T37 scenario statuses require their own case evidence.','Human Supabase Auth/MFA and issuer transport are controlled fixtures. AI evaluation uses controlled model-tool fixtures, not a live provider.','Hosted, customer UAT, external independent security review and willingness to pay are not established by these local test reports.']};
const output=process.argv.find(argument=>argument.startsWith('--output='))?.slice(9)??'docs/evidence/verification-summary.json';
await mkdir(dirname(output),{recursive:true});
await writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
if(runs.some(r=>!r.success||r.failed))process.exitCode=1;
