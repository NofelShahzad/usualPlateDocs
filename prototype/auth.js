/* Sign-in for the UsualPlate staff portals (POS and super admin), prototype only.
   Step 1: email and password. Step 2: a 6-digit code from Google Authenticator.
   The first time, the account shows a QR code to scan into the app. */
const Auth = {
  step: 'pw', email: '', err: '', t: null,
  post(url, body) {
    const x = new XMLHttpRequest(); x.open('POST', url, false); x.setRequestHeader('Content-Type', 'application/json'); x.send(JSON.stringify(body));
    let d = {}; try { d = JSON.parse(x.responseText || '{}'); } catch { } return { status: x.status, data: d };
  },
  // o: { el, title, sub, demo (html), online (server running), offline(email, pw) -> session or null, done(session) }
  mount(o) { this.o = o; this.draw(); },
  draw() {
    const o = this.o, A = this, err = `<p class="small auth-err" id="aerr" role="alert">${esc(A.err)}</p>`;
    const head = `<div class="auth-brand"><span class="logo" aria-hidden="true">U</span><b>UsualPlate</b></div>`;
    const codeBox = `<label class="field"><span>6-digit code</span><input class="input otp" id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"></label>${err}
      <button class="btn btn-primary btn-block" data-act="auth-code">Verify and sign in</button>`;
    let body;
    if (A.step === 'pw') body = `<h2>${o.title}</h2><p class="muted small" style="margin:0">${o.sub}</p>
      <label class="field"><span>Email</span><input class="input" id="em" type="email" autocomplete="username" value="${esc(A.email)}" placeholder="you@restaurant.com"></label>
      <label class="field"><span>Password</span><input class="input" id="pw" type="password" autocomplete="current-password"></label>${err}
      <button class="btn btn-primary btn-block" data-act="auth-pw">Sign in</button>${o.demo || ''}`;
    else if (A.step === 'setup') body = `<h2>Set up two-step sign-in</h2>
      <ol class="auth-steps small"><li>Open <b>Google Authenticator</b> on your phone.</li><li>Tap <b>+</b>, then <b>Scan a QR code</b>.</li><li>Scan this code and type the 6-digit code the app shows.</li></ol>
      <div class="qrbig" id="qr" role="img" aria-label="QR code for Google Authenticator"></div>
      <p class="small muted" style="margin:0;text-align:center">Can't scan? In the app choose “Enter a setup key” and type<br><code class="setup-key">${A.t.secret.replace(/(.{4})/g, '$1 ').trim()}</code></p>${codeBox}
      <button class="link" data-act="auth-skip">Skip for this demo</button>`;
    else body = `<h2>Enter your code</h2><p class="muted small" style="margin:0">Open Google Authenticator and type the 6-digit code for <b>UsualPlate (${esc(A.email)})</b>.</p>${codeBox}
      <button class="link" data-act="auth-back">Use another account</button>`;
    o.el.innerHTML = `<div class="login"><div class="card stack auth">${head}${body}</div></div>`;
    if (A.step === 'setup') {
      try { $('#qr').innerHTML = QR.svg(A.t.otpauth); } catch { $('#qr').textContent = 'QR code could not load. Use the setup key below.'; }
    }
    setTimeout(() => ($('#otp') || ($('#em') && !$('#em').value ? $('#em') : $('#pw')))?.focus(), 50);
  },
  finish(s) { this.step = 'pw'; this.err = ''; this.o.done(s); },
  act(a) {
    const A = this, o = A.o;
    if (a === 'auth-pw') {
      A.email = $('#em').value.trim(); const pw = $('#pw').value;
      if (!A.email || !pw) { A.err = 'Enter your email and password.'; return A.draw(); }
      if (!o.online) { const s = o.offline(A.email, pw); if (s) return A.finish(s); A.err = 'Wrong email or password'; return A.draw(); }
      const r = A.post('api/login', { email: A.email, password: pw });
      if (r.status !== 200) { A.err = r.data.error || 'Could not sign in'; return A.draw(); }
      A.t = r.data; A.step = r.data.step; A.err = ''; return A.draw();
    }
    if (a === 'auth-code' || a === 'auth-skip') {
      const r = A.post(a === 'auth-code' ? 'api/login/code' : 'api/login/skip', { ticket: A.t.ticket, code: ($('#otp')?.value || '').replace(/\s/g, '') });
      if (r.status === 200) return A.finish(r.data);
      A.err = r.data.error || 'Could not sign in';
      if (r.status === 401 && /timed out/i.test(A.err)) A.step = 'pw';
      return A.draw();
    }
    if (a === 'auth-back') { A.step = 'pw'; A.err = ''; A.draw(); }
  },
};
try { if (localStorage.getItem('up-side-closed')) document.body.classList.add('side-closed'); } catch { }
document.addEventListener('click', e => { const b = e.target.closest('[data-act^="auth-"]'); if (b) { e.preventDefault(); Auth.act(b.dataset.act); } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (['em', 'pw'].includes(e.target.id)) Auth.act('auth-pw');
  if (e.target.id === 'otp') Auth.act('auth-code');
});
document.addEventListener('input', e => { if (e.target.id === 'otp' && e.target.value.replace(/\D/g, '').length === 6) { e.target.value = e.target.value.replace(/\D/g, ''); Auth.act('auth-code'); } });

/* Portal shell: sidebar menu, signed-in person, menu button on small screens. */
const Portal = {
  out(v) { document.body.classList.toggle('out', v); },
  title(t, ctx) { $('#ptitle').textContent = t; $('#pctx').textContent = ctx || ''; },
  me(name, line, email) {
    $('#who').innerHTML = `<div class="me"${email ? ` title="${esc(email)}"` : ''}><span class="av" aria-hidden="true">${esc(name[0] || '?')}</span><div><b>${esc(name)}</b><small>${esc(line)}</small></div><button data-act="logout">Sign out</button></div>`;
  },
  // Demo accounts, shown on the sign-in card; a tap fills the form.
  demo(list, pw) {
    return `<details class="note small"><summary><b>Demo accounts</b> (password ${pw})</summary><div class="demo-acc" style="margin-top:8px">${list.map(([e, l]) => `<button type="button" data-act="auth-fill" data-v="${e}"><span>${l}</span><code>${e}</code></button>`).join('')}</div></details>`;
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  // Wide screens: the sidebar folds away and stays that way (remembered). Narrow screens: it slides over the page.
  if (b.dataset.act === 'menu') { if (innerWidth > 1024) { const c = document.body.classList.toggle('side-closed'); try { localStorage.setItem('up-side-closed', c ? '1' : ''); } catch { } } else document.body.classList.toggle('menu-open'); }
  else if (b.closest('.side')) document.body.classList.remove('menu-open');
  if (b.dataset.act === 'auth-fill') { $('#em').value = b.dataset.v; $('#pw').value = 'demo1234'; $('#pw').focus(); }
});
