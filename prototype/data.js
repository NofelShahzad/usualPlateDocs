/* Shared by the customer app, kitchen screen and POS. */
const TAX = { cash: 0.16, card: 0.08 }; // Punjab demo rates, see business document
const IMG = n => String(n).startsWith('data:image/') ? n : `assets/dishes/${n}.jpg`; // built-in photo name, or an uploaded photo
const hf = (h, f) => [{ l: 'Half', p: h }, { l: 'Full', p: f }];
const one = p => [{ l: 'Regular', p }];
const KARAHI = ['onion', 'garlic', 'coriander', 'green chilli'];

const MENU = [
  { id: 'ck', cat: 'Karahi', name: 'Chicken Koyla Karahi', img: 'chicken-karahi', desc: 'Coal-fired chicken in tomato, ginger and green chilli.', sizes: hf(1299, 2499), spice: true, contains: KARAHI, tags: ['High protein'] },
  { id: 'sk', cat: 'Karahi', name: 'Mutton Shinwari Koyla Karahi', img: 'shinwari-karahi', desc: 'Peshawari style, salt, black pepper and mutton fat.', sizes: hf(2499, 4699), spice: true, contains: ['onion', 'green chilli'], tags: ['High protein', 'Low carb'] },
  { id: 'nk', cat: 'Karahi', name: 'Mutton Namkeen Koyla Karahi', img: 'namkeen-karahi', desc: 'Light, salty karahi with potatoes and whole chillies.', sizes: hf(2499, 4699), spice: true, contains: ['green chilli'], tags: ['High protein'] },
  { id: 'spk', cat: 'Karahi', name: 'Special Mutton Koyla Karahi', img: 'special-karahi', desc: 'House masala, ginger juliennes, slow coal heat.', sizes: hf(2499, 4699), spice: true, contains: KARAHI, allergens: ['dairy'], tags: ['High protein'] },
  { id: 'qk', cat: 'Karahi', name: 'Mutton Qeema Koyla Karahi', img: 'qeema-karahi', desc: 'Hand-chopped mutton mince with green chilli.', sizes: hf(2499, 4699), spice: true, contains: KARAHI, tags: ['High protein', 'Low carb'] },

  { id: 'cp', cat: 'House specials', name: 'Chappli Kabab', img: 'chappli-kabab', desc: 'Flat Peshawari kabab with pomegranate seeds.', sizes: [{ l: 'Beef', p: 699 }, { l: 'Mutton', p: 899 }], spice: true, contains: ['onion', 'coriander', 'green chilli'], allergens: ['egg'], tags: ['High protein'] },
  { id: 'rs', cat: 'House specials', name: 'Mutton Rosh', img: 'mutton-rosh', desc: 'Boiled mutton and broth, Balochi style. Very mild.', sizes: one(1799), contains: ['onion'], tags: ['High protein', 'Low carb'] },
  { id: 'pl', cat: 'House specials', name: 'Afghani Mutton Pulao', img: 'mutton-pulao', desc: 'Kabuli rice with carrots, raisins and soft mutton.', sizes: hf(1299, 2499), contains: ['onion'], allergens: ['nuts'] },
  { id: 'rb', cat: 'House specials', name: 'Shahi Mutton Ribs with Kabuli Pulao', img: 'mutton-ribs', desc: 'Slow-roasted ribs on a bed of pulao.', sizes: hf(2999, 5499), contains: ['onion', 'garlic'], allergens: ['nuts'], tags: ['High protein'] },
  { id: 'st', cat: 'House specials', name: 'Mutton Shahi Tukra', img: 'shahi-tukra', desc: 'Charred mutton pieces with lemon and green chilli.', sizes: hf(2599, 4799), spice: true, contains: ['garlic', 'green chilli'], tags: ['High protein', 'Low carb'] },
  { id: 'sc', cat: 'House specials', name: 'Dumba Shahi Champ', img: 'shahi-champ', desc: 'Khanpuri lamb chops, marinated overnight.', sizes: hf(2599, 4799), spice: true, contains: ['garlic'], allergens: ['dairy'], tags: ['High protein', 'Low carb'] },
  { id: 'sb', cat: 'House specials', name: 'Mutton Dumpukht Salam Bakra', img: 'salam-bakra', desc: 'Whole leg on pulao for the table. Price per kg.', sizes: one(4699), contains: ['onion', 'garlic'], allergens: ['nuts'], tags: ['High protein'] },
  { id: 'sr', cat: 'House specials', name: 'Mutton Shahi Raan', img: 'shahi-raan', desc: 'Roasted leg with rice, raita and chutneys. Per kg.', sizes: one(4699), contains: ['onion', 'garlic'], allergens: ['dairy', 'nuts'], tags: ['High protein'] },

  { id: 'bp', cat: 'BBQ', name: 'BBQ Platter', img: 'bbq-platter', desc: 'Malai boti, tikka, reshmi kabab and chicken piece.', sizes: [{ l: 'Mix for 2', p: 2999 }, { l: 'Mix for 4', p: 5499 }], spice: true, contains: ['garlic', 'coriander'], allergens: ['dairy'], tags: ['High protein', 'Low carb'] },
  { id: 'mb', img: 'malai-boti', cat: 'BBQ', name: 'Malai Boti (10 pcs)', desc: 'Creamy, mild chicken boti off the coals.', sizes: one(1499), contains: ['garlic'], allergens: ['dairy'], tags: ['High protein', 'Low carb'] },
  { id: 'rk', cat: 'BBQ', name: 'Reshmi Kabab (4 pcs)', desc: 'Silky minced chicken seekh.', sizes: one(1299), spice: true, contains: ['onion', 'coriander'], allergens: ['dairy', 'egg'], tags: ['High protein'] },
  { id: 'tb', img: 'tikka-boti', cat: 'BBQ', name: 'Tikka Boti', desc: 'Classic red tikka, smoky and spicy.', sizes: one(1099), spice: true, contains: ['garlic'], allergens: ['dairy'], tags: ['High protein', 'Low carb'] },
  { id: 'cpc', img: 'chicken-piece', cat: 'BBQ', name: 'Chicken Piece', desc: 'Quarter chicken, tandoori masala.', sizes: one(599), spice: true, contains: ['garlic'], allergens: ['dairy'], tags: ['High protein', 'Low carb'] },

  { id: 'dm', cat: 'Daal & sabzi', name: 'Daal Mash', desc: 'White lentils with butter tarka.', sizes: one(499), veg: true, spice: true, contains: ['onion', 'garlic', 'coriander'], allergens: ['dairy'], tags: ['Vegetarian'] },
  { id: 'sz', cat: 'Daal & sabzi', name: 'Mix Sabzi', desc: 'Seasonal vegetables, home style.', sizes: one(399), veg: true, spice: true, contains: ['onion', 'garlic', 'coriander'], tags: ['Vegetarian', 'Vegan', 'Low carb'] },

  { id: 'gn', cat: 'Tandoor', name: 'Garlic Naan', desc: 'Fresh from the tandoor.', sizes: one(149), veg: true, contains: ['garlic', 'coriander'], allergens: ['gluten', 'dairy'], tags: ['Vegetarian'], share: true },
  { id: 'cn', cat: 'Tandoor', name: 'Cheese Naan', desc: 'Stuffed with melted cheese.', sizes: one(599), veg: true, allergens: ['gluten', 'dairy'], tags: ['Vegetarian'], share: true },
  { id: 'rt', cat: 'Tandoor', name: 'Tandoori Roti', desc: 'Whole wheat.', sizes: one(50), veg: true, allergens: ['gluten'], tags: ['Vegetarian', 'Vegan'], share: true },

  { id: 'ra', img: 'raita', cat: 'Sides', name: 'Raita', desc: 'Yogurt with cucumber and mint.', sizes: one(159), veg: true, allergens: ['dairy'], tags: ['Vegetarian'], share: true },
  { id: 'sl', cat: 'Sides', name: 'Fresh Salad', desc: 'Cucumber, tomato, onion, lemon.', sizes: one(200), veg: true, contains: ['onion'], tags: ['Vegetarian', 'Vegan', 'Low carb'], share: true },

  { id: 'mm', cat: 'Drinks', name: 'Mint Margarita', desc: 'Lemon, mint, crushed ice.', sizes: one(299), veg: true, tags: ['Vegetarian', 'Vegan'] },
  { id: 'fl', cat: 'Drinks', name: 'Fresh Lime', desc: 'Sweet or salty.', sizes: [{ l: 'Sweet', p: 249 }, { l: 'Salty', p: 249 }], veg: true, tags: ['Vegetarian', 'Vegan'] },
  { id: 'dp', cat: 'Drinks', name: 'Doodh Patti', desc: 'Strong milk tea.', sizes: one(199), veg: true, allergens: ['dairy'], tags: ['Vegetarian'] },
  { id: 'qh', cat: 'Drinks', name: 'Qehwa', desc: 'Green tea with cardamom.', sizes: one(99), veg: true, tags: ['Vegetarian', 'Vegan', 'Sugar-free'] },

  { id: 'mt', cat: 'Meetha', name: 'Mutanjan', desc: 'Sweet coloured rice with nuts and khoya.', sizes: one(299), veg: true, allergens: ['nuts', 'dairy'], tags: ['Vegetarian'] },
];
const CATS = [...new Set(MENU.map(d => d.cat))];
// The built-in menu is the starting menu. Each restaurant's own menu lives in its data (db.menu = { cats, dishes })
// and is edited in the POS portal's Menu module or by the super admin. applyMenu() puts it in MENU and CATS.
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MENU_DEFAULT = JSON.parse(JSON.stringify(MENU));
const MENU_ALL = []; // every dish ever on this menu, removed ones too, so old orders keep their names
const menuOf = db => (db && db.menu) || { cats: [...new Set(MENU_DEFAULT.map(d => d.cat))], dishes: JSON.parse(JSON.stringify(MENU_DEFAULT)) };
function applyMenu(db) {
  const m = menuOf(db), live = m.dishes.filter(d => !d.gone);
  MENU.splice(0, MENU.length, ...live);
  CATS.splice(0, CATS.length, ...m.cats.filter(c => live.some(d => d.cat === c)));
  MENU_ALL.splice(0, MENU_ALL.length, ...m.dishes, ...MENU_DEFAULT.filter(d => !m.dishes.some(x => x.id === d.id)));
  const o = optsOf(m); ['diet', 'allergy', 'avoid'].forEach(k => OPT[k].splice(0, OPT[k].length, ...o[k]));
}
// Meal preference choices (diet, allergies, leave out) are part of each restaurant's menu: m.opts. Spice stays Mild, Medium, Hot.
const OPT_DEFAULT = { diet: ['Vegetarian', 'Vegan', 'High protein', 'Low carb', 'Sugar-free'], allergy: ['Nuts', 'Dairy', 'Gluten', 'Egg', 'Seafood'], avoid: ['Onion', 'Garlic', 'Coriander', 'Green chilli'] };
const optsOf = m => ({ ...JSON.parse(JSON.stringify(OPT_DEFAULT)), ...((m && m.opts) || {}) });
const OPT = {
  diet: ['Vegetarian', 'Vegan', 'High protein', 'Low carb', 'Sugar-free'],
  allergy: ['Nuts', 'Dairy', 'Gluten', 'Egg', 'Seafood'],
  spice: ['Mild', 'Medium', 'Hot'],
  avoid: ['Onion', 'Garlic', 'Coriander', 'Green chilli'],
};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (n, dec) => 'Rs ' + n.toLocaleString('en-US', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: 2 });
const r2 = n => Math.round(n * 100) / 100;
const initials = name => {
  const w = [...new Intl.Segmenter().segment(name.trim())].map(s => s.segment).join('').split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  const f = [...w[0]][0], l = w.length > 1 ? [...w[w.length - 1]][0] : '';
  return (f + l).toUpperCase();
};
const dish = id => MENU.find(d => d.id === id) || MENU_ALL.find(d => d.id === id) || { id, cat: '', name: 'Removed item', desc: '', sizes: [{ l: 'Regular', p: 0 }], gone: true };
// Changes to an order after it was placed: { at, by, role, kind: 'void' | 'qty' | 'add', dish, size, who, qty, from, to, price, reason, waste }
const ROLE_NAME = { owner: 'owner', manager: 'manager', floor: 'floor manager', customer: 'customer' };
const hm = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function changeText(c, noTime) {
  const n = dish(c.dish).name + (c.size && c.size !== 'Regular' ? ` (${c.size})` : '');
  const what = c.kind === 'void' ? `removed ${c.qty} × ${n}` : c.kind === 'add' ? `added ${c.qty} × ${n}` : `${n} ${c.from} → ${c.to}`;
  return `${noTime ? '' : hm(c.at) + ' · '}${c.by}${c.role && c.role !== 'customer' ? ` (${ROLE_NAME[c.role] || c.role})` : ''}: ${what}${c.who && c.who !== 'Shared' && c.who !== c.by && !/^Guest/.test(c.who) ? ' for ' + c.who : ''}${c.reason ? ' · ' + c.reason : ''}`;
}
const changesHTML = o => (o.changes || []).length ? `<div class="chg"><b>Order updated ${o.changes.length}×</b>${o.changes.map(c => `<div class="k-${c.kind}">${esc(changeText(c))}</div>`).join('')}</div>` : '';
const lc = a => (a || []).map(x => x.toLowerCase());

