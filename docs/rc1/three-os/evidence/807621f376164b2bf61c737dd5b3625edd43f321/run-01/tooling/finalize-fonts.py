"""Local packaging only. Execute after the owner supplies successful exact-source CI.

Raw evidence is write-once; inherited results retain their actual execution source.
This script does not run tests, contact hosted services, seal inventories, or alter gates.
"""
from pathlib import Path
import collections
import hashlib
import json
import math
import re
import subprocess

S = '807621f376164b2bf61c737dd5b3625edd43f321'
BASE = '623df3dca4d277e55dd841f0bcb7ebdb270f72f7'
CORE = '4d2d349fbf62b600fde89d2bc00b69b9ba896895'
I = '92a93a6c03c53384b2cdce429be16c1decacbcc3'
R = Path('docs/rc1')
E = R / 'three-os/evidence' / S / 'run-01'
B = R / 'three-os/evidence' / BASE / 'run-01'
CI = Path('.verification/three-os/source-ci-fonts.json')
CI_LOG = Path('.verification/three-os/source-ci-fonts-selected.log')


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def sha(value):
    return hashlib.sha256(value).hexdigest()


def encoded(value):
    return (json.dumps(value, indent=2, ensure_ascii=False) + '\n').encode('utf-8')


def raw_once(path, value):
    path = Path(path)
    if path.exists():
        assert path.read_bytes() == value, f'Immutable receipt differs: {path}'
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('xb') as stream:
        stream.write(value)


def write_text(path, value):
    Path(path).write_text(value, encoding='utf-8', newline='\n')


def stats(values):
    ordered = sorted(float(value) for value in values)
    if not ordered:
        return dict(n=0, min=None, median=None, p95=None, max=None, mean=None)
    middle = len(ordered) // 2
    median = ordered[middle] if len(ordered) % 2 else (ordered[middle - 1] + ordered[middle]) / 2
    return dict(n=len(ordered), min=ordered[0], median=median,
                p95=ordered[math.ceil(len(ordered) * .95) - 1], max=ordered[-1],
                mean=sum(ordered) / len(ordered))


def fmt(value, places=2):
    return 'not observed' if value is None else f'{value:,.{places}f}'


def test_counts(report):
    return dict(passed=report['numPassedTests'], skipped=report['numPendingTests'], failed=report['numFailedTests'])


