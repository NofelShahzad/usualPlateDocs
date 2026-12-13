/* POS demo: floor map, table order, add items, send to kitchen, bill split, payment, closing report. */
{
  try { const th = localStorage.getItem('up-theme'); if (th) document.documentElement.dataset.skin = th; } catch { }
  const TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const ST = { draft: 'New order', new: 'Order received', cooking: 'Cooking', ready: 'Food ready', served: 'Eating' };
  const P = { view: 'floor', table: 5, split: 'own', pay: 'cash', guest: 'Guest 1', cat: CATS[0] };

  const openOf = t => DB.orders.filter(o => o.table === t && !['paid', 'cancelled'].includes(o.status));
  const RANK = ['ready', 'new', 'cooking', 'draft', 'served'];
  // One view of a table: all its open orders together (add-on rounds become their own kitchen tickets).
  const current = t => {
    const os = openOf(t); if (!os.length) return null;
    return { table: t, src: os[0].src, at: os[0].at, status: RANK.find(r => os.some(o => o.status === r)),
      waiter: os.some(o => o.waiter), bill: os.some(o => o.bill), draft: os.find(o => o.status === 'draft'),
      items: os.flatMap(o => o.items.map((i, n) => ({ ...i, oid: o.id, n, draft: o.status === 'draft' }))) };
  };
  const sum = o => o.items.reduce((a, i) => a + i.price * i.qty, 0);
  const ensureDraft = () => { loadDB(); let d = openOf(P.table).find(o => o.status === 'draft'); if (!d) { d = { id: DB.nextId++, table: P.table, src: 'POS', at: Date.now(), status: 'draft', items: [] }; DB.orders.push(d); saveDB(); } return d; };
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }
  function openSheet(h) { $('#sheet').innerHTML = h; $('#sheet').classList.add('show'); $('#scrim').classList.add('show'); }
  function closeSheet() { $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); }

  function floor() {
    const tiles = TABLES.map(t => {
      const o = current(t), s = o ? o.status : 'free';
      return `<button class="tbl s-${s}" aria-pressed="${P.table === t}" data-act="table" data-t="${t}">
        ${o && (o.waiter || o.bill) ? `<span class="bell">${o.bill ? 'Bill' : 'Waiter'}</span>` : ''}
        <b>T${t}</b><small>${o ? `${rs(sum(o))} · ${ago(o.at)}` : '4 seats'}</small><span class="st">${o ? ST[s] : 'Free'}</span></button>`;
    }).join('');
    return `<section class="floor"><h2>Floor</h2>
      <div class="legend"><span><i style="background:var(--accent)"></i>New</span><span><i style="background:#D99A1E"></i>Cooking</span><span><i style="background:#2F6B4A"></i>Ready</span><span><i style="background:var(--line)"></i>Free</span></div>
      <div class="tables">${tiles}</div></section>`;
  }
  function panel() {
    const t = P.table, o = current(t);
    if (!o) return `<aside class="panel"><h2>Table ${t}</h2><p class="muted">Free table. Start an order for customers who don't use the QR code.</p>
      <button class="btn btn-primary btn-block" data-act="start">Start order for T${t}</button></aside>`;
    const guests = [...new Set(o.items.map(i => i.who).filter(w => w !== 'Shared'))];
    const groups = [...guests, ...(o.items.some(i => i.who === 'Shared') ? ['Shared'] : [])];
    const b = billFor({ items: o.items.filter(i => !i.draft) }, P.split, P.pay), pct = Math.round(b.rate * 100);
    const lines = groups.map(w => `<div class="who" style="margin-top:12px"><span class="av">${w === 'Shared' ? '★' : esc(initials(w))}</span><h3>${esc(w)}</h3></div>
      ${o.items.map(i => i.who !== w ? '' : (() => { const d = dish(i.dish), m = itemMods(i, d); return `<div class="line"><div class="grow"><b>${i.qty} × ${esc(d.name)}</b><div class="mods">${esc(m.join(' · '))}${i.allergy.length ? ` · <span class="al">⚠ ${esc(i.allergy.join(', '))} allergy</span>` : ''}</div>
        ${i.draft ? `<span class="pill">not sent</span> <button class="link" data-act="rm" data-o="${i.oid}" data-n="${i.n}">Remove</button>` : ''}</div><span class="price">${rs(i.price * i.qty)}</span></div>`; })()).join('')}`).join('');
    const next = o.draft && o.draft.items.length ? ['send', 'Send new items to kitchen', 'btn-accent'] : o.status === 'ready' ? ['serve', 'Mark served', 'btn-primary'] : null;
    return `<aside class="panel"><div class="row between"><h2>Table ${t}</h2><span class="pill">${o.src} · ${ST[o.status]}</span></div>
      ${o.waiter ? `<div class="flag">🔔 Customer called the waiter <button data-act="clear" data-f="waiter">Done</button></div>` : ''}
      ${o.bill ? `<div class="flag">🧾 Customer asked for the bill <button data-act="clear" data-f="bill">Done</button></div>` : ''}
      ${lines || '<p class="muted">No items yet.</p>'}
      <div class="actions">
        <button class="btn btn-ghost" data-act="add">+ Add items</button>
        <button class="btn btn-ghost" data-act="guest">+ Add guest</button>
        ${next ? `<button class="btn ${next[2]} wide" data-act="${next[0]}">${next[1]}</button>` : ''}
      </div>
      ${o.items.some(i => !i.draft) ? `<h3 style="margin-top:22px">Bill</h3>
      <div class="seg" style="margin-top:8px"><button aria-pressed="${P.split === 'own'}" data-act="split" data-v="own">Own order</button><button aria-pressed="${P.split === 'equal'}" data-act="split" data-v="equal">Equal split</button></div>
      <div class="seg" style="margin-top:6px"><button aria-pressed="${P.pay === 'cash'}" data-act="pay" data-v="cash">Cash<small>${Math.round(TAX.cash * 100)}% tax</small></button><button aria-pressed="${P.pay === 'card'}" data-act="pay" data-v="card">Card / wallet<small>${Math.round(TAX.card * 100)}% tax</small></button></div>
      <div style="margin-top:10px">${b.rows.map(r => `<div class="sum"><span class="wrap">${esc(r.who)}${r.food != null ? ` <small>(food ${rs(r.food, 1)})</small>` : ''}</span><span class="price">${rs(r.pay, 1)}</span></div>`).join('')}
      <div class="sum"><span>Food</span><span class="price">${rs(b.food)}</span></div><div class="sum"><span>Tax ${pct}%</span><span class="price">${rs(b.tax, 1)}</span></div>
      <div class="sum total"><span>Total</span><span class="price">${rs(b.total, 1)}</span></div></div>
      <button class="btn btn-accent btn-block" style="margin-top:12px" data-act="paid">Take ${P.pay === 'cash' ? 'cash' : 'card'} payment · ${rs(b.total, 1)}</button>` : ''}
    </aside>`;
  }
  function report() {
    const paid = DB.paid, food = paid.reduce((a, p) => a + p.food, 0), tax = paid.reduce((a, p) => a + p.tax, 0);
    const by = m => paid.filter(p => p.method === m), tot = m => by(m).reduce((a, p) => a + p.food + p.tax, 0);
    const all = food + tax, open = DB.orders.filter(o => o.status !== 'paid');
    const counts = {}; DB.orders.forEach(o => o.items.forEach(i => counts[i.dish] = (counts[i.dish] || 0) + i.qty));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5), max = top[0] ? top[0][1] : 1;
    return `<div class="report stack"><h2 style="font-size:28px">Closing report · today</h2>
      <p class="muted small" style="margin:0">Demo figures. ${open.length} tables are still open and not counted.</p>
      <div class="kpis"><div class="kpi"><small>Bills paid</small><b>${paid.length}</b></div><div class="kpi"><small>Food sales</small><b>${rs(food)}</b></div>
        <div class="kpi"><small>Tax collected</small><b>${rs(Math.round(tax))}</b></div><div class="kpi"><small>Total taken</small><b>${rs(Math.round(all))}</b></div></div>
      <div class="card"><h3>Cash and card</h3><div class="bars" style="margin-top:12px">
        ${['cash', 'card'].map(m => `<div class="barrow"><span>${m === 'cash' ? 'Cash' : 'Card / wallet'}<br><small class="muted">${by(m).length} bills</small></span><span class="tr"><i class="${m}" style="width:${all ? tot(m) / all * 100 : 0}%"></i></span><span class="price">${rs(Math.round(tot(m)))}</span></div>`).join('')}
      </div><p class="small muted" style="margin:12px 0 0">Count the cash drawer against the cash total before closing.</p></div>
      <div class="card"><h3>Most ordered today</h3><div class="bars" style="margin-top:12px">
        ${top.map(([id, n]) => `<div class="barrow"><span class="wrap">${esc(dish(id).name)}</span><span class="tr"><i style="width:${n / max * 100}%"></i></span><span class="price">${n}</span></div>`).join('')}
      </div></div></div>`;
  }
  function picker() {
    const o = current(P.table);
    const guests = [...new Set(o.items.map(i => i.who).filter(w => w !== 'Shared'))];
    if (!guests.includes(P.guest)) guests.push(P.guest);
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:20px"><h2 style="font-size:22px">Add items · T${P.table}</h2>
      <div class="chips">${[...guests, 'Shared'].map(g => `<button class="chip" aria-pressed="${P.guest === g}" data-act="for" data-v="${esc(g)}">${g === 'Shared' ? '★ Shared' : esc(g)}</button>`).join('')}</div>
      <div class="chips">${CATS.map(c => `<button class="chip" aria-pressed="${P.cat === c}" data-act="cat" data-v="${c}">${c}</button>`).join('')}</div>
      <div class="picker">${MENU.filter(d => d.cat === P.cat).flatMap(d => d.sizes.map(s => `<button class="pk" data-act="pick" data-id="${d.id}" data-s="${esc(s.l)}"><b>${esc(d.name)}</b><span>${d.sizes.length > 1 ? esc(s.l) + ' · ' : ''}${rs(s.p)}</span></button>`)).join('')}</div>
      <button class="btn btn-primary btn-block" data-act="close">Done</button></div>`);
  }
  function render() {
    loadDB();
    document.querySelectorAll('[data-act="view"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === P.view));
    $('#main').innerHTML = P.view === 'report' ? report() : `<div class="pos">${floor()}${panel()}</div>`;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, v = b.dataset.v, o = current(P.table);
    const A = {
      view: () => { P.view = v; render(); scrollTo(0, 0); },
      table: () => { P.table = +b.dataset.t; P.guest = 'Guest 1'; render(); if (innerWidth <= 900) document.querySelector('.panel').scrollIntoView({ behavior: 'smooth' }); },
      start: () => { ensureDraft(); P.guest = 'Guest 1'; picker(); },
      add: () => { ensureDraft(); picker(); },
      guest: () => { const n = new Set(o.items.map(i => i.who).filter(w => w !== 'Shared')).size + 1; P.guest = 'Guest ' + n; ensureDraft(); picker(); },
      for: () => { P.guest = v; picker(); },
      cat: () => { P.cat = v; picker(); },
      pick: () => {
        const d = dish(b.dataset.id), s = d.sizes.find(x => x.l === b.dataset.s), dr = ensureDraft();
        updateOrder(dr.id, x => x.items.push({ dish: d.id, who: P.guest, qty: 1, size: s.l, spice: d.spice ? 'Medium' : null, leave: [], allergy: [], done: false, price: s.p }));
        toast(`${d.name} added for ${P.guest}`);
      },
      rm: () => updateOrder(+b.dataset.o, x => x.items.splice(+b.dataset.n, 1)),
      send: () => { updateOrder(o.draft.id, x => { x.status = 'new'; x.at = Date.now(); }); toast(`Sent to kitchen · T${P.table}`); },
      serve: () => { loadDB(); openOf(P.table).forEach(x => { if (x.status === 'ready') x.status = 'served'; }); saveDB(); },
      clear: () => { loadDB(); openOf(P.table).forEach(x => delete x[b.dataset.f]); saveDB(); },
      split: () => { P.split = v; render(); }, pay: () => { P.pay = v; render(); },
      paid: () => {
        loadDB(); const all = openOf(P.table).filter(x => x.status !== 'draft');
        const bill = billFor({ items: all.flatMap(x => x.items) }, P.split, P.pay);
        openOf(P.table).forEach(x => { x.status = x.status === 'draft' ? 'cancelled' : 'paid'; });
        DB.paid.push({ id: DB.paid.length + 1, food: bill.food, tax: bill.tax, method: P.pay, at: Date.now() }); saveDB();
        toast(`T${P.table} paid ${rs(bill.total, 1)} by ${P.pay}. Table is free.`);
      },
      close: () => { closeSheet(); render(); },
    };
    if (A[a]) { e.preventDefault(); A[a](); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); render(); } });
  onDB(() => { if (!$('#sheet').classList.contains('show')) render(); else { const s = $('#sheet').scrollTop; picker(); $('#sheet').scrollTop = s; } });
  setInterval(render, 30000);
  render();
}