/* Manager screen settings saved in this browser (tax rates). Menu changes live in each restaurant's data. */
const MGR_KEY = 'up-manager-v1';
function loadMgr() { try { return JSON.parse(localStorage.getItem(MGR_KEY)) || {}; } catch { return {}; } }
function saveMgr(m) { try { localStorage.setItem(MGR_KEY, JSON.stringify(m)); } catch { } }
(function applyMgr() {
  const m = loadMgr();
  if (m.tax) Object.assign(TAX, m.tax);
})();

/* Alert tones, made in the browser (no sound files). Sound is ON by default; staff can mute it.
   Browsers may hold sound back until the first tap or key press on a page: the first one anywhere
   unlocks it. (On a kitchen TV, Chrome started with --autoplay-policy=no-user-gesture-required
   needs no tap at all.) */
const Sound = {
  ctx: null,
  muted: (() => { try { return localStorage.getItem('up-mute') === '1'; } catch { return false; } })(),
  get ready() { return !!this.ctx && this.ctx.state === 'running'; },
  get on() { return !this.muted && this.ready; },
  enable() { try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); return this.ctx.resume(); } catch { } },
  setMuted(m) { this.muted = m; try { localStorage.setItem('up-mute', m ? '1' : '0'); } catch { } },
  play(kind) {
    if (!this.on) return false;
    const seq = { waiter: [[880, 0], [880, .28], [880, .56]], update: [[700, 0]], status: [[523, 0], [659, .15], [784, .3]], order: [[660, 0], [990, .2]] }[kind] || [[660, 0]];
    const t0 = this.ctx.currentTime;
    seq.forEach(([f, d]) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.5, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.24);
      o.connect(g).connect(this.ctx.destination); o.start(t0 + d); o.stop(t0 + d + 0.26);
    });
    return true;
  },
};
Sound.enable(); // try straight away; works where the browser allows it
function soundButton(el) {
  const label = () => {
    el.textContent = Sound.muted ? '🔇 Sound off' : Sound.ready ? '🔔 Sound on' : '🔔 Sound on · tap screen once';
    el.setAttribute('aria-pressed', !Sound.muted); el.classList.toggle('needs-tap', !Sound.muted && !Sound.ready);
  };
  const unlock = async () => { await Sound.enable(); label(); };
  el.addEventListener('click', async e => {
    e.stopPropagation(); const wasReady = Sound.ready; await Sound.enable();
    if (!wasReady && !Sound.muted) { Sound.play('order'); label(); return; } // first tap just unlocks sound
    Sound.setMuted(!Sound.muted); if (!Sound.muted) Sound.play('order'); label();
  });
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  if (Sound.ctx) Sound.ctx.onstatechange = label;
  label();
}
const clock = t => new Date(t).toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
