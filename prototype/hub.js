/* Customer home after the QR scan: six cards, and the modules behind them
   (Live Order and Order Status reuse the ordering screens in app.js). */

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
  R.visits++; earn(pts, `Bill at table 5 (${rs(grand)})`); return `This bill earned you ${pts} reward points. You now have ${R.points}.`;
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
    ['games', '🎮', 'Games', 'Play while the food cooks'],
    ['rewards', '⭐', 'Rewards', R.phone ? `${R.points} points · ${tier(R.points)}` : 'Earn points every visit'],
    ['review', '💬', 'Review Us', S.reviewed ? 'Thank you for your review' : 'Tell us how it was'],
  ];
  return `<div class="pad stack fade">
    <div class="hero hero-sm"><img src="${IMG('special-karahi')}" alt=""><div><div class="eyebrow" style="color:var(--gold)">Welcome to table 5</div><h1>What would you like to do?</h1></div></div>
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

/* ---------- Games ---------- */
function games() {
  const g = (k, ic, t, sub) => `<button class="hub-card wide" data-act="play" data-v="${k}"><span class="ic" aria-hidden="true">${ic}</span><span><b>${t}</b><small>${sub}${S.won?.[k] ? ' · ✓ Won' : ''}</small></span></button>`;
  return `<div class="pad stack fade"><div class="eyebrow">Games</div><h2 style="font-size:26px">Play while the food cooks</h2>
    <p class="muted small" style="margin:0">Win a game and get ${RULES.game} reward points, once per game each visit.</p>
    ${g('memory', '🃏', 'Karahi Memory', 'Find the 6 matching pairs in as few moves as you can.')}
    ${g('quiz', '❓', 'Desi Food Quiz', '5 quick questions. Get 4 right to win.')}</div>`;
}
function win(kind, text) {
  S.won ||= {};
  if (S.won[kind]) return text + ' Points for this game were already given this visit.';
  S.won[kind] = true; return text + ' ' + earn(RULES.game, kind === 'memory' ? 'Won Karahi Memory' : 'Won Desi Food Quiz');
}
const PAIRS = ['🌶️', '🍗', '🫓', '🍚', '🧅', '🍋'];
function newMemory() {
  const t = [...PAIRS, ...PAIRS].map(e => ({ e, open: false, done: false }));
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
  S.game = { kind: 'memory', tiles: t, first: null, moves: 0, lock: false };
}
function memory() {
  const g = S.game, won = g.tiles.every(t => t.done);
  return `<div class="pad stack fade"><div class="between"><div><div class="eyebrow">Karahi Memory</div><h2 style="font-size:24px">${won ? 'You found them all!' : 'Find the pairs'}</h2></div><span class="pill-lg">${g.moves} moves</span></div>
    <div class="mem">${g.tiles.map((t, i) => `<button class="tile${t.open || t.done ? ' open' : ''}${t.done ? ' done' : ''}" data-act="flip" data-i="${i}" aria-label="${t.open || t.done ? t.e : 'Hidden card'}"${t.done ? ' disabled' : ''}>${t.open || t.done ? t.e : ''}</button>`).join('')}</div>
    ${won ? `<div class="note">${esc(g.msg)}</div><div class="row"><button class="btn btn-primary" style="flex:1" data-act="play" data-v="memory">Play again</button><button class="btn btn-ghost" style="flex:1" data-act="games">More games</button></div>` : ''}</div>`;
}
const QUIZ = [
  ['Karahi gets its name from…', ['The pan it is cooked in', 'A city in Punjab', 'A type of chilli', 'The chef who made it first'], 0],
  ['Which bread is baked on the wall of a tandoor?', ['Paratha', 'Naan', 'Puri', 'Chapati'], 1],
  ['Namak Mandi, famous for its karahi, is in which city?', ['Lahore', 'Karachi', 'Peshawar', 'Quetta'], 2],
  ['Raita is mostly made from…', ['Cream', 'Yogurt', 'Milk', 'Butter'], 1],
  ['Doodh patti chai is made with…', ['Water only', 'Milk, with little or no water', 'Lemon and honey', 'Cold milk and ice'], 1],
];
function quiz() {
  const g = S.game, q = QUIZ[g.i];
  if (!q) return `<div class="pad stack fade" style="text-align:center"><div style="font-size:52px;margin-top:16px">${g.score >= 4 ? '🏆' : '🙂'}</div><h2 style="font-size:26px">${g.score} of ${QUIZ.length} right</h2><p class="muted">${esc(g.msg)}</p>
    <div class="row"><button class="btn btn-primary" style="flex:1" data-act="play" data-v="quiz">Play again</button><button class="btn btn-ghost" style="flex:1" data-act="games">More games</button></div></div>`;
  return `<div class="pad stack fade"><div class="between"><div class="eyebrow">Desi Food Quiz · ${g.i + 1} of ${QUIZ.length}</div><span class="pill-lg">${g.score} right</span></div>
    <h2 style="font-size:22px">${q[0]}</h2>
    <div class="stack">${q[1].map((o, k) => { const st = g.pick == null ? '' : k === q[2] ? ' right' : k === g.pick ? ' wrong' : ''; return `<button class="answer${st}" data-act="answer" data-v="${k}"${g.pick != null ? ' disabled' : ''}>${k === q[2] && g.pick != null ? '✓ ' : ''}${o}</button>`; }).join('')}</div>
    ${g.pick != null ? `<button class="btn btn-primary btn-block" data-act="nextq">${g.i + 1 < QUIZ.length ? 'Next question' : 'See my score'}</button>` : ''}</div>`;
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
const HUB_SCREENS = { home, games, memory, quiz, rewards, review };
const keepY = () => { const y = scrollY; render(); scrollTo(0, y); };
const HUB_ACTS = {
  home: () => { closeSheet(); go('home'); },
  order: () => go(S.people.length ? 'menu' : 'welcome'),
  tostatus: () => go('status'),
  callwaiter: waiterSheet,
  callfor: v => {
    S.waiter = (S.waiter || 0) + 1; S.lastCall = Date.now(); S.lastReason = v;
    callWaiter(5, v); closeSheet(); render();
    toast(S.waiter > 1 ? `Called again (${S.waiter} times): ${v}. A waiter is coming.` : `A waiter is coming with: ${v}`);
  },
  games: () => go('games'),
  play: v => { if (v === 'memory') { newMemory(); go('memory'); } else { S.game = { kind: 'quiz', i: 0, score: 0, pick: null }; go('quiz'); } },
  flip: (v, t) => {
    const g = S.game, i = +t.dataset.i, tile = g.tiles[i];
    if (g.lock || tile.open || tile.done) return;
    tile.open = true;
    if (g.first === null) { g.first = i; return keepY(); }
    const a = g.tiles[g.first]; g.moves++; g.first = null;
    if (a.e === tile.e) {
      a.done = tile.done = true; a.open = tile.open = false;
      if (g.tiles.every(x => x.done)) { g.msg = win('memory', `Done in ${g.moves} moves.`); toast('You won!'); }
      return keepY();
    }
    g.lock = true; keepY();
    setTimeout(() => { a.open = tile.open = false; g.lock = false; if (S.screen === 'memory') keepY(); }, 800);
  },
  answer: v => { const g = S.game; if (g.pick != null) return; g.pick = +v; if (g.pick === QUIZ[g.i][2]) g.score++; keepY(); },
  nextq: () => { const g = S.game; g.i++; g.pick = null; if (g.i === QUIZ.length) g.msg = g.score >= 4 ? win('quiz', 'You know your food!') : 'Get 4 right to win points. Try again!'; render(); },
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
    mutate(db => { db.reviews ||= []; db.reviews.push({ id: (db.reviews.at(-1)?.id || 0) + 1, table: 5, at: Date.now(), name: R.name || S.people[0]?.name || 'Guest', overall: v.overall, food: v.food, service: v.service, clean: v.clean, tags: [...v.tags], text: v.text }); });
    S.reviewed = true; S.rvMsg = earn(RULES.review, 'Review'); go('review'); toast('Thank you for your review');
  },
  google: () => toast("In the live app this opens the restaurant's Google review page"),
};
