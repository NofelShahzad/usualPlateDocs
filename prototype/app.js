
const S = {
  screen: 'home', people: [], active: null, cart: [], sent: [], cat: CATS[0],
  split: 'own', pay: 'cash', step: 0, editing: null, waiter: 0,
};
let uid = 1, timer = null;

/* ---------- helpers ---------- */
const person = id => S.people.find(p => p.id === id);
const newPerson = name => ({ id: uid++, name, prefs: { diet: [], allergy: [], spice: 'Medium', avoid: [] } });

function issues(d, p) {
  if (!p) return { warn: [], leave: [] };
  const warn = [];
  const al = lc(p.prefs.allergy).filter(a => lc(d.allergens).includes(a));
  al.forEach(a => warn.push(`Contains ${a}`));
  const diet = p.prefs.diet;
  if ((diet.includes('Vegetarian') || diet.includes('Vegan')) && !d.veg) warn.push('Not vegetarian');
  else if (diet.includes('Vegan') && !(d.tags || []).includes('Vegan')) warn.push('Not vegan');
  const leave = lc(p.prefs.avoid).filter(a => (d.contains || []).includes(a));
  return { warn, allergy: al.length > 0, leave };
}
function forYou(p) {
  if (!p) return [];
  const want = p.prefs.diet;
  return MENU.filter(d => d.img && !issues(d, p).warn.length && (!want.length || want.some(t => (d.tags || []).includes(t))))
    .concat(MENU.filter(d => !d.img && !issues(d, p).warn.length && want.some(t => (d.tags || []).includes(t))))
    .slice(0, 6);
}
const pic = (d, cls = 'ph') => d.img
  ? `<img class="${cls}" src="${IMG(d.img)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=&quot;${cls} blank&quot;>${esc(d.name[0])}</div>'">`
  : `<div class="${cls} blank" aria-hidden="true">${esc(d.name[0])}</div>`;
const fromPrice = d => Math.min(...d.sizes.map(s => s.p));

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
function go(screen) { S.screen = screen; render(); window.scrollTo({ top: 0 }); }

/* ---------- screens ---------- */
function welcome() {
  return `<div class="pad stack fade">
    <div class="hero"><img src="${IMG('special-karahi')}" alt="">
      <div><div class="eyebrow" style="color:var(--gold)">Welcome to table ${TABLE}</div><h1>Order from your phone, the way you like it.</h1></div></div>
    <label class="field"><span>What should we call you?</span>
      <input class="input" id="nm" maxlength="40" autocomplete="given-name" placeholder="Your name" value="${esc(S.people[0]?.name || '')}"></label>
    <ol class="steps small">
      <li><i>1</i><span><b>Tell us your taste once.</b> Diet, allergies, spice, things you skip.</span></li>
      <li><i>2</i><span><b>Order for the whole table</b> from this one phone, each person separately.</span></li>
      <li><i>3</i><span><b>Split the bill</b> equally, or everyone pays for their own order.</span></li>
    </ol>
  </div>`;
}

function prefs() {
  const p = person(S.editing);
  const g = (key, title, sub, multi, danger) => `<div class="group"><h3>${title}</h3><p>${sub}</p><div class="chips">
    ${OPT[key].map(o => {
      const on = multi ? p.prefs[key].includes(o) : p.prefs[key] === o;
      return `<button class="chip${danger ? ' danger' : ''}" aria-pressed="${on}" data-act="pref" data-k="${key}" data-v="${o}">${on && multi ? '✓ ' : ''}${o}</button>`;
    }).join('')}</div></div>`;
  return `<div class="pad fade">
    <div class="eyebrow">Step 1 of 2 · Preferences</div>
    <h2 style="font-size:26px;margin-top:6px" class="wrap">What does ${esc(p.name)} like?</h2>
    <p class="muted small" style="margin:6px 0 0">Optional. It shapes the menu and goes on the kitchen ticket.</p>
    ${g('diet', 'Diet', 'We show matching dishes first.', true)}
    ${g('allergy', 'Allergies', 'Dishes that contain these get a warning, and the kitchen sees a red alert.', true, true)}
    ${g('spice', 'Spice level', 'Pre-selected on every dish.', false)}
    ${g('avoid', 'Leave out', 'Added to the order automatically. You can change it per dish.', true)}
    <div class="note" style="margin-top:22px">Saved on this phone for your next visit, only if you allow it.</div>
  </div>`;
}

