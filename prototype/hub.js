/* Customer home after the QR scan: six cards, and the modules behind them
   (Live Order and Order Status reuse the ordering screens in app.js). */

// The table comes from the QR code link (index.html?table=7); the demo defaults to table 5.
const TABLE = Math.min(99, Math.max(1, parseInt(new URLSearchParams(location.search).get('table'), 10) || 5));

/* ---------- Rewards: points kept on this phone and on the restaurant's member list ---------- */
const R_KEY = 'up-rewards-v1';
const R = (() => { try { return JSON.parse(localStorage.getItem(R_KEY)); } catch { return null; } })() || { phone: '', name: '', points: 0, visits: 0, history: [], codes: [] };
const RULES = { perRs: 100, game: 10, review: 20, welcome: 50 };
const REWARDS = [[100, 'Free soft drink'], [250, 'Free kheer or gulab jamun'], [500, 'Rs 500 off your bill']];
const tier = p => p >= 1000 ? 'Gold' : p >= 400 ? 'Silver' : 'Bronze';
function saveR(redeemed) {
  try { localStorage.setItem(R_KEY, JSON.stringify(R)); } catch { }
  if (R.phone) mutate(db => {
    db.members ||= [];
    let m = db.members.find(x => x.phone === R.phone);
    if (!m) { m = { phone: R.phone, joined: Date.now(), redeemed: 0 }; db.members.push(m); }
    Object.assign(m, { name: R.name, points: R.points, visits: R.visits, last: Date.now() });
    if (redeemed) m.redeemed++;
  });
}
// Give points; before joining they wait until the customer joins.
function earn(pts, label) {
  if (!R.phone) { S.pending = (S.pending || 0) + pts; return `Join Rewards to keep these ${pts} points.`; }
  R.points += pts; R.history.unshift({ at: Date.now(), label, pts }); saveR(); return `+${pts} reward points.`;
}
function onPaid(grand) {
  const pts = Math.floor(grand / RULES.perRs);
  if (!R.phone) return `Join Rewards next time and this bill earns you ${pts} points.`;
  R.visits++; earn(pts, `Bill at table ${TABLE} (${rs(grand)})`); return `This bill earned you ${pts} reward points. You now have ${R.points}.`;
}

/* ---------- Home ---------- */
function liveStep() {
  const o = API && S.orderId ? DB.orders.find(x => x.id === S.orderId) : null;
  if (o) S.step = { new: 1, cooking: 2, ready: 3, served: 4, paid: 4 }[o.status] ?? S.step;
  return S.sent.length ? (S.step >= 4 ? 'Served. Enjoy your meal!' : STEPS[S.step]) : null;
}
function home() {
  const n = S.cart.reduce((a, c) => a + c.qty, 0), live = liveStep();
  const C = [
    ['order', '🍽️', 'Live Order', n ? `${n} item${n > 1 ? 's' : ''} in your basket` : S.sent.length ? 'Add more dishes' : 'A menu made for your taste'],
    ['callwaiter', '🔔', 'Call Waiter', S.waiter ? `Called ${S.waiter} time${S.waiter > 1 ? 's' : ''} · ${clock(S.lastCall)}` : 'Water, tissues, the bill…'],
    ['tostatus', '⏱️', 'Order Status', live || 'No order yet', live && S.step < 4],
    ['games', '🎮', 'Games', invites().length ? `Table ${invites()[0].from} invited you to play` : 'Tic Tac Toe, even with another table', invites().length > 0],
    ['rewards', '⭐', 'Rewards', R.phone ? `${R.points} points · ${tier(R.points)}` : 'Earn points every visit'],
    ['review', '💬', 'Review Us', S.reviewed ? 'Thank you for your review' : 'Tell us how it was'],
  ];
  return `<div class="pad stack fade">
    <div class="hero hero-sm"><img src="${IMG('special-karahi')}" alt=""><div><div class="eyebrow" style="color:var(--gold)">Welcome to table ${TABLE}</div><h1>What would you like to do?</h1></div></div>
    ${inviteCards()}
    <div class="hub">${C.map(([act, ic, t, sub, on]) => `<button class="hub-card" data-act="${act}"><span class="ic" aria-hidden="true">${ic}</span><b>${t}</b><small>${on ? '<i class="live-dot" aria-hidden="true"></i>' : ''}${esc(sub)}</small></button>`).join('')}</div>
    <p class="small muted">No app, no sign-up. Powered by UsualPlate.</p>
    <p class="small muted">Staff screens for this demo: <a href="kitchen.html">Kitchen</a> · <a href="pos.html">POS</a> · <a href="manager.html">Manager</a></p>
  </div>`;
}

