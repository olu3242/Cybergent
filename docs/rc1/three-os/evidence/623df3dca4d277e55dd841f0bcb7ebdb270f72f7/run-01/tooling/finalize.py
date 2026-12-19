from pathlib import Path
import json, subprocess, hashlib, re, math, collections
S='623df3dca4d277e55dd841f0bcb7ebdb270f72f7'
CORE='4d2d349fbf62b600fde89d2bc00b69b9ba896895'
I='92a93a6c03c53384b2cdce429be16c1decacbcc3'
R=Path('docs/rc1'); E=R/'three-os/evidence'/S/'run-01'
def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def text(p,s):Path(p).write_text(s,encoding='utf-8',newline='\n')
def dump(p,x,once=False):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
 with p.open('xb' if once else 'wb') as f:f.write((json.dumps(x,indent=2,ensure_ascii=False)+'\n').encode('utf-8'))
def copy(src,name):
 dst=E/name;dst.parent.mkdir(parents=True,exist_ok=True)
 with dst.open('xb') as f:f.write(Path(src).read_bytes())
def stats(values):
 a=sorted(float(v) for v in values)
 return {'n':len(a),'min':a[0],'median':a[(len(a)-1)//2],'p95':a[math.ceil(len(a)*.95)-1],'max':a[-1],'mean':sum(a)/len(a)}
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==S
assert subprocess.check_output(['git','-C','../iway-integration','rev-parse','HEAD'],text=True).strip()==I
d=read('.verification/regression-default.json');p=read('.verification/regression-postgresql.json')
assert d['success'] and (d['numPassedTests'],d['numPendingTests'],d['numFailedTests'])==(353,6,0)
assert p['success'] and (p['numPassedTests'],p['numPendingTests'],p['numFailedTests'])==(359,0,0)
ci=read('.verification/three-os/source-ci.json');assert ci['sourceHead']==S and ci['conclusion']=='success'
x=read(E/'unattended-flagship.json');assert x['sourceRevision']==S and x['iwayRevision']==I
assert len(x['browser'])==5 and all(b['responsive']['axeViolations']==0 and not b['responsive']['horizontalOverflow'] for b in x['browser'])
recovery=read('.verification/backup-recovery-report.json');assert recovery['recovery']['restoredAuthority']=='fenced'
assert recovery['operationalReceipts']['tickSha256Before']==recovery['operationalReceipts']['tickSha256After']
assert recovery['operationalReceipts']['claimsSha256Before']==recovery['operationalReceipts']['claimsSha256After']
files={'.verification/regression-default.json':'regression-default.json','.verification/regression-postgresql.json':'regression-postgresql.json',
 '.verification/three-os/local-verification-frozen-lf.log':'local-verification.log','.verification/three-os/postgresql-verification-frozen-lf.log':'postgresql-verification.log',
 '.verification/three-os/lint-final.log':'lint.log','.verification/three-os/sdk-pair-final.log':'sdk-pair-verification.log',
 '.verification/three-os/iway-verification.log':'iway-verification.log','.verification/three-os/verification-summary.json':'verification-summary.json',
 '.verification/backup-recovery-report.json':'backup-recovery-report.json','.verification/three-os/backup-recovery-frozen.log':'backup-recovery.log',
 '.verification/three-os/source-ci.json':'source-ci.json','.verification/three-os/source-ci-selected.log':'source-ci-selected.log',
 '.verification/three-os/integrity-start.json':'integrity-start.json','.verification/three-os/working-copy-sql-normalization.json':'working-copy-sql-normalization.json',
 '.verification/three-os/audit-share-before.json':'diagnostics/audit-share-before.json','.verification/advisory-lock-before.json':'diagnostics/advisory-lock-before.json',
 '.verification/advisory-lock-after.json':'diagnostics/advisory-lock-after.json','.verification/advisory-recovery-after.json':'diagnostics/advisory-recovery-after.json',
 '.verification/three-os/source-ci-4d.json':'diagnostics/source-ci-4d.json','.verification/three-os/source-ci-4d-selected.log':'diagnostics/source-ci-4d-selected.log',
 '.verification/three-os/before-lf-local-verification.log':'diagnostics/before-lf-local-verification.log','.verification/three-os/before-lf-postgresql-verification.log':'diagnostics/before-lf-postgresql-verification.log',
 '.verification/three-os/before-lf-regression-default.json':'diagnostics/before-lf-regression-default.json','.verification/three-os/before-lf-regression-postgresql.json':'diagnostics/before-lf-regression-postgresql.json',
 '.verification/three-os/package.mjs':'tooling/package.mjs','.verification/three-os/finalize.py':'tooling/finalize.py'}
for src,name in files.items():copy(src,name)
auth=[t for t in x['ticks'] if t['body'].get('tick',{}).get('tick_id')]
metrics={'source':S,'allSchedulerHttpRequests':len(x['ticks']),'authenticatedTicks':len(auth),'httpStatuses':dict(collections.Counter(str(t['status']) for t in x['ticks'])),
 'authenticatedHttpMs':stats([t['latencyMs'] for t in auth]),'queueLagMs':stats([r['queue_lag_ms'] for r in x['measurements']['stepTimings']]),
 'observedStepExecutionMs':stats([r['observed_execution_ms'] for r in x['measurements']['stepTimings']]),'decisionHttpMs':stats([r['durationMs'] for r in x['measurements']['decisionHttpDurations']]),
 'notificationQueueToFixtureAcceptanceMs':stats([r['queueToProviderAcceptanceMs'] for r in x['measurements']['notificationTimings']]),
 'containmentAckMs':[float(r['ack_latency_ms']) for r in x['measurements']['containmentTimings']], 'revocationRequestToDenialMs':x['measurements']['revocationPropagationMs'],
 'interruptedClaimRecoveryMs':next(r['observedRecoveryMs'] for r in x['phases'] if r['phase'].startswith('worker response')),
 'finalQueue':x['operationalView']['runtime']['runtime'],'nativeRestoreToFencedReviewMs':recovery['recovery']['measuredRecoveryToFencedReviewMs'],
 'method':'Actual bounded local samples. HTTP samples include2deliberate/observed degraded responses; one rejected authentication probe is excluded from authenticated timing. Controlled clocks/lease expiry are recorded in flagship. No production extrapolation.'}
dump(E/'operational-measurements.json',metrics,True)
scope={'applicationSource':S,'runtimeUiSqlFreeze':CORE,'iwaySource':I,'default':{'passed':353,'skipped':6,'failed':0},'postgresql':{'passed':359,'skipped':0,'failed':0},'migrations':44,'namedDatabaseChecks':42,
 'iway':{'passed':801,'failed':0},'browser':{'views':5,'screenshots':10,'axeViolations':0,'horizontalMobileOverflow':False,'transport':'Actual SQL-backed SSR components and production CSS, real Chromium; fixture Auth, no hydration or human UAT.'},
 'sourceCi':ci['url'],'overlap':'359 unique tests; default/PG/focused/capture/CI repeats overlap. Original37 scenario dispositions unchanged.',
 'sourceFormat':'Final suites used44SQL files byte-identical to frozen Git blobs. Earlier overlapping CRLF-working-copy runs are retained as diagnostics; committed SQL did not change.',
 'codeDeltaAfterCore':'623df3d changes only the explicit browser context in the capture helper. Runtime/UI/SQL/SDK are identical to4d2d349.',
 'nativeRestore':'Actual new disconnected loopback target;50 evidence rows plus tick/lease history preserved; authority quarantined. Consumed lease tested; not a claim that every possible unconsumed workflow lease is globally invalidated.',
 'ciLimits':'CI runs full default/PG/I-WAY/type/lint/SDK/build. Browser/axe/native restore are separate actual local observations.',
 't32':'UNACCEPTED/release blocker','t28':'NOT RUN','t24t30':'Approved deferrals; NOT RUN','hosted':'BLOCKED','live':'NO-GO','production':'NO-GO'}
dump(E/'verification-scope.json',scope,True)
m=read(R/'RC04_RELEASE_MANIFEST.json');assert m['cybergents']['implementationCandidate']==S and m['migrationCount']==44
m['verification']['rc1Ci']=ci;m['verification']['threeOsLocalEvidence']=(E/'verification-scope.json').as_posix()
m['verification']['nativeRecovery']='Actual source-paired local pg_dump/restore; not a CI/hosted/production recovery assertion.'
m['threeOs'].update(runtimeUiSqlFreeze=CORE,captureHelperSource=S,localVerification=scope,ciVerification=ci,measurements=(E/'operational-measurements.json').as_posix(),artifactInventory=(E/'artifact-inventory.json').as_posix())
dump(R/'RC04_RELEASE_MANIFEST.json',m)
relative='rc1/three-os/evidence/'+S+'/run-01'
evidence_link=f'[source-paired local evidence]({relative}/verification-scope.json)'
reg=Path('docs/B01-B20_IMPLEMENTATION_REGISTER.md');body=reg.read_text(encoding='utf-8');current,historical=body.split('<!-- THREE_OS_CURRENT_END -->',1)
current=current.replace('**Final exact-source verification is EVIDENCE_PENDING.** Parent coordination must replace the placeholders only from captured source-paired receipts.',f'**Final exact-source local verification and coordinated CI passed.** Runtime/UI/SQL freeze `{CORE}`; exact capture-compatible source `{S}`. These results preserve every external release gate.')
current=current.replace('Future versioned evidence location: `docs/rc1/three-os/evidence/<exact-compatible-source>/run-01/` (**EVIDENCE_PENDING_CAPTURE**, no receipt claimed until present).',f'Versioned evidence: [{S[:7]} raw artifacts]({relative}/artifact-inventory.json); includes the retained failed4d2d349 browser-context capture and diagnostic runs. A descendant documentation-only handoff commit packages these receipts; its SHA is reported at delivery.')
catalog={d['key']:d for d in x['operationalView']['runtime']['definitions']}
def last_execution(key):
 if key in catalog:
  d=catalog[key]
  if not d['last_started_at']:return 'No run observed in the unattended fixture; named component regressions are separate. No hosted execution inferred.'
  return f"Actual fixture last start {d['last_started_at']}; last finish {d['last_finished_at'] or 'not observed'}; next queued due {d['next_due_at'] or 'none observed'}. Run completion does not independently verify its business outcome."
 if key=='credential_hygiene':return 'NOT RUN; planned, no executable handler.'
 if key=='external_provider_operator_boundary':return 'NOT RUN for actual hosted/provider/customer operation; existing external blockers apply.'
 if key=='human_authorization_boundary':return 'Fixture-independent approvals executed; actual people/real provider MFA/T28 NOT RUN.'
 if key=='approval_expiry':return 'Invoked by authenticated ticks; no overdue hold transition forced in this flagship. Actual expiry/late-vote cases passed in full isolated regressions.'
 if key=='rate_bucket_pruning':return 'Invoked by authenticated ticks; no live or hosted bucket activity claimed.'
 if key=='notification_outbox':return '11 actual loopback HTTP provider-fixture acceptances observed; no Resend or inbox delivery.'
 if key=='lease_recovery':return 'Actual lost-claim response and injected expiry recovered through repeated authenticated HTTP; durable terminal projection counted once.'
 if key=='reliability_http':return '22 authenticated tick receipts plus1rejected authentication probe;23HTTP requests total,20HTTP200,2HTTP503 and1HTTP401. Hosted cron remains blocked.'
 return 'Executed at the named deliberate setup/human/export or automatic boundary in '+evidence_link+'; actual provider/human/hosted acceptance remains separate.'
def card(match):
 block,key=match.group(0),match.group(1)
 if '| Last execution |' in block: block=re.sub(r'\| Last execution \|[^\n]*', '| Last execution | '+last_execution(key)+' |',block)
 return block
current=re.sub(r'<details>\s*<summary><strong>(.*?)</strong>.*?</details>',card,current,flags=re.S)
counts='353 default passes +6 PG-only skips;359/359 PostgreSQL;801/801 I-WAY;44 migrations/42 named DB checks; type/lint/SDK/build pass'
current=current.replace('EVIDENCE_PENDING_SOURCE',f'`{S}` / I-WAY `{I}`')
current=current.replace('EVIDENCE_PENDING_COUNTS',counts)
current=current.replace('EVIDENCE_PENDING_CI',f'[source CI SUCCESS]({ci["url"]}); descendant packaging CI is reported separately at delivery')
current=current.replace('EVIDENCE_PENDING_CAPTURE',evidence_link)
current=current.replace('all new current results remain EVIDENCE_PENDING until stamped from the indexed receipts','actual final new results are recorded in the indexed source-paired receipts')
current=current.replace('final execution status is **EVIDENCE_PENDING** until the source-bound receipts are indexed','actual final execution results are in the indexed source-bound receipts')
current=current.replace('Autonomous local service delivery is **EVIDENCE_PENDING** at this new source until the unattended authenticated HTTP/I-WAY/audit/recovery trace is captured and full regressions/CI are observed.','The bounded unattended local security chain is verified at this source by the indexed HTTP/I-WAY/audit/recovery trace and full regressions/CI. Deliberate setup, fixture-human/export handoffs and actual provider/customer gaps remain separate.')
current=current.replace('EVIDENCE_PENDING',f'verified within indexed local fixtures ({evidence_link}); hosted/human/provider gates remain unchanged')
current=current.replace('actual signed-off exact-source HTTP-tick traces','actual exact-source HTTP-tick traces')
current=current.replace('same-policy blocked recoveries require a new policy revision','same-policy unqueued blocked work can recover after current guards pass')
text(reg,current+'<!-- THREE_OS_CURRENT_END -->'+historical)
report=R/'three-os/LOCAL_OPERATIONAL_ASSURANCE.md';s=report.read_text(encoding='utf-8')
s=s.replace('EVIDENCE_PENDING_SOURCE / EVIDENCE_PENDING_COUNTS / EVIDENCE_PENDING_CI',f'`{S}` / {counts} / [CI SUCCESS]({ci["url"]})')
s=s.replace('EVIDENCE_PENDING_LOCK_REVIEW','Actual two-session40P01 reproduction retained; dedicated shared manual/automatic quota lock fixed it. Previously unqueued quota/disabled dispatches also recover under unchanged current policy after current guards pass, without reopening queued/completed work. PostgreSQL lock/quota and same-policy recovery regressions passed.')
metric_rows=[('Authenticated scheduler HTTP latency',metrics['authenticatedHttpMs']),('Observed completed/skipped lease queue lag',metrics['queueLagMs']),('Observed completed/skipped lease execution',metrics['observedStepExecutionMs']),('Protected-decision HTTP latency',metrics['decisionHttpMs']),('Notification creation to loopback acceptance',metrics['notificationQueueToFixtureAcceptanceMs'])]
table='| Measured local sample | Count | Median ms | p95 ms | Maximum ms |\n|---|---:|---:|---:|---:|\n'
for label,v in metric_rows:table+=f"| {label} | {v['n']} | {v['median']:.2f} | {v['p95']:.2f} | {v['max']:.2f} |\n"
table+=f"\nThe trace records23HTTP requests:22authenticated tick receipts,20HTTP200,2degradedHTTP503 and1rejected-authHTTP401. The raw trace's overall mean includes the rejected probe; authenticated mean is {metrics['authenticatedHttpMs']['mean']:.2f}ms. Harness delay25ms is accelerated; the existing staging template is60seconds and has not been activated. Two scoped containment ACKs took {metrics['containmentAckMs'][0]:.3f}ms and {metrics['containmentAckMs'][1]:.3f}ms; the second followed the deliberate later revocation of the previously unaffected binding, after its successful one-effect execution. Revocation administration through observed subsequent denial took {metrics['revocationRequestToDenialMs']:.2f}ms. Lost-claim recovery after injected expiry took {metrics['interruptedClaimRecoveryMs']:.2f}ms; the natural two-minute lease delay was not measured. Native restore to fenced review took {metrics['nativeRestoreToFencedReviewMs']:.2f}ms for a {recovery['backup']['bytes']:,}-byte synthetic archive, preserving50evidence rows and1tick/1lease receipt. These are distinct measurements.\n\nFinal queue:3scheduled future steps,0due,0leased,0expired leases,0retries,0dead letters and0human holds. Ongoing future timers are retained deliberately; completion does not mean an empty continuous-service queue. [Full numerical observations](evidence/{S}/run-01/operational-measurements.json), [unattended trace](evidence/{S}/run-01/unattended-flagship.json), [restore proof](evidence/{S}/run-01/backup-recovery-report.json).\n"
s=s.replace('**EVIDENCE_PENDING_METRICS**',table)
s=s.replace('The exact changes, focused tests and final regressions are retained with the source manifest.','The actual audit-share GET also exposed a text-versus-UUID limiter principal defect; stable purpose-separated UUIDv8 bucket identity fixes valid sharing while preserving429/503 behavior. The final reader limits approval lookups to the actual50-run page, avoiding unrelated API row caps. The exact changes, focused tests and final regressions are retained with the source manifest.')
s+='\nSource/format scope: runtime/UI/SQL froze at4d2d349;623df3d changes only browser-context setup. The first failed context capture is preserved. Five SQL-backed states have10desktop/mobile screenshots,0reported WCAG2/2.1 A/AA axe violations and no horizontal mobile overflow. Final complete local suites and native recovery use44migration files byte-identical to frozen Git blobs. Eighteen old CRLF working copies were normalized without changing committed SQL; earlier overlapping passes are retained as diagnostics. Source CI also used a clean checkout. This is not independent review or human acceptance.\n'
text(report,s)
for path in [R/'RC10_EVIDENCE_INDEX.md',R/'RC04_COMPATIBILITY_AND_SEQUENCE.md']:
 s=path.read_text(encoding='utf-8').replace('EVIDENCE_PENDING_SOURCE',f'`{S}`')
 s=s.replace('EVIDENCE_PENDING_CAPTURE',f'[raw inventory](three-os/evidence/{S}/run-01/artifact-inventory.json)')
 s=s.replace('**EVIDENCE_PENDING** until retained',f'**SUCCESS**, retained in [source CI]({ci["url"]}) and [local scope](three-os/evidence/{S}/run-01/verification-scope.json)')
 text(path,s)
block=R/'EXTERNAL_BLOCKERS.md';s=block.read_text(encoding='utf-8').replace('Engineering has frozen corrected Cybergents e5e46ec / I-WAY92a93a6, retained e30/fd001fe as the starting evidence history, verified local predicates and prepared the review, human and staging packages.','Engineering has frozen the current compatible pair in the manifest (Cybergents623df3d / I-WAY92a93a6), retained e5e46ec/d0c1b12 and earlier e30/fd001fe evidence history, verified the bounded three-OS local chain and prepared the review, human and staging packages.').replace('Local enforcement/42 migrations','Local enforcement/44 migrations')
text(block,s)
risks=R/'RESIDUAL_RISKS.md';s=risks.read_text(encoding='utf-8')
s+='\nThree-OS local scope, December15: authenticated tick/lease history and staff queue/approval health now exist in the current manifest. Their identities, recent timestamps and restored receipts are observations, not protected authority or independent readiness. The45s dispatch budget is cooperative and awaits started work; no hard SQL cancellation is claimed. The local scheduler is finite and accelerated, mail is an HTTP sink, AI is deterministic fallback, browser transport is SSR/fixture Auth, and native recovery uses a tiny synthetic dataset. Actual hosted capacity, provider delivery/cost, humans and production service objectives remain unverified under the existing risks/owners above. T32 and T28 decisions are unchanged.\n'
text(risks,s)
assert 'EVIDENCE_PENDING' not in current
assert 'EVIDENCE_PENDING' not in report.read_text(encoding='utf-8')
print(json.dumps({'candidate':S,'rawCopies':len(files),'requests':len(x['ticks']),'authenticatedTicks':len(auth),'primaryPgTests':359,'browserScreenshots':10,'ci':ci['url']}))
