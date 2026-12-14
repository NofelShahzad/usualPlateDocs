/* Demo order store shared by customer app, kitchen screen and POS.
   Kept in localStorage, so tabs in the same browser see each other's changes live. */
// Which restaurant: from the link (?r=lgh), else the signed-in staff member's, else the demo restaurant.
const SESSION = (() => { try { return JSON.parse(sessionStorage.getItem('up-session')); } catch { return null; } })();
const RID = new URLSearchParams(location.search).get('r') || (SESSION && SESSION.r !== '*' ? SESSION.r : '') || 'kkk';
const STORE_KEY = RID === 'kkk' ? 'up-orders-v1' : 'up-orders-v1-' + RID;
const MIN = 60000;
const listeners = [];
let DB = null;

function seedDB() {
  const now = Date.now();
  if (RID !== 'kkk') return seedOther(now);
  const it = (dish, who, o = {}) => ({ dish, who, qty: 1, size: MENU.find(d => d.id === dish).sizes[0].l, spice: null, leave: [], allergy: [], done: false, ...o, price: 0 });
  const orders = [
    { id: 101, table: 3, src: 'QR', at: now - 17 * MIN, status: 'cooking', items: [
      it('sk', 'Bilal', { size: 'Full', spice: 'Hot' }), it('gn', 'Shared', { qty: 4 }), it('ra', 'Shared', { qty: 2 }) ] },
    { id: 102, table: 2, src: 'QR', at: now - 9 * MIN, status: 'cooking', items: [
      it('ck', 'Ayesha', { spice: 'Mild', leave: ['coriander'], allergy: ['Dairy'] }), it('rt', 'Ayesha', { qty: 2 }),
      it('cp', 'Usman', { size: 'Mutton', spice: 'Medium' }), it('mm', 'Usman') ] },
    { id: 103, table: 7, src: 'POS', at: now - 6 * MIN, status: 'ready', items: [
      it('bp', 'Guest 1', { size: 'Mix for 4', spice: 'Medium' }), it('cn', 'Shared', { qty: 2 }), it('fl', 'Guest 1', { qty: 4, size: 'Salty' }) ] },
    { id: 104, table: 6, src: 'QR', at: now - 2 * MIN, status: 'new', waiter: true, items: [
      it('ck', 'Ali', { spice: 'Mild', leave: ['coriander'] }), it('cp', 'Sara', { spice: 'Medium', allergy: ['Nuts'] }),
      it('dm', 'Hamza', { spice: 'Medium' }), it('mm', 'Hamza'), it('gn', 'Shared', { qty: 3 }) ] },
    { id: 105, table: 9, src: 'QR', at: now - 38 * MIN, status: 'served', bill: true, items: [
      it('qk', 'Hina', { size: 'Full', spice: 'Medium' }), it('dp', 'Hina', { qty: 2 }), it('mt', 'Shared', { qty: 2 }) ] },
  ];
  orders.forEach(o => o.items.forEach(i => i.price = MENU.find(d => d.id === i.dish).sizes.find(s => s.l === i.size).p));
  // Bills already paid earlier today, for the closing report.
  const paid = [[3240, 'cash'], [5120, 'card'], [1890, 'cash'], [7460, 'card'], [2650, 'card'], [980, 'cash'], [4310, 'card'], [6200, 'cash'], [3575, 'card'], [1490, 'cash'], [8840, 'card'], [2299, 'cash']]
    .map(([food, method], i) => ({ id: 1 + i, food, method, tax: r2(food * TAX[method]), at: now - (11 - i) * 22 * MIN }));
  // Earlier waiter calls today, for the manager's call log.
  const calls = [[2, 52, 'Water'], [9, 41, 'Extra raita or chutney'], [9, 33, 'Tissues'], [3, 20, 'Plates or cutlery'], [6, 4, 'Water']].map(([table, m, reason], i) => ({ id: i + 1, table, reason, at: now - m * MIN, done: m > 10 }));
  // Reviews left from the table phones today; low ones reach the manager first.
  const reviews = [[3, 140, 5, 5, 4, 5, ['Tasty food', 'Friendly staff'], 'Best karahi in town, will come again.', 'Usman'],
    [7, 95, 4, 5, 3, 4, ['Tasty food', 'Slow service'], 'Food was great, but it took a while on a busy night.', 'Mehwish'],
    [2, 50, 2, 3, 1, 3, ['Slow service', 'Food was cold'], 'Waited 40 minutes and the naan was cold.', 'Bilal'],
    [9, 30, 5, 5, 5, 5, ['Good value', 'Clean place'], '', 'Fatima'],
    [6, 12, 4, 4, 4, 4, ['Fast service'], '', 'Guest']]
    .map(([table, m, overall, food, service, clean, tags, text, name], i) => ({ id: i + 1, table, at: now - m * MIN, overall, food, service, clean, tags, text, name }));
  // Rewards members (demo numbers).
  const members = [['Fatima', '03000000101', 1180, 12, 3], ['Usman', '03000000102', 620, 7, 1], ['Mehwish', '03000000103', 310, 4, 0], ['Bilal', '03000000104', 90, 1, 0]]
    .map(([name, phone, points, visits, redeemed]) => ({ name, phone, points, visits, redeemed, joined: now - visits * 9 * 24 * 60 * MIN, last: now - 60 * MIN }));
  return { orders, paid, calls, reviews, members, nextId: 200, ...posSeed(now, paid.length), assign: { 1: 'Imran', 2: 'Imran', 3: 'Imran', 4: 'Imran', 5: 'Imran', 6: 'Saad', 7: 'Saad', 8: 'Saad', 9: 'Saad', 10: 'Saad' } };
}
// POS extras: earlier days' sales, invoice counter, table assignments, POS settings, activity log.
function posSeed(now, paidToday, scale = 1) {
  const day = 24 * 60 * MIN;
  const days = [6, 5, 4, 3, 2, 1].map((d, i) => ({ at: now - d * day, sales: Math.round([48210, 52990, 39870, 61240, 70310, 66480][i] * scale), orders: Math.round([14, 16, 12, 18, 21, 19][i] * scale), cash: 0.45 }));
  // Attendance for the last 6 days, so the HR module has something to show.
  const staff = RID === 'lgh' ? ['owner', 'manager', 'floor', 'waiter', 'cashier'].map(u => u + '@grillhouse.test')
    : ['owner', 'manager', 'floor', 'waiter', 'waiter2', 'cashier'].map(u => u + '@khyber.test');
  const attendance = {};
  [6, 5, 4, 3, 2, 1].forEach(d => {
    const t = new Date(now - d * day); t.setHours(0, 0, 0, 0); const key = dayKey(t);
    attendance[key] = {};
    staff.forEach((e, i) => {
      const off = (d + i) % 7 === 0; // one day off a week each
      const late = (d * 3 + i) % 5 === 0;
      attendance[key][e] = off ? { status: 'off' } : { status: 'present', in: +t + (late ? 12.4 : 11.9) * 3600e3 + i * 6e4, out: +t + 23.5 * 3600e3 };
    });
  });
  return { days, invNo: 1000 + paidToday, assign: {}, pos: { svc: 5, fee: 150 }, log: [], attendance };
}
// A second demo restaurant, so each restaurant's data can be seen to stay apart.
function seedOther(now) {
  const it = (dish, who, size, qty = 1) => ({ dish, who, qty, size, spice: null, leave: [], allergy: [], done: false, price: MENU.find(d => d.id === dish).sizes.find(s => s.l === size).p });
  const orders = [
    { id: 301, table: 1, src: 'POS', type: 'dine', at: now - 12 * MIN, status: 'cooking', by: 'Danish', items: [it('tb', 'Guest 1', 'Regular', 2), it('gn', 'Shared', 'Regular', 2)] },
    { id: 302, table: 4, src: 'QR', at: now - 4 * MIN, status: 'new', items: [it('ck', 'Omar', 'Half'), it('rt', 'Omar', 'Regular', 2)] },
  ];
  const paid = [[2150, 'cash'], [4380, 'card'], [1760, 'card']].map(([food, method], i) => ({ id: 1 + i, food, method, tax: r2(food * TAX[method]), at: now - (3 - i) * 40 * MIN }));
  // Lahore Grill House has its own, smaller menu (no house specials or sweets) at its own prices.
  const dishes = JSON.parse(JSON.stringify(MENU_DEFAULT)).filter(d => !['House specials', 'Meetha'].includes(d.cat));
  dishes.forEach(d => d.sizes.forEach(s => { s.p = Math.round(s.p * 1.05 / 10) * 10 - 1; }));
  const menu = { cats: [...new Set(dishes.map(d => d.cat))], dishes };
  return { orders, paid, calls: [], reviews: [], members: [], nextId: 400, menu, ...posSeed(now, paid.length, 0.6), assign: { 1: 'Danish', 2: 'Danish', 3: 'Danish', 4: 'Danish', 5: 'Danish', 6: 'Danish' } };
}
/* With server.py running, every device shares one copy of the orders (phone -> kitchen TV -> POS).
   Without it (plain file or claude.ai link), orders stay in this browser's localStorage. */
