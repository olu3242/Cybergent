param([Parameter(Mandatory=$true)][string]$Name,[Parameter(Mandatory=$true)][ValidateSet('verify','test:pg','lint','test:recovery','iway:verify','golden:browser')][string]$Check)
$ErrorActionPreference = 'Stop'
$cgTaskRoot = 'C:\Cdev\Cybergents TBD\cybergents'
$iwayTaskRoot = 'C:\Cdev\Cybergents TBD\iway-integration'
Set-Location -LiteralPath $cgTaskRoot
$cgCandidate = (git rev-parse HEAD).Trim()
$iwayCandidate = (git -C $iwayTaskRoot rev-parse HEAD).Trim()
$directory = Join-Path $cgTaskRoot ('.verification\b21-b50\' + $cgCandidate + '-run-01')
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$logPath = Join-Path $directory ($Name + '.log')
$receiptPath = Join-Path $directory ($Name + '.execution.json')
if ((Test-Path -LiteralPath $logPath) -or (Test-Path -LiteralPath $receiptPath)) { throw 'Refusing to overwrite an existing check' }
$env:CG_IWAY_INTEGRATION_PATH = $iwayTaskRoot
$env:CG_TEST_DATABASE_URL = 'postgresql://cybergents_test@127.0.0.1:55439/postgres'
Remove-Item Env:CG_CAPTURE_B21_B50 -ErrorAction SilentlyContinue
Remove-Item Env:CG_B21_B50_EVIDENCE_ROOT -ErrorAction SilentlyContinue
$startedAt = [DateTime]::UtcNow.ToString('o')
$command = 'npm run ' + $Check
switch ($Check) {
 'verify' { Remove-Item Env:CG_TEST_DATABASE_URL -ErrorAction SilentlyContinue; & npm.cmd run verify *> $logPath }
 'test:pg' { & npm.cmd run test:pg *> $logPath }
 'lint' { & npm.cmd run lint *> $logPath }
 'test:recovery' { & npm.cmd run test:recovery *> $logPath }
 'iway:verify' { Set-Location -LiteralPath $iwayTaskRoot; $command='npm run verify (I-WAY)'; & npm.cmd run verify *> $logPath }
 'golden:browser' {
   $env:CG_CAPTURE_B21_B50='1'
   $env:CG_B21_B50_EVIDENCE_ROOT='docs/rc1/b21-b50/evidence/' + $cgCandidate + '/run-01'
   $command='npx vitest run tests/b21-b50-service.e2e.test.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile=.verification/b21-b50-golden-final.json'
   & npx.cmd vitest run tests/b21-b50-service.e2e.test.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile=.verification/b21-b50-golden-final.json *> $logPath
 }
}
$checkExit = $LASTEXITCODE
$finishedAt = [DateTime]::UtcNow.ToString('o')
Set-Location -LiteralPath $cgTaskRoot
if ($Check -eq 'verify') { Copy-Item -LiteralPath '.verification/regression-default.json' -Destination (Join-Path $directory 'regression-default.json') }
if ($Check -eq 'test:pg') { Copy-Item -LiteralPath '.verification/regression-postgresql.json' -Destination (Join-Path $directory 'regression-postgresql.json') }
if ($Check -eq 'test:recovery') { Copy-Item -LiteralPath '.verification/backup-recovery-report.json' -Destination (Join-Path $directory 'backup-recovery-report.json') }
[ordered]@{name=$Check;command=$command;cybergentsSha=$cgCandidate;iwaySha=$iwayCandidate;startedAt=$startedAt;finishedAt=$finishedAt;exitCode=$checkExit;log=($logPath.Substring($cgTaskRoot.Length+1).Replace('\','/'));backend=$(if($Check -eq 'verify'){'PGlite'}elseif($Check -in @('test:pg','test:recovery','golden:browser')){'PostgreSQL'}else{'not applicable'})} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $receiptPath -Encoding utf8
Get-Content -LiteralPath $logPath -Tail 35
Get-Content -LiteralPath $receiptPath
exit $checkExit
