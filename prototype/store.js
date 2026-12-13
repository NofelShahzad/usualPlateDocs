/* Demo order store shared by customer app, kitchen screen and POS.
   Kept in localStorage, so tabs in the same browser see each other's changes live. */
const STORE_KEY = 'up-orders-v1';
const MIN = 60000;
const listeners = [];
let DB = null;

function seedDB() {
  const now = Date.now();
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
  return { orders, paid, nextId: 200 };
}
function loadDB() {
  try { DB = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { DB = null; }
  if (!DB || !DB.orders) { DB = seedDB(); saveDB(); }
  return DB;
}
function saveDB() { try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch { } listeners.forEach(f => f()); }
function onDB(f) { listeners.push(f); }
function resetDB() { DB = seedDB(); saveDB(); }
addEventListener('storage', e => { if (e.key === STORE_KEY) { loadDB(); listeners.forEach(f => f()); } });

function pushOrder(table, src, items) {
  loadDB();
  const o = { id: DB.nextId++, table, src, at: Date.now(), status: 'new', items };
  DB.orders.push(o); saveDB(); return o;
}
function updateOrder(id, fn) { loadDB(); const o = DB.orders.find(x => x.id === id); if (o) { fn(o); saveDB(); } return o; }
function flagTable(table, flag) { loadDB(); const o = DB.orders.filter(x => x.table === table && x.status !== 'paid').pop(); if (o) { o[flag] = true; saveDB(); } }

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
const itemMods = (i, d) => [d.sizes.length > 1 ? i.size : '', d.spice && i.spice ? i.spice : '', ...i.leave.map(l => 'no ' + l)].filter(Boolean);
loadDB();