def main():
    # Complete preflight before the first mutation. These receipts must be supplied by root.
    assert git('rev-parse', 'HEAD') == S
    assert git('-C', '../iway-integration', 'rev-parse', 'HEAD') == I
    delta = git('diff', '--name-only', BASE, S).splitlines()
    assert delta == ['tests/rc1-browser.ts'], delta
    assert not git('diff', '--name-only', CORE, S, '--', 'app', 'components', 'lib',
                   'scripts', 'supabase', 'sdk', '.gitattributes', 'docs/ARCHITECTURE.md')
    ci = read(CI)
    assert ci['sourceHead'] == S and ci['conclusion'] == 'success'
    assert str(ci['runId']) == '49586895087'
    assert CI_LOG.is_file() and CI_LOG.stat().st_size > 0
    d, p = read(B / 'regression-default.json'), read(B / 'regression-postgresql.json')
    baseline = read(B / 'verification-scope.json')
    assert d['success'] and p['success']
    assert test_counts(d) == baseline['default'] and test_counts(p) == baseline['postgresql']
    assert ci['default'] == test_counts(d) and ci['postgresql'] == test_counts(p)
    assert ci['iway'] == baseline['iway']
    capture = read(E / 'flagship-capture-postgresql.json')
    assert capture['success'] and capture['numFailedTests'] == 0
    x = read(E / 'unattended-flagship.json')
    assert x['sourceRevision'] == S and x['iwayRevision'] == I
    fonts = {'Instrument Sans Variable', 'Bricolage Grotesque Variable'}
    assert x['browser']
    for view in x['browser']:
        assert view['responsive']['axeViolations'] == 0 and not view['responsive']['horizontalOverflow']
        assert {f['family'] for f in view['fontsLoaded'] if f['loaded']} == fonts
        assert view['fontAssets'] and all(re.fullmatch('[a-f0-9]{64}', f['sha256']) for f in view['fontAssets'])
        for path_key in ['html', 'screenshot']:
            assert Path(view[path_key]).is_file()
        assert Path(view['responsive']['screenshot']).is_file()
    recovery = read(B / 'backup-recovery-report.json')
    assert recovery['recovery']['restoredAuthority'] == 'fenced'
    op = recovery['operationalReceipts']
    assert op['tickSha256Before'] == op['tickSha256After']
    assert op['claimsSha256Before'] == op['claimsSha256After']
    m = read(R / 'RC04_RELEASE_MANIFEST.json')
    assert m['cybergents']['implementationCandidate'] == S
    assert m['migrationCount'] == baseline['migrations'] == ci['migrations']

    inherited = [
        'regression-default.json', 'regression-postgresql.json', 'local-verification.log',
        'postgresql-verification.log', 'lint.log', 'sdk-pair-verification.log',
        'iway-verification.log', 'verification-summary.json', 'backup-recovery-report.json',
        'backup-recovery.log', 'integrity-start.json', 'working-copy-sql-normalization.json',
    ]
    files = [(B / name, name, BASE, 'Inherited raw local verification; execution source remains623df3d.') for name in inherited]
    files += [(CI, 'source-ci.json', S, 'Exact807 full coordinated CI; not a local browser or native-restore run.'),
              (CI_LOG, 'source-ci-selected.log', S, 'Selected authoritative exact807 CI log lines.'),
              (B / 'source-ci.json', 'diagnostics/source-ci-623.json', BASE, 'Historical623 CI, not807 CI.'),
              (B / 'source-ci-selected.log', 'diagnostics/source-ci-623-selected.log', BASE, 'Historical623 CI log.'),
              (Path(__file__), 'tooling/finalize-fonts.py', S, 'Packaging adapter; no test or acceptance authority.')]
    provenance = []
    prepared = []
    for source, name, execution_source, purpose in files:
        data = source.read_bytes()
        target = E / name
        assert not target.exists() or target.read_bytes() == data, f'Immutable receipt differs: {target}'
        prepared.append((target, data))
        provenance.append(dict(file=name, copiedFrom=source.as_posix(), executionSource=execution_source,
                               bytes=len(data), sha256=sha(data), scope=purpose))

    authenticated = [tick for tick in x['ticks'] if tick['body'].get('tick', {}).get('tick_id')]
    status_counts = dict(sorted(collections.Counter(str(t['status']) for t in x['ticks']).items()))
    rejected_count = len(x['ticks']) - len(authenticated)
    ack_values = [float(t['ack_latency_ms']) for t in x['measurements']['containmentTimings']]
    recovery_phase = next(t for t in x['phases'] if t['phase'].startswith('worker response'))
    mail_count = len(x['mail']['receipts'])
    metrics = dict(
        source=S, localFullSuiteSource=BASE, nativeRestoreSource=BASE,
        allSchedulerHttpRequests=len(x['ticks']), authenticatedTicks=len(authenticated),
        unacknowledgedOrRejectedAuthenticationRequests=rejected_count, httpStatuses=status_counts,
        authenticatedHttpMs=stats([t['latencyMs'] for t in authenticated]),
        queueLagMs=stats([t['queue_lag_ms'] for t in x['measurements']['stepTimings']]),
        observedStepExecutionMs=stats([t['observed_execution_ms'] for t in x['measurements']['stepTimings']]),
        decisionHttpMs=stats([t['durationMs'] for t in x['measurements']['decisionHttpDurations']]),
        notificationQueueToFixtureAcceptanceMs=stats([t['queueToProviderAcceptanceMs'] for t in x['measurements']['notificationTimings']]),
        notificationFixtureAcceptances=mail_count, containmentAcknowledgments=len(ack_values), containmentAckMs=ack_values,
        revocationRequestToDenialMs=x['measurements']['revocationPropagationMs'],
        interruptedClaimRecoveryMs=recovery_phase['observedRecoveryMs'],
        finalQueue=x['operationalView']['runtime']['runtime'],
        nativeRestoreToFencedReviewMs=recovery['recovery']['measuredRecoveryToFencedReviewMs'],
        method='Actual bounded807 local flagship samples; no production extrapolation. Authenticated timings require durable tick IDs. Status/probe/ACK/mail/queue counts are derived from raw trace. Controlled clocks/expiry are recorded. Native restore is a separate623 observation.')
    screenshots = sum(bool(v.get('screenshot')) + bool(v['responsive'].get('screenshot')) for v in x['browser'])
    scope = dict(
        applicationSource=S, captureSource=S, sourceCiSource=S, runtimeUiSqlFreeze=CORE, iwaySource=I,
        localFullSuiteSource=BASE, nativeRestoreSource=BASE,
        default=test_counts(d), postgresql=test_counts(p), migrations=m['migrationCount'],
        namedDatabaseChecks=baseline['namedDatabaseChecks'], iway=baseline['iway'],
        focusedCapture=dict(source=S, **test_counts(capture)),
        browser=dict(views=len(x['browser']), screenshots=screenshots, axeViolations=sum(v['responsive']['axeViolations'] for v in x['browser']),
                     axeViewport=dict(width=1440, height=1050), desktopAxeObservations=len(x['browser']), mobileAxeObservations=0,
                     mobileViewport=dict(width=390, height=844),
                     horizontalMobileOverflow=any(v['responsive']['horizontalOverflow'] for v in x['browser']),
                     loadedFontFamilies=sorted(fonts), fontLoadsVerifiedInEveryView=True,
                     transport='Actual SQL-backed SSR components, production CSS and bundled fonts; real Chromium; fixture Auth, no hydration or human UAT.'),
        sourceCi=ci['url'], sourceDeltaFromLocalFullSuite=delta,
        helperOnlyDelta='807 changes only tests/rc1-browser.ts to serve bundled font assets and assert font loading.623 changed browser context setup. Runtime/UI/SQL/SDK remain identical to4d2d349.',
        overlap=f"{p['numPassedTests']} unique PostgreSQL tests; default/PG/focused/capture/CI repeats overlap. One integrated flagship plus separately indexed component regressions; actual customer/onboarding acceptance NOT RUN. Original37 scenario dispositions unchanged.",
        sourceFormat=baseline['sourceFormat'], nativeRestore=baseline['nativeRestore'],
        ciLimits='Full exact807 coordinated CI is separately observed. Complete local suites/native restore were executed at623, not rerun at807. Browser/axe/font capture is actual local807. No independent review/human/hosted inference.',
        t32='UNACCEPTED/release blocker', t28='NOT RUN', t24t30='Approved deferrals; NOT RUN', hosted='BLOCKED', live='NO-GO', production='NO-GO')

    # Prepare all current-document edits in memory; historical suffixes remain exact.
    relative = f'rc1/three-os/evidence/{S}/run-01'
    evidence_link = f'[source-paired local evidence]({relative}/verification-scope.json)'
    counts = (f"{d['numPassedTests']} default passes +{d['numPendingTests']} PG-only skips;"
              f"{p['numPassedTests']}/{p['numPassedTests']} PostgreSQL;"
              f"{baseline['iway']['passed']}/{baseline['iway']['passed']} I-WAY;"
              f"{m['migrationCount']} migrations/{baseline['namedDatabaseChecks']} named DB checks; type/lint/SDK/build pass")
    boundary = (f'Complete local suites and native restore ran at `{BASE}`. Exact `{S}` reran the focused flagship/font capture and full coordinated CI. '
                f'Only capture-helper font delivery/load assertions changed after623; runtime/UI/SQL/SDK remain at `{CORE}`. '
                'Repeated suites overlap and actual customer/onboarding acceptance remains NOT RUN.')
    register = Path('docs/B01-B20_IMPLEMENTATION_REGISTER.md')
    body = register.read_text(encoding='utf-8')
    current, historical = body.split('<!-- THREE_OS_CURRENT_END -->', 1)
    current = current.replace(BASE, S).replace('623df3d raw artifacts', '807621f raw artifacts')
    current = current.replace('**Final exact-source local verification and coordinated CI passed.**', '**Final local capture and exact-source coordinated CI passed.**')
    current = current.replace('These results preserve every external release gate.', boundary + ' These results preserve every external release gate.', 1)
    current = current.replace('https://github.com/olu3242/Cybergent/actions/runs/49582700332', ci['url'])
    current = current.replace('| Default / PostgreSQL / I-WAY full regression |', '| Full local regression at623 / full exact807 CI |')
    current = current.replace(' pass for unattended A–J composition; deliberate C/D handoffs remain explicit',
                              ' pass in separately indexed component regressions; one integrated flagship exercises the bounded local composition with deliberate C/D handoffs; J actual customer/onboarding acceptance NOT RUN')
    current = current.replace('New unattended orchestration proof is being assembled; absence of evidence must stay unknown/restricted',
                              'Finite local orchestration proof is captured; actual hosted/provider/human/customer evidence remains unknown/restricted')
    catalog = {row['key']: row for row in x['operationalView']['runtime']['definitions']}

    def last_execution(key):
        if key == 'credential_hygiene':
            return 'NOT RUN; planned, no registered executable handler.'
        if key in catalog:
            row = catalog[key]
            if not row['last_started_at']:
                return 'No run observed in this unattended fixture; named component regressions are separate. No hosted execution inferred.'
            return (f"Latest start observation {row['last_started_at']}; latest finish observation {row['last_finished_at'] or 'not observed'} "
                    f"(independent aggregates; may be different runs); next queued due {row['next_due_at'] or 'none observed'}. Run completion does not independently verify its business outcome.")
        if key == 'reliability_http':
            statuses = ', '.join(f'{n} HTTP{status}' for status, n in status_counts.items())
            return f'{len(authenticated)} authenticated tick receipts; {len(x["ticks"])} HTTP requests total ({statuses}); {rejected_count} request(s) without an authenticated tick. Hosted cron remains blocked.'
        if key == 'notification_outbox':
            return f'{mail_count} actual loopback HTTP provider-fixture acceptances observed; no Resend or inbox delivery.'
        if key == 'external_provider_operator_boundary':
            return 'NOT RUN for actual hosted/provider/customer operation; existing external blockers apply.'
        if key == 'human_authorization_boundary':
            return 'Fixture-independent approvals executed; actual people/real provider MFA/T28 NOT RUN.'
        if key == 'approval_expiry':
            return 'Invoked by authenticated ticks; no overdue hold transition forced in this flagship. Actual expiry/late-vote cases passed in full isolated regressions at623.'
        if key == 'rate_bucket_pruning':
            return 'Invoked by authenticated ticks; no live or hosted bucket activity claimed.'
        if key == 'lease_recovery':
            return 'Actual lost-claim response and injected expiry recovered through repeated authenticated HTTP; durable terminal projection counted once.'
        return 'Executed at the named deliberate setup/human/export or automatic boundary in ' + evidence_link + '; actual provider/human/hosted acceptance remains separate.'

    def card(match):
        block, key = match.group(0), match.group(1)
        return re.sub(r'\| Last execution \|[^\n]*', '| Last execution | ' + last_execution(key) + ' |', block)

    current = re.sub(r'<details>\s*<summary><strong>(.*?)</strong>.*?</details>', card, current, flags=re.S)
    assert 'EVIDENCE_PENDING' not in current
    assert 'planned, no registered executable handler.' in current

    metric_rows = [
        ('Authenticated scheduler HTTP latency', metrics['authenticatedHttpMs']),
        ('Observed completed/skipped lease queue lag', metrics['queueLagMs']),
        ('Observed completed/skipped lease execution', metrics['observedStepExecutionMs']),
        ('Protected-decision HTTP latency', metrics['decisionHttpMs']),
        ('Notification creation to loopback acceptance', metrics['notificationQueueToFixtureAcceptanceMs']),
    ]
    table = '| Measured local sample | Count | Median ms | p95 ms | Maximum ms |\n|---|---:|---:|---:|---:|\n'
    for label, value in metric_rows:
        table += f"| {label} | {value['n']} | {fmt(value['median'])} | {fmt(value['p95'])} | {fmt(value['max'])} |\n"
    statuses = ', '.join(f'{n} HTTP{status}' for status, n in status_counts.items())
    ack_summary = ', '.join(fmt(value, 3) + ' ms' for value in ack_values) or 'none observed'
    queue = metrics['finalQueue']
    queue_summary = ', '.join(f'{queue[key]} {label}' for key, label in [
        ('scheduled', 'scheduled future steps'), ('due', 'due'), ('leased', 'leased'),
        ('expired_leases', 'expired leases'), ('retries', 'retries'), ('dead_letters', 'dead letters'), ('approval_waiting', 'human holds')])
    measurements = table + (
        f"\nThe807 trace records {len(x['ticks'])} HTTP requests: {len(authenticated)} authenticated tick receipts and {rejected_count} request(s) without a tick; statuses: {statuses}. "
        f"Authenticated mean is {fmt(metrics['authenticatedHttpMs']['mean'])} ms; the raw overall mean includes the rejected probe. "
        f"Harness delay {x['measurements']['scheduledHarnessDelayMs']} ms is accelerated; the existing staging template is {x['measurements']['existingStagingSchedulerTemplateIntervalSeconds']} seconds and has not been activated. "
        f"{len(ack_values)} scoped containment ACK(s) took {ack_summary}. The later revocation concerns the previously unaffected binding after its successful one-effect execution. "
        f"Revocation administration through observed subsequent denial took {fmt(metrics['revocationRequestToDenialMs'])} ms. "
        f"Lost-claim recovery after injected expiry took {fmt(metrics['interruptedClaimRecoveryMs'])} ms; the natural two-minute lease delay was not measured. "
        f"The separate623 native restore to fenced review took {fmt(metrics['nativeRestoreToFencedReviewMs'])} ms for a {recovery['backup']['bytes']:,}-byte synthetic archive, "
        f"preserving {recovery['recovery']['evidenceRowsRecovered']} evidence rows and {op['tickRowsRecovered']} tick/{op['claimRowsRecovered']} lease receipt(s). These measurements have distinct sources.\n\n"
        f"Final807 queue: {queue_summary}. Future timers deliberately remain; continuous-service completion does not require an empty queue. "
        f"[Numerical observations](evidence/{S}/run-01/operational-measurements.json), [807 unattended trace](evidence/{S}/run-01/unattended-flagship.json), "
        f"[623 restore proof, unchanged raw copy](evidence/{S}/run-01/backup-recovery-report.json), [per-file provenance](evidence/{S}/run-01/evidence-provenance.json).\n\n")
    report = R / 'three-os/LOCAL_OPERATIONAL_ASSURANCE.md'
    report_text = report.read_text(encoding='utf-8')
    report_text = report_text.replace(BASE, S).replace('https://github.com/olu3242/Cybergent/actions/runs/49582700332', ci['url'])
    report_text = report_text.replace('Desktop/mobile screenshots, overflow assertions and automated WCAG2/2.1 A/AA checks do not establish',
                                    'Desktop1440×1050 axe checks and desktop/mobile screenshots, with mobile390×844 overflow assertions, do not establish')
    report_text = re.sub(r'Exact new compatible source and final verification: .*?\. I-WAY remains',
                         f'Exact compatible capture/CI source: **`{S}`**; full exact-source [CI SUCCESS]({ci["url"]}). Local full-suite results: {counts}, executed at `{BASE}`. Native restore also ran at `{BASE}`. Only the bundled-font capture helper changed after that source. I-WAY remains', report_text, count=1)
    report_text = re.sub(r'(?<=## Measured health, timing and recovery\n\n).*?(?=Measurements belong)', measurements, report_text, count=1, flags=re.S)
    report_text = report_text.replace('passed.**.', 'passed.**').replace('**.**.', '**.')
    source_format = (f'Source/format scope: runtime/UI/SQL froze at `{CORE}`. Complete local suites and native recovery ran at `{BASE}`. '
                     f'`{S}` changes only bundled-font delivery/load assertions in the capture helper and has its own focused capture and full source CI. '
                     f'The first failed context capture and all623 raw bytes remain preserved. The807 capture has {len(x["browser"])} SQL-backed states and {screenshots} desktop/mobile screenshots; '
                     f'all views loaded both bundled font families. The {len(x["browser"])} desktop1440×1050 WCAG2/2.1 A/AA axe checks reported0 violations; '
                     f'the {len(x["browser"])} mobile390×844 screenshots had no horizontal overflow. Axe was not rerun at mobile size. '
                     f'All {m["migrationCount"]} SQL files remain byte-identical to the frozen Git blobs; earlier overlapping CRLF diagnostics remain historical. '
                     'Clean source CI does not establish independent review or human acceptance.\n')
    report_text = re.sub(r'Source/format scope:.*\Z', source_format, report_text, flags=re.S)
    assert 'EVIDENCE_PENDING' not in report_text

    index = R / 'RC10_EVIDENCE_INDEX.md'
    index_current, index_history = index.read_text(encoding='utf-8').split('## Historical final-assurance handoff index', 1)
    index_current = index_current.replace(BASE, S).replace('https://github.com/olu3242/Cybergent/actions/runs/49582700332', ci['url'])
    index_current = index_current.replace('source-paired reports, full regression and coordinated CI are **SUCCESS**',
                                          'focused807 capture and full exact807 coordinated CI are **SUCCESS**; inherited complete local suites/native restore retain623 execution provenance')
    index_current = index_current.replace('| 15 Regression/CI | Exact-source default/PostgreSQL reporters, pinned I-WAY log, migration checks, SDK/type/lint/build, recovery and coordinated CI receipt |',
                                          '| 15 Regression/CI | Full local default/PostgreSQL/SDK/type/lint/build and native restore at623; helper-only font delta; actual807 focused capture and full exact807 coordinated CI, with per-file provenance |')
    index_current = index_current.replace('actual SQL-backed SSR/Chromium desktop/mobile/axe, fixture Auth',
                                          'actual SQL-backed SSR/Chromium desktop/mobile screenshots, desktop-only axe and mobile overflow assertions, fixture Auth')
    compatibility = R / 'RC04_COMPATIBILITY_AND_SEQUENCE.md'
    compat_text = compatibility.read_text(encoding='utf-8').replace(BASE, S, 1)
    compat_text = compat_text.replace('Apply all44 ordered migrations', boundary + ' Apply all44 ordered migrations', 1)

    # Retain existing scenario dispositions and gate fields untouched.
    dispositions = json.dumps(m['originalScenarioDispositions'], sort_keys=True)
    m['cybergents']['runtimeControlImplementation'] = CORE
    m['verification']['rc1Ci'] = ci
    m['verification']['threeOsLocalEvidence'] = (E / 'verification-scope.json').as_posix()
    m['verification']['localFullSuiteSource'] = BASE
    m['verification']['nativeRestoreSource'] = BASE
    m['verification']['nativeRecovery'] = 'Actual623 local pg_dump/restore, inherited raw bytes unchanged; not807 rerun, CI recovery, hosted or production proof.'
    m['threeOs'].update(runtimeUiSqlFreeze=CORE, captureHelperSource=S, localFullSuiteSource=BASE,
                        nativeRestoreSource=BASE, localVerification=scope, ciVerification=ci,
                        measurements=(E / 'operational-measurements.json').as_posix(),
                        artifactInventory=(E / 'artifact-inventory.json').as_posix(),
                        evidenceProvenance=(E / 'evidence-provenance.json').as_posix())
    assert json.dumps(m['originalScenarioDispositions'], sort_keys=True) == dispositions
    proof = dict(applicationSource=S, localFullSuiteSource=BASE, nativeRestoreSource=BASE,
                 captureSource=S, sourceCiSource=S, runtimeUiSqlFreeze=CORE,
                 helperOnlyDelta=delta, rawCopies=provenance,
                 boundary='Copies preserve exact bytes and actual execution source. Existing4d/623 evidence is never overwritten.807 browser capture and source CI are new observations. Original acceptance and all external gates are unchanged.')
    generated = [(E / 'operational-measurements.json', encoded(metrics)),
                 (E / 'verification-scope.json', encoded(scope)), (E / 'evidence-provenance.json', encoded(proof))]
    for target, data in generated:
        assert not target.exists() or target.read_bytes() == data, f'Immutable receipt differs: {target}'
    for target, data in prepared + generated:
        raw_once(target, data)
    write_text(register, current + '<!-- THREE_OS_CURRENT_END -->' + historical)
    write_text(report, report_text)
    write_text(index, index_current + '## Historical final-assurance handoff index' + index_history)
    write_text(compatibility, compat_text)
    write_text(R / 'RC04_RELEASE_MANIFEST.json', encoded(m).decode('utf-8'))
    print(json.dumps(dict(candidate=S, localFullSuiteSource=BASE, nativeRestoreSource=BASE,
                          rawCopies=len(prepared), requests=len(x['ticks']), authenticatedTicks=len(authenticated),
                          httpStatuses=status_counts, acknowledgments=len(ack_values), mailAcceptances=mail_count,
                          finalQueue=queue, browserScreenshots=screenshots, ci=ci['url'])))


if __name__ == '__main__':
    main()
