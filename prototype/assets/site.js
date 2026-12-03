(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Sidebar toggle on small screens
  var tog = $('.side .tog');
  if (tog) tog.addEventListener('click', function () {
    var s = tog.closest('.side'), open = s.getAttribute('data-open') !== 'true';
    s.setAttribute('data-open', open); tog.setAttribute('aria-expanded', open);
  });

  // Record filter
  $$('[data-filter]').forEach(function (input) {
    var panel = input.closest('.panel'), rows = $$('tbody tr', panel), count = $('[data-count]', panel);
    function run() {
      var q = input.value.trim().toLowerCase(), n = 0;
      rows.forEach(function (r) { var show = !q || r.textContent.toLowerCase().indexOf(q) > -1; r.hidden = !show; if (show) n++; });
      count.textContent = q ? '(' + n + ' of ' + rows.length + ')' : '';
    }
    input.addEventListener('input', run);
  });

  // Simulated actions. Nothing is sent anywhere.
  var msg = $('[data-msg]');
  function say(t) { if (msg) { msg.hidden = false; msg.textContent = t; } }
  var reviews = 0;
  $$('[data-sim]').forEach(function (b) {
    b.addEventListener('click', function () {
      var kind = b.getAttribute('data-sim');
      if (kind === 'review') {
        var rev = $('[data-stat=reviews] b'), out = $('[data-stat=outcome] b');
        reviews = (reviews + 1) % 3;
        if (reviews === 1) { rev.textContent = '1 of 2'; say('Simulated: the finance reviewer approved this exact request. The independent security review is still required, so the export stays on hold.'); }
        else if (reviews === 2) { rev.textContent = '2 of 2'; out.textContent = 'Ready'; say('Simulated: both independent reviews are in. In the product the export would run once at the enforcement point and the outcome would be recorded only after the downstream system confirms it. Changing the request would void both approvals.'); }
        else { rev.textContent = '0 of 2'; out.textContent = 'On hold'; say('Simulation reset. No export was executed.'); }
      }
      if (kind === 'contain') {
        var rows = $$('tbody tr'), p = rows[2].children, r = rows[3].children;
        if (!b.dataset.done) {
          b.dataset.done = '1'; p[2].innerHTML = '<span class="chip ok"><span aria-hidden="true">&#10003;</span>Complete</span>'; p[1].textContent = 'Provider acknowledgment received (simulated)';
          r[2].innerHTML = '<span class="chip warn"><span aria-hidden="true">&#9650;</span>Review required</span>';
          say('Simulated: the partner acknowledged. A local stop, a provider acknowledgment, and a verified outcome are tracked as separate facts; recovery still waits for human review.');
        } else { location.reload(); }
      }
      if (kind === 'download') {
        var data = { sample: true, note: 'Illustrative prototype data. Not real evidence.', records: [
          { evidence: 'Denied customer record request', source: 'Protected API receipt', assurance: 'verified' },
          { evidence: 'Partner operator assertion', source: 'Provider attestation', assurance: 'reported' },
          { evidence: 'Export request approval state', source: 'Approval record', assurance: 'verified' },
          { evidence: 'CRM downstream action', source: 'No authoritative receipt', assurance: 'unknown' }] };
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        a.download = 'cybergents-sample-evidence.json'; document.body.appendChild(a); a.click(); a.remove(); say('Downloaded a small sample file. It contains only the illustrative records shown on this screen.');
      }
    });
  });

  // Landing page: handshake demonstration
  var res = $('#hs-result');
  if (res) {
    var chip = function (k, t) { var g = { ok: '&#10003;', bad: '&#10005;', warn: '&#9650;', unk: '?', mute: '&#9671;' }[k]; return '<span class="chip ' + k + '"><span aria-hidden="true">' + g + '</span>' + t + '</span>'; };
    var S = {
      a: { title: 'GUARDIAN reads inventory', checks: [['Agent identity', 'Workload evidence bound to one deployment', 'ok', 'Verified'], ['Organization link', 'Operator: I-WAY Ops', 'ok', 'Verified'], ['Delegation', 'Inventory read only', 'ok', 'Active'], ['Requested action', 'Read inventory is inside the delegation', 'ok', 'In scope'], ['Credential', 'Scoped and short-lived', 'ok', 'Fresh']],
        d: ['ok', 'Allowed', 'The action runs. The decision, policy version and the system receipt are recorded.'] },
      b: { title: 'Partner assistant exports 37 invoices', checks: [['Agent identity', 'Partner issuer and signature', 'ok', 'Verified'], ['Organization link', 'Verified operator relationship', 'ok', 'Verified'], ['Delegation', 'Invoice read only', 'ok', 'Active'], ['Requested action', 'Export is outside the current delegation', 'warn', 'Review required'], ['Credential', 'Scoped token and expiry', 'ok', 'Fresh']],
        d: ['warn', 'Review required: on hold', 'Two independent reviewers (finance and security) must approve this exact request. Approval expires, and any change to the request voids it. Nothing is exported meanwhile.'] },
      c: { title: 'Unattributed caller reads customer records', checks: [['Agent identity', 'No verifiable credential presented', 'bad', 'Unverified'], ['Organization link', 'No operator relationship found', 'unk', 'Unknown'], ['Delegation', 'None on record', 'bad', 'None'], ['Requested action', 'Protected customer records', 'warn', 'Protected'], ['Credential', 'Self-declared identifiers are not proof', 'bad', 'Not accepted']],
        d: ['bad', 'Blocked', 'Access is refused, the attempt is preserved as evidence, and an incident opens per policy. The caller is not assumed malicious; it simply has no protected access.'] }
    };
    var btns = $$('#hs-pick button');
    var show = function (k) {
      var s = S[k]; btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === k); });
      res.innerHTML = '<div class="reveal"><h3>' + s.title + '</h3><ul class="checks">' + s.checks.map(function (c) { return '<li><span>' + c[0] + '<small>' + c[1] + '</small></span>' + chip(c[2], c[3]) + '</li>'; }).join('') + '</ul><div class="decision ' + s.d[0] + '">' + chip(s.d[0], s.d[1]) + '<p style="margin:8px 0 0;color:var(--harbor);font-weight:400">' + s.d[2] + '</p></div></div>';
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.k); }); });
    show('b');
  }

  // Early access: opens the visitor's email app. Nothing is stored by this site.
  var form = $('#early');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var cfg = window.CYBERGENTS || {}, f = new FormData(form);
    var body = 'Name: ' + f.get('name') + '\nWork email: ' + f.get('email') + '\nBusiness: ' + f.get('biz') + '\nStarting use case: ' + f.get('use') + '\nNotes: ' + (f.get('notes') || '');
    location.href = 'mailto:' + cfg.contactEmail + '?subject=' + encodeURIComponent('Cybergents early access') + '&body=' + encodeURIComponent(body);
  });

  // Persona theming: changes the accent color and highlights only. It never grants or removes access.
  var P = window.CG_PERSONAS || [], root = document.documentElement, store = true;
  try { localStorage.setItem('cg-probe', '1'); localStorage.removeItem('cg-probe'); } catch (e) { store = false; }
  function find(k) { for (var i = 0; i < P.length; i++) if (P[i].key === k) return P[i]; return null; }
  function current() { return find(root.dataset.persona) ; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function applyPersona() {
    var p = current();
    if (!p) delete root.dataset.persona;
    $$('[data-persona-select]').forEach(function (sel) { sel.value = p ? p.key : ''; });
    var ban = $('[data-persona-banner]');
    if (ban) {
      ban.hidden = !p;
      if (p) ban.innerHTML = 'Viewing as <b>' + esc(p.label) + '</b>. ' + esc(p.summary) + ' Colors and highlighted screens only: access is always enforced by the server, never by this selector.';
    }
    $$('.side a').forEach(function (a) {
      var slug = (a.getAttribute('href') || '').replace('.html', ''), rel = p && p.screens.indexOf(slug) > -1;
      var tag = $('.vh', a);
      if (rel) { a.setAttribute('data-rel', ''); if (!tag) { tag = document.createElement('span'); tag.className = 'vh'; tag.textContent = ' (relevant to your role)'; a.appendChild(tag); } }
      else { a.removeAttribute('data-rel'); if (tag) tag.remove(); }
    });
    $$('[data-role-card]').forEach(function (c) { if (p && c.dataset.roleCard === p.key) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
  }
  function setPersona(k) {
    var p = find(k);
    if (p) root.dataset.persona = p.key; else delete root.dataset.persona;
    try { if (p) localStorage.setItem('cg-persona', p.key); else localStorage.removeItem('cg-persona'); } catch (e) {}
    applyPersona();
  }
  $$('[data-persona-select]').forEach(function (sel) {
    sel.innerHTML = '<option value="">Cybergents default</option>' + P.map(function (p) { return '<option value="' + p.key + '">' + esc(p.label) + '</option>'; }).join('');
    sel.addEventListener('change', function () { setPersona(sel.value); });
  });
  var roles = $('[data-roles]');
  if (roles) {
    roles.innerHTML = P.map(function (p) {
      return '<a class="card" data-role-card="' + p.key + '" style="--sw:' + p.color + '" href="workspace/' + p.screens[0] + '.html?persona=' + p.key + '"><h3><span class="sw" aria-hidden="true"></span>' + esc(p.label) + '</h3><p class="sub">' + esc(p.summary) + '</p><p class="sub"><b>Start with:</b> ' + esc(p.screens[0].replace(/-/g, ' ')) + '</p></a>';
    }).join('');
    $$('[data-role-card]', roles).forEach(function (a) { a.addEventListener('click', function () { setPersona(a.dataset.roleCard); }); });
  }
  // If the browser blocks storage, carry the choice in links so it still follows the visitor.
  if (!store && current()) $$('a[href]').forEach(function (a) {
    var h = a.getAttribute('href'); if (/^(https?:|mailto:|#)/.test(h) || !/\.html($|#)/.test(h) || /persona=/.test(h)) return;
    a.setAttribute('href', h.replace(/\.html/, '.html?persona=' + root.dataset.persona));
  });
  applyPersona();
})();
