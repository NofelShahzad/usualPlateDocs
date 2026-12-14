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
// The dashboard blocks, used by the restaurant's POS dashboard and by the super admin.
function dashboardHTML(db, opts = {}) {
  const s = posStats(db), money = n => rs(Math.round(n));
  const methods = Object.entries(s.byMethod).filter(([, v]) => v > 0);
  return `<div class="kpis">
      <div class="kpi"><small>Today's sales</small><b>${money(s.todaySales)}</b></div>
      <div class="kpi"><small>Total sales · 7 days</small><b>${money(s.totalSales)}</b></div>
      <div class="kpi"><small>Total orders · 7 days</small><b>${s.totalOrders}</b></div>
      <div class="kpi"><small>Average order today</small><b>${money(s.avg)}</b></div>
      <div class="kpi"><small>Pending now</small><b>${s.pending}</b></div>
      <div class="kpi"><small>Completed today</small><b>${s.completed}</b></div>
      <div class="kpi"><small>Cancelled today</small><b>${s.cancelled}</b></div>
      <div class="kpi"><small>Refunds today</small><b>${s.refunds}${s.refunds ? ` <small style="display:inline">${money(s.refundSum)}</small>` : ''}</b></div></div>
    <div class="dash-grid">
      <div class="card"><h3>Sales, last 7 days</h3><div style="margin-top:12px">${barsHTML(s.days.map(d => [d.today ? '<b>Today</b>' : dayName(d.at), d.sales, money(d.sales)]))}</div></div>
      <div class="card"><h3>Payment methods today</h3><div style="margin-top:12px">${barsHTML(methods.map(([m, v]) => [PAY_LABEL[m], v, money(v), m === 'cash' ? 'cash' : '']))}</div>
        <p class="small muted" style="margin:10px 0 0">Tax is ${Math.round(TAX.cash * 100)}% on cash and ${Math.round(TAX.card * 100)}% on card or wallet.</p></div>
      <div class="card"><h3>Best-selling items</h3><div style="margin-top:12px">${barsHTML(s.best.map(([id, c]) => [esc(dish(id).name), c.qty, c.qty + ' sold']))}</div></div>
      <div class="card"><h3>Sales by hour today</h3><div style="margin-top:12px">${barsHTML(Object.entries(s.hours).sort((a, b) => a[0] - b[0]).map(([h, v]) => [new Date(2000, 0, 1, +h).toLocaleTimeString('en-PK', { hour: 'numeric' }), v, money(v)]))}</div></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Recent transactions</h3>${s.recent.map(p => `<div class="line"><div class="grow"><b>${p.inv ? 'INV-' + p.inv : 'Bill ' + p.id} · ${esc(p.label || 'Table bill')}</b><span class="mods">${hhmm(p.at)} · ${tendersOf(p).map(t => PAY_LABEL[t.method]).join(' + ')}${p.by ? ' · ' + esc(p.by) : ''}${p.refund ? ' · refunded' : ''}</span></div><span class="price">${money(netOf(p))}</span>${opts.receipts && p.inv ? `<button class="link" data-act="receipt" data-v="${p.id}">Receipt</button>` : ''}</div>`).join('') || '<p class="muted small">No payments yet today.</p>'}</div>`;
}
