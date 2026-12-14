/* Super admin, POS part: all restaurants, their POS figures and activity, and POS on/off.
   Reads through /api/admin, which only answers a super admin's token (needs server.py). */
{
  const S = (() => { try { const s = JSON.parse(sessionStorage.getItem('up-admin')); return s; } catch { return null; } })();
  const A = { list: null, open: null, tab: 'dash' };
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000); }
  const req = (method, url, body) => { const x = new XMLHttpRequest(); x.open(method, url, false); x.setRequestHeader('Content-Type', 'application/json'); if (S) x.setRequestHeader('X-Token', S.token); x.send(body ? JSON.stringify(body) : null); return { status: x.status, data: JSON.parse(x.responseText || 'null') }; };
  const online = /^https?:$/.test(location.protocol) && (() => { try { return req('GET', 'api/restaurants').status === 200; } catch { return false; } })();

  function login() {
    return `<div class="login"><div class="card stack"><h2 style="font-size:26px">Super admin sign in</h2>
      ${online ? `<label class="field"><span>PIN</span><input class="input pin" id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••"></label>
      <button class="btn btn-primary btn-block" data-act="login">Sign in</button><p class="small muted" id="err" role="alert"></p>
      <div class="note small">Demo PIN: 9999. The super admin sees every restaurant, but can only read their data, not change orders or payments.</div>`
      : '<div class="note">This page needs the demo server (python server.py), because it reads every restaurant from it.</div>'}</div></div>`;
  }
  function load() {
    const r = req('GET', 'api/admin');
    if (r.status !== 200) { sessionStorage.removeItem('up-admin'); location.reload(); return; }
    A.list = r.data;
  }
  function overview() {
    return `<h2 style="font-size:28px">Restaurants</h2><p class="muted" style="margin:6px 0 14px">${A.list.length} restaurants on the platform. Figures are each restaurant's own POS data; restaurants never see each other's.</p>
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
      }).join('')}</div>`;
  }
  function detail() {
    const r = A.list.find(x => x.id === A.open), db = r.db;
    const tabs = [['dash', 'Sales & analytics'], ['orders', 'Order history'], ['pay', 'Payments'], ['act', 'Activity']];
    const body = A.tab === 'dash' ? dashboardHTML(db)
      : A.tab === 'orders' ? `<div class="card">${db.orders.slice().sort((a, b) => b.at - a.at).map(o => `<div class="line"><div class="grow"><b>#${o.id} · ${o.table ? 'Table ' + o.table : (o.type === 'delivery' ? 'Delivery' : 'Takeaway')} · ${o.status}</b><span class="mods">${hhmm(o.at)} · ${o.src}${o.by ? ' · ' + esc(o.by) : ''} · ${o.items.reduce((a, i) => a + i.qty, 0)} items</span></div><span class="price">${rs(o.items.reduce((a, i) => a + i.price * i.qty, 0))}</span></div>`).join('')}</div>`
      : A.tab === 'pay' ? `<div class="card">${db.paid.slice().sort((a, b) => b.at - a.at).map(p => `<div class="line"><div class="grow"><b>${p.inv ? 'INV-' + p.inv : 'Bill ' + p.id} · ${esc(p.label || 'Table bill')}</b><span class="mods">${hhmm(p.at)} · ${tendersOf(p).map(t => `${PAY_LABEL[t.method]} ${rs(Math.round(t.amount))}`).join(' + ')}${p.disc ? ` · discount ${rs(Math.round(p.disc))}` : ''}${p.refund ? ` · refunded (${esc(p.refund.reason)})` : ''}</span></div><span class="price">${rs(Math.round(netOf(p)))}</span></div>`).join('')}</div>`
      : `<div class="card">${(db.log || []).slice().reverse().map(l => `<div class="line"><div class="grow"><b>${esc(l.what)}</b><span class="mods">${hhmm(l.at)} · ${esc(l.by)} (${esc(l.role)})</span></div></div>`).join('') || '<p class="muted">No POS activity yet today.</p>'}</div>`;
    return `<button class="link" data-act="back">← All restaurants</button>
      <div class="between" style="margin-top:8px"><h2 style="font-size:28px">${esc(r.name)}</h2><span class="badge${r.pos ? '' : ' off'}">${r.pos ? 'POS on' : 'POS off'}</span></div>
      <nav class="tabs mgr-tabs" style="margin:10px 0 14px">${tabs.map(([k, l]) => `<button class="tab" aria-current="${A.tab === k}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</nav>${body}`;
  }
  function render() {
    if (!S) { $('#main').innerHTML = login(); return; }
    $('#who').innerHTML = `Super admin <button data-act="logout">Sign out</button>`;
    load(); if (!A.list) return;
    const y = scrollY; $('#main').innerHTML = A.open ? detail() : overview(); scrollTo(0, y);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'login') {
      const r = req('POST', 'api/login', { r: 'admin', pin: $('#pin').value });
      if (r.status !== 200) { $('#err').textContent = r.data?.error || 'Could not sign in'; return; }
      sessionStorage.setItem('up-admin', JSON.stringify(r.data)); location.reload();
    }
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
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pin') document.querySelector('[data-act=login]').click(); });
  if (S) setInterval(render, 5000);
  render();
}