function menu() {
  const p = person(S.active);
  const iss = d => issues(d, p);
  const inCart = id => S.cart.filter(c => c.dish === id).reduce((a, c) => a + c.qty, 0);
  const tags = p ? [...p.prefs.diet.map(t => `<span class="tag ok">${t}</span>`), ...p.prefs.allergy.map(t => `<span class="tag warn">No ${t.toLowerCase()}</span>`),
    `<span class="tag">${p.prefs.spice} spice</span>`, ...p.prefs.avoid.map(t => `<span class="tag">No ${t.toLowerCase()}</span>`)].join('') : '';
  const fy = forYou(p);
  return `<div class="fade">
    <div class="people" role="group" aria-label="Ordering for">
      ${S.people.map(x => `<button class="person" aria-pressed="${x.id === S.active}" data-act="who" data-id="${x.id}"><span class="av">${esc(initials(x.name))}</span><span class="nm">${esc(x.name)}</span></button>`).join('')}
      <button class="person add" data-act="addperson">+ Add person</button>
    </div>
    ${p ? `<div class="foryou small">Ordering for <b class="wrap">${esc(p.name)}</b>. Menu is sorted for their taste. <button class="link" data-act="editprefs" data-id="${p.id}">Edit</button><div class="tags">${tags}</div></div>` : ''}
    ${fy.length ? `<h2 class="section-title">For ${esc(p.name)}</h2><div class="reco">${fy.map(d => `<button class="rc" data-act="dish" data-id="${d.id}">${pic(d)}<div class="t"><b>${esc(d.name)}</b><span class="price small">from ${rs(fromPrice(d))}</span></div></button>`).join('')}</div>` : ''}
    <nav class="tabs" aria-label="Menu sections">${CATS.map(c => `<button class="tab" aria-current="${c === S.cat}" data-act="cat" data-c="${c}">${c}</button>`).join('')}</nav>
    ${CATS.map(c => `<section id="cat-${c.replace(/\W/g, '')}"><h2 class="section-title">${c}</h2><div class="dishes">
      ${MENU.filter(d => d.cat === c).map(d => {
        const i = iss(d), n = inCart(d.id);
        return `<button class="dish${i.warn.length || d.off ? ' dim' : ''}" data-act="dish" data-id="${d.id}">
          <div><h3>${esc(d.name)}</h3><p>${esc(d.desc)}</p><div class="meta"><span class="price">${d.sizes.length > 1 ? 'from ' : ''}${rs(fromPrice(d))}</span>
          ${i.warn.map(w => `<span class="tag warn">⚠ ${w}</span>`).join('')}${!i.warn.length && i.leave.length ? `<span class="tag">No ${i.leave.join(', ')}</span>` : ''}
          ${d.veg ? '<span class="tag ok">Veg</span>' : ''}${d.off ? '<span class="tag warn">Sold out today</span>' : ''}</div></div>
          <div class="pic">${pic(d)}<span class="add-dot" aria-hidden="true">+</span>${n ? `<span class="count-dot">${n}</span>` : ''}</div>
        </button>`;
      }).join('')}</div></section>`).join('')}
    <p class="small muted pad">Allergy info is provided by the restaurant. Please also tell your waiter.</p>
  </div>`;
}

