// Generates workspace/*.html from src/screens.json. Run: npm run build
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
require('./personas.js')();
const screens = JSON.parse(fs.readFileSync(path.join(root, 'src/screens.json'), 'utf8'));
const out = path.join(root, 'workspace');
fs.mkdirSync(out, { recursive: true });

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KIND = { ok: ['Allowed', 'Complete', 'Verified', 'Enrolled', 'Enforced', 'Delivered', 'Active', 'Normal'],
  bad: ['Blocked'], warn: ['Review required', 'Required', 'Pending', 'Two approvals', 'Scheduled', 'On hold', 'Restricted', 'Elevated'],
  unk: ['Unknown', 'Unverified'], mute: ['Monitor only', 'Reported', 'Dormant'] };
const GLYPH = { ok: '&#10003;', bad: '&#10005;', warn: '&#9650;', unk: '?', mute: '&#9671;' };
const chip = v => { for (const k in KIND) if (KIND[k].includes(v)) return `<span class="chip ${k}"><span aria-hidden="true">${GLYPH[k]}</span>${esc(v)}</span>`; return esc(v); };
const groups = [...new Set(screens.map(s => s.group))];

const header = (rel) => `<a class="skip" href="#main">Skip to content</a>
<header class="site"><div class="wrap">
<a class="logo" href="${rel}index.html" aria-label="Cybergents home"><svg viewBox="0 0 34 20" aria-hidden="true"><rect x="3" y="6" width="8" height="8" fill="currentColor"/><line x1="15" y1="1" x2="15" y2="19" stroke="currentColor" stroke-width="2.5"/><rect x="20" y="6" width="8" height="8" fill="none" stroke="currentColor" stroke-width="2"/></svg>Cybergents</a>
<details class="menu"><summary>Menu</summary></details>
<nav class="top" aria-label="Primary"><a href="${rel}workspace/index.html">All screens</a><a href="${rel}workspace/security-overview.html">Workspace prototype</a><a href="${rel}index.html">Landing page</a><label class="pick-persona">View as <select data-persona-select aria-describedby="persona-note"></select></label></nav>
</div></header>`;

const side = (cur) => `<aside class="side" data-open="false"><button class="btn tog" type="button" aria-expanded="false">Screens <span aria-hidden="true">&#9662;</span></button><div class="groups" role="navigation" aria-label="Workspace screens">
${groups.map(g => `<h2>${g}</h2>${screens.filter(s => s.group === g).map(s => `<a href="${s.slug}.html"${s.slug === cur ? ' aria-current="page"' : ''}>${esc(s.title)}</a>`).join('')}`).join('')}
</div></aside>`;

const page = (title, body, cur) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Cybergents workspace prototype</title><meta name="robots" content="noindex"><script>try{var q=new URLSearchParams(location.search).get("persona"),v=q||localStorage.getItem("cg-persona");if(v)document.documentElement.dataset.persona=v}catch(e){}</script><link rel="stylesheet" href="../assets/styles.css"><link rel="stylesheet" href="../assets/personas.css"></head>
<body>${header('../')}<div class="app">${side(cur)}<main class="ws" id="main"><div class="persona-banner" data-persona-banner hidden></div>${body}</main></div><script src="../assets/personas-data.js"></script><script src="../assets/site.js" defer></script></body></html>`;

screens.forEach((s, i) => {
  const n = String(i + 1).padStart(2, '0');
  const stats = s.stats ? `<div class="stats">${s.stats.map(x => `<div class="stat"${x[3] ? ` data-stat="${x[3]}"` : ''}><b>${esc(x[1])}</b><span>${esc(x[0])}${x[2] ? ' · ' + esc(x[2]) : ''}</span></div>`).join('')}</div>` : '';
  const head = s.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('');
  const rows = s.rows.map(r => `<tr>${r.map((c, j) => `<td data-label="${esc(s.cols[j])}">${s.chip.includes(j) ? chip(c) : esc(c)}</td>`).join('')}</tr>`).join('');
  const acts = s.actions.map((a, k) => a[1].startsWith('#sim-')
    ? `<button class="btn${k === 0 ? ' primary' : ''}" type="button" data-sim="${a[1].slice(5)}">${esc(a[0])}</button>`
    : `<a class="btn${k === 0 ? ' primary' : ''}" href="${a[1]}.html">${esc(a[0])}</a>`).join('');
  const body = `<span class="tag">Sample data · Prototype only</span><div class="eyebrow">${esc(s.group)}</div><h1>${esc(s.title)}</h1><p class="lead">${esc(s.intro)}</p>${stats}
<section class="panel" aria-labelledby="p${n}"><header><h3 id="p${n}">${esc(s.panel)}</h3><label class="count" for="f${n}">Filter records <span data-count></span></label></header>
<input id="f${n}" type="search" placeholder="Filter records" data-filter autocomplete="off">
<div class="tbl"><table class="stack" data-table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></section>
<div class="btns">${acts}</div><div class="sim" role="status" aria-live="polite" hidden data-msg></div>
<p class="sub" style="margin-top:28px;color:var(--stale);font-size:.9rem">Illustrative records and simulated actions. Screen ${n} / 14.</p>`;
  fs.writeFileSync(path.join(out, s.slug + '.html'), page(s.title, body, s.slug));
});

const atlas = `<span class="tag">Sample data · Prototype only</span><h1>Cybergents screen atlas</h1><p class="lead">Fourteen workspace designs covering agent identity, policy decisions, incidents, and audit. Each screen is interactive with sample records.</p>
${groups.map(g => `<h2 style="margin-top:28px">${g}</h2><div class="grid">${screens.filter(s => s.group === g).map(s => `<a class="card" href="${s.slug}.html" style="text-decoration:none;color:inherit"><h3>${esc(s.title)}</h3><p class="sub">${esc(s.intro)}</p></a>`).join('')}</div>`).join('')}
<p class="sub" style="margin-top:28px;color:var(--stale);font-size:.9rem">Illustrative records and simulated actions.</p>`;
fs.writeFileSync(path.join(out, 'index.html'), page('All screens', atlas, ''));
console.log('Built ' + (screens.length + 1) + ' workspace pages');
