/* Kitchen display. Reads the shared order store; tap a dish to tick it off, tap the button to move the ticket on. */
{
  const COLS = [['new', 'New'], ['cooking', 'Cooking'], ['ready', 'Ready to serve']];
  const NEXT = { new: ['cooking', 'Start cooking', 'btn-accent'], cooking: ['ready', 'Mark ready', 'btn-go'], ready: ['served', 'Served', 'btn-ghost'] };
  let seen = new Set(DB.orders.map(o => o.id));

  const age = t => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function ticket(o, k) {
    const mins = (Date.now() - o.at) / MIN;
    const cls = o.status === 'ready' ? '' : mins >= 15 ? ' late' : mins >= 10 ? ' warn' : '';
    const al = [...new Set(o.items.flatMap(i => i.allergy.map(a => `${a.toUpperCase()} (${i.who})`)))];
    const [to, label, bcls] = NEXT[o.status];
    return `<article class="tk${cls}" aria-label="${tLabel(o, 1)}">
      <div class="tk-h"><span class="key" title="Press ${k} on the keyboard or bump bar">${k}</span><span class="tn">${tLabel(o)}</span><span class="src">${o.src}</span>${o.updatedAt && Date.now() - o.updatedAt < 5 * MIN ? '<span class="upd">UPDATED</span>' : ''}<span class="age" data-at="${o.at}">${age(o.at)}</span></div>
      ${al.length ? `<div class="tk-al">⚠ ALLERGY: ${esc(al.join(', '))}</div>` : ''}
      <ul>${o.items.map((i, n) => {
        const d = dish(i.dish), m = itemMods(i, d);
        return `<li class="${i.done ? 'done' : ''}"><button data-act="tick" data-id="${o.id}" data-n="${n}" aria-pressed="${!!i.done}">
          <span class="q">${i.qty}×</span><span class="d"><b>${esc(d.name)}</b>${m.length ? `<small class="mod">${esc(m.join(' · '))}</small>` : ''}${i.allergy.length ? `<small class="al">${esc(i.allergy.join(', '))} allergy</small>` : ''}</span>
          <span class="who" title="${esc(i.who)}">${esc(i.who)}</span></button></li>`;
      }).join('')}</ul>
      ${changesHTML(o)}<div class="tk-f"><button class="btn ${bcls}" data-act="move" data-id="${o.id}" data-to="${to}">${label}</button></div></article>`;
  }
  let order = []; const upd = {}, startT = Date.now();
  function render() {
    const live = DB.orders.filter(o => NEXT[o.status]).sort((a, b) => a.at - b.at);
    order = COLS.flatMap(([k]) => live.filter(o => o.status === k)).slice(0, 9);
    document.getElementById('board').innerHTML = COLS.map(([k, t]) => {
      const list = live.filter(o => o.status === k);
      return `<section class="col" aria-label="${t}"><h2>${t} <b>${list.length}</b></h2><div class="list">${list.map(o => ticket(o, order.indexOf(o) + 1 || '·')).join('') || '<div class="empty">Nothing here</div>'}</div></section>`;
    }).join('');
    const fresh = DB.orders.filter(o => !seen.has(o.id));
    DB.orders.forEach(o => { if (o.updatedAt && seen.has(o.id) && o.updatedAt > (upd[o.id] || startT)) { toast(`${tLabel(o, 1)} changed their order`); Sound.play('update'); } if (o.updatedAt) upd[o.id] = o.updatedAt; });
    if (fresh.length) { Sound.play('order'); toast(`New order: ${fresh.map(o => tLabel(o, 1)).join(', ')}${Sound.on || Sound.muted ? '' : ' (tap screen once for sound)'}`); fresh.forEach(o => seen.add(o.id)); }
  }
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3500); }

  // A kitchen screen usually has no touch: a USB keypad or bump bar moves tickets on by number.
  const bump = o => { if (!o) return; const [to, label] = NEXT[o.status]; updateOrder(o.id, x => { x.status = to; }); toast(`${tLabel(o, 1)}: ${label.toLowerCase()}`); };
  document.addEventListener('keydown', e => {
    if (/^[1-9]$/.test(e.key)) bump(order[+e.key - 1]);
    if (e.key === 'f' || e.key === 'F') document.documentElement.requestFullscreen?.().catch(() => { });
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = +b.dataset.id;
    if (b.dataset.act === 'tick') updateOrder(id, o => { const i = o.items[+b.dataset.n]; i.done = !i.done; });
    if (b.dataset.act === 'move') { const o = updateOrder(id, o => { o.status = b.dataset.to; }); toast(`${tLabel(o, 1)}: ${b.textContent.trim().toLowerCase()}`); }
    if (b.dataset.act === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is not allowed here')); }
    if (b.dataset.act === 'reset') { resetDB(); seen = new Set(DB.orders.map(o => o.id)); toast('Demo orders reset'); }
  });
  onDB(render); soundButton(document.getElementById('sound'));
  const tick = () => {
    document.getElementById('clock').textContent = new Date().toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' });
    document.querySelectorAll('.age').forEach(a => a.textContent = age(+a.dataset.at));
  };
  setInterval(tick, 1000); setInterval(render, 30000);
  render(); tick();
}
