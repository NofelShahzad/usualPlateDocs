/* POS figures for one restaurant's data. Shared by the POS dashboard and the super admin. */
const PAY_LABEL = { cash: 'Cash', card: 'Card', wallet: 'JazzCash / Easypaisa' };
const PAY_TAX = m => m === 'cash' ? TAX.cash : TAX.card; // wallets pay the card rate
const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };

// Every payment of a bill, by method. Old demo bills have one method and no tender list.
const tendersOf = p => p.tenders || [{ method: p.method, amount: p.food + p.tax }];
const paidTotal = p => p.food + p.tax;
const netOf = p => paidTotal(p) - (p.refund ? p.refund.amount : 0);

function posStats(db) {
  const today = startOfDay(), paid = db.paid || [], orders = db.orders || [];
  const tPaid = paid.filter(p => p.at >= today);
  const todaySales = tPaid.reduce((a, p) => a + netOf(p), 0);
  const refunds = tPaid.filter(p => p.refund);
  const byMethod = { cash: 0, card: 0, wallet: 0 };
  tPaid.forEach(p => { const k = p.refund ? netOf(p) / paidTotal(p) : 1; tendersOf(p).forEach(t => byMethod[t.method] = (byMethod[t.method] || 0) + t.amount * k); });
  const open = orders.filter(o => !['paid', 'cancelled'].includes(o.status) && (o.status !== 'draft' || o.items.length));
  const cancelled = orders.filter(o => o.status === 'cancelled' && o.items.length && (o.at || 0) >= today);
  const counts = {};
  orders.filter(o => o.status !== 'cancelled').forEach(o => o.items.forEach(i => { const c = counts[i.dish] ||= { qty: 0, sales: 0 }; c.qty += i.qty; c.sales += i.price * i.qty; }));
  const best = Object.entries(counts).sort((a, b) => b[1].qty - a[1].qty).slice(0, 6);
  const days = (db.days || []).map(d => ({ at: d.at, sales: d.sales, orders: d.orders })).concat([{ at: Date.now(), sales: Math.round(todaySales), orders: tPaid.length, today: true }]);
  const hours = {};
  tPaid.forEach(p => { const h = new Date(p.at).getHours(); hours[h] = (hours[h] || 0) + netOf(p); });
  const last = Math.max(0, ...paid.map(p => p.at), ...orders.map(o => o.at || 0), ...(db.log || []).map(l => l.at));
  return {
    todaySales, totalSales: days.reduce((a, d) => a + d.sales, 0) - Math.round(todaySales) + todaySales,
    totalOrders: days.reduce((a, d) => a + d.orders, 0), completed: tPaid.length, pending: open.length, cancelled: cancelled.length,
    refunds: refunds.length, refundSum: refunds.reduce((a, p) => a + p.refund.amount, 0),
    avg: tPaid.length ? todaySales / tPaid.length : 0, byMethod, best, days, hours, last,
    recent: paid.slice().sort((a, b) => b.at - a.at).slice(0, 10), open,
  };
}
// Simple horizontal bars, in the ops screens' style.
const barsHTML = rows => {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="bars">${rows.map(([label, v, right, cls]) => `<div class="barrow"><span class="wrap">${label}</span><span class="tr"><i class="${cls || ''}" style="width:${v / max * 100}%"></i></span><span class="price">${right}</span></div>`).join('') || '<p class="muted small">Nothing yet.</p>'}</div>`;
};
const dayName = t => new Date(t).toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric' });
const hhmm = t => new Date(t).toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' });
// Figures for a date range. ok(ts) says whether a moment is inside it. Earlier days of the demo
// exist only as day totals (db.days); bills, orders and items come from the records themselves.
function rangeStats(db, ok) {
  const paid = (db.paid || []).filter(p => ok(p.at)), orders = db.orders || [], key = t => new Date(startOfDay(t)).toDateString();
  const byDay = {};
  (db.days || []).filter(d => ok(d.at)).forEach(d => { const k = key(d.at); byDay[k] = { at: startOfDay(d.at), sales: d.sales, orders: d.orders }; });
  paid.forEach(p => { const k = key(p.at), d = byDay[k] ||= { at: startOfDay(p.at), sales: 0, orders: 0 }; d.sales += netOf(p); d.orders++; });
  const days = Object.values(byDay).sort((a, b) => a.at - b.at);
  const sales = days.reduce((a, d) => a + d.sales, 0), count = days.reduce((a, d) => a + d.orders, 0);
  const refunds = paid.filter(p => p.refund), byMethod = { cash: 0, card: 0, wallet: 0 }, hours = {}, counts = {};
  paid.forEach(p => { const k = p.refund ? netOf(p) / paidTotal(p) : 1; tendersOf(p).forEach(t => byMethod[t.method] = (byMethod[t.method] || 0) + t.amount * k); const h = new Date(p.at).getHours(); hours[h] = (hours[h] || 0) + netOf(p); });
  orders.filter(o => o.status !== 'cancelled' && ok(o.at || 0)).forEach(o => o.items.forEach(i => { const c = counts[i.dish] ||= { qty: 0 }; c.qty += i.qty; }));
  return {
    sales, count, avg: count ? sales / count : 0, days, byMethod, hours, refunds: refunds.length, refundSum: refunds.reduce((a, p) => a + p.refund.amount, 0),
    cancelled: orders.filter(o => o.status === 'cancelled' && o.items.length && ok(o.at || 0)).length,
    updated: orders.filter(o => (o.changes || []).some(c => ok(c.at))).length,
    waste: orders.flatMap(o => o.changes || []).filter(c => c.waste && ok(c.at)).reduce((a, c) => ({ n: a.n + c.qty, rs: a.rs + c.qty * (c.price || 0) }), { n: 0, rs: 0 }),
    pending: orders.filter(o => !['paid', 'cancelled'].includes(o.status) && (o.status !== 'draft' || o.items.length)).length,
    best: Object.entries(counts).sort((a, b) => b[1].qty - a[1].qty).slice(0, 6), recent: paid.slice().sort((a, b) => b.at - a.at).slice(0, 10),
  };
}
// The dashboard blocks, used by the restaurant's POS dashboard and by the super admin.
// Uses the portal's date filter (DateF in modules.js) when the page has one, else today.
function dashboardHTML(db, opts = {}) {
  const F = typeof DateF !== 'undefined' ? DateF : null, ok = F ? t => F.ok(t) : t => t >= startOfDay();
  const s = rangeStats(db, ok), money = n => rs(Math.round(n));
  const label = !F ? 'today' : F.preset === '1' ? 'today' : F.preset === 'all' ? 'all time' : F.preset === 'custom' ? 'in these dates' : `last ${F.preset} days`;
  const methods = Object.entries(s.byMethod).filter(([, v]) => v > 0), hourly = Object.entries(s.hours).sort((a, b) => a[0] - b[0]);
  const dayRows = s.days.slice(-31).map(d => [d.at === startOfDay() ? '<b>Today</b>' : dayName(d.at), d.sales, money(d.sales)]);
  return `${F ? F.html() : ''}<div class="kpis" style="margin-top:12px">
      <div class="kpi"><small>Sales · ${label}</small><b>${money(s.sales)}</b></div>
      <div class="kpi"><small>Bills · ${label}</small><b>${s.count}</b></div>
      <div class="kpi"><small>Average bill</small><b>${money(s.avg)}</b></div>
      <div class="kpi"><small>Pending now</small><b>${s.pending}</b></div>
      <div class="kpi"><small>Cancelled · ${label}</small><b>${s.cancelled}</b></div>
      <div class="kpi"><small>Refunds · ${label}</small><b>${s.refunds}${s.refunds ? ` <small style="display:inline">${money(s.refundSum)}</small>` : ''}</b></div>
      <div class="kpi"><small>Orders updated · ${label}</small><b>${s.updated}</b></div>
      <div class="kpi"><small>Wastage · ${label}</small><b>${s.waste.n}${s.waste.n ? ` <small style="display:inline">${money(s.waste.rs)}</small>` : ''}</b></div></div>
    <div class="dash-grid">
      <div class="card"><h3>Sales by day</h3><div style="margin-top:12px">${barsHTML(dayRows)}</div>${s.days.length > 31 ? '<p class="small muted" style="margin:8px 0 0">Last 31 days of the range shown.</p>' : ''}</div>
      <div class="card"><h3>Payment methods</h3><div style="margin-top:12px">${barsHTML(methods.map(([m, v]) => [PAY_LABEL[m], v, money(v), m === 'cash' ? 'cash' : '']))}</div>
        <p class="small muted" style="margin:10px 0 0">Tax is ${Math.round(TAX.cash * 100)}% on cash and ${Math.round(TAX.card * 100)}% on card or wallet.</p></div>
      <div class="card"><h3>Best-selling items</h3><div style="margin-top:12px">${barsHTML(s.best.map(([id, c]) => [esc(dish(id).name), c.qty, c.qty + ' sold']))}</div></div>
      <div class="card"><h3>Sales by hour</h3><div style="margin-top:12px">${barsHTML(hourly.map(([h, v]) => [new Date(2000, 0, 1, +h).toLocaleTimeString('en-PK', { hour: 'numeric' }), v, money(v)]))}</div></div>
    </div>
    <p class="small muted" style="margin:8px 0 0">Earlier demo days have day totals only, so payment methods, items and hours cover bills kept in the system.</p>
    <div class="card" style="margin-top:14px"><h3>Recent transactions</h3>${s.recent.map(p => `<div class="line"><div class="grow"><b>${p.inv ? 'INV-' + p.inv : 'Bill ' + p.id} · ${esc(p.label || 'Table bill')}</b><span class="mods">${dayName(p.at)}, ${hhmm(p.at)} · ${tendersOf(p).map(t => PAY_LABEL[t.method]).join(' + ')}${p.by ? ' · ' + esc(p.by) : ''}${p.refund ? ' · refunded' : ''}</span></div><span class="price">${money(netOf(p))}</span>${opts.receipts && p.inv ? `<button class="link" data-act="receipt" data-v="${p.id}">Receipt</button>` : ''}</div>`).join('') || '<p class="muted small">No payments in these dates.</p>'}</div>`;
}