function lineHTML(c, edit) {
  const d = dish(c.dish), p = person(c.for);
  const mods = [d.sizes.length > 1 ? c.size : '', d.spice ? c.spice + ' spice' : '', ...c.leave.map(l => 'no ' + l)].filter(Boolean);
  const al = p && p.prefs.allergy.length;
  return `<div class="line"><div class="grow"><b>${c.qty} × ${esc(d.name)}</b>
    <div class="mods">${esc(mods.join(' · '))}${al ? ` · <span class="al">⚠ ${esc(p.prefs.allergy.join(', '))} allergy</span>` : ''}</div>
    ${edit ? `<div class="row" style="margin-top:4px"><button class="link" data-act="rm" data-u="${c.u}">Remove</button></div>` : ''}</div>
    <span class="price">${rs(c.price * c.qty)}</span></div>`;
}
function groups(list) {
  const g = S.people.map(p => ({ p, items: list.filter(c => c.for === p.id) })).filter(x => x.items.length);
  const shared = list.filter(c => c.for === 'all');
  if (shared.length) g.push({ p: { id: 'all', name: 'Shared by everyone' }, items: shared });
  return g;
}
const toItem = c => { const p = person(c.for); return { dish: c.dish, who: p ? p.name : 'Shared', qty: c.qty, size: c.size, spice: dish(c.dish).spice ? c.spice : null, leave: [...c.leave], allergy: p ? [...p.prefs.allergy] : [], done: false, price: c.price }; };
// The table's latest order, if the kitchen hasn't started it yet (only then can it still change).
const mine = () => DB.orders.filter(o => S.sent.some(c => c.oid === o.id) && !['paid', 'cancelled'].includes(o.status));
// What changed between two versions of the items, for the order's change record.
function diffItems(before, after, by) {
  const key = i => [i.dish, i.size, i.who].join('|'), sum = l => l.reduce((m, i) => (m[key(i)] = (m[key(i)] || 0) + i.qty, m), {});
  const a = sum(before), b = sum(after), all = [...before, ...after], at = Date.now();
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => (a[k] || 0) !== (b[k] || 0)).map(k => {
    const x = a[k] || 0, y = b[k] || 0, i = all.find(z => key(z) === k), base = { at, by, role: 'customer', dish: i.dish, size: i.size, who: i.who, price: i.price };
    return !y ? { ...base, kind: 'void', qty: x } : !x ? { ...base, kind: 'add', qty: y } : { ...base, kind: 'qty', from: x, to: y };
  });
}
const custName = () => S.people[0]?.name || 'Customer';
function editable() {
  const o = S.orderId && DB.orders.find(x => x.id === S.orderId);
  return o && o.status === 'new' && (API || S.step < 2) ? o : null;
}
function cart() {
  if (!S.cart.length) return `<div class="empty fade"><h2>Nothing added yet</h2><p>Pick dishes from the menu for each person.</p><button class="btn btn-primary" data-act="tomenu">Back to menu</button></div>`;
  return `<div class="pad stack fade">${S.editOrder ? `<div class="eyebrow">Change order</div><h2 style="font-size:26px">Change your order</h2><div class="note">The kitchen hasn't started yet, so you can still change or remove dishes. Tap “Update order” when done.</div>` : `<div class="eyebrow">Step 2 of 2 · Review</div><h2 style="font-size:26px">${editable() ? 'Add to your order' : "Your table's order"}</h2>${editable() ? '<div class="note">The kitchen hasn\'t started your order yet, so these dishes join the same order.</div>' : ''}`}
    ${groups(S.cart).map(g => `<div class="card"><div class="who"><span class="av">${g.p.id === 'all' ? '★' : esc(initials(g.p.name))}</span><h3>${esc(g.p.name)}</h3></div>
      ${g.items.map(c => lineHTML(c, true)).join('')}</div>`).join('')}
    <button class="btn btn-ghost btn-block" data-act="tomenu">+ Add more dishes</button>
    <p class="small muted">Prices before tax. Tax depends on how you pay: cash ${Math.round(TAX.cash * 100)}%, card or wallet ${Math.round(TAX.card * 100)}%.</p></div>`;
}

const STEPS = ['Order received', 'Accepted by staff', 'Cooking in the kitchen', 'On its way to your table'];
function status() {
  if (!S.sent.length) return `<div class="empty fade"><h2>No order yet</h2><p>When you send an order, you can follow it here, from the kitchen to your table.</p><button class="btn btn-primary" data-act="order">See the menu</button></div>`;
  const live = API && S.orderId ? DB.orders.find(o => o.id === S.orderId) : null; // real kitchen progress when the demo server runs
  if (live) S.step = { new: 1, cooking: 2, ready: 3, served: 4, done: 4, paid: 4 }[live.status] ?? S.step;
  const all = S.sent;
  const allergy = all.some(c => person(c.for)?.prefs.allergy.length);
  return `<div class="pad stack fade">
    <div class="eyebrow">Order sent</div><h2 style="font-size:26px">${S.step >= 3 ? 'Your food is on its way' : 'The kitchen has your order'}</h2>
    <div class="card"><ol class="track">${STEPS.map((s, i) => `<li class="${i < S.step ? 'done' : i === S.step ? 'now' : ''}"><i>${i < S.step ? '✓' : i + 1}</i><span>${s}${i === 1 && allergy ? '<br><small class="muted">Staff confirmed the allergy note</small>' : ''}</span></li>`).join('')}</ol></div>
    <div class="row"><button class="btn btn-ghost" style="flex:1" data-act="waiter">${S.waiter ? `🔔 Call again <small>(${S.waiter})</small>` : '🔔 Call waiter'}</button>
      <button class="btn btn-ghost" style="flex:1" data-act="tomenu">+ Order more</button></div>
    ${editable() ? `<button class="btn btn-ghost btn-block" data-act="editorder">✎ Change order <small>· kitchen hasn't started yet</small></button>`
      : mine().length ? (mine().some(o => o.change) ? '<div class="note">✎ You asked to change the order. A floor manager is coming to your table.</div>' : `<button class="btn btn-ghost btn-block" data-act="askchange">✎ Ask staff to change the order <small>· cooking has started</small></button>`) : ''}
    ${mine().map(changesHTML).join('')}
    <h3 style="margin-top:20px">What the kitchen sees</h3>
    <p class="small muted" style="margin:0">Every dish carries the name and preferences of the person it is for.</p>
    <div class="ticket">KHYBER KOYLA KARAHI · KITCHEN · T${TABLE}<hr>${all.map(c => {
      const d = dish(c.dish), p = person(c.for), i = { allergy: p && p.prefs.allergy.length };
      const m = [d.sizes.length > 1 ? c.size : '', d.spice ? c.spice : '', ...c.leave.map(l => 'NO ' + l.toUpperCase())].filter(Boolean);
      return `<div>${c.qty}x ${esc(d.name.toUpperCase())}${m.length ? ' · ' + esc(m.join(' · ')) : ''}<br>&nbsp;&nbsp;→ ${esc(p ? p.name : 'SHARED')}${i.allergy ? ` <span class="al">${esc(p.prefs.allergy.join('/').toUpperCase())} ALLERGY</span>` : ''}</div>`;
    }).join('<hr>')}</div>
  </div>`;
}

function billData() {
  const rate = TAX[S.pay], n = S.people.length;
  const own = S.people.map(p => ({ p, items: S.sent.filter(c => c.for === p.id), sub: 0 }));
  own.forEach(o => o.sub = o.items.reduce((a, c) => a + c.price * c.qty, 0));
  const shared = S.sent.filter(c => c.for === 'all');
  const sharedSub = shared.reduce((a, c) => a + c.price * c.qty, 0);
  const foodTotal = own.reduce((a, o) => a + o.sub, 0) + sharedSub;
  const grand = r2(foodTotal * (1 + rate));
  if (S.split === 'equal') {
    const each = Math.floor(grand / n * 100) / 100;
    return { rate, foodTotal, grand, shared, sharedSub, rows: own.map((o, i) => ({ ...o, pay: i === n - 1 ? r2(grand - each * (n - 1)) : each })) };
  }
  // Own order: each pays own dishes + share of shared dishes, plus tax on that amount.
  const shareEach = sharedSub / n;
  const rows = own.map(o => { const sub = o.sub + shareEach; return { ...o, shareEach, tax: r2(sub * rate), pay: r2(sub * (1 + rate)) }; });
  const diff = r2(grand - rows.reduce((a, r) => a + r.pay, 0)); rows[rows.length - 1].pay = r2(rows[rows.length - 1].pay + diff);
  return { rate, foodTotal, grand, shared, sharedSub, rows };
}
function bill() {
  const b = billData(), pct = Math.round(b.rate * 100);
  return `<div class="pad stack fade">
    <div class="eyebrow">Bill · Table ${TABLE}</div><h2 style="font-size:26px">How do you want to split?</h2>
    <div class="seg" role="group" aria-label="Split">
      <button aria-pressed="${S.split === 'own'}" data-act="split" data-v="own">Own order<small>pay for what you ate</small></button>
      <button aria-pressed="${S.split === 'equal'}" data-act="split" data-v="equal">Equal split<small>total ÷ ${S.people.length}</small></button></div>
    <div class="seg" role="group" aria-label="Payment">
      <button aria-pressed="${S.pay === 'cash'}" data-act="pay" data-v="cash">Cash<small>${Math.round(TAX.cash * 100)}% tax</small></button>
      <button aria-pressed="${S.pay === 'card'}" data-act="pay" data-v="card">Card / wallet<small>${Math.round(TAX.card * 100)}% tax · saves ${rs(r2(b.foodTotal * (TAX.cash - TAX.card)))}</small></button></div>
    ${b.rows.map(r => `<div class="card"><div class="who"><span class="av">${esc(initials(r.p.name))}</span><h3>${esc(r.p.name)}</h3></div>
      ${S.split === 'own' ? `${r.items.map(c => lineHTML(c)).join('') || '<p class="small muted">No dishes of their own.</p>'}
        ${b.sharedSub ? `<div class="sum"><span>Share of shared dishes</span><span class="price">${rs(r2(r.shareEach), 1)}</span></div>` : ''}
        <div class="sum"><span>Tax ${pct}%</span><span class="price">${rs(r.tax, 1)}</span></div>` : `<p class="small muted" style="margin:0">Equal share of ${rs(b.grand, 1)}, tax included.</p>`}
      <div class="sum total"><span>Pays</span><span class="price">${rs(r.pay, 1)}</span></div></div>`).join('')}
    ${S.split === 'own' && b.shared.length ? `<div class="card"><div class="who"><span class="av">★</span><h3>Shared by everyone</h3></div>${b.shared.map(c => lineHTML(c)).join('')}<p class="small muted" style="margin:6px 0 0">Divided equally between ${S.people.length} people above.</p></div>` : ''}
    <div class="grand"><span>Table total<br><small>food ${rs(b.foodTotal)} + ${pct}% tax</small></span><b>${rs(b.grand, 1)}</b></div>
    <p class="small muted">Demo tax rates for Punjab. The restaurant sets its own rates.</p></div>`;
}
function done() {
  return `<div class="pad stack fade" style="text-align:center">
    <div style="font-size:56px;margin-top:24px">🍽️</div><h2 style="font-size:28px">Thank you!</h2>
    <p class="muted">A waiter is bringing the ${S.pay === 'card' ? 'card machine' : 'bill'} to table ${TABLE}.</p>
    <div class="note" style="text-align:left">⭐ ${esc(S.paidMsg || '')}</div>
    <div class="card" style="text-align:left"><b>Remember everyone's preferences for next time?</b>
      <p class="small muted">Next time you scan, the menu is ready for you. You can delete them any time.</p>
      <div class="row"><button class="btn btn-primary" style="flex:1" data-act="remember">Yes, remember</button><button class="btn btn-ghost" style="flex:1" data-act="restart">No thanks</button></div></div>
    <button class="link" data-act="restart">Start the demo again</button></div>`;
}

/* ---------- sheets ---------- */
function openSheet(html) { $('#sheet').innerHTML = html; $('#sheet').classList.add('show'); $('#scrim').classList.add('show'); document.body.style.overflow = 'hidden'; $('#sheet').scrollTop = 0; }
function closeSheet() { $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); document.body.style.overflow = ''; }

let draft = null;
function dishSheet(id) {
  const d = dish(id), p = person(S.active);
  draft = { dish: id, for: d.share && S.people.length > 1 ? 'all' : S.active, size: d.sizes[d.sizes.length > 1 && d.sizes[0].l === 'Half' ? 0 : 0].l, spice: p ? p.prefs.spice : 'Medium', leave: p ? issues(d, p).leave : [], qty: 1 };
  renderDish();
}
function renderDish() {
  const d = dish(draft.dish), p = person(draft.for);
  const i = p ? issues(d, p) : { warn: [] };
  const price = d.sizes.find(s => s.l === draft.size).p;
  const chip = (act, v, on, label) => `<button class="chip" aria-pressed="${on}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
  openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
    ${d.img ? `<img class="hero-img" src="${IMG(d.img)}" alt="${esc(d.name)}">` : '<div style="height:64px"></div>'}
    <div class="pad stack"><h2 style="font-size:24px" class="wrap">${esc(d.name)}</h2><p class="muted" style="margin-top:4px">${esc(d.desc)}</p>
      ${i.warn.length ? `<div class="alert">⚠ <span>${esc(p.name)}: ${i.warn.join(', ')}. ${i.allergy ? 'The kitchen will see a red allergy alert and staff will confirm with you.' : ''}</span></div>` : ''}
      <div class="group"><h3>Who is this for?</h3><div class="chips">${S.people.map(x => chip('for', x.id, draft.for === x.id, esc(x.name))).join('')}${S.people.length > 1 ? chip('for', 'all', draft.for === 'all', '★ Shared') : ''}</div></div>
      ${d.sizes.length > 1 ? `<div class="group"><h3>Size</h3><div class="chips">${d.sizes.map(s => chip('size', s.l, draft.size === s.l, `${s.l} · ${rs(s.p)}`)).join('')}</div></div>` : ''}
      ${d.spice ? `<div class="group"><h3>Spice</h3><div class="chips">${OPT.spice.map(s => chip('spice', s, draft.spice === s, s)).join('')}</div></div>` : ''}
      ${(d.contains || []).length ? `<div class="group"><h3>Leave out</h3><p>${p && issues(d, p).leave.length ? `Pre-selected from ${esc(p.name)}'s preferences.` : 'Tap anything you do not want.'}</p><div class="chips">${d.contains.map(c => chip('leave', c, draft.leave.includes(c), (draft.leave.includes(c) ? '✕ No ' : '') + c)).join('')}</div></div>` : ''}
    </div>
    <div class="sheet-foot"><div class="stepper"><button data-act="qty" data-v="-1" aria-label="Less">−</button><output>${draft.qty}</output><button data-act="qty" data-v="1" aria-label="More">+</button></div>
      <button class="btn btn-accent" style="flex:1" data-act="addcart"><span>Add</span><span class="price">${rs(price * draft.qty)}</span></button></div>`);
}
function personSheet() {
  openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
    <div class="pad stack" style="padding-top:28px"><h2 style="font-size:24px">Add a person</h2>
    <p class="muted small" style="margin-top:4px">Order for a friend from this phone. Their preferences and dishes stay separate, which makes splitting the bill easy.</p>
    <label class="field"><span>Name</span><input class="input" id="pn" maxlength="40" placeholder="e.g. Sara"></label>
    <button class="btn btn-primary btn-block" data-act="saveperson">Next: their preferences</button></div>`);
  setTimeout(() => $('#pn')?.focus(), 250);
}
const THEMES = [['desi', 'Desi Classic', 'Deep green and chilli red', ['#1D2B24', '#C23B22', '#FBF7EE']], ['cafe', 'Modern Cafe', 'Cream and coffee brown', ['#4A2E1F', '#B8682E', '#F7F1E8']], ['night', 'Night Grill', 'Charcoal and gold', ['#111312', '#EDB63E', '#F3EDE2']]];
function themeSheet() {
  const cur = document.documentElement.dataset.skin;
  openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
    <div class="pad stack" style="padding-top:28px"><h2 style="font-size:24px">Restaurant theme</h2>
    <p class="muted small" style="margin-top:4px">Each restaurant picks its own colours and logo. Try three looks.</p>
    <div class="theme-grid">${THEMES.map(([k, n, s, c]) => `<button class="theme-opt" aria-pressed="${cur === k}" data-act="theme" data-v="${k}"><span class="sw">${c.map(x => `<i style="background:${x}"></i>`).join('')}</span><span><b>${n}</b><br><small class="muted">${s}</small></span></button>`).join('')}</div></div>`);
}

/* ---------- bottom bar + render ---------- */
function bar() {
  const n = S.cart.reduce((a, c) => a + c.qty, 0), sum = S.cart.reduce((a, c) => a + c.price * c.qty, 0);
  const b = (label, right, act, cls = 'btn-primary') => `<button class="btn ${cls}" data-act="${act}"><span>${label}</span>${right ? `<span class="price">${right}</span>` : ''}</button>`;
  switch (S.screen) {
    case 'welcome': return b('Start ordering', '→', 'start', 'btn-accent');
    case 'prefs': return b('Show my menu', '→', 'prefsdone');
    case 'menu': return n ? b(`View order · ${n} item${n > 1 ? 's' : ''}`, rs(sum), 'tocart', 'btn-accent') : '';
    case 'cart': return S.editOrder ? b(S.cart.length ? 'Update order' : 'Cancel order', S.cart.length ? rs(sum) : '', 'send', 'btn-accent') : S.cart.length ? b(editable() ? 'Add to my order' : 'Send to kitchen', rs(sum), 'send', 'btn-accent') : '';
    case 'status': return S.sent.length ? b('View bill and split', '→', 'tobill') : '';
    case 'home': return n ? b(`View order · ${n} item${n > 1 ? 's' : ''}`, rs(sum), 'tocart', 'btn-accent') : '';
    case 'review': return S.rv?.overall && !S.reviewed ? b('Send review', '', 'sendreview', 'btn-accent') : '';
    case 'bill': return b(S.pay === 'card' ? 'Ask for card machine' : 'Pay cash at table', rs(billData().grand, 1), 'paid', 'btn-accent');
    default: return '';
  }
}
function render() {
  $('#screen').innerHTML = { welcome, prefs, menu, cart, status, bill, done, ...HUB_SCREENS }[S.screen]();
  $('#homebtn').hidden = S.screen === 'home';
  const h = bar(); $('#bar').innerHTML = h; $('#bar').classList.toggle('show', !!h);
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, v = t.dataset.v;
  const A = {
    themes: themeSheet,
    theme: () => { document.documentElement.dataset.skin = v; try { localStorage.setItem('up-theme', v); } catch { } themeSheet(); render(); },
    close: closeSheet,
    start: () => {
      const name = ($('#nm').value || '').trim() || 'You';
      if (S.people[0]) S.people[0].name = name; else { S.people.push(newPerson(name)); S.active = S.people[0].id; }
      S.editing = S.people[0].id; go('prefs');
    },
    pref: () => {
      const p = person(S.editing), k = t.dataset.k;
      if (k === 'spice') p.prefs.spice = v;
      else { const arr = p.prefs[k]; arr.includes(v) ? arr.splice(arr.indexOf(v), 1) : arr.push(v); }
      const y = window.scrollY; render(); window.scrollTo(0, y);
    },
    prefsdone: () => { S.active = S.editing; go('menu'); },
    editprefs: () => { S.editing = +t.dataset.id; go('prefs'); },
    who: () => { S.active = +t.dataset.id; const y = window.scrollY; render(); window.scrollTo(0, y); },
    addperson: personSheet,
    saveperson: () => {
      const name = ($('#pn').value || '').trim(); if (!name) { $('#pn').focus(); return; }
      const p = newPerson(name); S.people.push(p); S.editing = p.id; closeSheet(); go('prefs'); toast(`${name} added`);
    },
    cat: () => { S.cat = t.dataset.c; document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-current', x.dataset.c === S.cat)); const el = document.getElementById('cat-' + S.cat.replace(/\W/g, '')); const top = el.getBoundingClientRect().top + scrollY - 120; scrollTo({ top, behavior: 'smooth' }); t.scrollIntoView({ inline: 'center', block: 'nearest' }); },
    dish: () => dish(t.dataset.id).off ? toast('Sorry, this dish is sold out today') : dishSheet(t.dataset.id),
    for: () => { draft.for = v === 'all' ? 'all' : +v; const d = dish(draft.dish), p = person(draft.for); draft.leave = p ? issues(d, p).leave : []; if (p) draft.spice = p.prefs.spice; renderDish(); },
    size: () => { draft.size = v; renderDish(); },
    spice: () => { draft.spice = v; renderDish(); },
    leave: () => { draft.leave.includes(v) ? draft.leave.splice(draft.leave.indexOf(v), 1) : draft.leave.push(v); renderDish(); },
    qty: () => { draft.qty = Math.max(1, Math.min(20, draft.qty + +v)); renderDish(); },
    addcart: () => {
      const d = dish(draft.dish), price = d.sizes.find(s => s.l === draft.size).p;
      S.cart.push({ ...draft, leave: [...draft.leave], price, u: uid++ }); closeSheet();
      const p = person(draft.for); toast(`Added for ${p ? p.name : 'everyone'}`); const y = window.scrollY; render(); window.scrollTo(0, y);
    },
    tocart: () => go('cart'), tomenu: () => go('menu'),
    rm: () => { S.cart = S.cart.filter(c => c.u !== +t.dataset.u); render(); },
    send: () => {
      const items = S.cart.map(toItem), ex = editable(), tag = id => S.cart.forEach(c => c.oid = id);
      if (S.editOrder && ex) {                       // changing an order the kitchen hasn't started
        if (!items.length) { updateOrder(ex.id, o => { o.status = 'cancelled'; }); toast('Order cancelled'); }
        else { updateOrder(ex.id, o => { const ch = diffItems(o.items, items, custName()); if (ch.length) { (o.changes ||= []).push(...ch); o.items = items; o.updatedAt = Date.now(); } }); tag(ex.id); S.sent.push(...S.cart); toast('Order updated. The kitchen sees the change.'); }
      } else if (S.editOrder) {                      // kitchen started while the customer was editing
        const orig = new Set(S.editBackup.map(c => c.u)), extra = S.cart.filter(c => !orig.has(c.u));
        S.sent.push(...S.editBackup);
        if (extra.length) { const id = pushOrder(TABLE, 'QR', extra.map(toItem)).id; extra.forEach(c => c.oid = id); S.sent.push(...extra); S.orderId = id; }
        toast(`The kitchen already started cooking, so the order can't be changed.${extra.length ? ' New dishes went as an extra order.' : ''}`);
      } else if (ex) {                               // ordering more before cooking starts: same order
        updateOrder(ex.id, o => { (o.changes ||= []).push(...diffItems([], items, custName())); o.items.push(...items); o.updatedAt = Date.now(); }); tag(ex.id); S.sent.push(...S.cart);
        toast('Added to your order. The kitchen hasn\'t started yet.');
      } else {
        S.orderId = pushOrder(TABLE, 'QR', items).id; tag(S.orderId); S.sent.push(...S.cart); S.step = 0;
        toast('Order sent to the kitchen'); if (!API) startTimer();
      }
      S.cart = []; S.editOrder = null; S.editBackup = null; go(S.sent.length ? 'status' : 'menu');
    },
    askchange: () => { mine().forEach(o => updateOrder(o.id, x => { x.change = true; })); toast('A floor manager is coming to your table to change the order'); render(); },
    editorder: () => {
      const ex = editable();
      if (!ex) return toast('The kitchen has started cooking, so the order can\'t be changed. You can still order more.');
      S.editOrder = ex.id; S.editBackup = S.sent.filter(c => c.oid === ex.id);
      S.cart = S.editBackup.map(c => ({ ...c, leave: [...c.leave] })); S.sent = S.sent.filter(c => c.oid !== ex.id); go('cart');
    },
    waiter: waiterSheet,
    tobill: () => go('bill'),
    split: () => { S.split = v; render(); }, pay: () => { S.pay = v; render(); },
    paid: () => { flagTable(TABLE, 'bill'); S.paidMsg = onPaid(billData().grand); go('done'); },
    remember: () => { toast('Preferences saved for next visit'); A.restart(); },
    restart: () => { Object.assign(S, { screen: 'home', people: [], active: null, cart: [], sent: [], step: 0, waiter: 0, lastCall: null, split: 'own', pay: 'cash', orderId: null, rv: null, reviewed: false, won: {}, game: null, pending: 0 }); render(); scrollTo(0, 0); },
  };
  if (A[a]) { e.preventDefault(); A[a](); }
  else if (HUB_ACTS[a]) { e.preventDefault(); HUB_ACTS[a](v, t); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Enter' && e.target.id === 'pn') document.querySelector('[data-act="saveperson"]').click();
  if (e.key === 'Enter' && e.target.id === 'nm') document.querySelector('[data-act="start"]').click();
});
function startTimer() { clearInterval(timer); timer = setInterval(() => { if (S.step < 3) { S.step++; if (S.screen === 'status') render(); } else clearInterval(timer); }, 3500); }

