// Runs the real page scripts in jsdom (no browser). Covers persona theming, handshake demo, filters and simulations.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
// jsdom 31 no longer ships a resource loader, so scripts are evaluated in document order by hand.
async function open(page, query = '') {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + page + query, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  for (const el of [...w.document.querySelectorAll('script')]) {
    const src = el.getAttribute('src');
    w.eval(src ? fs.readFileSync(path.join(root, path.dirname(page), src), 'utf8') : el.textContent);
  }
  return w;
}
const $ = (w, s) => w.document.querySelector(s), $$ = (w, s) => [...w.document.querySelectorAll(s)];

test('landing: persona selector lists default plus 8 roles and 8 role cards render', async () => {
  const w = await open('index.html');
  assert.equal($$(w, '[data-persona-select] option').length, 9);
  assert.equal($$(w, '[data-role-card]').length, 8);
});
test('landing: choosing a role sets the theme attribute and remembers it', async () => {
  const w = await open('index.html'); const sel = $(w, '[data-persona-select]');
  sel.value = 'approver'; sel.dispatchEvent(new w.Event('change'));
  assert.equal(w.document.documentElement.dataset.persona, 'approver');
  assert.equal(w.localStorage.getItem('cg-persona'), 'approver');
  sel.value = ''; sel.dispatchEvent(new w.Event('change'));
  assert.equal(w.document.documentElement.dataset.persona, undefined);
  assert.equal(w.localStorage.getItem('cg-persona'), null);
});
test('landing: role card click selects that role and marks it current', async () => {
  const w = await open('index.html'); const card = $(w, '[data-role-card=auditor]');
  card.addEventListener('click', e => e.preventDefault()); card.click();
  assert.equal(w.document.documentElement.dataset.persona, 'auditor');
  assert.equal(card.getAttribute('aria-current'), 'true');
  assert.match(card.getAttribute('href'), /workspace\/audit-evidence\.html\?persona=auditor/);
});
test('landing: persona from the URL is applied before scripts run', async () => {
  const w = await open('index.html', '?persona=owner'); assert.equal(w.document.documentElement.dataset.persona, 'owner');
});
test('landing: an unknown persona value falls back to the default', async () => {
  const w = await open('index.html', '?persona=<script>'); assert.equal(w.document.documentElement.dataset.persona, undefined);
});
test('workspace: banner states appearance-only and relevant screens are marked', async () => {
  const w = await open('workspace/approval-inbox.html', '?persona=approver');
  const ban = $(w, '[data-persona-banner]'); assert.equal(ban.hidden, false);
  assert.match(ban.textContent, /Business Approver/); assert.match(ban.textContent, /never by this selector/);
  const rel = $$(w, '.side a[data-rel]').map(a => a.getAttribute('href')).sort();
  assert.deepEqual(rel, ['approval-inbox.html', 'notifications.html', 'review-sensitive-action.html']);
  assert.match($(w, '.side a[data-rel] .vh').textContent, /relevant to your role/);
});
test('workspace: default persona shows no banner and no markers', async () => {
  const w = await open('workspace/approval-inbox.html'); assert.equal($(w, '[data-persona-banner]').hidden, true); assert.equal($$(w, '.side a[data-rel]').length, 0);
});
test('landing: handshake demo gives the three documented outcomes', async () => {
  const w = await open('index.html'); const res = $(w, '#hs-result');
  assert.match(res.textContent, /Review required: on hold/);
  $(w, '#hs-pick [data-k=c]').click(); assert.match(res.textContent, /Blocked/); assert.match(res.textContent, /not assumed malicious/);
  $(w, '#hs-pick [data-k=a]').click(); assert.match(res.textContent, /Allowed/);
});
test('workspace: record filter narrows rows and reports the count', async () => {
  const w = await open('workspace/approval-inbox.html'); const f = $(w, '[data-filter]');
  f.value = 'inventory'; f.dispatchEvent(new w.Event('input'));
  assert.equal($$(w, 'tbody tr:not([hidden])').length, 1); assert.match($(w, '[data-count]').textContent, /1 of 3/);
});
test('workspace: review simulation cycles 0, 1, 2 of 2 and resets, executing nothing', async () => {
  const w = await open('workspace/review-sensitive-action.html'); const b = $(w, '[data-sim=review]'), v = () => $(w, '[data-stat=reviews] b').textContent;
  assert.equal(v(), '0 of 2'); b.click(); assert.equal(v(), '1 of 2'); b.click(); assert.equal(v(), '2 of 2'); assert.match($(w, '[data-msg]').textContent, /voids both approvals|void both approvals/);
  b.click(); assert.equal(v(), '0 of 2'); assert.equal($(w, '[data-stat=outcome] b').textContent, 'On hold');
});
test('status colors are not overridden by any persona', () => {
  const css = fs.readFileSync(path.join(root, 'assets/personas.css'), 'utf8');
  assert.ok(!/--(verified|madder|gate|unknown|stale)/.test(css)); assert.equal((css.match(/--tide:/g) || []).length, 16);
});