/* ---------- Call Waiter: say what you need, so the waiter brings it on the first trip ---------- */
const REASONS = [['💧', 'Water'], ['🧻', 'Tissues'], ['🥣', 'Extra raita or chutney'], ['🍴', 'Plates or cutlery'], ['🧾', 'The bill'], ['🧽', 'Clean the table'], ['🙋', 'Something else']];
function waiterSheet() {
  openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
    <div class="pad stack" style="padding-top:28px"><h2 style="font-size:24px">Call a waiter</h2>
    <p class="muted small" style="margin-top:4px">Tell us what you need, so the waiter brings it on the first trip.</p>
    ${S.waiter ? `<div class="note">You called ${S.waiter} time${S.waiter > 1 ? 's' : ''}. Last call at ${clock(S.lastCall)} (${esc(S.lastReason)}).</div>` : ''}
    <div class="reasons">${REASONS.map(([i, r]) => `<button class="reason" data-act="callfor" data-v="${r}"><span aria-hidden="true">${i}</span>${r}</button>`).join('')}</div></div>`);
}

/* ---------- Games: Tic Tac Toe against the computer, at the table, or with another table ---------- */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winner = b => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { mark: b[a], line: [a, c, d] }; return b.every(Boolean) ? { mark: 'draw', line: [] } : null; };
const myName = () => R.name || S.people[0]?.name || `Table ${TABLE}`;
const INVITE_MS = 5 * 60 * 1000;
const games_ = () => DB.games || [];
const invites = () => games_().filter(g => g.to === TABLE && g.status === 'invited' && Date.now() - g.at < INVITE_MS);
const match = () => S.match ? games_().find(g => g.id === S.match) : null;
// The computer: wins if it can, usually blocks, likes the centre and corners. Beatable on purpose.
function aiMove(b) {
  const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  const finish = m => free.find(i => { const t = [...b]; t[i] = m; return winner(t)?.mark === m; });
  let i = finish('O');
  if (i === undefined && Math.random() > 0.3) i = finish('X');
  if (i === undefined && !b[4]) i = 4;
  if (i === undefined) { const c = [0, 2, 6, 8].filter(x => !b[x]), pool = c.length && Math.random() > 0.3 ? c : free; i = pool[Math.floor(Math.random() * pool.length)]; }
  return i;
}
function inviteCards() {
  return invites().map(g => `<div class="invite"><span class="ic" aria-hidden="true">📨</span><span class="grow"><b>Table ${g.from} invites you to Tic Tac Toe</b><small>${esc(g.fromName)} wants to play. Expires in ${Math.max(1, Math.ceil((INVITE_MS - (Date.now() - g.at)) / 60000))} min.</small></span>
    <span class="row"><button class="btn btn-sm btn-accent" data-act="accept" data-v="${g.id}">Play</button><button class="btn btn-sm btn-ghost" data-act="decline" data-v="${g.id}">No thanks</button></span></div>`).join('');
}
function games() {
  const out = games_().find(g => g.from === TABLE && g.status === 'invited' && Date.now() - g.at < INVITE_MS);
  const opt = (act, ic, t, sub) => `<button class="hub-card wide" data-act="${act}"><span class="ic" aria-hidden="true">${ic}</span><span><b>${t}</b><small>${sub}</small></span></button>`;
  return `<div class="pad stack fade"><div class="eyebrow">Games</div><h2 style="font-size:26px">Tic Tac Toe</h2>
    <p class="muted small" style="margin:0">Get three in a row. Win and get ${RULES.game} reward points, once each visit${S.won?.ttt ? ' (✓ won today)' : ''}.</p>
    ${inviteCards()}
    ${out ? `<div class="note">Waiting for table ${out.to} to accept your invite… <button class="link" data-act="resume">Open</button></div>` : ''}
    ${opt('vscpu', '🤖', 'Play the computer', 'Quick game while the food cooks.')}
    ${opt('vstable', '👥', 'Play at your table', 'Two players, one phone. Pass it across.')}
    ${opt('challenge', '📨', 'Challenge another table', 'Send an invite. They play from their own phone.')}</div>`;
}
function challengeSheet() {
  openSheet(`<div class="grab"><button class="x" data-act="close" aria-label="Close">×</button></div>
    <div class="pad stack" style="padding-top:28px"><h2 style="font-size:24px">Challenge another table</h2>
    <p class="muted small" style="margin-top:4px">Pick the table. They see your invite on their phone and can say yes or no. Only your table number and first name are shown.</p>
    <div class="tables">${Array.from({ length: 10 }, (_, i) => i + 1).filter(n => n !== TABLE).map(n => `<button class="tbl" data-act="invite" data-v="${n}">Table<b>${n}</b></button>`).join('')}</div></div>`);
}
function newLocal(mode) { S.match = null; S.game = { mode, board: Array(9).fill(''), turn: 'X', start: 'X', score: { X: 0, O: 0, draw: 0 } }; }
function ttt() {
  const m = match(), g = m || S.game;
  if (!g) return games();
  const me = m ? (m.from === TABLE ? 'X' : 'O') : null, other = m ? (me === 'X' ? m.to : m.from) : null;
  const back = `<button class="link" data-act="quitgame">Leave game</button>`;
  if (m && m.status !== 'playing') {
    const msg = { invited: [`Waiting for table ${m.to}…`, 'Your invite is on their phone. The game starts as soon as they accept.'], declined: [`Table ${m.to} said no thanks`, 'Try another table, or play the computer.'], cancelled: ['Invite cancelled', ''], left: [`Table ${other} left the game`, 'Thanks for playing!'] }[m.status] || ['Game over', ''];
    const expired = m.status === 'invited' && Date.now() - m.at >= INVITE_MS;
    return `<div class="pad stack fade" style="text-align:center"><div style="font-size:52px;margin-top:16px">${m.status === 'invited' && !expired ? '⏳' : '🎲'}</div><h2 style="font-size:24px">${expired ? `Table ${m.to} didn't answer` : msg[0]}</h2><p class="muted">${expired ? 'The invite ran out after 5 minutes.' : msg[1]}</p>
      <div class="row"><button class="btn btn-primary" style="flex:1" data-act="quitgame">${m.status === 'invited' && !expired ? 'Cancel invite' : 'Back to games'}</button></div></div>`;
  }
  const names = m ? { X: `${m.fromName} · T${m.from}`, O: `${m.toName} · T${m.to}` } : g.mode === 'cpu' ? { X: 'You', O: 'Computer' } : { X: 'Player X', O: 'Player O' };
  const w = winner(g.board);
  const line = w ? (w.mark === 'draw' ? "It's a draw" : m ? (w.mark === me ? 'You won! 🎉' : `Table ${other} won`) : g.mode === 'cpu' ? (w.mark === 'X' ? 'You won! 🎉' : 'The computer won') : `${names[w.mark]} won! 🎉`)
    : m ? (g.turn === me ? 'Your turn' : `Waiting for table ${other}…`) : g.mode === 'cpu' ? (g.turn === 'X' ? 'Your turn' : 'Computer is thinking…') : `${names[g.turn]}'s turn`;
  const canPlay = !w && (m ? g.turn === me : g.mode !== 'cpu' || g.turn === 'X');
  return `<div class="pad stack fade"><div class="eyebrow">Tic Tac Toe${m ? ` · with table ${other}` : g.mode === 'cpu' ? ' · vs computer' : ' · at your table'}</div>
    <div class="vs"><span class="x${!w && g.turn === 'X' ? ' now' : ''}"><b>X</b>${esc(names.X)}</span><span class="sc">${g.score.X} – ${g.score.O}${g.score.draw ? `<small>${g.score.draw} draw${g.score.draw > 1 ? 's' : ''}</small>` : ''}</span><span class="o${!w && g.turn === 'O' ? ' now' : ''}"><b>O</b>${esc(names.O)}</span></div>
    <h2 style="font-size:22px;text-align:center" aria-live="polite">${line}</h2>
    <div class="ttt">${g.board.map((v, i) => `<button class="cell ${v.toLowerCase()}${w?.line.includes(i) ? ' win' : ''}" data-act="cell" data-i="${i}" aria-label="${v ? v : 'Empty square ' + (i + 1)}"${v || !canPlay ? ' disabled' : ''}>${v}</button>`).join('')}</div>
    ${w ? `<button class="btn btn-primary btn-block" data-act="again">Play again</button>` : ''}
    <div style="text-align:center">${back}</div></div>`;
}
function win(text) {
  S.won ||= {};
  if (S.won.ttt) return text;
  S.won.ttt = true; return text + ' ' + earn(RULES.game, 'Won Tic Tac Toe');
}
function finishLocal() {
  const g = S.game, w = winner(g.board); if (!w) return false;
  g.score[w.mark === 'draw' ? 'draw' : w.mark]++;
  if (g.mode === 'cpu' && w.mark === 'X') toast(win('You beat the computer!'));
  return true;
}
function cpuTurn() {
  const g = S.game; if (!g || g.mode !== 'cpu' || g.turn !== 'O' || winner(g.board)) return;
  setTimeout(() => { if (S.game !== g || S.match) return; g.board[aiMove(g.board)] = 'O'; if (!finishLocal()) g.turn = 'X'; if (S.screen === 'ttt') keepY(); }, 500);
}
// Called on every shared-data update: new invites, and wins in a game with another table.
let seenInv = null;
function gameEvents() {
  const ids = invites().map(g => g.id);
  if (seenInv) ids.filter(id => !seenInv.has(id)).forEach(id => { const g = games_().find(x => x.id === id); Sound.play('update'); toast(`📨 Table ${g.from} invites you to Tic Tac Toe`); });
  seenInv = new Set(ids);
  const m = match(); if (!m) return;
  const w = winner(m.board), me = m.from === TABLE ? 'X' : 'O', key = m.id + ':' + m.round;
  if (w && w.mark === me && S.lastWin !== key) { S.lastWin = key; toast(win(`You beat table ${me === 'X' ? m.to : m.from}!`)); }
}