/* Demo shortcut: ?demo=menu|cart|status|bill&theme=desi|cafe|night loads the Ali, Sara, Hamza story. */
(function demo() {
  const q = new URLSearchParams(location.search), to = q.get('demo');
  if (q.get('theme')) try { localStorage.setItem('up-theme', q.get('theme')); } catch { }
  if (!to) return;
  const ali = newPerson('Ali'), sara = newPerson('Sara'), hamza = newPerson('Hamza');
  ali.prefs.spice = 'Mild'; ali.prefs.avoid = ['Coriander']; sara.prefs.allergy = ['Nuts']; hamza.prefs.diet = ['Vegetarian'];
  S.people = [ali, sara, hamza]; S.active = ali.id;
  const add = (d, who, size, extra = {}) => { const x = dish(d); const pp = person(who); S.cart.push({ dish: d, for: who, size, spice: pp ? pp.prefs.spice : 'Medium', leave: pp ? issues(x, pp).leave : [], qty: 1, price: x.sizes.find(s => s.l === size).p, u: uid++, ...extra }); };
  add('ck', ali.id, 'Half'); add('cp', sara.id, 'Beef'); add('dm', hamza.id, 'Regular'); add('mm', hamza.id, 'Regular'); add('gn', 'all', 'Regular', { qty: 3 });
  if (to === 'status' || to === 'bill') { S.sent = S.cart; S.cart = []; S.step = to === 'bill' ? 3 : 1; }
  S.screen = to; if (q.get('pay') === 'card') S.pay = 'card'; if (q.get('split') === 'equal') S.split = 'equal';
})();
try { const th = localStorage.getItem('up-theme'); if (th) document.documentElement.dataset.skin = th; } catch { }
// A tone (and a buzz on phones) when the kitchen moves this table's order along.
const SEEN_ST = {}; const ST_MSG = { cooking: 'Your order is being cooked 🔥', ready: 'Your food is ready 🍽', served: 'Food served. Enjoy!' };
// Staff changes to this table's order: keep the customer's own copy (and so the bill) in step, with a tone.
const SEEN_CH = {};
function staffChanges(first) {
  DB.orders.filter(o => S.sent.some(c => c.oid === o.id)).forEach(o => {
    const ch = o.changes || [], from = SEEN_CH[o.id] ?? (first ? ch.length : 0); SEEN_CH[o.id] = ch.length;
    ch.slice(from).filter(c => c.role !== 'customer').forEach(c => {
      let left = c.kind === 'void' ? c.qty : c.kind === 'qty' ? c.from - c.to : 0;
      S.sent.filter(x => x.oid === o.id && x.dish === c.dish && x.size === c.size && (person(x.for)?.name || 'Shared') === c.who).forEach(x => { const k = Math.min(left, x.qty); x.qty -= k; left -= k; });
      S.sent = S.sent.filter(x => x.qty > 0);
      Sound.play('status'); try { navigator.vibrate?.([120, 60, 120]); } catch { } toast('Staff updated your order: ' + changeText(c, true).replace(/^[^:]*: /, ''));
    });
  });
}
staffChanges(true);
function statusTone(first) {
  DB.orders.filter(o => o.table === TABLE && o.src === 'QR').forEach(o => {
    if (!first && SEEN_ST[o.id] && SEEN_ST[o.id] !== o.status && ST_MSG[o.status]) { Sound.play('status'); try { navigator.vibrate?.([120, 60, 120]); } catch { } toast(ST_MSG[o.status]); }
    SEEN_ST[o.id] = o.status;
  });
}
statusTone(true);
onDB(() => { staffChanges(); statusTone(); gameEvents(); if (['status', 'home', 'games', 'ttt'].includes(S.screen) && !$('#sheet').classList.contains('show')) render(); });
$('.table-chip').textContent = 'Table ' + TABLE;
gameEvents(); // remember invites already open, so only new ones pop up
render();
if (new URLSearchParams(location.search).has('check')) setTimeout(() => { const w = document.documentElement.scrollWidth; document.title = 'W=' + w + ' vw=' + innerWidth + [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.people,.tabs,.reco,.sheet,.bar,.toast'); }).slice(0, 5).map(e => ' ' + e.className).join(''); }, 300);
