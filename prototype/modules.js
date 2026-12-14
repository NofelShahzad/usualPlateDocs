/* Menu and HR modules of the UsualPlate portal (prototype). The POS portal (owner, manager) and the
   super admin portal both use them; each page hands over a context:
   { rid, who: {role, name, email}, online, db(), save(fn, what), sheet(html), close(), toast(msg), redraw(), api(method, url, body), localStaff } */
const Modules = { ctx: null };
const ROLE_LABEL = { owner: 'Owner', manager: 'Manager', floor: 'Floor manager', waiter: 'Waiter', cashier: 'Cashier' };
const SHIFT_LIST = ['Morning', 'Evening', 'Night', 'Full day'];
const xBtn = '<div class="grab"><button class="x" data-act="mx-close" aria-label="Close">×</button></div>';
const today = () => dayKey(Date.now());
const dt = t => new Date(t).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const timeOf = t => t ? new Date(t).toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' }) : '–';

/* ================= Date filter (used on lists across the portals) ================= */
const DateF = {
  from: '', to: '', preset: '7',
  set(p) { this.preset = p; const t = today(); this.to = p === 'all' ? '' : t; this.from = p === 'all' ? '' : dayKey(Date.now() - (+p - 1) * 864e5); },
  ok(ts) { const k = dayKey(ts); return (!this.from || k >= this.from) && (!this.to || k <= this.to); },
  html() {
    if (!this.to && this.preset !== 'all' && this.preset !== 'custom') this.set(this.preset);
    return `<div class="datef" role="group" aria-label="Date filter">${[['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All']].map(([k, l]) => `<button class="chip" aria-pressed="${this.preset === k}" data-act="df-p" data-v="${k}">${l}</button>`).join('')}
      <label><span class="small muted">From</span><input class="input" type="date" id="df-from" value="${this.from}" max="${today()}"></label><label><span class="small muted">To</span><input class="input" type="date" id="df-to" value="${this.to}" max="${today()}"></label></div>`;
  },
};