/* ---------- Rewards screen ---------- */
function rewards() {
  if (!R.phone) return `<div class="pad stack fade"><div class="eyebrow">Rewards</div><h2 style="font-size:26px">Earn points every time you eat here</h2>
    <div class="card"><h3>How you earn</h3><div class="sum"><span>Every Rs ${RULES.perRs} on your bill</span><b>1 point</b></div><div class="sum"><span>Win a game</span><b>${RULES.game} points</b></div><div class="sum"><span>Leave a review</span><b>${RULES.review} points</b></div><div class="sum"><span>Joining today</span><b>${RULES.welcome} points</b></div></div>
    <div class="card"><h3>What points get you</h3>${REWARDS.map(([p, l]) => `<div class="sum"><span>${l}</span><b>${p} points</b></div>`).join('')}</div>
    ${S.pending ? `<div class="note">You already have ${S.pending} points waiting. Join to keep them.</div>` : ''}
    <label class="field"><span>Your name</span><input class="input" id="rn" maxlength="40" autocomplete="given-name" value="${esc(S.people[0]?.name || '')}"></label>
    <label class="field"><span>Mobile number</span><input class="input" id="rp" type="tel" inputmode="numeric" maxlength="13" placeholder="03XX XXXXXXX" autocomplete="tel"></label>
    <button class="btn btn-accent btn-block" data-act="join">Join Rewards</button>
    <p class="small muted">Your number is your card: no app, no password. The restaurant uses it only for your points.</p></div>`;
  const next = REWARDS.find(([p]) => p > R.points), filled = R.visits % 5 || (R.visits ? 5 : 0);
  return `<div class="pad stack fade"><div class="eyebrow">Rewards</div>
    <div class="points"><small>${esc(R.name)} · ${tier(R.points)} member</small><b>${R.points}</b><span>points</span>
      ${next ? `<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${next[0]}" aria-valuenow="${R.points}"><i style="width:${Math.min(100, R.points / next[0] * 100)}%"></i></div><small>${next[0] - R.points} more for ${next[1].toLowerCase()}</small>` : '<small>You can claim any reward below</small>'}</div>
    <div class="card"><h3>Visit card</h3><p class="small muted" style="margin:4px 0 10px">${filled === 5 ? 'This is your 5th visit: your naan is on us today.' : 'Every 5th visit, your naan is on us.'}</p><div class="stamps">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= filled ? 'on' : ''}">${i <= filled ? '✓' : i}</i>`).join('')}</div></div>
    <div class="card"><h3>Claim a reward</h3>${REWARDS.map(([p, l]) => `<div class="line"><div class="grow"><b>${l}</b><span class="mods">${p} points</span></div><button class="btn btn-sm ${R.points >= p ? 'btn-primary' : 'btn-ghost'}" data-act="redeem" data-v="${p}"${R.points >= p ? '' : ' disabled'}>Claim</button></div>`).join('')}</div>
    ${R.codes.length ? `<div class="card"><h3>Your codes</h3><p class="small muted" style="margin:4px 0 6px">Show the code to your waiter.</p>${R.codes.map(c => `<div class="sum"><span>${esc(c.label)}</span><b class="code">${c.code}</b></div>`).join('')}</div>` : ''}
    <div class="card"><h3>History</h3>${R.history.slice(0, 8).map(h => `<div class="sum"><span>${esc(h.label)}<br><small class="muted">${new Date(h.at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}</small></span><b>${h.pts > 0 ? '+' : ''}${h.pts}</b></div>`).join('')}</div>
    <button class="link" data-act="rleave">Not ${esc(R.name)}? Use another number</button></div>`;
}

/* ---------- Review Us: good reviews go on to Google, bad ones reach the manager first ---------- */
const ASPECTS = [['food', 'Food'], ['service', 'Service'], ['clean', 'Cleanliness']];
const RTAGS = ['Tasty food', 'Fast service', 'Friendly staff', 'Clean place', 'Good value', 'Food was cold', 'Slow service', 'Wrong order', 'Too spicy', 'Too expensive'];
function review() {
  const v = S.rv ||= { overall: 0, food: 0, service: 0, clean: 0, tags: [], text: '' };
  if (S.reviewed) return `<div class="pad stack fade" style="text-align:center"><div style="font-size:52px;margin-top:16px">${v.overall >= 4 ? '🙏' : '🤝'}</div><h2 style="font-size:26px">Thank you for your review</h2>
    ${S.rvMsg ? `<p class="small muted" style="margin:0">${esc(S.rvMsg)}</p>` : ''}
    ${v.overall >= 4 ? `<p class="muted">Glad you enjoyed it! Would you share it on Google too? It helps other people find us.</p><button class="btn btn-accent btn-block" data-act="google">Post on Google</button>`
      : `<p class="muted">Sorry it was not great. The manager has your review and will come to your table to put it right.</p>`}
    <button class="btn btn-ghost btn-block" data-act="home">Back to home</button></div>`;
  const stars = (k, label, big) => `<div class="stars${big ? ' big' : ''}" role="radiogroup" aria-label="${label}">${[1, 2, 3, 4, 5].map(n => `<button role="radio" aria-checked="${v[k] === n}" aria-label="${n} star${n > 1 ? 's' : ''}" class="${n <= v[k] ? 'on' : ''}" data-act="star" data-k="${k}" data-v="${n}">★</button>`).join('')}</div>`;
  return `<div class="pad stack fade"><div class="eyebrow">Review Us</div><h2 style="font-size:26px">How was your meal?</h2>
    <div class="card" style="text-align:center">${stars('overall', 'Overall', true)}<p class="small muted" style="margin:6px 0 0">${['Tap a star', 'Very bad', 'Not good', 'Okay', 'Good', 'Excellent!'][v.overall]}</p></div>
    <div class="card">${ASPECTS.map(([k, l]) => `<div class="between rate"><span>${l}</span>${stars(k, l)}</div>`).join('')}</div>
    <div class="group" style="margin-top:0"><h3>What stood out?</h3><div class="chips">${RTAGS.map(t => `<button class="chip" aria-pressed="${v.tags.includes(t)}" data-act="rtag" data-v="${t}">${t}</button>`).join('')}</div></div>
    <label class="field"><span>Anything else? (optional)</span><textarea class="input" id="rtext" rows="3" maxlength="500" placeholder="What should we keep, or change?">${esc(v.text)}</textarea></label>
    <p class="small muted">Your review goes straight to the restaurant manager.${R.phone ? ` You get ${RULES.review} reward points.` : ''}</p></div>`;
}

/* ---------- actions ---------- */
const HUB_SCREENS = { home, games, ttt, rewards, review };
const keepY = () => { const y = scrollY; render(); scrollTo(0, y); };
const HUB_ACTS = {
  home: () => { closeSheet(); go('home'); },
  order: () => go(S.people.length ? 'menu' : 'welcome'),
  tostatus: () => go('status'),
  callwaiter: waiterSheet,
  callfor: v => {
    S.waiter = (S.waiter || 0) + 1; S.lastCall = Date.now(); S.lastReason = v;
    callWaiter(TABLE, v); closeSheet(); render();
    toast(S.waiter > 1 ? `Called again (${S.waiter} times): ${v}. A waiter is coming.` : `A waiter is coming with: ${v}`);
  },
  games: () => go('games'),
  vscpu: () => { newLocal('cpu'); go('ttt'); },
  vstable: () => { newLocal('table'); go('ttt'); },
  challenge: challengeSheet,
  invite: v => {
    const to = +v;
    const id = mutate(db => {
      db.games ||= [];
      db.games.filter(g => g.from === TABLE && g.status === 'invited').forEach(g => g.status = 'cancelled');
      const g = { id: (db.games.at(-1)?.id || 0) + 1, from: TABLE, to, fromName: myName(), toName: '', status: 'invited', at: Date.now(), board: Array(9).fill(''), turn: 'X', start: 'X', round: 1, score: { X: 0, O: 0, draw: 0 } };
      db.games.push(g); return g.id;
    });
    S.match = id; closeSheet(); go('ttt'); toast(`Invite sent to table ${to}`);
  },
  resume: () => { const g = games_().find(x => x.from === TABLE && x.status === 'invited'); if (g) { S.match = g.id; go('ttt'); } },
  accept: v => {
    const ok = mutate(db => { const g = db.games.find(x => x.id === +v); if (!g || g.status !== 'invited') return false; g.status = 'playing'; g.toName = myName(); g.at = Date.now(); return true; });
    if (!ok) return toast('That invite is no longer open');
    S.match = +v; go('ttt'); toast('Game on! They play X and go first.');
  },
  decline: v => { mutate(db => { const g = db.games.find(x => x.id === +v); if (g && g.status === 'invited') g.status = 'declined'; }); toast('Invite declined'); },
  cell: (v, t) => {
    const i = +t.dataset.i, m = match();
    if (m) {
      const me = m.from === TABLE ? 'X' : 'O';
      mutate(db => {
        const g = db.games.find(x => x.id === m.id);
        if (!g || g.status !== 'playing' || g.board[i] || g.turn !== me || winner(g.board)) return;
        g.board[i] = me; g.at = Date.now();
        const w = winner(g.board); if (w) g.score[w.mark === 'draw' ? 'draw' : w.mark]++; else g.turn = me === 'X' ? 'O' : 'X';
      });
      gameEvents(); return keepY();
    }
    const g = S.game; if (!g || g.board[i] || winner(g.board)) return;
    g.board[i] = g.turn;
    if (!finishLocal()) { g.turn = g.turn === 'X' ? 'O' : 'X'; cpuTurn(); }
    keepY();
  },
  again: () => {
    const m = match();
    if (m) { mutate(db => { const g = db.games.find(x => x.id === m.id); if (!g || !winner(g.board)) return; g.board = Array(9).fill(''); g.start = g.start === 'X' ? 'O' : 'X'; g.turn = g.start; g.round++; g.at = Date.now(); }); return keepY(); }
    const g = S.game; g.board = Array(9).fill(''); g.start = g.start === 'X' ? 'O' : 'X'; g.turn = g.start; keepY(); cpuTurn();
  },
  quitgame: () => {
    const m = match();
    if (m) mutate(db => { const g = db.games.find(x => x.id === m.id); if (g && g.status === 'invited') g.status = 'cancelled'; else if (g && g.status === 'playing') g.status = 'left'; });
    S.match = null; S.game = null; go('games');
  },
  rewards: () => go('rewards'),
  join: () => {
    const name = $('#rn').value.trim(), phone = $('#rp').value.replace(/[\s-]/g, '');
    if (!name) { $('#rn').focus(); return toast('Please write your name'); }
    if (!/^03\d{9}$/.test(phone)) { $('#rp').focus(); return toast('Please write a mobile number like 0300 1234567'); }
    Object.assign(R, { phone, name, points: 0, visits: 1, history: [], codes: [] });
    earn(RULES.welcome, 'Welcome bonus');
    if (S.pending) { earn(S.pending, 'Points from this visit'); S.pending = 0; }
    render(); toast(`Welcome, ${name}! You have ${R.points} points.`);
  },
  redeem: v => {
    const p = +v, r = REWARDS.find(x => x[0] === p); if (R.points < p) return;
    const code = 'KK-' + String(Math.floor(1000 + Math.random() * 9000));
    R.points -= p; R.history.unshift({ at: Date.now(), label: r[1], pts: -p }); R.codes.unshift({ code, label: r[1] }); saveR(true);
    keepY(); toast(`${r[1]}: show code ${code} to your waiter`);
  },
  rleave: () => { Object.assign(R, { phone: '', name: '', points: 0, visits: 0, history: [], codes: [] }); try { localStorage.removeItem(R_KEY); } catch { } render(); },
  review: () => go('review'),
  star: (v, t) => { S.rv.text = $('#rtext')?.value ?? S.rv.text; S.rv[t.dataset.k] = +v; if (t.dataset.k === 'overall') ASPECTS.forEach(([k]) => { if (!S.rv[k]) S.rv[k] = +v; }); keepY(); },
  rtag: v => { S.rv.text = $('#rtext')?.value ?? S.rv.text; const a = S.rv.tags; a.includes(v) ? a.splice(a.indexOf(v), 1) : a.push(v); keepY(); },
  sendreview: () => {
    const v = S.rv; v.text = ($('#rtext')?.value || '').trim();
    mutate(db => { db.reviews ||= []; db.reviews.push({ id: (db.reviews.at(-1)?.id || 0) + 1, table: TABLE, at: Date.now(), name: R.name || S.people[0]?.name || 'Guest', overall: v.overall, food: v.food, service: v.service, clean: v.clean, tags: [...v.tags], text: v.text }); });
    S.reviewed = true; S.rvMsg = earn(RULES.review, 'Review'); go('review'); toast('Thank you for your review');
  },
  google: () => toast("In the live app this opens the restaurant's Google review page"),
};
