/* Restaurant manager panel demo. Edits are saved in this browser and show up in the customer app, kitchen and POS. */
{
  try { const th = localStorage.getItem('up-theme'); if (th) document.documentElement.dataset.skin = th; } catch { }
  const TABS = [['today', 'Today'], ['prefs', 'Customer preferences'], ['menu', 'Menu'], ['qr', 'Tables & QR'], ['staff', 'Staff'], ['settings', 'Settings']];
  const STAFF = [['Imran Khan', 'Manager'], ['Zubair Ahmed', 'Cashier'], ['Sajid Ali', 'Waiter'], ['Naveed Shah', 'Waiter'], ['Gul Muhammad', 'Kitchen']];
  const M = { tab: 'today', cat: CATS[0] };
  let mgr = loadMgr();
  const pct = n => Math.round(n * 100) + '%';
  const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); };
  const bars = (rows, cls = '') => `<div class="bars">${rows.map(([l, v, max, right]) => `<div class="barrow"><span class="wrap">${esc(l)}</span><span class="tr"><i class="${cls}" style="width:${max ? v / max * 100 : 0}%"></i></span><span class="price">${right ?? v}</span></div>`).join('')}</div>`;

  function today() {
    loadDB();
    const paid = DB.paid, food = paid.reduce((a, p) => a + p.food, 0), total = paid.reduce((a, p) => a + p.food + p.tax, 0);
    const open = DB.orders.filter(o => !['paid', 'cancelled'].includes(o.status));
    const tables = [...new Set(open.map(o => o.table))];
    const qr = DB.orders.filter(o => o.src === 'QR').length, all = DB.orders.length || 1;
    const late = open.filter(o => ['new', 'cooking'].includes(o.status) && Date.now() - o.at > 15 * MIN);
    const hours = [['12 pm', 3], ['2 pm', 5], ['4 pm', 2], ['6 pm', 4], ['8 pm', 9], ['10 pm', 6]];
    return `<h2 style="font-size:28px">Today at a glance</h2>
      ${late.length ? `<div class="alert" style="margin-top:12px">⚠ <span>${late.map(o => `Table ${o.table}`).join(', ')} waiting more than 15 minutes in the kitchen.</span></div>` : ''}
      <div class="kpis" style="margin-top:14px"><div class="kpi"><small>Sales so far</small><b>${rs(Math.round(total))}</b></div><div class="kpi"><small>Bills paid</small><b>${paid.length}</b></div>
      <div class="kpi"><small>Average bill</small><b>${rs(Math.round(paid.length ? total / paid.length : 0))}</b></div><div class="kpi"><small>Tables open now</small><b>${tables.length} / 10</b></div></div>
      <div class="card" style="margin-top:14px"><h3>Orders by time</h3><p class="small muted" style="margin:4px 0 12px">Busiest after 8 pm. Plan staff for it.</p>${bars(hours.map(([h, n]) => [h, n, 9, n + ' orders']))}</div>
      <div class="card" style="margin-top:14px"><h3>How customers ordered</h3><p class="small muted" style="margin:4px 0 12px">${pct(qr / all)} ordered from their own phone, the rest through a waiter.</p>
      ${bars([['QR on phone', qr, all, pct(qr / all)], ['Waiter POS', all - qr, all, pct((all - qr) / all)]])}</div>
      <p class="small muted">Demo figures for one day. Food sales before tax: ${rs(food)}.</p>`;
  }
  function prefs() {
    return `<h2 style="font-size:28px">What your customers prefer</h2>
      <p class="muted" style="margin:6px 0 14px">From preferences customers set this month. Only UsualPlate collects this, because customers tell it to the menu, not the waiter.</p>
      <div class="kpis"><div class="kpi"><small>Customers who set preferences</small><b>412</b></div><div class="kpi"><small>Came back again</small><b>31%</b></div><div class="kpi"><small>Orders with an allergy</small><b>6%</b></div></div>
      <div class="card" style="margin-top:14px"><h3>Spice level</h3><p class="small muted" style="margin:4px 0 12px">Half ask for mild. Consider a mild karahi on the menu.</p>${bars([['Mild', 49, 49, '49%'], ['Medium', 36, 49, '36%'], ['Hot', 15, 49, '15%']])}</div>
      <div class="card" style="margin-top:14px"><h3>Allergies</h3><p class="small muted" style="margin:4px 0 12px">Kitchen got a red alert for each of these.</p>${bars([['Nuts', 14, 14, '14'], ['Dairy', 9, 14, '9'], ['Gluten', 4, 14, '4'], ['Egg', 2, 14, '2']])}</div>
      <div class="card" style="margin-top:14px"><h3>Most left out</h3>${bars([['Green chilli', 58, 58, '58'], ['Coriander', 41, 58, '41'], ['Onion', 22, 58, '22'], ['Garlic', 9, 58, '9']])}</div>
      <div class="card" style="margin-top:14px"><h3>Diets</h3>${bars([['High protein', 88, 88, '88'], ['Low carb', 37, 88, '37'], ['Vegetarian', 26, 88, '26'], ['Sugar-free', 11, 88, '11']])}</div>
      <p class="small muted">Demo figures for one month.</p>`;
  }
  function menuTab() {
    return `<div class="row between" style="flex-wrap:wrap"><h2 style="font-size:28px">Menu</h2><span class="small muted">Changes show on customer phones straight away.</span></div>
      <div class="chips" style="margin:12px 0">${CATS.map(c => `<button class="chip" aria-pressed="${M.cat === c}" data-act="cat" data-v="${c}">${c}</button>`).join('')}</div>
      <div class="stack">${MENU.filter(d => d.cat === M.cat).map(d => `<div class="card mrow${d.off ? ' off' : ''}">
        <div class="mimg">${d.img ? `<img class="ph" src="assets/dishes/${d.img}.jpg" alt="">` : `<div class="ph blank">${esc(d.name[0])}</div>`}</div>
        <div class="mtxt"><b class="wrap">${esc(d.name)}</b><small class="muted">${esc([...(d.allergens || []).map(a => 'contains ' + a), ...(d.tags || [])].join(' · ') || '—')}</small>
          <div class="prices">${d.sizes.map((s, i) => `<label><span>${esc(s.l)}</span><input class="input" type="number" inputmode="numeric" min="1" value="${s.p}" data-act="price" data-id="${d.id}" data-i="${i}" aria-label="${esc(d.name)} ${esc(s.l)} price"></label>`).join('')}</div></div>
        <button class="chip${d.off ? ' danger' : ''}" aria-pressed="${!!d.off}" data-act="off" data-id="${d.id}">${d.off ? 'Sold out' : 'Available'}</button></div>`).join('')}</div>`;
  }
  function qrTab() {
    const base = location.href.replace(/[^/]*$/, '') + 'index.html';
    return `<h2 style="font-size:28px">Tables & QR codes</h2><p class="muted" style="margin:6px 0 14px">Print these and stick one on each table. Scanning opens the menu for that table.</p>
      <div class="qrs">${Array.from({ length: 10 }, (_, i) => i + 1).map(t => `<div class="card qr"><div class="qrbox" data-url="${esc(base + '?table=' + t)}"></div><b>Table ${t}</b><small class="muted">Scan to order</small></div>`).join('')}</div>`;
  }
  function staffTab() {
    return `<h2 style="font-size:28px">Staff</h2><p class="muted" style="margin:6px 0 14px">Each person logs in with their own PIN. Waiters can't give discounts; only the manager can.</p>
      <div class="card">${STAFF.map(([n, r]) => `<div class="line"><span class="who" style="margin:0"><span class="av">${esc(initials(n))}</span></span><div class="grow"><b>${esc(n)}</b><span class="mods">${r} · PIN ••••</span></div><span class="pill">${r === 'Manager' ? 'All access' : r === 'Cashier' ? 'POS, bills' : r === 'Kitchen' ? 'Kitchen screen' : 'POS, tables'}</span></div>`).join('')}</div>
      <form class="card row" id="addstaff" style="margin-top:12px;flex-wrap:wrap"><input class="input" id="sn" placeholder="Name" style="flex:1 1 160px" required maxlength="40">
        <select class="input" id="sr" style="flex:0 1 140px"><option>Waiter</option><option>Cashier</option><option>Kitchen</option><option>Manager</option></select>
        <button class="btn btn-primary" style="flex:0 0 auto">Add staff</button></form>`;
  }
  function settings() {
    const cur = document.documentElement.dataset.skin || 'desi';
    return `<h2 style="font-size:28px">Settings</h2>
      <div class="card" style="margin-top:14px"><h3>Sales tax</h3><p class="small muted" style="margin:4px 0 12px">Punjab rates are filled in. Check yours with your tax adviser.</p>
        <div class="prices"><label><span>Cash %</span><input class="input" type="number" min="0" max="30" step="0.5" value="${TAX.cash * 100}" data-act="tax" data-k="cash"></label>
        <label><span>Card / wallet %</span><input class="input" type="number" min="0" max="30" step="0.5" value="${TAX.card * 100}" data-act="tax" data-k="card"></label></div></div>
      <div class="card" style="margin-top:14px"><h3>Look of the customer menu</h3><div class="chips" style="margin-top:10px">${[['desi', 'Desi Classic'], ['cafe', 'Modern Cafe'], ['night', 'Night Grill']].map(([k, n]) => `<button class="chip" aria-pressed="${cur === k}" data-act="skin" data-v="${k}">${n}</button>`).join('')}</div></div>
      <div class="card" style="margin-top:14px"><h3>Subscription</h3><div class="sum" style="font-size:15px"><span>Plan</span><b>Standard · Rs 27,999 a month</b></div><div class="sum" style="font-size:15px"><span>Free trial</span><b>23 days left</b></div>
        <p class="small muted" style="margin:8px 0 0">Questions? WhatsApp the UsualPlate team: 0334 4381533.</p></div>
      <button class="btn btn-ghost" style="margin-top:14px" data-act="resetall">Reset demo data</button>`;
  }
  function render() {
    $('#tabs').innerHTML = TABS.map(([k, t]) => `<button class="tab" aria-current="${M.tab === k}" data-act="tab" data-v="${k}">${t}</button>`).join('');
    $('#main').innerHTML = { today, prefs, menu: menuTab, qr: qrTab, staff: staffTab, settings }[M.tab]();
    document.querySelectorAll('.qrbox').forEach(b => {
      if (!window.qrcode) { b.textContent = 'QR'; return; }
      const q = qrcode(0, 'M'); q.addData(b.dataset.url); q.make(); b.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    });
  }
  const dmgr = id => (mgr.dishes ||= {})[id] ||= {};
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'tab') { M.tab = v; render(); scrollTo(0, 0); }
    if (a === 'cat') { M.cat = v; render(); }
    if (a === 'off') { const d = dish(b.dataset.id); d.off = !d.off; dmgr(d.id).off = d.off; saveMgr(mgr); render(); toast(`${d.name}: ${d.off ? 'sold out' : 'available again'}`); }
    if (a === 'skin') { document.documentElement.dataset.skin = v; try { localStorage.setItem('up-theme', v); } catch { } render(); toast('Customer menu look updated'); }
    if (a === 'resetall') { try { localStorage.removeItem(MGR_KEY); } catch { } resetDB(); location.reload(); }
  });
  document.addEventListener('change', e => {
    const t = e.target, val = +t.value;
    if (t.dataset.act === 'price' && val > 0) { const d = dish(t.dataset.id); d.sizes[+t.dataset.i].p = val; const o = dmgr(d.id); (o.prices ||= [])[+t.dataset.i] = val; saveMgr(mgr); toast(`${d.name} price saved`); }
    if (t.dataset.act === 'tax' && val >= 0 && val <= 30) { TAX[t.dataset.k] = val / 100; mgr.tax = { ...TAX }; saveMgr(mgr); toast('Tax rate saved'); }
  });
  document.addEventListener('submit', e => {
    e.preventDefault(); const n = $('#sn').value.trim(); if (!n) return;
    STAFF.push([n, $('#sr').value]); render(); toast(`${n} added as ${$("#sr").value}`);
  });
  render();
}
