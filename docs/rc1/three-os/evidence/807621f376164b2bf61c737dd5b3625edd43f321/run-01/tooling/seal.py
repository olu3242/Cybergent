from pathlib import Path
import json,hashlib,subprocess,datetime,re
S='807621f376164b2bf61c737dd5b3625edd43f321';FULL='623df3dca4d277e55dd841f0bcb7ebdb270f72f7'
E=Path('docs/rc1/three-os/evidence')/S/'run-01'
def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def sha(b):return hashlib.sha256(b).hexdigest()
def git(*args):return subprocess.check_output(['git',*args])
old_inventories=[Path('docs/rc1/evidence/artifact-inventory.json'),Path('docs/rc1/gap-closure/evidence/e30e6114a66a3c6f88adffa13e4e43a504911042/run-01/artifact-inventory.json'),Path('docs/rc1/final-handoff/evidence/fd001fe9cac22b224a62b9926d4100ec64019c08/run-01/artifact-inventory.json')]
old_count=0
for path in old_inventories:
 inventory=read(path);base=Path(inventory.get('baseDirectory',path.parent))
 for item in inventory['artifacts']:
  b=(base/item['file']).read_bytes();assert len(b)==item['bytes'] and sha(b)==item['sha256'],str(base/item['file']);old_count+=1
assert old_count==277
m=read('docs/rc1/RC04_RELEASE_MANIFEST.json');assert m['cybergents']['implementationCandidate']==S
for item in m['reviewedChangedSource']:
 path=Path(item['file']);assert sha(path.read_text(encoding='utf-8').replace('\r\n','\n').encode())==item['normalizedLfSha256'],str(path)
for item in m['migrations']:
 b=Path(item['file']).read_bytes();assert b==git('show',S+':'+item['file']) and b'\r' not in b and sha(b)==item['normalizedLfSha256'],item['file']
assert len(m['migrations'])==44 and len(m['reviewedChangedSource'])==101
assert git('diff','--name-only',FULL,S).decode().strip()=='tests/rc1-browser.ts'
assert not git('diff','--name-only','d0c1b1293d0aed06231ae9805a9c51f9da919295','--','kit','docs/requirements/REQUIREMENTS_REGISTER.md').strip()
marker='## Current final assurance and release handoff'
old_body=git('show','4d2d349fbf62b600fde89d2bc00b69b9ba896895:docs/B01-B20_IMPLEMENTATION_REGISTER.md').decode().replace('\r\n','\n').split(marker,1)[1]
new_body=Path('docs/B01-B20_IMPLEMENTATION_REGISTER.md').read_text(encoding='utf-8').split(marker,1)[1]
assert old_body==new_body,'Historical canonical register body changed'
ci=read(E/'source-ci.json');assert ci['sourceHead']==S and ci['conclusion']=='success'
x=read(E/'unattended-flagship.json');assert x['sourceRevision']==S and len(x['browser'])==5
assert all(len(b['fontsLoaded'])==2 and all(f['loaded'] for f in b['fontsLoaded']) and b['responsive']['axeViolations']==0 and not b['responsive']['horizontalOverflow'] for b in x['browser'])
private=[];json_count=0
def scan(value,path):
 if isinstance(value,dict):
  if 'kty' in value and 'd' in value:private.append(str(path))
  for child in value.values():scan(child,path)
 elif isinstance(value,list):
  for child in value:scan(child,path)
for path in Path('docs/rc1/three-os/evidence').rglob('*.json'):
 scan(read(path),path);json_count+=1
assert not private,'Private JWK found: '+','.join(private)
docs=[Path('docs/B01-B20_IMPLEMENTATION_REGISTER.md'),Path('docs/rc1/RC10_EVIDENCE_INDEX.md'),Path('docs/rc1/three-os/LOCAL_OPERATIONAL_ASSURANCE.md'),Path('docs/rc1/RC04_COMPATIBILITY_AND_SEQUENCE.md'),Path('docs/rc1/RC05_STAGING_MIGRATION_ROLLBACK.md'),Path('docs/rc1/EXTERNAL_BLOCKERS.md'),Path('docs/rc1/RESIDUAL_RISKS.md'),Path('docs/requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md')]
links=0
for path in docs:
 text=path.read_text(encoding='utf-8');assert 'EVIDENCE_PENDING' not in text,str(path)
 for target in re.findall(r'\]\(([^\n)]+)\)',text):
  target=target.strip('<>').split('#',1)[0]
  if not target or '://' in target or target.startswith(('mailto:', 'plugin:')):continue
  resolved=(path.parent/target).resolve()
  if resolved.name=='artifact-inventory.json' and resolved.parent==E.resolve():continue
  assert resolved.exists(),str(path)+' -> '+target
  links+=1
receipt={'recordedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'candidate':S,'fullLocalSuiteSource':FULL,'historicalRawArtifactsVerified':old_count,'sourceEntriesVerified':101,'migrationsVerifiedByteIdenticalToFrozenGitBlobs':44,'localLinksVerified':links,'newJsonFilesScanned':json_count,'privateJwkCount':0,'originalKitAndRequirementWording':'unchanged','sourceDeltaAfterFullLocalSuite':'Only bundled-font capture helper; verified focused807capture and exact807full CI','rawVersions':'All4d failed context,623 fallback-font captures, and807 font-verified captures retained; no raw rewrite','release':'T32 UNACCEPTED;T28 NOT RUN;T24/T30 deferred NOT RUN;hosted BLOCKED;live/production NO-GO'}
with (E/'integrity-final.json').open('xb') as f:f.write((json.dumps(receipt,indent=2)+'\n').encode())
with (E/'tooling/seal.py').open('xb') as f:f.write(Path(__file__).read_bytes())
print(json.dumps(receipt))