/* ================= Menu ================= */
const MenuMod = {
  st: { cat: '', q: '', edit: null, err: '' },
  menu(ctx) { return JSON.parse(JSON.stringify(menuOf(ctx.db()))); },
  html(ctx) {
    const st = this.st, m = menuOf(ctx.db()), live = m.dishes.filter(d => !d.gone);
    if (st.cat && !m.cats.includes(st.cat)) st.cat = '';
    const q = st.q.trim().toLowerCase();
    const rows = live.filter(d => (!st.cat || d.cat === st.cat) && (!q || (d.name + ' ' + (d.desc || '')).toLowerCase().includes(q)));
    const count = c => live.filter(d => d.cat === c).length;
    return `<div class="report wide stack">
      <div class="kpis"><div class="kpi"><small>Dishes on the menu</small><b>${live.length}</b></div><div class="kpi"><small>Available now</small><b>${live.filter(d => !d.off).length}</b></div>
        <div class="kpi"><small>Sold out</small><b>${live.filter(d => d.off).length}</b></div><div class="kpi"><small>Categories</small><b>${m.cats.length}</b></div></div>
      <div class="mod-bar"><input class="input" id="m-q" type="search" placeholder="Search dishes" value="${esc(st.q)}" aria-label="Search dishes">
        <button class="btn btn-ghost" data-act="m-cats">Categories</button><button class="btn btn-ghost" data-act="m-prefs">Preferences</button><button class="btn btn-primary" data-act="m-new">+ Add dish</button></div>
      <div class="chips"><button class="chip" aria-pressed="${!st.cat}" data-act="m-cat" data-v="">All · ${live.length}</button>${m.cats.map(c => `<button class="chip" aria-pressed="${st.cat === c}" data-act="m-cat" data-v="${esc(c)}">${esc(c)} · ${count(c)}</button>`).join('')}</div>
      <div class="card mtable">${rows.map(d => `<div class="mt-row${d.off ? ' off' : ''}">
          <div class="mimg">${d.img ? `<img class="ph" src="${IMG(d.img)}" alt="">` : `<div class="ph blank">${esc(d.name[0])}</div>`}</div>
          <div class="mt-main"><b>${esc(d.name)}</b><span class="mods">${esc(d.cat)}${d.veg ? ' · Veg' : ''}${d.spice ? ' · Spice level' : ''}${(d.allergens || []).length ? ' · contains ' + esc(d.allergens.join(', ')) : ''}</span>
            <span class="mt-sizes">${d.sizes.map(z => `${esc(z.l)} <b>${rs(z.p)}</b>`).join(' · ')}</span></div>
          <div class="mt-act"><button class="chip${d.off ? ' danger' : ''}" aria-pressed="${!!d.off}" data-act="m-off" data-v="${d.id}" title="Switch between available and sold out">${d.off ? 'Sold out' : 'Available'}</button>
            <button class="btn btn-ghost btn-sm" data-act="m-edit" data-v="${d.id}">Edit</button><button class="btn btn-ghost btn-sm danger-text" data-act="m-del" data-v="${d.id}">Remove</button></div></div>`).join('')
        || `<p class="muted" style="margin:8px 4px">${q ? 'No dish matches that search.' : 'No dishes here yet. Add the first one.'}</p>`}</div>
      <p class="small muted" style="margin:0">Changes show on customer phones, the kitchen screen and the POS straight away. Removed dishes stay in old orders and reports.</p></div>`;
  },
  form(ctx) {
    const e = this.st.edit, m = menuOf(ctx.db());
    const imgs = [...new Set(MENU_DEFAULT.map(d => d.img).filter(Boolean))];
    const checks = (key, list) => `<div class="chips">${list.map(x => `<button type="button" class="chip" aria-pressed="${(e[key] || []).includes(x.toLowerCase())}" data-act="m-tog" data-k="${key}" data-v="${x.toLowerCase()}">${x}</button>`).join('')}</div>`;
    return `${xBtn}<div class="pad stack mform" style="padding-top:24px"><h2 style="font-size:22px">${e.id ? 'Edit dish' : 'Add a dish'}</h2>
      <label class="field"><span>Dish name</span><input class="input" data-mf="name" maxlength="60" value="${esc(e.name)}" placeholder="e.g. Chicken Handi"></label>
      <div class="two"><label class="field"><span>Category</span><select class="input" data-mf="cat">${m.cats.map(c => `<option${c === e.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>Photo (optional)</span><select class="input" data-mf="img"><option value="">No photo</option>${String(e.img || '').startsWith('data:') ? '<option value="__up" selected>Uploaded photo</option>' : ''}${imgs.map(i => `<option value="${i}"${i === e.img ? ' selected' : ''}>${i.replace(/-/g, ' ')}</option>`).join('')}</select></label></div>
      <div class="photo-row">${e.img ? `<img class="ph" src="${IMG(e.img)}" alt="">` : '<div class="ph blank">No photo</div>'}<label class="btn btn-ghost btn-sm">Upload a photo<input type="file" accept="image/*" id="m-file" hidden></label>
        ${e.img ? '<button type="button" class="link" data-act="m-nophoto">Remove photo</button>' : ''}<span class="small muted">Optional. Without a photo the dish shows its first letter.</span></div>
      <label class="field"><span>Short description</span><textarea class="input" data-mf="desc" rows="2" maxlength="140">${esc(e.desc || '')}</textarea></label>
      <div class="field"><span>Sizes and prices</span>${e.sizes.map((z, i) => `<div class="size-row"><input class="input" data-mf="sl" data-i="${i}" value="${esc(z.l)}" placeholder="Size, e.g. Half" aria-label="Size name">
        <input class="input" data-mf="sp" data-i="${i}" type="number" min="1" inputmode="numeric" value="${z.p || ''}" placeholder="Price, Rs" aria-label="Price in rupees">
        <button type="button" class="x" data-act="m-szdel" data-v="${i}" aria-label="Remove size"${e.sizes.length < 2 ? ' disabled' : ''}>×</button></div>`).join('')}
        <button type="button" class="link" data-act="m-szadd" style="align-self:flex-start">+ Add a size</button></div>
      <div class="chips"><button type="button" class="chip" aria-pressed="${!!e.veg}" data-act="m-flag" data-v="veg">Vegetarian</button><button type="button" class="chip" aria-pressed="${!!e.spice}" data-act="m-flag" data-v="spice">Customer picks spice level</button>
        <button type="button" class="chip" aria-pressed="${!!e.share}" data-act="m-flag" data-v="share">Usually shared</button><button type="button" class="chip${e.off ? ' danger' : ''}" aria-pressed="${!!e.off}" data-act="m-flag" data-v="off">Sold out today</button></div>
      <div class="field"><span>Contains (customers can ask to leave out)</span>${checks('contains', optsOf(m).avoid)}</div>
      <div class="field"><span>Allergens (the kitchen gets an alert)</span>${checks('allergens', optsOf(m).allergy)}</div>
      <div class="field"><span>Diet tags</span><div class="chips">${optsOf(m).diet.map(x => `<button type="button" class="chip" aria-pressed="${(e.tags || []).includes(x)}" data-act="m-tag" data-v="${x}">${x}</button>`).join('')}</div></div>
      <p class="small auth-err" role="alert">${esc(this.st.err)}</p>
      <button class="btn btn-primary btn-block" data-act="m-save">${e.id ? 'Save changes' : 'Add to menu'}</button></div>`;
  },
  openForm(ctx) { ctx.sheet(this.form(ctx)); },
  catsSheet(ctx) {
    const m = menuOf(ctx.db()), live = m.dishes.filter(d => !d.gone);
    ctx.sheet(`${xBtn}<div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">Categories</h2><p class="small muted" style="margin:0">The order here is the order customers see. A category can be removed once it has no dishes.</p>
      ${m.cats.map((c, i) => { const n = live.filter(d => d.cat === c).length; return `<div class="cat-row"><input class="input" data-mc="${i}" value="${esc(c)}" maxlength="30" aria-label="Category name">
        <button class="x" data-act="m-cup" data-v="${i}" aria-label="Move up"${i ? '' : ' disabled'}>↑</button><button class="x" data-act="m-cdel" data-v="${i}" aria-label="Remove category" title="${n ? n + ' dishes in it' : 'Remove'}"${n ? ' disabled' : ''}>×</button></div>`; }).join('')}
      <div class="cat-row"><input class="input" id="m-newcat" maxlength="30" placeholder="New category, e.g. Breakfast"><button class="btn btn-primary btn-sm" data-act="m-cadd">Add</button></div>
      <p class="small auth-err" role="alert" id="m-cerr"></p></div>`);
  },
  prefsSheet(ctx) {
    const m = menuOf(ctx.db()), o = optsOf(m), live = m.dishes.filter(d => !d.gone);
    const used = (k, x) => live.filter(d => k === 'diet' ? (d.tags || []).includes(x) : (d[k === 'allergy' ? 'allergens' : 'contains'] || []).includes(x.toLowerCase())).length;
    const G = [['diet', 'Diet', 'Customers pick these; dishes with the same diet tag show first.', 'e.g. Keto'], ['allergy', 'Allergies', 'Dishes that contain one get a warning and a red kitchen alert.', 'e.g. Soy'], ['avoid', 'Leave out', 'Ingredients customers can ask to leave out.', 'e.g. Tomato']];
    ctx.sheet(`${xBtn}<div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">Meal preferences</h2><p class="small muted" style="margin:0">What customers can choose before they order. Renaming or removing one also changes the dishes that use it. Spice stays Mild, Medium, Hot.</p>
      ${G.map(([k, t, sub, ph]) => `<h3 style="margin:10px 0 0">${t}</h3><p class="small muted" style="margin:0">${sub}</p>
        ${o[k].map((x, i) => { const n = used(k, x); return `<div class="cat-row"><input class="input" data-mo="${k}" data-i="${i}" value="${esc(x)}" maxlength="30" aria-label="${t} name"><span class="small muted">${n} dish${n === 1 ? '' : 'es'}</span><button class="x" data-act="m-odel" data-k="${k}" data-v="${i}" aria-label="Remove ${esc(x)}">×</button></div>`; }).join('')}
        <div class="cat-row"><input class="input" id="m-newo-${k}" maxlength="30" placeholder="New, ${ph}"><span></span><button class="btn btn-primary btn-sm" data-act="m-oadd" data-k="${k}">Add</button></div>`).join('')}
      <p class="small auth-err" role="alert" id="m-cerr"></p></div>`);
  },
  // Rename (to = new name) or remove (to = null) a preference choice, in the list and in every dish that uses it.
  renameOpt(mm, k, old, to) {
    mm.opts = optsOf(mm); const list = mm.opts[k], i = list.indexOf(old); if (i < 0) return false;
    if (to == null) list.splice(i, 1); else list[i] = to;
    const f = k === 'diet' ? 'tags' : k === 'allergy' ? 'allergens' : 'contains', key = k === 'diet' ? old : old.toLowerCase(), nk = to == null ? null : k === 'diet' ? to : to.toLowerCase();
    mm.dishes.forEach(d => { const a = d[f]; if (!a || !a.includes(key)) return; d[f] = nk == null ? a.filter(x => x !== key) : a.map(x => x === key ? nk : x); });
    return true;
  },
  saveMenu(ctx, fn, what) { const ok = ctx.save(db => { db.menu = JSON.parse(JSON.stringify(menuOf(db))); return fn(db.menu); }, what); return ok; },
  act(a, el, ctx) {
    const st = this.st, v = el.dataset.v;
    if (a === 'm-cat') { st.cat = v; ctx.redraw(); }
    if (a === 'm-new') { const m = menuOf(ctx.db()); st.err = ''; st.edit = { id: '', name: '', cat: st.cat || m.cats[0], img: '', desc: '', sizes: [{ l: 'Regular', p: 0 }], contains: [], allergens: [], tags: [] }; this.openForm(ctx); }
    if (a === 'm-edit') { st.err = ''; st.edit = JSON.parse(JSON.stringify(menuOf(ctx.db()).dishes.find(d => d.id === v))); this.openForm(ctx); }
    if (a === 'm-nophoto') { st.edit.img = ''; this.openForm(ctx); }
    if (a === 'm-szadd') { st.edit.sizes.push({ l: '', p: 0 }); this.openForm(ctx); }
    if (a === 'm-szdel') { st.edit.sizes.splice(+v, 1); this.openForm(ctx); }
    if (a === 'm-flag') { st.edit[v] = !st.edit[v]; el.setAttribute('aria-pressed', st.edit[v]); el.classList.toggle('danger', v === 'off' && st.edit[v]); }
    if (a === 'm-tog' || a === 'm-tag') {
      const k = a === 'm-tag' ? 'tags' : el.dataset.k, list = st.edit[k] ||= [];
      const i = list.indexOf(v); if (i < 0) list.push(v); else list.splice(i, 1); el.setAttribute('aria-pressed', i < 0);
    }
    if (a === 'm-save') {
      const e = st.edit; e.name = e.name.trim(); e.sizes.forEach(z => { z.l = z.l.trim(); });
      st.err = !e.name ? 'Give the dish a name.' : e.sizes.some(z => !z.l || !(z.p > 0)) ? 'Every size needs a name and a price.' : new Set(e.sizes.map(z => z.l)).size < e.sizes.length ? 'Two sizes have the same name.' : '';
      if (!st.err && menuOf(ctx.db()).dishes.some(d => !d.gone && d.id !== e.id && d.name.toLowerCase() === e.name.toLowerCase())) st.err = 'There is already a dish with this name.';
      if (st.err) return this.openForm(ctx);
      const isNew = !e.id; if (isNew) e.id = 'd' + Date.now().toString(36);
      ['img'].forEach(k => { if (!e[k]) delete e[k]; });
      const ok = this.saveMenu(ctx, m => { const i = m.dishes.findIndex(d => d.id === e.id); if (i < 0) m.dishes.push(e); else m.dishes[i] = e; return true; }, `Menu: ${isNew ? 'added' : 'edited'} ${e.name}`);
      if (ok) { ctx.close(); ctx.toast(isNew ? `${e.name} added to the menu` : `${e.name} saved`); }
    }
    if (a === 'm-off') { const d = menuOf(ctx.db()).dishes.find(x => x.id === v), off = !d.off; if (this.saveMenu(ctx, m => { m.dishes.find(x => x.id === v).off = off; return true; }, `Menu: ${d.name} ${off ? 'sold out' : 'available again'}`)) ctx.toast(`${d.name}: ${off ? 'sold out' : 'available'}`); }
    if (a === 'm-del') {
      const d = menuOf(ctx.db()).dishes.find(x => x.id === v);
      ctx.sheet(`${xBtn}<div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">Remove ${esc(d.name)}?</h2><p class="muted small" style="margin:0">Customers and staff won't see it any more. Orders and reports that already have it keep its name and price.</p>
        <button class="btn btn-accent btn-block" data-act="m-dodel" data-v="${v}">Remove from menu</button><button class="btn btn-ghost btn-block" data-act="mx-close">Keep it</button></div>`);
    }
    if (a === 'm-dodel') { const d = menuOf(ctx.db()).dishes.find(x => x.id === v); if (this.saveMenu(ctx, m => { m.dishes.find(x => x.id === v).gone = true; return true; }, `Menu: removed ${d.name}`)) { ctx.close(); ctx.toast(`${d.name} removed`); } }
    if (a === 'm-cats') this.catsSheet(ctx);
    if (a === 'm-prefs') this.prefsSheet(ctx);
    if (a === 'm-oadd') {
      const k = el.dataset.k, n = $('#m-newo-' + k).value.trim(), o = optsOf(menuOf(ctx.db()));
      if (!n) return; if (o[k].some(x => x.toLowerCase() === n.toLowerCase())) { $('#m-cerr').textContent = `${n} is already there.`; return; }
      if (this.saveMenu(ctx, mm => { mm.opts = optsOf(mm); mm.opts[k].push(n); return true; }, `Menu: new preference ${n}`)) { this.prefsSheet(ctx); ctx.toast(`${n} added`); }
    }
    if (a === 'm-odel') { const k = el.dataset.k, x = optsOf(menuOf(ctx.db()))[k][+v]; if (this.saveMenu(ctx, mm => this.renameOpt(mm, k, x, null), `Menu: removed preference ${x}`)) { this.prefsSheet(ctx); ctx.toast(`${x} removed`); } }
    if (a === 'm-cadd') {
      const n = $('#m-newcat').value.trim(); const m = menuOf(ctx.db());
      if (!n) return; if (m.cats.some(c => c.toLowerCase() === n.toLowerCase())) { $('#m-cerr').textContent = 'That category is already there.'; return; }
      if (this.saveMenu(ctx, mm => { mm.cats.push(n); return true; }, `Menu: new category ${n}`)) { this.catsSheet(ctx); ctx.toast(`${n} added`); }
    }
    if (a === 'm-cup') { const i = +v; this.saveMenu(ctx, mm => { [mm.cats[i - 1], mm.cats[i]] = [mm.cats[i], mm.cats[i - 1]]; return true; }, 'Menu: categories reordered'); this.catsSheet(ctx); }
    if (a === 'm-cdel') { const c = menuOf(ctx.db()).cats[+v]; this.saveMenu(ctx, mm => { mm.cats.splice(+v, 1); mm.dishes.filter(d => d.gone && d.cat === c).forEach(d => { d.cat = mm.cats[0]; }); return true; }, `Menu: removed category ${c}`); this.catsSheet(ctx); }
  },
  input(el, ctx) {
    const e = this.st.edit, k = el.dataset.mf;
    if (el.id === 'm-q') { this.st.q = el.value; ctx.redraw(); return; }
    if (k === 'img' && e) { if (el.value !== '__up') { e.img = el.value; this.openForm(ctx); } return; }
    if (k && e) { if (k === 'sl') e.sizes[+el.dataset.i].l = el.value; else if (k === 'sp') e.sizes[+el.dataset.i].p = +el.value; else e[k] = el.value; }
  },
  change(el, ctx) {
    if (el.id === 'm-file' && el.files[0]) { // shrink to 480 px so it stays small, then keep it with the dish
      const f = el.files[0]; if (!f.type.startsWith('image/')) { this.st.err = 'Pick an image file.'; return this.openForm(ctx); }
      const img = new Image(); img.onload = () => {
        const k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        this.st.edit.img = c.toDataURL('image/jpeg', 0.8); URL.revokeObjectURL(img.src); this.st.err = ''; this.openForm(ctx);
      };
      img.onerror = () => { this.st.err = 'That photo could not be read.'; this.openForm(ctx); };
      img.src = URL.createObjectURL(f); return;
    }
    if (el.dataset.mo) {
      const k = el.dataset.mo, o = optsOf(menuOf(ctx.db())), old = o[k][+el.dataset.i], n = el.value.trim();
      if (!n || n === old) { el.value = old; return; }
      if (o[k].some(x => x !== old && x.toLowerCase() === n.toLowerCase())) { $('#m-cerr').textContent = `${n} is already there.`; el.value = old; return; }
      if (this.saveMenu(ctx, mm => this.renameOpt(mm, k, old, n), `Menu: renamed preference ${old} to ${n}`)) { this.prefsSheet(ctx); ctx.toast('Renamed'); }
      return;
    }
    if (el.dataset.mc == null) return;
    const i = +el.dataset.mc, m = menuOf(ctx.db()), old = m.cats[i], n = el.value.trim();
    if (!n || n === old) { el.value = old; return; }
    if (m.cats.some(c => c.toLowerCase() === n.toLowerCase())) { $('#m-cerr').textContent = 'That category is already there.'; el.value = old; return; }
    this.saveMenu(ctx, mm => { mm.cats[i] = n; mm.dishes.forEach(d => { if (d.cat === old) d.cat = n; }); return true; }, `Menu: renamed ${old} to ${n}`);
    ctx.toast('Category renamed');
  },
};

/* ================= HR ================= */
const HRMod = {
  st: { tab: 'staff', day: '', list: null, rid: '', edit: null, err: '' },
  load(ctx, force) {
    const st = this.st;
    if (!force && st.list && st.rid === ctx.rid) return st.list;
    st.rid = ctx.rid;
    if (!ctx.online) return (st.list = ctx.localStaff || []);
    const r = ctx.api('GET', 'api/hr?r=' + ctx.rid);
    st.list = r.status === 200 ? r.data : [];
    return st.list;
  },
  mayEdit(ctx, s) { return ctx.online && (ctx.who.role !== 'manager' || !['owner', 'manager'].includes(s.role)); },
  att(ctx, day) { return ((ctx.db().attendance || {})[day]) || {}; },
  html(ctx) {
    const st = this.st, list = this.load(ctx); st.day ||= today();
    const tabs = [['staff', 'Staff'], ['attendance', 'Attendance'], ['payroll', 'Payroll']];
    const active = list.filter(s => s.active !== false), att = this.att(ctx, today());
    const head = `<div class="kpis"><div class="kpi"><small>Staff</small><b>${list.length}</b></div><div class="kpi"><small>Active accounts</small><b>${active.length}</b></div>
      <div class="kpi"><small>Clocked in today</small><b>${active.filter(s => att[s.email]?.in && !att[s.email]?.out).length}</b></div>
      <div class="kpi"><small>Monthly salaries</small><b>${rs(active.reduce((a, s) => a + (s.salary || 0), 0))}</b></div></div>
      <nav class="tabs mgr-tabs">${tabs.map(([k, l]) => `<button class="tab" aria-current="${st.tab === k}" data-act="h-tab" data-v="${k}">${l}</button>`).join('')}</nav>`;
    const off = ctx.online ? '' : '<div class="note small">Adding and changing staff accounts needs the demo server (python server.py). Here you see the demo team only.</div>';
    return `<div class="report wide stack">${head}${off}${{ staff: () => this.staffHTML(ctx, list), attendance: () => this.attHTML(ctx, active), payroll: () => this.payHTML(ctx, active) }[st.tab]()}</div>`;
  },
  staffHTML(ctx, list) {
    return `<div class="mod-bar"><span class="small muted" style="flex:1">Everyone signs in with their own email, password and Google Authenticator code.${ctx.who.role === 'manager' ? ' Only the owner can add or change owners and managers.' : ''}</span>
        ${ctx.online ? '<button class="btn btn-primary" data-act="h-new">+ Add staff</button>' : ''}</div>
      <div class="card tscroll"><table class="ov-table"><thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>Shift</th><th>Joined</th><th class="n">Salary / month</th><th>Sign-in</th><th></th></tr></thead><tbody>
      ${list.map(s => `<tr${s.active === false ? ' class="off"' : ''}><td><b>${esc(s.name)}</b><br><span class="small muted">${esc(s.email)}</span></td><td>${ROLE_LABEL[s.role] || s.role}</td><td>${esc(s.phone || '–')}</td><td>${esc(s.shift || '–')}</td><td>${esc(s.joined || '–')}</td>
        <td class="n">${s.salary ? rs(s.salary) : '–'}</td><td>${s.active === false ? '<span class="badge off">Switched off</span>' : s.authenticator ? '<span class="badge">Authenticator on</span>' : '<span class="badge warn">Not set up yet</span>'}</td>
        <td class="nowrap">${this.mayEdit(ctx, s) ? `<button class="btn btn-ghost btn-sm" data-act="h-edit" data-v="${esc(s.email)}">Edit</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  },
  attHTML(ctx, staff) {
    const st = this.st, att = this.att(ctx, st.day), isToday = st.day === today();
    const S = { present: 'Present', late: 'Late', absent: 'Absent', leave: 'Leave', off: 'Day off' };
    return `<div class="mod-bar"><label class="field" style="flex:0 1 220px"><span>Day</span><input class="input" type="date" id="h-day" value="${st.day}" max="${today()}"></label>
        <span class="small muted" style="flex:1;align-self:end">${isToday ? 'Clock people in and out as they arrive and leave.' : 'You can correct an earlier day.'}</span></div>
      <div class="card">${staff.map(s => { const a = att[s.email] || {}; return `<div class="att-row"><div class="grow"><b>${esc(s.name)}</b><span class="mods">${ROLE_LABEL[s.role] || s.role} · ${esc(s.shift || '')} · in ${timeOf(a.in)} · out ${timeOf(a.out)}</span></div>
        <div class="chips">${Object.entries(S).map(([k, l]) => `<button class="chip" aria-pressed="${a.status === k}" data-act="h-mark" data-e="${esc(s.email)}" data-v="${k}">${l}</button>`).join('')}</div>
        ${isToday ? `<div class="row" style="gap:6px">${!a.in ? `<button class="btn btn-primary btn-sm" data-act="h-in" data-e="${esc(s.email)}">Clock in</button>` : !a.out ? `<button class="btn btn-ghost btn-sm" data-act="h-out" data-e="${esc(s.email)}">Clock out</button>` : '<span class="small muted">Done for today</span>'}</div>` : ''}</div>`; }).join('') || '<p class="muted">No active staff.</p>'}</div>`;
  },
  payHTML(ctx, staff) {
    const now = new Date(), ym = today().slice(0, 7), A = ctx.db().attendance || {};
    const days = Object.keys(A).filter(k => k.startsWith(ym));
    const rows = staff.map(s => {
      const c = { present: 0, late: 0, absent: 0, leave: 0, off: 0 }; days.forEach(d => { const st = A[d][s.email]?.status; if (st in c) c[st]++; });
      const worked = c.present + c.late, pay = s.salary ? Math.min(s.salary, Math.round(s.salary / 26 * (worked + c.leave))) : 0;
      return { s, c, worked, pay };
    });
    return `<p class="small muted" style="margin:0">${now.toLocaleString('en-PK', { month: 'long', year: 'numeric' })} so far, from attendance. Estimate only: monthly salary ÷ 26 working days × days worked or on paid leave.</p>
      <div class="card tscroll"><table class="ov-table"><thead><tr><th>Name</th><th>Role</th><th class="n">Salary</th><th class="n">Worked</th><th class="n">Late</th><th class="n">Leave</th><th class="n">Absent</th><th class="n">Pay so far</th></tr></thead><tbody>
      ${rows.map(({ s, c, worked, pay }) => `<tr><td><b>${esc(s.name)}</b></td><td>${ROLE_LABEL[s.role] || s.role}</td><td class="n">${s.salary ? rs(s.salary) : '–'}</td><td class="n">${worked}</td><td class="n">${c.late}</td><td class="n">${c.leave}</td><td class="n">${c.absent}</td><td class="n"><b>${s.salary ? rs(pay) : '–'}</b></td></tr>`).join('')}
      <tr><td colspan="7"><b>Total</b></td><td class="n"><b>${rs(rows.reduce((a, r) => a + r.pay, 0))}</b></td></tr></tbody></table></div>`;
  },
  form(ctx) {
    const e = this.st.edit, isNew = !e.orig, mgr = ctx.who.role === 'manager';
    const roles = Object.keys(ROLE_LABEL).filter(r => !mgr || !['owner', 'manager'].includes(r));
    const self = e.orig && e.orig === ctx.who.email;
    return `${xBtn}<div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">${isNew ? 'Add staff' : 'Edit ' + esc(e.name)}</h2>
      <label class="field"><span>Full name</span><input class="input" data-hf="name" maxlength="40" value="${esc(e.name)}"></label>
      <label class="field"><span>Email (they sign in with it)</span><input class="input" data-hf="email" type="email" value="${esc(e.email)}"${isNew ? '' : ' disabled'} placeholder="name@restaurant.com"></label>
      <div class="two"><label class="field"><span>Role</span><select class="input" data-hf="role"${self ? ' disabled' : ''}>${roles.map(r => `<option value="${r}"${r === e.role ? ' selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></label>
        <label class="field"><span>Shift</span><select class="input" data-hf="shift">${SHIFT_LIST.map(x => `<option${x === e.shift ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>
      <div class="two"><label class="field"><span>Mobile</span><input class="input" data-hf="phone" inputmode="tel" value="${esc(e.phone || '')}" placeholder="0300 1234567"></label>
        <label class="field"><span>Joined on</span><input class="input" data-hf="joined" type="date" value="${esc(e.joined || today())}"></label></div>
      <label class="field"><span>Salary per month, Rs</span><input class="input" data-hf="salary" type="number" min="0" inputmode="numeric" value="${e.salary || ''}"></label>
      ${isNew ? '<p class="small muted" style="margin:0">Demo: the new account\'s password is demo1234. On first sign-in they scan a QR code into Google Authenticator.</p>' : ''}
      <p class="small auth-err" role="alert">${esc(this.st.err)}</p>
      <button class="btn btn-primary btn-block" data-act="h-save">${isNew ? 'Add staff member' : 'Save changes'}</button>
      ${!isNew && !self ? `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-ghost" style="flex:1" data-act="h-active">${e.active === false ? 'Switch account on' : 'Switch account off'}</button>
        <button class="btn btn-ghost" style="flex:1" data-act="h-reset" title="They scan a new QR code at next sign-in">Reset authenticator</button>
        <button class="btn btn-ghost danger-text" style="flex:1" data-act="h-remove">Remove</button></div>` : ''}</div>`;
  },
  post(ctx, op, email, fields) {
    const r = ctx.api('POST', 'api/hr', { r: ctx.rid, op, email, fields });
    if (r.status !== 200) { this.st.err = r.data?.error || 'Could not save'; ctx.sheet(this.form(ctx)); return false; }
    this.load(ctx, true); return true;
  },
  act(a, el, ctx) {
    const st = this.st;
    if (a === 'h-tab') { st.tab = el.dataset.v; ctx.redraw(); }
    if (a === 'h-new') { st.err = ''; st.edit = { orig: '', name: '', email: '', role: 'waiter', shift: 'Evening', phone: '', joined: today(), salary: 0 }; ctx.sheet(this.form(ctx)); }
    if (a === 'h-edit') { st.err = ''; const s = st.list.find(x => x.email === el.dataset.v); st.edit = { ...s, orig: s.email }; ctx.sheet(this.form(ctx)); }
    if (a === 'h-save') {
      const e = st.edit, f = { name: e.name, role: e.role, shift: e.shift, phone: e.phone, joined: e.joined, salary: +e.salary || 0 };
      if (e.orig === ctx.who.email) delete f.role;
      if (this.post(ctx, e.orig ? 'update' : 'add', e.orig || e.email, f)) { ctx.close(); ctx.redraw(); ctx.toast(e.orig ? `${e.name} saved` : `${e.name} added. They can sign in now.`); }
    }
    if (a === 'h-active') { const e = st.edit, on = e.active === false; if (this.post(ctx, 'update', e.orig, { active: on })) { ctx.close(); ctx.redraw(); ctx.toast(`${e.name}: account ${on ? 'on' : 'off, signed out'}`); } }
    if (a === 'h-reset') { const e = st.edit; if (this.post(ctx, 'reset2fa', e.orig, {})) { ctx.close(); ctx.redraw(); ctx.toast(`${e.name} will scan a new QR code at next sign-in`); } }
    if (a === 'h-remove') {
      const e = st.edit;
      ctx.sheet(`${xBtn}<div class="pad stack" style="padding-top:24px"><h2 style="font-size:22px">Remove ${esc(e.name)}?</h2><p class="muted small" style="margin:0">Their account is deleted and they are signed out. Their name stays on past orders and attendance. To stop access for a while, switch the account off instead.</p>
        <button class="btn btn-accent btn-block" data-act="h-doremove">Remove ${esc(e.name)}</button><button class="btn btn-ghost btn-block" data-act="mx-close">Keep</button></div>`);
    }
    if (a === 'h-doremove') { const e = st.edit; if (this.post(ctx, 'remove', e.orig, {})) { ctx.close(); ctx.redraw(); ctx.toast(`${e.name} removed`); } }
    const mark = (email, fn, what) => ctx.save(db => { const at = (db.attendance ||= {}), d = (at[st.day] ||= {}); d[email] = fn({ ...(d[email] || {}) }); return true; }, what);
    const nameOf = e => st.list.find(s => s.email === e)?.name || e;
    if (a === 'h-mark') { const e = el.dataset.e, v = el.dataset.v; if (mark(e, x => ({ ...x, status: v }), `Attendance ${st.day}: ${nameOf(e)} ${v}`)) ctx.redraw(); }
    if (a === 'h-in') { const e = el.dataset.e; if (mark(e, x => ({ ...x, status: x.status === 'late' ? 'late' : 'present', in: Date.now() }), `${nameOf(e)} clocked in`)) { ctx.redraw(); ctx.toast(`${nameOf(e)} clocked in`); } }
    if (a === 'h-out') { const e = el.dataset.e; if (mark(e, x => ({ ...x, out: Date.now() }), `${nameOf(e)} clocked out`)) { ctx.redraw(); ctx.toast(`${nameOf(e)} clocked out`); } }
  },
  input(el) { const k = el.dataset.hf; if (k && this.st.edit) this.st.edit[k] = el.value; },
  change(el, ctx) { if (el.id === 'h-day' && el.value) { this.st.day = el.value > today() ? today() : el.value; ctx.redraw(); } },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'), ctx = Modules.ctx; if (!b || !ctx || b.disabled) return;
  const a = b.dataset.act;
  if (a === 'mx-close') { e.preventDefault(); ctx.close(); return; }
  if (a === 'df-p') { DateF.set(b.dataset.v); ctx.redraw(); }
  if (a.startsWith('m-')) { e.preventDefault(); MenuMod.act(a, b, ctx); }
  if (a.startsWith('h-')) { e.preventDefault(); HRMod.act(a, b, ctx); }
});
document.addEventListener('input', e => { const ctx = Modules.ctx; if (!ctx) return; MenuMod.input(e.target, ctx); HRMod.input(e.target); });
document.addEventListener('change', e => { const ctx = Modules.ctx; if (!ctx) return;
  if (e.target.id === 'df-from' || e.target.id === 'df-to') { DateF[e.target.id.slice(3)] = e.target.value; DateF.preset = 'custom'; ctx.redraw(); return; } MenuMod.change(e.target, ctx); HRMod.change(e.target, ctx); if (e.target.dataset.hf) HRMod.input(e.target); });
