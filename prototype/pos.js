/* UsualPlate POS portal: staff sign in with email, password and a Google Authenticator code,
   and each role sees only what it may do.
   Dine-in floor, takeaway and delivery, order building with sizes, add-ons and notes,
   kitchen hand-off, checkout with discounts, service charge, tax and split payments,
   receipts, order history with cancellations and refunds, dashboard and cash closing. */
{
  try { const th = localStorage.getItem('up-theme'); if (th) document.documentElement.dataset.skin = th; } catch { }
  const ME = SESSION && SESSION.r !== '*' ? SESSION : null;
  // waiter.html runs this same code as a phone screen for waiters: their tables, taking orders, calls and ready food.
  const WA = document.body.classList.contains('waiter-app'), HOME = WA ? 'waiter.html' : 'pos.html';
  const ROLE_NAME = { owner: 'Owner', manager: 'Manager', floor: 'Floor manager', waiter: 'Waiter', cashier: 'Cashier' };
  // Same rules as the server's CAN table: the page hides what a role can't do, the server refuses it.
  const CAN = {
    owner: ['floor', 'assign', 'order', 'send', 'modify', 'cancel', 'checkout', 'discount', 'refund', 'history', 'dashboard', 'closing', 'settings', 'menu', 'hr'],
    manager: ['floor', 'assign', 'order', 'send', 'modify', 'cancel', 'checkout', 'discount', 'refund', 'history', 'dashboard', 'closing', 'menu', 'hr'],
    floor: ['floor', 'assign', 'order', 'send', 'modify', 'cancel', 'history'],
    waiter: ['floor', 'order', 'send', 'modify'],
    cashier: ['floor', 'checkout', 'discount', 'history', 'closing'],
  };
  const DISC_LIMIT = { owner: 100, manager: 25, cashier: 10 };
  const can = p => !!ME && CAN[ME.role].includes(p);
  // Demo accounts (password demo1234). Without the demo server (claude.ai link) sign-in is checked here, without the code step.
  const DEMO_ACC = [['owner@khyber.test', 'Nofel', 'owner', 'kkk'], ['manager@khyber.test', 'Ahmad', 'manager', 'kkk'], ['floor@khyber.test', 'Haziq', 'floor', 'kkk'],
    ['waiter@khyber.test', 'Imran', 'waiter', 'kkk'], ['waiter2@khyber.test', 'Saad', 'waiter', 'kkk'], ['cashier@khyber.test', 'Kashif', 'cashier', 'kkk'],
    ['owner@grillhouse.test', 'Zara', 'owner', 'lgh'], ['manager@grillhouse.test', 'Faisal', 'manager', 'lgh'], ['floor@grillhouse.test', 'Rabia', 'floor', 'lgh'],
    ['waiter@grillhouse.test', 'Danish', 'waiter', 'lgh'], ['cashier@grillhouse.test', 'Asma', 'cashier', 'lgh']];
  const getJSON = url => { try { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); return x.status === 200 ? JSON.parse(x.responseText) : null; } catch { return null; } };
  // The restaurant's own name appears only on its printed receipts; the portal itself is UsualPlate.
  const restName = ((API && getJSON('api/restaurants')) || [{ id: 'kkk', name: 'Khyber Koyla Karahi' }, { id: 'lgh', name: 'Lahore Grill House' }]).find(r => r.id === RID)?.name || 'Restaurant';
  const STAFF_NAMES = (API && getJSON('api/staff?r=' + RID)) || DEMO_ACC.filter(x => x[3] === RID).map(([, name, role]) => ({ name, role }));

  const TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const ST = { draft: 'Not sent yet', new: 'Order received', cooking: 'Cooking', ready: 'Food ready', served: 'Eating', done: 'Finished eating', paid: 'Paid', cancelled: 'Cancelled' };
  const ADDONS = { Karahi: [['Extra gravy', 150], ['Butter tarka', 120], ['Extra green chilli', 0]], 'House specials': [['Extra gravy', 150], ['Butter tarka', 120]],
    BBQ: [['Extra chutney', 50], ['Extra salad', 80]], 'Daal & sabzi': [['Butter tarka', 120]], Tandoor: [['Extra butter', 40], ['Garlic', 40]], Sides: [], Drinks: [['Less sugar', 0], ['Extra ice', 0]], Meetha: [['Extra dry fruit', 100]] };
  const P = { view: '', table: 5, oid: null, cat: CATS[0], q: '', guest: 'Guest 1', cfg: null, disc: null, tenders: [], method: 'cash', split: 'own', hist: 'all' };

  /* ---------- helpers ---------- */
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000); }
  window.onDenied = msg => { if (/signed out/i.test(msg)) { sessionStorage.removeItem('up-session'); sessionStorage.setItem('up-msg', msg); location.href = HOME; return; } toast('⛔ ' + msg); render(); };
  function openSheet(h) { $('#sheet').innerHTML = h; $('#sheet').classList.add('show'); $('#scrim').classList.add('show'); }
  function closeSheet() { $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); P.cfg = null; }
  const sheetOpen = () => $('#sheet').classList.contains('show');
  const log = (db, what) => { db.log ||= []; db.log.push({ at: Date.now(), by: ME.name, role: ME.role, what }); if (db.log.length > 300) db.log.shift(); };
  const settings = () => ({ svc: 5, fee: 150, ...(DB.pos || {}) });
  const isOpen = o => !['paid', 'cancelled'].includes(o.status);
  const openOf = t => DB.orders.filter(o => o.table === t && isOpen(o));
  const lineSum = items => items.reduce((a, i) => a + i.price * i.qty, 0);
  const assignedTo = t => (DB.assign || {})[t];
  const myTable = t => !ME || ME.role !== 'waiter' || assignedTo(t) === ME.name;
  const RANK = ['ready', 'new', 'cooking', 'draft', 'served', 'done'];
  const me = () => ({ at: Date.now(), by: ME.name, role: ME.role });

  // What the right-hand panel works on: a table (all its open orders together) or one takeaway/delivery order.
  function target() {
    if (P.view === 'counter') {
      const o = DB.orders.find(x => x.id === P.oid && isOpen(x)); if (!o) return null;
      return { key: 'o' + o.id, label: tLabel(o, 1), type: o.type, cust: o.cust, orders: [o], primary: o, status: o.status, draft: o.status === 'draft' ? o : null, src: o.src, at: o.at };
    }
    const os = openOf(P.table); if (!os.length) return null;
    return { key: 't' + P.table, label: 'Table ' + P.table, type: 'dine', orders: os, primary: os.find(o => o.status !== 'draft') || os[0], status: RANK.find(r => os.some(o => o.status === r)),
      draft: os.find(o => o.status === 'draft'), src: os[0].src, at: os[0].at, waiter: os.some(o => o.waiter), bill: os.some(o => o.bill), change: os.some(o => o.change) };
  }
  const itemsOf = T => T.orders.flatMap(o => o.items.map((i, n) => ({ ...i, oid: o.id, n, draft: o.status === 'draft', ostatus: o.status })));
  // The bill: food, discount, service charge (dine-in), delivery fee; tax depends on how each part is paid.
  function bill(T) {
    const items = itemsOf(T).filter(i => !i.draft), food = lineSum(items), d = T.primary.discount, st = settings();
    const disc = d ? r2(Math.min(food, d.pct ? food * d.pct / 100 : d.rs)) : 0;
    const svc = T.type === 'dine' ? r2((food - disc) * st.svc / 100) : 0, fee = T.type === 'delivery' ? st.fee : 0;
    const base = r2(food - disc + svc + fee);
    const covered = P.tenders.reduce((a, t) => a + t.base, 0), left = r2(Math.max(0, base - covered));
    return { items, food, disc, svc, fee, base, left, due: m => r2(left * (1 + PAY_TAX(m))), svcPct: st.svc };
  }
  function ensureDraft() {
    const T = target();
    if (T && T.draft) return T.draft;
    return mutate(db => {
      const base = P.view === 'counter' ? db.orders.find(x => x.id === P.oid) : null;
      const d = { id: db.nextId++, table: P.view === 'counter' ? null : P.table, type: base ? base.type : 'dine', cust: base?.cust, src: 'POS', at: Date.now(), status: 'draft', by: ME.name, items: [] };
      db.orders.push(d); return d;
    });
  }

  /* ---------- sign in ---------- */
  function login() {
    Auth.err = sessionStorage.getItem('up-msg') || ''; sessionStorage.removeItem('up-msg');
    Auth.mount({
      el: $('#main'), online: !!API, title: WA ? 'Waiter sign in' : 'Sign in to your restaurant',
      sub: WA ? 'Take orders at the table for guests who don\'t use the QR code, and see calls and ready food.' : 'Owners, managers and staff use the email their restaurant gave them.',
      demo: WA ? Portal.demo(DEMO_ACC.filter(x => ['waiter', 'floor'].includes(x[2])).map(([e, n, r]) => [e, `${n} · ${ROLE_NAME[r]}`]), 'demo1234') : Portal.demo(DEMO_ACC.map(([e, n, r]) => [e, `${n} · ${ROLE_NAME[r]}`]).concat([['admin@usualplate.test', 'UsualPlate super admin']]), 'demo1234'),
      offline: (email, pw) => { const m = DEMO_ACC.find(x => x[0] === email.toLowerCase()); return m && pw === 'demo1234' ? { token: '', r: m[3], name: m[1], role: m[2], email: m[0] } : null; },
      done: s => {
        if (s.role === 'super') { sessionStorage.setItem('up-admin', JSON.stringify(s)); location.href = 'admin.html'; return; }
        if (WA && !CAN[s.role].includes('order')) { sessionStorage.setItem('up-msg', 'Cashiers use the POS, not the waiter screen.'); location.href = 'pos.html'; return; }
        sessionStorage.setItem('up-session', JSON.stringify(s)); location.href = HOME + '?r=' + s.r;
      },
    });
  }

  /* ---------- floor (dine-in) ---------- */
  function floor() {
    const tiles = TABLES.map(t => {
      const os = openOf(t).filter(o => o.status !== 'draft' || o.items.length), s = os.length ? RANK.find(r => os.some(o => o.status === r)) : 'free';
      const who = assignedTo(t), mine = myTable(t);
      return `<button class="tbl s-${s}${mine ? '' : ' locked'}${WA && P.mine !== false && !mine ? ' hide' : ''}" aria-pressed="${!!P.open && P.table === t}" data-act="table" data-t="${t}">
        ${os.some(o => o.waiter || o.bill || o.change) ? `<span class="bell">${os.some(o => o.bill) ? 'Bill' : os.some(o => o.change) ? 'Change' : 'Waiter'}</span>` : ''}
        <b>T${t}</b><small>${os.length ? `${rs(lineSum(os.flatMap(o => o.items)))} · ${ago(Math.min(...os.map(o => o.at)))}` : '4 seats'}</small>
        <small class="asg">${who ? '👤 ' + esc(who) : 'Not assigned'}</small><span class="st">${os.length ? ST[s] : 'Free'}</span></button>`;
    }), stOf = t => { const os = openOf(t).filter(o => o.status !== 'draft' || o.items.length); return os.length ? RANK.find(r => os.some(o => o.status === r)) : 'free'; };
    const COLS = [['free', 'Free'], ['new', 'Order received'], ['cooking', 'Cooking'], ['ready', 'Food ready'], ['served', 'Eating'], ['done', 'Finished eating']];
    const colOf = t => { const s = stOf(t); return s === 'draft' ? 'new' : s; };
    const body = P.fmode === 'cols' ? `<div class="fboard">${COLS.map(([k, l]) => { const ts = TABLES.filter(t => colOf(t) === k); return `<section class="fcol"><h3>${l} <b>${ts.length}</b></h3>${ts.map(t => tiles[TABLES.indexOf(t)]).join('') || '<p class="small muted">None</p>'}</section>`; }).join('')}</div>`
      : `<div class="tables">${tiles.join('')}</div>`;
    return `<section class="floor"><div class="row between"><h2>Tables</h2>${WA && ME.role === 'waiter' ? `<div class="chips" style="margin:0"><button class="chip" aria-pressed="${P.mine !== false}" data-act="mine" data-v="1">My tables</button><button class="chip" aria-pressed="${P.mine === false}" data-act="mine" data-v="">All</button></div>` : ''}<div class="chips" style="margin:0"><button class="chip" aria-pressed="${P.fmode !== 'cols'}" data-act="fmode" data-v="">Map</button><button class="chip" aria-pressed="${P.fmode === 'cols'}" data-act="fmode" data-v="cols">Columns</button></div>${can('assign') ? '<button class="btn btn-ghost btn-sm" data-act="assignall">Assign tables</button>' : ''}</div>
      ${ME.role === 'waiter' ? `<p class="small muted" style="margin:4px 0 0">You can work on tables assigned to you: ${TABLES.filter(myTable).map(t => 'T' + t).join(', ') || 'none yet. Ask the floor manager.'}</p>` : ''}
      <div class="legend"><span><i style="background:var(--accent)"></i>New</span><span><i style="background:#D99A1E"></i>Cooking</span><span><i style="background:#2F6B4A"></i>Ready</span><span><i style="background:var(--soft-text)"></i>Eating</span><span><i style="background:#6B5BD6"></i>Finished eating</span><span><i style="background:var(--line)"></i>Free</span></div>
      ${body}</section>`;
  }
  /* ---------- waiter screen: what needs the waiter now ---------- */
  function needsList() {
    return TABLES.filter(t => myTable(t) && (ME.role !== 'waiter' || assignedTo(t))).flatMap(t => { const os = openOf(t), r = [];
      if (os.some(o => o.status === 'ready')) r.push([t, '🍽 Food ready to serve', 'ready']);
      if (os.some(o => o.waiter)) r.push([t, '🔔 Customer called you', 'waiter']);
      if (os.some(o => o.bill)) r.push([t, '🧾 Customer asked for the bill', 'bill']);
      if (os.some(o => o.change)) r.push([t, '✎ Wants to change the order', 'change']);
      return r; });
  }
  function needs() {
    const l = needsList();
    return `<section class="floor"><h2>Needs you</h2><p class="small muted" style="margin:4px 0 0">Ready food and customer calls on your tables. A sound plays when something new comes in.</p>
      <div class="olist">${l.map(([t, txt, k]) => `<button class="ocard s-${k === 'ready' ? 'ready' : 'new'}" data-act="table" data-t="${t}"><b>Table ${t}</b><span class="st">${txt}</span></button>`).join('') || '<p class="muted">Nothing waiting right now.</p>'}</div></section>`;
  }
  let seenNeeds = null;
  function needsAlert() {
    if (!WA || !ME) return; const keys = needsList().map(([t, , k]) => t + k);
    if (seenNeeds) { const fresh = needsList().filter(([t, , k]) => !seenNeeds.has(t + k)); if (fresh.length) { Sound.play('waiter'); try { navigator.vibrate?.([150, 80, 150]); } catch { } toast(fresh.map(([t, txt]) => `T${t}: ${txt.slice(2).trim()}`).join(' · ')); } }
    seenNeeds = new Set(keys);
  }
  /* ---------- takeaway and delivery ---------- */
  function counter() {
    const list = DB.orders.filter(o => !o.table && isOpen(o) && (o.status !== 'draft' || o.items.length || o.id === P.oid)).sort((a, b) => b.at - a.at);
    return `<section class="floor"><div class="row between"><h2>Open orders</h2>${can('order') ? '<button class="btn btn-accent btn-sm" data-act="neworder">+ New order</button>' : ''}</div>
      <div class="olist">${list.map(o => `<button class="ocard s-${o.status}" aria-pressed="${!!P.open && P.oid === o.id}" data-act="pickorder" data-v="${o.id}"><b>${tLabel(o)}</b><small>${esc(o.cust?.name || 'Walk-in')}${o.type === 'delivery' ? ' · 🛵' : ' · 🛍️'}</small><small>${rs(lineSum(o.items))} · ${ago(o.at)}</small><span class="st">${ST[o.status]}</span></button>`).join('') || '<p class="muted">No takeaway or delivery orders open.</p>'}</div></section>`;
  }
  function newOrderSheet(type = 'take') {
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">New order</h2>
      <div class="seg"><button aria-pressed="${type === 'take'}" data-act="ntype" data-v="take">🛍️ Takeaway</button><button aria-pressed="${type === 'delivery'}" data-act="ntype" data-v="delivery">🛵 Delivery</button></div>
      <label class="field"><span>Customer name</span><input class="input" id="cn" maxlength="40" placeholder="${type === 'take' ? 'Optional' : 'Required'}"></label>
      ${type === 'delivery' ? `<label class="field"><span>Phone</span><input class="input" id="cph" type="tel" inputmode="numeric" maxlength="13" placeholder="03XX XXXXXXX"></label>
      <label class="field"><span>Address</span><textarea class="input" id="cad" rows="2" maxlength="200"></textarea></label><p class="small muted" style="margin:0">Delivery fee ${rs(settings().fee)} is added to the bill.</p>` : ''}
      <p class="small muted" id="nerr" role="alert" style="margin:0"></p>
      <button class="btn btn-primary btn-block" data-act="createorder" data-v="${type}">Create and add items</button></div>`);
  }

  /* ---------- the panel on the right ---------- */
  // The table or order panel floats over the page like a chat window, open after a tap, closed with ×.
  const float = () => P.open && (P.view !== 'counter' || target()) ? panel().replace('<aside class="panel">', `<aside class="panel float" role="dialog" aria-label="Table or order details"><button class="x pclose" data-act="pclose" aria-label="Close">×</button>`) : '';
  function panel() {
    const T = target();
    if (!T) {
      if (P.view === 'counter') return `<aside class="panel"><h2>Takeaway & delivery</h2><p class="muted">Pick an order on the left${can('order') ? ', or start a new one' : ''}.</p></aside>`;
      const ok = myTable(P.table);
      return `<aside class="panel"><h2>Table ${P.table}</h2>${assignedTo(P.table) ? `<p class="small muted">Waiter: ${esc(assignedTo(P.table))}</p>` : ''}
        <p class="muted">Free table.${ok ? ' Start an order for guests who don\'t use the QR code.' : ' This table is assigned to another waiter.'}</p>
        ${can('order') && ok ? `<button class="btn btn-primary btn-block" data-act="additems">Start order for T${P.table}</button>` : ''}
        ${can('assign') ? `<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="assign" data-v="${P.table}">Assign waiter</button>` : ''}</aside>`;
    }
    const items = itemsOf(T), ok = T.type !== 'dine' || myTable(P.table);
    const guests = [...new Set(items.map(i => i.who).filter(w => w !== 'Shared'))], groups = [...guests, ...(items.some(i => i.who === 'Shared') ? ['Shared'] : [])];
    const editDraft = can('modify') && ok, voidSent = can('cancel');
    const lines = groups.map(w => `${T.type === 'dine' ? `<div class="who" style="margin-top:12px"><span class="av">${w === 'Shared' ? '★' : esc(initials(w))}</span><h3>${esc(w)}</h3></div>` : ''}
      ${items.filter(i => i.who === w).map(i => { const d = dish(i.dish), m = itemMods(i, d);
        return `<div class="line"><div class="grow"><b>${i.qty} × ${esc(d.name)}</b><div class="mods">${esc(m.join(' · '))}${i.allergy?.length ? ` · <span class="al">⚠ ${esc(i.allergy.join(', '))} allergy</span>` : ''}</div>
          ${i.draft ? `<div class="row qtyrow"><span class="pill">not sent</span>${editDraft ? `<button class="qb" data-act="qty" data-o="${i.oid}" data-n="${i.n}" data-v="-1" aria-label="One less">−</button><button class="qb" data-act="qty" data-o="${i.oid}" data-n="${i.n}" data-v="1" aria-label="One more">+</button><button class="link" data-act="rm" data-o="${i.oid}" data-n="${i.n}">Remove</button>` : ''}</div>`
            : voidSent && !['draft', 'paid', 'cancelled'].includes(i.ostatus) ? `<div class="row qtyrow">${i.qty > 1 ? `<button class="qb" data-act="vqty" data-o="${i.oid}" data-n="${i.n}" aria-label="One less">−</button>` : ''}<button class="link" data-act="void" data-o="${i.oid}" data-n="${i.n}">Void item</button></div>` : ''}</div>
          <span class="price">${rs(i.price * i.qty)}</span></div>`; }).join('')}`).join('');
    const sent = items.filter(i => !i.draft), draftN = T.draft ? T.draft.items.length : 0;
    const b = sent.length ? bill(T) : null;
    const head = T.type === 'dine' ? `Table ${P.table}` : `${tLabel(T.primary, 1)}`;
    return `<aside class="panel"><div class="row between"><h2>${head}</h2><span class="pill">${T.src} · ${ST[T.status]}</span></div>
      ${T.type === 'dine' ? `<p class="small muted" style="margin:4px 0 0">Waiter: ${esc(assignedTo(P.table) || 'not assigned')}${can('assign') ? ` · <button class="link" data-act="assign" data-v="${P.table}">Change</button>` : ''}</p>`
        : `<p class="small muted" style="margin:4px 0 0">${T.type === 'delivery' ? '🛵 Delivery' : '🛍️ Takeaway'} · ${esc(T.cust?.name || 'Walk-in')}${T.cust?.phone ? ' · ' + esc(T.cust.phone) : ''}${T.cust?.addr ? '<br>' + esc(T.cust.addr) : ''}</p>`}
      ${T.waiter ? `<div class="flag">🔔 Customer called the waiter ${can('order') && ok ? '<button data-act="clear" data-f="waiter">Done</button>' : ''}</div>` : ''}
      ${T.bill ? `<div class="flag">🧾 Customer asked for the bill ${can('checkout') || (can('order') && ok) ? '<button data-act="clear" data-f="bill">Done</button>' : ''}</div>` : ''}
      ${T.change ? `<div class="flag">✎ Customer wants to change the order ${can('cancel') ? '<button data-act="clear" data-f="change">Done</button>' : '<small>(floor manager)</small>'}</div>` : ''}
      ${!ok ? `<div class="note small">This table is assigned to ${esc(assignedTo(P.table) || 'nobody')}. You can see it, not change it.</div>` : ''}
      ${lines || '<p class="muted">No items yet.</p>'}
      ${T.orders.map(changesHTML).join('')}
      ${sent.length ? `<div class="sum" style="margin-top:8px"><span>Food so far</span><span class="price">${rs(lineSum(sent))}</span></div>` : ''}
      <div class="actions">
        ${can('order') && ok ? `<button class="btn btn-ghost" data-act="additems">+ Add items</button>${T.type === 'dine' ? '<button class="btn btn-ghost" data-act="guest">+ Add guest</button>' : ''}` : ''}
        ${can('send') && ok && draftN ? `<button class="btn btn-accent wide" data-act="send">Send ${draftN} new item${draftN > 1 ? 's' : ''} to kitchen</button>` : ''}
        ${can('order') && ok && T.status === 'ready' ? `<button class="btn btn-primary wide" data-act="serve">${T.type === 'dine' ? 'Mark served' : 'Handed over'}</button>` : ''}
        ${can('order') && ok && T.type === 'dine' && T.status === 'served' ? '<button class="btn btn-ghost wide" data-act="eaten">Finished eating · table still occupied</button>' : ''}
        ${can('checkout') && b ? `<button class="btn btn-primary wide" data-act="checkout">Checkout · ${rs(b.due('cash'), 1)} cash / ${rs(b.due('card'), 1)} card</button>` : ''}
        ${can('cancel') ? `<button class="btn btn-ghost wide" data-act="cancelorder">Cancel ${T.type === 'dine' ? 'table order' : 'order'}</button>` : ''}
      </div></aside>`;
  }

  /* ---------- adding items ---------- */
  function picker() {
    const T = target(), d = P.cfg && dish(P.cfg.dish);
    const guests = T ? [...new Set(itemsOf(T).map(i => i.who).filter(w => w !== 'Shared'))] : [];
    if (!guests.includes(P.guest)) guests.push(P.guest);
    const head = T ? (T.type === 'dine' ? 'T' + P.table : tLabel(T.primary)) : 'T' + P.table;
    if (d) {
      const c = P.cfg, price = c.unit();
      const chip = (act, v, on, label) => `<button class="chip" aria-pressed="${on}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
      openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
        <div class="pad stack" style="padding-top:20px"><button class="link" data-act="cfgback" style="align-self:flex-start">← Back to menu</button><h2 style="font-size:22px">${esc(d.name)}</h2>
        ${d.sizes.length > 1 ? `<div class="group" style="margin-top:0"><h3>Size</h3><div class="chips">${d.sizes.map(s => chip('csize', s.l, c.size === s.l, `${esc(s.l)} · ${rs(s.p)}`)).join('')}</div></div>` : ''}
        ${d.spice ? `<div class="group" style="margin-top:0"><h3>Spice</h3><div class="chips">${OPT.spice.map(s => chip('cspice', s, c.spice === s, s)).join('')}</div></div>` : ''}
        ${(d.contains || []).length ? `<div class="group" style="margin-top:0"><h3>Leave out</h3><div class="chips">${d.contains.map(x => chip('cleave', x, c.leave.includes(x), (c.leave.includes(x) ? '✕ No ' : '') + esc(x))).join('')}</div></div>` : ''}
        ${(ADDONS[d.cat] || []).length ? `<div class="group" style="margin-top:0"><h3>Add-ons</h3><div class="chips">${ADDONS[d.cat].map(([l, p]) => chip('caddon', l, c.addons.some(a => a.l === l), `${esc(l)}${p ? ' +' + rs(p) : ''}`)).join('')}</div></div>` : ''}
        <label class="field"><span>Special instructions</span><input class="input" id="cnote" maxlength="80" value="${esc(c.note)}" placeholder="e.g. well done, pack separately"></label></div>
        <div class="sheet-foot"><div class="stepper"><button data-act="cqty" data-v="-1" aria-label="Less">−</button><output>${c.qty}</output><button data-act="cqty" data-v="1" aria-label="More">+</button></div>
        <button class="btn btn-accent" style="flex:1" data-act="cadd"><span>Add for ${esc(T?.type === 'dine' || !T ? P.guest : 'order')}</span><span class="price">${rs(price * c.qty)}</span></button></div>`);
      return;
    }
    const q = P.q.trim().toLowerCase();
    const list = MENU.filter(x => q ? x.name.toLowerCase().includes(q) : x.cat === P.cat);
    const draftItems = T?.draft?.items || [];
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:20px"><h2 style="font-size:22px">Add items · ${head}</h2>
      ${!T || T.type === 'dine' ? `<div class="chips">${[...guests, 'Shared'].map(g => `<button class="chip" aria-pressed="${P.guest === g}" data-act="for" data-v="${esc(g)}">${g === 'Shared' ? '★ Shared' : esc(g)}</button>`).join('')}</div>` : ''}
      <input class="input" id="q" type="search" placeholder="Search the menu" value="${esc(P.q)}" autocomplete="off" aria-label="Search the menu">
      ${q ? '' : `<div class="chips">${CATS.map(c => `<button class="chip" aria-pressed="${P.cat === c}" data-act="cat" data-v="${c}">${c}</button>`).join('')}</div>`}
      <div class="picker">${list.map(x => `<button class="pk${x.off ? ' off' : ''}" data-act="pick" data-id="${x.id}"${x.off ? ' disabled' : ''}><b>${esc(x.name)}</b><span>${x.off ? 'Sold out' : (x.sizes.length > 1 ? 'from ' : '') + rs(Math.min(...x.sizes.map(s => s.p)))}</span></button>`).join('') || '<p class="muted">No dish matches.</p>'}</div>
      ${draftItems.length ? `<p class="small muted" style="margin:0">${draftItems.reduce((a, i) => a + i.qty, 0)} items added, not sent yet · ${rs(lineSum(draftItems))}</p>` : ''}
      <button class="btn btn-primary btn-block" data-act="close">Done</button></div>`);
  }
  function startCfg(id) {
    const d = dish(id);
    P.cfg = { dish: id, size: d.sizes[0].l, spice: d.spice ? 'Medium' : null, leave: [], addons: [], note: '', qty: 1,
      unit() { return d.sizes.find(s => s.l === this.size).p + this.addons.reduce((a, x) => a + x.p, 0); } };
    picker();
  }

  /* ---------- checkout ---------- */
  function checkoutSheet() {
    const T = target(); if (!T) return closeSheet();
    const b = bill(T), lim = DISC_LIMIT[ME.role] || 0, d = T.primary.discount;
    const names = [...new Set(b.items.map(i => i.who).filter(w => w !== 'Shared'))]; if (!names.length) names.push('Guest 1');
    const share = w => { const own = lineSum(b.items.filter(i => i.who === w)), sh = lineSum(b.items.filter(i => i.who === 'Shared')) / names.length; return P.split === 'equal' ? 1 / names.length : (own + sh) / (b.food || 1); };
    const m = P.method, due = b.due(m);
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:20px"><h2 style="font-size:22px">Checkout · ${T.type === 'dine' ? 'Table ' + P.table : tLabel(T.primary, 1)}</h2>
      <div class="card">${b.items.map(i => `<div class="sum"><span>${i.qty} × ${esc(dish(i.dish).name)}</span><span class="price">${rs(i.price * i.qty)}</span></div>`).join('')}
        <div class="sum total"><span>Food</span><span class="price">${rs(b.food)}</span></div>
        ${b.disc ? `<div class="sum"><span>Discount ${d.pct ? d.pct + '%' : ''} · ${esc(d.reason)}</span><span class="price">− ${rs(b.disc, 1)}</span></div>` : ''}
        ${b.svc ? `<div class="sum"><span>Service charge ${b.svcPct}%</span><span class="price">${rs(b.svc, 1)}</span></div>` : ''}
        ${b.fee ? `<div class="sum"><span>Delivery fee</span><span class="price">${rs(b.fee)}</span></div>` : ''}
        <div class="sum total"><span>Before tax</span><span class="price">${rs(b.base, 1)}</span></div>
        <div class="sum"><span>With cash tax ${Math.round(TAX.cash * 100)}%</span><span class="price">${rs(r2(b.base * (1 + TAX.cash)), 1)}</span></div>
        <div class="sum"><span>With card / wallet tax ${Math.round(TAX.card * 100)}%</span><span class="price">${rs(r2(b.base * (1 + TAX.card)), 1)}</span></div></div>
      ${can('discount') && !P.tenders.length ? `<div class="group" style="margin-top:0"><h3>Discount</h3><p>Your role can give up to ${lim}%.</p><div class="chips">
        ${[5, 10, 15, 20, 25, 50].filter(p => p <= lim).map(p => `<button class="chip" aria-pressed="${d?.pct === p}" data-act="disc" data-v="${p}">${p}%</button>`).join('')}
        ${d ? '<button class="chip" data-act="disc" data-v="0">No discount</button>' : ''}</div>
        <label class="field"><span>Reason</span><select class="input" id="dreason">${['Regular customer', 'Staff meal', 'Complaint', 'Promotion', 'Manager approval'].map(r => `<option${d?.reason === r ? ' selected' : ''}>${r}</option>`).join('')}</select></label></div>` : ''}
      ${T.type === 'dine' && names.length > 1 ? `<div class="group" style="margin-top:0"><h3>Who pays what</h3><div class="seg"><button aria-pressed="${P.split === 'own'}" data-act="split" data-v="own">Own order</button><button aria-pressed="${P.split === 'equal'}" data-act="split" data-v="equal">Equal split</button></div>
        ${names.map(w => `<div class="sum"><span class="wrap">${esc(w)}</span><span class="price">${rs(r2(b.base * share(w) * (1 + TAX.cash)), 1)} cash · ${rs(r2(b.base * share(w) * (1 + TAX.card)), 1)} card</span></div>`).join('')}</div>` : ''}
      <div class="group" style="margin-top:0"><h3>Payments</h3><p>Take one payment, or several (split by person or by method). Each part is taxed at its own method's rate.</p>
        ${P.tenders.map((t, i) => `<div class="sum"><span>${PAY_LABEL[t.method]}${t.given ? ` <small class="muted">(given ${rs(t.given)}, change ${rs(r2(t.given - t.amount), 1)})</small>` : ''}</span><span class="price">${rs(t.amount, 1)} <button class="link" data-act="untender" data-v="${i}" aria-label="Remove payment">✕</button></span></div>`).join('')}
        ${b.left > 0.009 ? `<div class="seg">${['cash', 'card', 'wallet'].map(x => `<button aria-pressed="${m === x}" data-act="method" data-v="${x}">${PAY_LABEL[x]}<small>${rs(b.due(x), 1)} left</small></button>`).join('')}</div>
        <div class="prices"><label><span>Amount</span><input class="input" id="tamt" type="number" min="1" step="0.01" inputmode="decimal" value="${due}"></label>
        ${m === 'cash' ? `<label><span>Customer gave (optional)</span><input class="input" id="tgiven" type="number" min="0" step="1" inputmode="numeric" placeholder="${Math.ceil(due / 100) * 100}"></label>` : ''}</div>
        <p class="small muted" id="terr" role="alert" style="margin:0"></p>
        <button class="btn btn-ghost btn-block" data-act="tender">Add ${PAY_LABEL[m].toLowerCase()} payment</button>` : '<div class="note">Fully paid. Complete the sale to print the receipt and free the table.</div>'}</div></div>
      <div class="sheet-foot"><button class="btn btn-accent" style="flex:1" data-act="complete"${b.left > 0.009 ? ' disabled' : ''}><span>Complete sale</span><span class="price">${rs(P.tenders.reduce((a, t) => a + t.amount, 0), 1)}</span></button></div>`);
  }
  function complete() {
    const T = target(), b = bill(T); if (!T || b.left > 0.009 || !P.tenders.length) return;
    const tenders = P.tenders.map(t => ({ method: t.method, amount: t.amount, tax: r2(t.amount - t.base), given: t.given }));
    const total = r2(tenders.reduce((a, t) => a + t.amount, 0)), tax = r2(tenders.reduce((a, t) => a + t.tax, 0));
    const ids = T.orders.map(o => o.id), label = T.type === 'dine' ? 'Table ' + P.table : tLabel(T.primary, 1);
    const p = mutate(db => {
      db.invNo = (db.invNo || 1000) + 1;
      const rec = { id: (db.paid.at(-1)?.id || 0) + 1, inv: db.invNo, at: Date.now(), food: r2(total - tax), tax, method: tenders.length > 1 ? 'split' : tenders[0].method, tenders, label, type: T.type, cust: T.cust || null,
        orderIds: ids, sub: b.food, disc: b.disc, discReason: T.primary.discount?.reason || '', svc: b.svc, fee: b.fee, by: ME.name,
        items: b.items.map(i => ({ name: dish(i.dish).name, qty: i.qty, price: i.price, mods: itemMods(i, dish(i.dish)).join(' · '), who: i.who })) };
      db.paid.push(rec);
      db.orders.filter(o => ids.includes(o.id)).forEach(o => { o.status = o.status === 'draft' ? 'cancelled' : 'paid'; o.paidAt = rec.at; });
      log(db, `${rec.label}: paid ${rs(total, 1)} by ${tenders.map(t => PAY_LABEL[t.method]).join(' + ')} (INV-${rec.inv})`);
      return rec;
    });
    if (!p) return;
    P.tenders = []; closeSheet(); render(); receiptSheet(p);
    toast(`${label} paid · INV-${p.inv}`);
  }
  function receiptHTML(p) {
    const line = (l, r) => `<div class="rl"><span>${l}</span><span>${r}</span></div>`;
    return `<div class="receipt"><b class="rn">${esc(restName)}</b><div>${new Date(p.at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}</div>
      <div>INV-${p.inv} · ${esc(p.label)}${p.by ? ' · ' + esc(p.by) : ''}</div>${p.cust?.name ? `<div>${esc(p.cust.name)}${p.cust.phone ? ' · ' + esc(p.cust.phone) : ''}</div>` : ''}<hr>
      ${(p.items || []).map(i => `${line(`${i.qty} × ${esc(i.name)}`, rs(i.price * i.qty))}${i.mods ? `<div class="rm">${esc(i.mods)}</div>` : ''}`).join('')}<hr>
      ${line('Subtotal', rs(p.sub, 1))}${p.disc ? line('Discount' + (p.discReason ? ' (' + esc(p.discReason) + ')' : ''), '− ' + rs(p.disc, 1)) : ''}${p.svc ? line('Service charge', rs(p.svc, 1)) : ''}${p.fee ? line('Delivery fee', rs(p.fee)) : ''}
      ${tendersOf(p).map(t => line(`Tax on ${PAY_LABEL[t.method].toLowerCase()} ${Math.round(PAY_TAX(t.method) * 100)}%`, rs(t.tax ?? 0, 1))).join('')}<hr>
      ${line('<b>Total</b>', '<b>' + rs(paidTotal(p), 1) + '</b>')}${tendersOf(p).map(t => line('Paid ' + PAY_LABEL[t.method].toLowerCase(), rs(t.amount, 1)) + (t.given ? line('Change', rs(r2(t.given - t.amount), 1)) : '')).join('')}
      ${p.refund ? `<hr>${line('<b>Refunded</b>', '− ' + rs(p.refund.amount, 1))}<div class="rm">${esc(p.refund.reason)} · ${esc(p.refund.by)}</div>` : ''}
      <hr><div>Thank you! Powered by UsualPlate</div><div class="rm">Demo receipt. Not a tax invoice.</div></div>`;
  }
  function receiptSheet(p) {
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">Receipt</h2>${receiptHTML(p)}
      <button class="btn btn-primary btn-block" data-act="print" data-v="${p.id}">🖨 Print receipt</button></div>`);
  }

  /* ---------- order history ---------- */
  function history() {
    const f = P.hist;
    const rows = DB.orders.filter(o => DateF.ok(o.at || 0) && (o.status !== 'draft' || o.items.length))
      .filter(o => f === 'all' || (f === 'open' ? isOpen(o) : f === 'refunded' ? DB.paid.some(p => p.refund && p.orderIds?.includes(o.id)) : o.status === f)).sort((a, b) => b.at - a.at);
    const pOf = o => DB.paid.find(p => p.orderIds?.includes(o.id));
    return `<div class="report stack">${DateF.html()}
      <div class="chips">${[['all', 'All'], ['open', 'Open'], ['paid', 'Completed'], ['cancelled', 'Cancelled'], ['refunded', 'Refunded']].map(([k, l]) => `<button class="chip" aria-pressed="${f === k}" data-act="hist" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="card">${rows.map(o => { const p = pOf(o); return `<div class="line"><div class="grow"><b>#${o.id} · ${tLabel(o, 1)} · ${ST[o.status]}${p?.refund ? ' · refunded' : ''}</b>
        <span class="mods">${dt(o.at)} · ${o.src}${o.by ? ' · ' + esc(o.by) : ''} · ${o.items.reduce((a, i) => a + i.qty, 0)} items${o.cancel ? ' · cancelled: ' + esc(o.cancel.reason) + ' (' + esc(o.cancel.by) + ')' : ''}${p ? ` · INV-${p.inv} ${tendersOf(p).map(t => PAY_LABEL[t.method]).join(' + ')}` : ''}</span>
        ${changesHTML(o)}<div class="row" style="gap:12px;margin-top:4px">${p && p.inv ? `<button class="link" data-act="receipt" data-v="${p.id}">Receipt</button>` : ''}${p && !p.refund && can('refund') ? `<button class="link" data-act="refund" data-v="${p.id}">Refund</button>` : ''}
        ${isOpen(o) && can('cancel') ? `<button class="link" data-act="cancelone" data-v="${o.id}">Cancel</button>` : ''}</div></div>
        <span class="price">${rs(p ? netOf(p) : lineSum(o.items), p ? 1 : 0)}</span></div>`; }).join('') || '<p class="muted">No orders here.</p>'}</div>
      <p class="small muted">${rows.length} orders in these dates. Days before the demo started are in the dashboard totals.</p></div>`;
  }
  function reasonSheet(kind, id) {
    const p = kind === 'refund' ? DB.paid.find(x => x.id === id) : null;
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">${kind === 'refund' ? `Refund INV-${p.inv}` : kind === 'void' ? 'Void item' : 'Cancel order'}</h2>
      <p class="muted small" style="margin:0">${kind === 'refund' ? `Refund the full ${rs(paidTotal(p), 1)} to the customer. It comes off today's sales.` : 'The kitchen sees the change. This is saved with your name.'}</p>
      <label class="field"><span>Reason</span><select class="input" id="why">${(kind === 'refund' ? ['Food quality complaint', 'Wrong order', 'Charged twice', 'Customer left before food'] : ['Customer changed their mind', 'Item not available', 'Entered by mistake', 'Took too long', ...(kind === 'void' ? ['Already cooked (wastage)'] : [])]).map(r => `<option>${r}</option>`).join('')}</select></label>
      <button class="btn btn-accent btn-block" data-act="${kind === 'refund' ? 'dorefund' : 'docancel'}" data-v="${id}">${kind === 'refund' ? 'Refund' : 'Confirm'}</button></div>`);
  }

  /* ---------- dashboard, closing, settings ---------- */
  function dashboard() {
    return `<div class="report wide stack"><p class="muted small" style="margin:0">Live from this restaurant's orders and payments.</p>${dashboardHTML(DB, { receipts: true })}</div>`;
  }
  function closing() {
    const s = posStats(DB), cashIn = s.byMethod.cash || 0, last = (DB.closings || []).at(-1);
    return `<div class="report stack">
      <div class="kpis"><div class="kpi"><small>Bills paid</small><b>${s.completed}</b></div><div class="kpi"><small>Taken today</small><b>${rs(Math.round(s.todaySales))}</b></div>
        ${Object.entries(s.byMethod).map(([m, v]) => `<div class="kpi"><small>${PAY_LABEL[m]}</small><b>${rs(Math.round(v))}</b></div>`).join('')}</div>
      <div class="card"><h3>Count the cash drawer</h3><p class="small muted" style="margin:4px 0 10px">Cash expected from today's bills: <b>${rs(Math.round(cashIn))}</b>${s.refunds ? ' (refunds taken off)' : ''}.</p>
        <div class="prices"><label><span>Cash counted</span><input class="input" id="counted" type="number" min="0" inputmode="numeric" placeholder="${Math.round(cashIn)}"></label></div>
        <p class="small" id="cdiff" style="margin:8px 0"></p><button class="btn btn-primary" data-act="closeday">Save closing</button>
        ${last ? `<p class="small muted" style="margin:10px 0 0">Last closing: ${hhmm(last.at)} by ${esc(last.by)}, counted ${rs(last.counted)}, ${last.diff === 0 ? 'exact' : (last.diff > 0 ? 'over ' : 'short ') + rs(Math.abs(last.diff))}.</p>` : ''}</div>
      <div class="card"><h3>Most ordered today</h3><div style="margin-top:12px">${barsHTML(s.best.map(([id, c]) => [esc(dish(id).name), c.qty, c.qty]))}</div></div></div>`;
  }
  function settingsView() {
    const st = settings();
    return `<div class="report stack">
      <div class="card"><h3>Charges</h3><div class="prices" style="margin-top:10px"><label><span>Service charge, dine-in %</span><input class="input" type="number" min="0" max="20" step="0.5" value="${st.svc}" data-act="set" data-k="svc"></label>
        <label><span>Delivery fee, Rs</span><input class="input" type="number" min="0" max="2000" step="10" value="${st.fee}" data-act="set" data-k="fee"></label></div>
        <p class="small muted" style="margin:10px 0 0">Dishes and prices are in the Menu module. Tax rates are set in the <a href="manager.html?r=${RID}">Manager</a> screen.</p></div>
      <div class="card"><h3>Who can do what</h3><div class="perm">${['Take orders', 'Send to kitchen', 'Assign tables', 'Cancel or void', 'Take payment', 'Give discount', 'Refund', 'Dashboard', 'Cash closing', 'Menu', 'Staff & HR', 'Settings'].map((l, i) => {
        const k = ['order', 'send', 'assign', 'cancel', 'checkout', 'discount', 'refund', 'dashboard', 'closing', 'menu', 'hr', 'settings'][i];
        return `<div class="prow"><span>${l}</span>${Object.keys(CAN).map(r => `<span title="${ROLE_NAME[r]}">${CAN[r].includes(k) ? (k === 'discount' ? DISC_LIMIT[r] + '%' : '✓') : '–'}</span>`).join('')}</div>`;
      }).join('')}<div class="prow head"><span></span>${Object.keys(CAN).map(r => `<span>${ROLE_NAME[r]}</span>`).join('')}</div></div>
      <p class="small muted" style="margin:10px 0 0">Waiters work only on the tables a floor manager assigns them.</p></div>
      ${API ? '' : '<button class="btn btn-ghost" data-act="resetdemo">Reset demo data</button>'}</div>`;
  }
  function assignSheet(t) {
    const waiters = STAFF_NAMES.filter(s => ['waiter', 'floor'].includes(s.role));
    const ts = t ? [t] : TABLES;
    openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">Assign ${t ? 'table ' + t : 'tables'}</h2>
      ${ts.map(x => `<div class="between" style="gap:10px"><b>T${x}</b><div class="chips">${waiters.map(w => `<button class="chip" aria-pressed="${assignedTo(x) === w.name}" data-act="setassign" data-t="${x}" data-v="${esc(w.name)}">${esc(w.name)}</button>`).join('')}</div></div>`).join('')}
      <button class="btn btn-primary btn-block" data-act="close">Done</button></div>`);
  }

  /* ---------- page ---------- */
  const VIEWS = WA ? [['floor', 'Tables', 'order', '▦'], ['needs', 'Needs you', 'order', '🔔']] : [['floor', 'Dine-in floor', 'floor', '▦'], ['counter', 'Takeaway & delivery', 'floor', '⇡'], ['history', 'Orders', 'history', '☰'],
    ['dashboard', 'Dashboard', 'dashboard', '▤'], ['closing', 'Cash closing', 'closing', '₨'], ['menu', 'Menu', 'menu', '▧'], ['hr', 'Staff & HR', 'hr', '☺'], ['settings', 'Settings', 'settings', '⚙']];
  function render() {
    Portal.out(!ME);
    if (!ME) { login(); return; }
    loadDB();
    const views = VIEWS.filter(v => can(v[2]));
    if (!views.some(v => v[0] === P.view)) P.view = views[0][0];
    const badge = { needs: needsList().length, floor: WA ? 0 : TABLES.filter(t => openOf(t).some(o => o.status === 'ready')).length, counter: DB.orders.filter(o => !o.table && isOpen(o) && o.status !== 'draft').length };
    const btn = ([k, l, , ic]) => `<button data-act="view" data-v="${k}" aria-pressed="${P.view === k}"><span class="ic" aria-hidden="true">${ic}</span>${l}${badge[k] ? `<span class="num" title="${k === 'floor' ? 'Tables with food ready' : 'Open orders'}">${badge[k]}</span>` : ''}</button>`;
    const work = views.filter(v => ['floor', 'counter', 'history'].includes(v[0])), manage = views.filter(v => !['floor', 'counter', 'history'].includes(v[0]));
    $('#views').innerHTML = WA ? views.map(btn).join('') : `<span class="sec">Service</span>${work.map(btn).join('')}${manage.length ? `<span class="sec">Manage</span>${manage.map(btn).join('')}` : ''}`;
    Portal.me(ME.name, ROLE_NAME[ME.role], ME.email);
    Portal.title(VIEWS.find(v => v[0] === P.view)[1], `Signed in as ${ROLE_NAME[ME.role]}`);
    Modules.ctx = ctx();
    const y = scrollY, fo = document.activeElement?.id, sel = fo && document.activeElement.selectionStart;
    $('#main').innerHTML = P.view === 'menu' ? MenuMod.html(Modules.ctx) : P.view === 'hr' ? HRMod.html(Modules.ctx) : P.view === 'floor' ? `<div class="pos">${floor()}${float()}</div>` : P.view === 'needs' ? `<div class="pos">${needs()}${float()}</div>` : P.view === 'counter' ? `<div class="pos">${counter()}${float()}</div>`
      : { history, dashboard, closing, settings: settingsView }[P.view]();
    scrollTo(0, y);
    const f = fo && document.getElementById(fo); if (f && f.closest('#main')) { f.focus(); try { f.setSelectionRange(sel, sel); } catch { } }
  }
  // What the shared Menu and HR modules (modules.js) need from this page.
  const ctx = () => ({
    rid: RID, who: ME, online: !!API, db: () => DB, toast, sheet: openSheet, close: () => { closeSheet(); render(); }, redraw: render,
    save: (fn, what) => mutate(db => { const out = fn(db); log(db, what); return out; }),
    api: (method, url, body) => { const x = new XMLHttpRequest(); x.open(method, url, false); x.setRequestHeader('Content-Type', 'application/json'); x.setRequestHeader('X-Token', ME.token || ''); x.send(body ? JSON.stringify(body) : null); return { status: x.status, data: JSON.parse(x.responseText || 'null') }; },
    localStaff: DEMO_ACC.filter(x => x[3] === RID).map(([email, name, role]) => ({ email, name, role, active: true })),
  });

  /* ---------- actions ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, v = b.dataset.v, T = ME && target();
    const A = {
      logout: () => { sessionStorage.removeItem('up-session'); location.href = HOME; },
      view: () => { P.view = v; P.tenders = []; P.open = false; render(); scrollTo(0, 0); },
      table: () => { P.table = +b.dataset.t; P.guest = 'Guest 1'; P.tenders = []; P.open = true; render(); },
      pickorder: () => { P.oid = +v; P.tenders = []; P.open = true; render(); },
      pclose: () => { P.open = false; render(); },
      neworder: () => newOrderSheet('take'), ntype: () => newOrderSheet(v),
      createorder: () => {
        const name = $('#cn').value.trim(), phone = ($('#cph')?.value || '').replace(/[\s-]/g, ''), addr = ($('#cad')?.value || '').trim();
        if (v === 'delivery' && (!name || !/^03\d{9}$/.test(phone) || addr.length < 5)) { $('#nerr').textContent = 'Delivery needs a name, a mobile number like 0300 1234567 and an address.'; return; }
        const o = mutate(db => { const d = { id: db.nextId++, table: null, type: v, cust: { name: name || 'Walk-in', phone, addr }, src: 'POS', at: Date.now(), status: 'draft', by: ME.name, items: [] }; db.orders.push(d); return d; });
        if (!o) return; P.oid = o.id; P.open = true; closeSheet(); render(); picker();
      },
      additems: () => { P.q = ''; picker(); }, guest: () => { const n = new Set(itemsOf(T).map(i => i.who).filter(w => w !== 'Shared')).size + 1; P.guest = 'Guest ' + n; picker(); },
      for: () => { P.guest = v; picker(); }, cat: () => { P.cat = v; picker(); },
      pick: () => startCfg(b.dataset.id), cfgback: () => { P.cfg = null; picker(); },
      csize: () => { P.cfg.size = v; picker(); }, cspice: () => { P.cfg.spice = v; picker(); },
      cleave: () => { const l = P.cfg.leave; l.includes(v) ? l.splice(l.indexOf(v), 1) : l.push(v); picker(); },
      caddon: () => { const c = P.cfg, i = c.addons.findIndex(x => x.l === v); if (i >= 0) c.addons.splice(i, 1); else { const ad = ADDONS[dish(c.dish).cat].find(x => x[0] === v); c.addons.push({ l: ad[0], p: ad[1] }); } P.cfg.note = $('#cnote').value; picker(); },
      cqty: () => { P.cfg.qty = Math.max(1, Math.min(50, P.cfg.qty + +v)); P.cfg.note = $('#cnote').value; picker(); },
      cadd: () => {
        const c = P.cfg, d = dish(c.dish); c.note = $('#cnote').value.trim();
        const who = !T || T.type === 'dine' ? P.guest : 'Guest 1', dr = ensureDraft(); if (!dr) return;
        const ok = updateOrder(dr.id, x => x.items.push({ dish: d.id, who, qty: c.qty, size: c.size, spice: c.spice, leave: [...c.leave], addons: c.addons.map(x => ({ ...x })), note: c.note, allergy: [], done: false, price: c.unit() }));
        if (!ok) return; toast(`${c.qty} × ${d.name} added`); P.cfg = null; picker();
      },
      qty: () => updateOrder(+b.dataset.o, x => { const i = x.items[+b.dataset.n]; i.qty = Math.max(1, i.qty + +v); }),
      rm: () => updateOrder(+b.dataset.o, x => x.items.splice(+b.dataset.n, 1)),
      void: () => reasonSheet('void', b.dataset.o + ':' + b.dataset.n),
      vqty: () => mutate(db => { const o = db.orders.find(x => x.id === +b.dataset.o), i = o.items[+b.dataset.n]; if (!i || i.qty < 2) return; o.changes ||= []; o.changes.push({ ...me(), kind: 'qty', dish: i.dish, size: i.size, who: i.who, from: i.qty, to: i.qty - 1, price: i.price }); i.qty--; o.updatedAt = Date.now(); log(db, `${tLabel(o, 1)}: ${dish(i.dish).name} ${i.qty + 1} → ${i.qty}`); }),
      fmode: () => { P.fmode = v; render(); },
      mine: () => { P.mine = !!v; render(); },
      eaten: () => { mutate(db => { db.orders.filter(o => T.orders.some(x => x.id === o.id) && o.status === 'served').forEach(o => o.status = 'done'); log(db, `${T.label}: finished eating`); }); toast(`${T.label}: finished eating. The table stays occupied until the bill is paid.`); },
      send: () => { const id = T.draft.id; mutate(db => { const o = db.orders.find(x => x.id === id); o.status = 'new'; o.at = Date.now(); log(db, `${tLabel(o, 1)}: sent ${o.items.length} item${o.items.length > 1 ? 's' : ''} to the kitchen`); }); toast(`Sent to the kitchen · ${T.label}`); },
      serve: () => mutate(db => db.orders.filter(o => T.orders.some(x => x.id === o.id) && o.status === 'ready').forEach(o => o.status = 'served')),
      clear: () => mutate(db => db.orders.filter(o => T.orders.some(x => x.id === o.id)).forEach(o => delete o[b.dataset.f])),
      cancelorder: () => reasonSheet('cancel', T.key),
      cancelone: () => reasonSheet('cancel', 'o' + v),
      docancel: () => {
        const why = $('#why').value;
        if (v.includes(':')) { const [oid, n] = v.split(':').map(Number); mutate(db => { const o = db.orders.find(x => x.id === oid), it = o.items.splice(n, 1)[0]; o.updatedAt = Date.now(); o.changes ||= []; o.changes.push({ ...me(), kind: 'void', dish: it.dish, size: it.size, who: it.who, qty: it.qty, price: it.price, reason: why, ...(/wastage/.test(why) ? { waste: true } : {}) }); log(db, `${tLabel(o, 1)}: voided ${it.qty} × ${dish(it.dish).name} (${why})`); if (!o.items.length) { o.status = 'cancelled'; o.cancel = { reason: why, by: ME.name }; } }); }
        else { const ids = v[0] === 't' ? openOf(+v.slice(1)).map(o => o.id) : [+v.slice(1)]; mutate(db => db.orders.filter(o => ids.includes(o.id)).forEach(o => { o.status = 'cancelled'; o.cancel = { reason: why, by: ME.name }; log(db, `${tLabel(o, 1)}: cancelled order #${o.id} (${why})`); })); }
        closeSheet(); render(); toast('Done. Saved with your name.');
      },
      checkout: () => { P.method = 'cash'; checkoutSheet(); },
      disc: () => {
        const pct = +v, reason = $('#dreason')?.value || '', id = T.primary.id;
        const ok = mutate(db => { const o = db.orders.find(x => x.id === id); if (pct) o.discount = { pct, reason, by: ME.name }; else delete o.discount; log(db, `${tLabel(o, 1)}: ${pct ? `discount ${pct}% (${reason})` : 'discount removed'}`); return true; });
        if (ok) checkoutSheet();
      },
      split: () => { P.split = v; checkoutSheet(); },
      method: () => { P.method = v; checkoutSheet(); },
      tender: () => {
        const bl = bill(T), m = P.method, due = bl.due(m), amt = r2(+$('#tamt').value), given = +($('#tgiven')?.value || 0);
        if (!(amt > 0) || amt > due + 0.01) { $('#terr').textContent = `Enter an amount up to ${rs(due, 1)}.`; return; }
        if (given && given < amt) { $('#terr').textContent = 'The customer gave less than this payment.'; return; }
        P.tenders.push({ method: m, amount: amt, base: r2(amt / (1 + PAY_TAX(m))), given: given || 0 });
        if (bill(T).left < 0.02) P.tenders.at(-1).base += bill(T).left; // rounding: last payment closes the bill
        checkoutSheet();
      },
      untender: () => { P.tenders.splice(+v, 1); checkoutSheet(); },
      complete,
      receipt: () => receiptSheet(DB.paid.find(p => p.id === +v)),
      print: () => { $('#printarea').innerHTML = receiptHTML(DB.paid.find(p => p.id === +v)); print(); },
      refund: () => reasonSheet('refund', +v),
      dorefund: () => {
        const why = $('#why').value;
        mutate(db => { const p = db.paid.find(x => x.id === +v); p.refund = { amount: paidTotal(p), reason: why, by: ME.name, at: Date.now() }; log(db, `INV-${p.inv || p.id}: refunded ${rs(paidTotal(p), 1)} (${why})`); });
        closeSheet(); render(); toast('Refund saved');
      },
      hist: () => { P.hist = v; render(); },
      assign: () => assignSheet(+v), assignall: () => assignSheet(0),
      setassign: () => { const t = +b.dataset.t; mutate(db => { db.assign ||= {}; if (db.assign[t] === v) delete db.assign[t]; else db.assign[t] = v; log(db, `T${t}: ${db.assign[t] ? 'assigned to ' + v : 'unassigned'}`); }); assignSheet(b.closest('.sheet').querySelectorAll('[data-t]').length > 4 ? 0 : t); },
      closeday: () => {
        const n = +$('#counted').value; if (!$('#counted').value) return toast('Enter the cash you counted');
        const exp = Math.round(posStats(DB).byMethod.cash || 0);
        mutate(db => { (db.closings ||= []).push({ at: Date.now(), by: ME.name, counted: n, expected: exp, diff: n - exp }); log(db, `Cash closing: counted ${rs(n)}, expected ${rs(exp)}`); });
        toast('Closing saved');
      },
      resetdemo: () => { resetDB(); render(); },
      close: () => { closeSheet(); render(); },
    };
    if (A[a]) { e.preventDefault(); A[a](); }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'q') { P.q = e.target.value; const pos = e.target.selectionStart; picker(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); }
    if (e.target.id === 'counted') { const exp = Math.round(posStats(DB).byMethod.cash || 0), d = +e.target.value - exp; $('#cdiff').textContent = e.target.value ? (d === 0 ? 'Drawer matches.' : `${d > 0 ? 'Over' : 'Short'} by ${rs(Math.abs(d))}.`) : ''; }
  });
  document.addEventListener('change', e => {
    if (e.target.dataset.act === 'set') { const k = e.target.dataset.k, val = +e.target.value; if (val >= 0) { mutate(db => { db.pos = { ...settings(), [k]: val }; log(db, `Settings: ${k === 'svc' ? 'service charge' : 'delivery fee'} set to ${val}`); }); toast('Saved'); } }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSheet(); render(); }
  });
  // Live: changes from other devices (customer phones, kitchen, other staff) redraw the screen.
  onDB(() => {
    if (!ME) return;
    needsAlert();
    if (!sheetOpen()) return render();
    const s = $('#sheet').scrollTop, focus = document.activeElement?.id;
    if ($('#sheet [data-act="complete"]')) checkoutSheet(); else if ($('#sheet .picker') || P.cfg) { if (focus !== 'q' && focus !== 'cnote') picker(); }
    $('#sheet').scrollTop = s;
  });
  setInterval(() => { if (ME && !sheetOpen()) render(); }, 30000);
  render(); needsAlert();
}
