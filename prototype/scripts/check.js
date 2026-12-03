// Checks: landing page + 14 screens + atlas exist; every local link and asset resolves; basic accessibility structure.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const pages = ['index.html', 'workspace/index.html', ...JSON.parse(fs.readFileSync(path.join(root, 'src/screens.json'), 'utf8')).map(s => `workspace/${s.slug}.html`)];
let bad = 0; const fail = m => { console.error('FAIL: ' + m); bad++; };
if (pages.length !== 16) fail('expected 16 pages, got ' + pages.length);
for (const p of pages) {
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { fail('missing ' + p); continue; }
  const h = fs.readFileSync(f, 'utf8');
  if (!/<html lang="en"/.test(h)) fail(p + ' lacks lang');
  if (!/<title>[^<]+<\/title>/.test(h)) fail(p + ' lacks title');
  if ((h.match(/<h1[ >]/g) || []).length !== 1) fail(p + ' must have exactly one h1');
  if (!/class="skip"/.test(h)) fail(p + ' lacks skip link');
  if (!/name="viewport"/.test(h)) fail(p + ' lacks viewport');
  const ids = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  for (const m of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|#sim|data:)/.test(u)) continue;
    if (u.startsWith('#')) { if (!ids.has(u.slice(1)) && u !== '#main') fail(`${p}: anchor ${u} has no target`); continue; }
    const target = path.normalize(path.join(path.dirname(f), u.split('#')[0]));
    if (!fs.existsSync(target)) fail(`${p}: broken link ${u}`);
  }
  if (/<form/.test(h) && /action=/.test(h)) fail(p + ' form must not post anywhere');
  if (!/data-persona-select/.test(h)) fail(p + ' lacks the persona selector');
  if (!/personas\.css/.test(h) || !/personas-data\.js/.test(h)) fail(p + ' does not load persona theme files');
  if (!/localStorage\.getItem\("cg-persona"\)/.test(h)) fail(p + ' lacks the pre-paint persona snippet');
}
const personas = JSON.parse(fs.readFileSync(path.join(root, 'src/personas.json'), 'utf8')), slugs = new Set(JSON.parse(fs.readFileSync(path.join(root, 'src/screens.json'), 'utf8')).map(x => x.slug));
const pcss = fs.readFileSync(path.join(root, 'assets/personas.css'), 'utf8');
if (personas.length !== 8) fail('expected 8 personas');
for (const q of personas) {
  if (!pcss.includes('html[data-persona="' + q.key + '"]')) fail('no theme rule for ' + q.key);
  for (const sc of q.screens) if (!slugs.has(sc)) fail(q.key + ' lists unknown screen ' + sc);
}
if (new Set(personas.map(q => q.accent)).size !== personas.length) fail('persona accents must be distinct');
if (bad) process.exit(1);
console.log('OK: ' + pages.length + ' pages, links and structure verified');
