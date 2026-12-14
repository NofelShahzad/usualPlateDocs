/* UsualPlate super admin portal: platform overview, all restaurants, their POS figures and activity, and POS on/off.
   Reads through /api/admin, which only answers a super admin's token (needs server.py). */
{
  const S = (() => { try { const s = JSON.parse(sessionStorage.getItem('up-admin')); return s; } catch { return null; } })();
  const A = { list: null, open: null, tab: 'dash', mr: 'kkk' };
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000); }
  const req = (method, url, body) => { const x = new XMLHttpRequest(); x.open(method, url, false); x.setRequestHeader('Content-Type', 'application/json'); if (S) x.setRequestHeader('X-Token', S.token); x.send(body ? JSON.stringify(body) : null); return { status: x.status, data: JSON.parse(x.responseText || 'null') }; };
  const online = /^https?:$/.test(location.protocol) && (() => { try { return req('GET', 'api/restaurants').status === 200; } catch { return false; } })();

  function login() {
    if (!online) { $('#main').innerHTML = '<div class="login"><div class="card stack auth"><div class="auth-brand"><span class="logo" aria-hidden="true">U</span><b>UsualPlate</b></div><div class="note">The super admin portal needs the demo server (python server.py), because it reads every restaurant from it.</div></div></div>'; return; }
    Auth.mount({
      el: $('#main'), online: true, title: 'Super admin sign in', sub: 'For the UsualPlate team only. Restaurants sign in on the POS.',
      demo: Portal.demo([['admin@usualplate.test', 'UsualPlate super admin']], 'demo1234'),
      done: s => {
        if (s.role !== 'super') { sessionStorage.setItem('up-session', JSON.stringify(s)); location.href = 'pos.html?r=' + s.r; return; }
        sessionStorage.setItem('up-admin', JSON.stringify(s)); location.reload();
      },
    });
  }
  function load() {
    const r = req('GET', 'api/admin');
    if (r.status !== 200) { sessionStorage.removeItem('up-admin'); location.reload(); return; }
    A.list = r.data;
  }
  function platform() {
    const rows = A.list.map(r => ({ r, s: r.db ? posStats(r.db) : null }));
    const sum = k => rows.reduce((a, x) => a + (x.s ? x.s[k] : 0), 0);
    return `<div class="report wide stack"><div class="kpis"><div class="kpi"><small>Restaurants</small><b>${A.list.length}</b></div><div class="kpi"><small>POS on</small><b>${A.list.filter(r => r.pos).length}</b></div>
      <div class="kpi"><small>Sales today, all restaurants</small><b>${rs(Math.round(sum('todaySales')))}</b></div><div class="kpi"><small>Bills today</small><b>${sum('completed')}</b></div><div class="kpi"><small>Open orders now</small><b>${sum('pending')}</b></div></div>
      <div class="card"><h3>Restaurants</h3><div class="tscroll" style="margin-top:8px"><table class="ov-table"><thead><tr><th>Restaurant</th><th>City</th><th>Plan</th><th>POS</th><th class="n">Today</th><th class="n">7 days</th><th class="n">Bills</th><th class="n">Avg bill</th><th>Last activity</th><th></th></tr></thead>
      <tbody>${rows.map(({ r, s }) => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.city)}</td><td>${esc(r.plan)}</td><td><span class="badge${r.pos ? '' : ' off'}">${r.pos ? 'On' : 'Off'}</span></td>
        <td class="n">${s ? rs(Math.round(s.todaySales)) : '–'}</td><td class="n">${s ? rs(Math.round(s.totalSales)) : '–'}</td><td class="n">${s ? s.completed : '–'}</td><td class="n">${s ? rs(Math.round(s.avg)) : '–'}</td><td>${s && s.last ? hhmm(s.last) : '–'}</td>
        <td><button class="btn btn-ghost btn-sm" data-act="open" data-v="${r.id}"${s ? '' : ' disabled'}>Open</button></td></tr>`).join('')}</tbody></table></div></div></div>`;
  }
  function activity() {
    const all = A.list.flatMap(r => ((r.db && r.db.log) || []).map(l => ({ ...l, rest: r.name }))).filter(l => DateF.ok(l.at)).sort((a, b) => b.at - a.at).slice(0, 300);
    return `<div class="report stack">${DateF.html()}<div class="card">${all.map(l => `<div class="line"><div class="grow"><b>${esc(l.what)}</b><span class="mods">${dt(l.at)} · ${esc(l.rest)} · ${esc(l.by)} (${esc(l.role)})</span></div></div>`).join('') || '<p class="muted">No POS activity yet today.</p>'}</div></div>`;
  }
  function overview() {
    return `<div class="report wide"><p class="muted" style="margin:0 0 14px">${A.list.length} restaurants on the platform. Figures are each restaurant's own POS data; restaurants never see each other's.</p>
      <div class="adm-list">${A.list.map(r => {
        const s = r.db ? posStats(r.db) : null;
        return `<div class="card adm-card"><div class="between"><h3>${esc(r.name)}</h3><span class="badge${r.pos ? '' : ' off'}">${r.pos ? 'POS on' : 'POS off'}</span></div>
          <p class="small muted" style="margin:0">${esc(r.city)} · ${esc(r.plan)} plan · id ${r.id}</p>
          ${s ? `<div class="sum"><span>Today's sales</span><b>${rs(Math.round(s.todaySales))}</b></div><div class="sum"><span>7-day sales</span><b>${rs(Math.round(s.totalSales))}</b></div>
          <div class="sum"><span>Bills today · open orders</span><b>${s.completed} · ${s.pending}</b></div><div class="sum"><span>Average bill</span><b>${rs(Math.round(s.avg))}</b></div>
          <div class="sum"><span>Cash · card · wallet</span><b>${['cash', 'card', 'wallet'].map(m => rs(Math.round(s.byMethod[m] || 0))).join(' · ')}</b></div>
          <div class="sum"><span>Last POS activity</span><b>${s.last ? hhmm(s.last) : '–'}</b></div>` : '<p class="muted small">No data yet. It appears once a staff screen of this restaurant opens.</p>'}
          <div class="row"><button class="btn btn-primary" style="flex:1" data-act="open" data-v="${r.id}"${s ? '' : ' disabled'}>Open POS details</button>
          <button class="btn btn-ghost" data-act="pos" data-v="${r.id}">${r.pos ? 'Switch POS off' : 'Switch POS on'}</button></div></div>`;
      }).join('')}</div></div>`;
  }
  function detail() {
    const r = A.list.find(x => x.id === A.open), db = r.db;
    const tabs = [['dash', 'Sales & analytics'], ['orders', 'Order history'], ['pay', 'Payments'], ['act', 'Activity']];
    const body = A.tab === 'dash' ? dashboardHTML(db)
      : A.tab === 'orders' ? `<div class="card">${db.orders.filter(o => DateF.ok(o.at)).sort((a, b) => b.at - a.at).map(o => `<div class="line"><div class="grow"><b>#${o.id} · ${o.table ? 'Table ' + o.table : (o.type === 'delivery' ? 'Delivery' : 'Takeaway')} · ${o.status}</b><span class="mods">${dt(o.at)} · ${o.src}${o.by ? ' · ' + esc(o.by) : ''} · ${o.items.reduce((a, i) => a + i.qty, 0)} items</span>${changesHTML(o)}</div><span class="price">${rs(o.items.reduce((a, i) => a + i.price * i.qty, 0))}</span></div>`).join('')}</div>`
      : A.tab === 'pay' ? `<div class="card">${db.paid.filter(p => DateF.ok(p.at)).sort((a, b) => b.at - a.at).map(p => `<div class="line"><div class="grow"><b>${p.inv ? 'INV-' + p.inv : 'Bill ' + p.id} · ${esc(p.label || 'Table bill')}</b><span class="mods">${dt(p.at)} · ${tendersOf(p).map(t => `${PAY_LABEL[t.method]} ${rs(Math.round(t.amount))}`).join(' + ')}${p.disc ? ` · discount ${rs(Math.round(p.disc))}` : ''}${p.refund ? ` · refunded (${esc(p.refund.reason)})` : ''}</span></div><span class="price">${rs(Math.round(netOf(p)))}</span></div>`).join('')}</div>`
      : `<div class="card">${(db.log || []).filter(l => DateF.ok(l.at)).reverse().map(l => `<div class="line"><div class="grow"><b>${esc(l.what)}</b><span class="mods">${dt(l.at)} · ${esc(l.by)} (${esc(l.role)})</span></div></div>`).join('') || '<p class="muted">No POS activity yet today.</p>'}</div>`;
    return `<div class="report wide"><div class="between"><button class="link" data-act="back">← Back</button><span class="badge${r.pos ? '' : ' off'}">${r.pos ? 'POS on' : 'POS off'}</span></div>
      <nav class="tabs mgr-tabs" style="margin:10px 0 14px">${tabs.map(([k, l]) => `<button class="tab" aria-current="${A.tab === k}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</nav>${A.tab === 'dash' ? '' : DateF.html()}${body}</div>`;
  }
  const NAV = [['overview', 'Overview', '▤'], ['restaurants', 'Restaurants', '▦'], ['menus', 'Menus', '▧'], ['hr', 'Staff & HR', '☺'], ['activity', 'Activity', '☰']];
  // Menus and Staff & HR work on one restaurant at a time.
  const pick = () => `<div class="chips" style="margin:0 0 4px" aria-label="Restaurant">${A.list.map(r => `<button class="chip" aria-pressed="${A.mr === r.id}" data-act="mr" data-v="${r.id}">${esc(r.name)}</button>`).join('')}</div>`;
  function sheet(h) { $('#sheet').innerHTML = h; $('#sheet').classList.add('show'); $('#scrim').classList.add('show'); }
  function closeSheet() { $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); render(); }
  // Change one restaurant's data (menu, attendance); the server lets the super admin change only those.
  function saveTo(rid, fn, what) {
    for (let i = 0; i < 4; i++) {
      const cur = req('GET', 'api/db?r=' + rid).data, db = cur.db; if (!db) { toast('This restaurant has no data yet. It appears once any of its screens (customer, kitchen or POS) is opened.'); return false; }
      const out = fn(db); (db.log ||= []).push({ at: Date.now(), by: 'UsualPlate', role: 'super admin', what });
      const r = req('PUT', 'api/db?r=' + rid, { base: cur.v, db });
      if (r.status === 200) { load(); return out ?? true; }
      if (r.status !== 409) { toast('⛔ ' + (r.data?.error || 'Not saved')); return false; }
    }
  }
  const ctx = () => ({ rid: A.mr, who: { role: 'super', name: S.name, email: S.email }, online: true, db: () => A.list.find(r => r.id === A.mr).db || {},
    save: (fn, what) => saveTo(A.mr, fn, what), sheet, close: closeSheet, toast, redraw: render, api: req });
  function render() {
    Portal.out(!S);
    if (!S) { login(); return; }
    load(); if (!A.list) return;
    A.view ||= 'overview';
    $('#views').innerHTML = NAV.map(([k, l, ic]) => `<button data-act="nav" data-v="${k}" aria-pressed="${!A.open && A.view === k}"><span class="ic" aria-hidden="true">${ic}</span>${l}</button>`).join('');
    Portal.me(S.name, 'UsualPlate team', S.email);
    const r = A.open && A.list.find(x => x.id === A.open);
    Portal.title(r ? r.name : NAV.find(n => n[0] === A.view)[1], r ? `${r.city} · ${r.plan} plan` : `${A.list.length} restaurants on UsualPlate`);
    Modules.ctx = ctx();
    const y = scrollY, fo = document.activeElement?.id;
    $('#main').innerHTML = r ? detail() : A.view === 'menus' ? pick() + MenuMod.html(Modules.ctx) : A.view === 'hr' ? pick() + HRMod.html(Modules.ctx) : { overview: platform, restaurants: overview, activity }[A.view]();
    scrollTo(0, y); if (fo && document.getElementById(fo)?.closest('#main')) document.getElementById(fo).focus();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'mr') { A.mr = v; HRMod.st.list = null; render(); }
    if (a === 'nav') { A.view = v; A.open = null; render(); scrollTo(0, 0); }
    if (a === 'logout') { sessionStorage.removeItem('up-admin'); location.reload(); }
    if (a === 'open') { A.open = v; A.tab = 'dash'; render(); scrollTo(0, 0); }
    if (a === 'back') { A.open = null; render(); }
    if (a === 'tab') { A.tab = v; render(); }
    if (a === 'pos') {
      const r = A.list.find(x => x.id === v), on = !r.pos;
      if (!on && !confirm(`Switch off POS for ${r.name}? Their staff are signed out of the POS until you switch it on again. Customer ordering keeps working.`)) return;
      req('POST', 'api/admin/pos', { r: v, pos: on }); render(); toast(`${r.name}: POS ${on ? 'on' : 'off'}`);
    }
  });
  if (S) setInterval(() => { if (!$('#sheet').classList.contains('show')) render(); }, 5000);
  render();
}