const API = (() => {
  if (!/^https?:$/.test(location.protocol)) return null;
  const url = 'api/db?r=' + encodeURIComponent(RID);
  try { const x = new XMLHttpRequest(); x.open('GET', url, false); if (SESSION) x.setRequestHeader('X-Token', SESSION.token); x.send(); return x.status === 200 && 'v' in JSON.parse(x.responseText) ? url : null; } catch { return null; }
})();
let VER = 0, DENIED = null;
function sync(method, body) {
  const x = new XMLHttpRequest(); x.open(method, API, false); x.setRequestHeader('Content-Type', 'application/json');
  if (SESSION) x.setRequestHeader('X-Token', SESSION.token);
  x.send(body ? JSON.stringify(body) : null); return { status: x.status, data: JSON.parse(x.responseText || 'null') };
}
function loadDB() {
  if (API) {
    try { const r = sync('GET').data; VER = r.v; DB = r.db; } catch { }
    if (!DB || !DB.orders) { DB = seedDB(); saveDB(); }
    applyMenu(DB); return DB;
  }
  try { DB = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { DB = null; }
  if (!DB || !DB.orders) { DB = seedDB(); saveDB(); }
  applyMenu(DB); return DB;
}
function saveDB() {
  if (API) {
    try {
      const r = sync('PUT', { base: VER, db: DB });
      if (r.status === 200) VER = r.data.v;
      else if (r.status === 409) { VER = r.data.v; DB = r.data.db; notify(); return false; } // someone else saved first
      else if (r.status === 401 || r.status === 403) { DENIED = r.data?.error || 'Not allowed'; loadDB(); notify(); return 'denied'; } // the server refused this role's change
    } catch { }
  } else { try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch { } }
  notify();
  return true;
}
// Load, change, save; if another device saved in between, redo the change on their copy.
function mutate(fn) {
  DENIED = null;
  for (let i = 0; i < 4; i++) { loadDB(); const out = fn(DB); const ok = saveDB(); if (ok === 'denied') { (window.onDenied || alert)(DENIED); return undefined; } if (ok !== false) return out; }
}
function onDB(f) { listeners.push(f); }
function notify() { applyMenu(DB); listeners.forEach(f => f()); }
function resetDB() {
  DB = seedDB();
  if (API) { const x = new XMLHttpRequest(); x.open('POST', 'api/reset?r=' + encodeURIComponent(RID), false); x.setRequestHeader('Content-Type', 'application/json'); if (SESSION) x.setRequestHeader('X-Token', SESSION.token); x.send(JSON.stringify({ db: DB })); try { VER = JSON.parse(x.responseText).v; } catch { } notify(); }
  else saveDB();
}
addEventListener('storage', e => { if (!API && e.key === STORE_KEY) { loadDB(); notify(); } });
if (API) setInterval(async () => {
  try { const r = await (await fetch(API, { cache: 'no-store', headers: SESSION ? { 'X-Token': SESSION.token } : {} })).json(); if (r.v !== VER && r.db) { VER = r.v; DB = r.db; notify(); } } catch { }
}, 1500);

function pushOrder(table, src, items) {
  return mutate(db => { const o = { id: db.nextId++, table, src, at: Date.now(), status: 'new', items }; db.orders.push(o); return o; });
}
function updateOrder(id, fn) { return mutate(db => { const o = db.orders.find(x => x.id === id); if (o) fn(o); return o; }); }
function callWaiter(table, reason = 'Waiter') {
  return mutate(db => {
    db.calls ||= [];
    db.calls.push({ id: (db.calls.at(-1)?.id || 0) + 1, table, reason, at: Date.now(), done: false });
    const o = db.orders.filter(x => x.table === table && !['paid', 'cancelled'].includes(x.status)).pop(); if (o) o.waiter = true;
    return db.calls.filter(c => c.table === table).length;
  });
}
function flagTable(table, flag) { mutate(db => { const o = db.orders.filter(x => x.table === table && !['paid', 'cancelled'].includes(x.status)).pop(); if (o) o[flag] = true; }); }

/* Bill for one order. Shared items are divided equally between the named guests. */
function billFor(o, split, method) {
  const rate = TAX[method];
  const names = [...new Set(o.items.map(i => i.who).filter(w => w !== 'Shared'))];
  if (!names.length) names.push('Guest 1');
  const sub = w => o.items.filter(i => i.who === w).reduce((a, i) => a + i.price * i.qty, 0);
  const shared = sub('Shared'), food = names.reduce((a, w) => a + sub(w), 0) + shared;
  const total = r2(food * (1 + rate)), n = names.length;
  let rows;
  if (split === 'equal') { const each = Math.floor(total / n * 100) / 100; rows = names.map((w, i) => ({ who: w, food: null, pay: i === n - 1 ? r2(total - each * (n - 1)) : each })); }
  else {
    rows = names.map(w => { const f = sub(w) + shared / n; return { who: w, food: r2(f), pay: r2(f * (1 + rate)) }; });
    rows[n - 1].pay = r2(rows[n - 1].pay + r2(total - rows.reduce((a, r) => a + r.pay, 0)));
  }
  return { rate, food, tax: r2(total - food), total, rows };
}
const ago = t => { const m = Math.floor((Date.now() - t) / MIN); return m < 1 ? 'just now' : m + ' min'; };
const itemMods = (i, d) => [d.sizes.length > 1 ? i.size : '', d.spice && i.spice ? i.spice : '', ...i.leave.map(l => 'no ' + l), ...(i.addons || []).map(a => '+ ' + a.l), i.note ? '“' + i.note + '”' : ''].filter(Boolean);
// How an order is named on screens: its table, or takeaway / delivery with its number.
const tLabel = (o, long) => o.table ? (long ? 'Table ' : 'T') + o.table : (o.type === 'delivery' ? 'Delivery' : 'Takeaway') + ' #' + o.id;
loadDB();
