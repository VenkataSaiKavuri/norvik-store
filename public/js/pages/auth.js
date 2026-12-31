// Sign in / register.
import { h, raw, icon, api, setTitle, toast, setBusy, fieldError, clearErrors, formData } from '../lib.js';
import { setUser } from '../state.js';

export default async function auth({ root, path, query, navigate }) {
  let mode = path === '/register' ? 'register' : 'login';
  const next = query.next ? decodeURIComponent(query.next) : '/account';
  setTitle(mode === 'login' ? 'Sign in' : 'Create account');

  function draw() {
    const login = mode === 'login';
    root.innerHTML = String(h`<section class="wrap auth">
      <div class="auth-img"><img src="/img/site/look-5.jpg" alt="" width="900" height="1125"><div class="auth-quote"><em>“dress sharp,<br>move easy.”</em><span>norvik</span></div></div>
      <div class="auth-card">
        <div class="auth-tabs" role="tablist"><a role="tab" aria-selected="${login}" class="${login ? 'on' : ''}" href="#/login${next !== '/account' ? '?next=' + encodeURIComponent(next) : ''}">sign in</a><a role="tab" aria-selected="${!login}" class="${login ? '' : 'on'}" href="#/register${next !== '/account' ? '?next=' + encodeURIComponent(next) : ''}">create account</a></div>
        <h1>${login ? h`welcome <em>back</em>` : h`join <em>norvik</em>`}</h1>
        <p class="muted">${login ? 'Sign in to track orders, save addresses and keep your wishlist.' : 'Create an account to check out faster and track every order.'}</p>
        <form id="auth-form" novalidate>
          ${login ? '' : h`<div class="field"><label for="a-name">full name</label><input id="a-name" name="name" autocomplete="name" maxlength="80"></div>`}
          <div class="field"><label for="a-email">email</label><input id="a-email" name="email" type="email" autocomplete="email" maxlength="120"></div>
          ${login ? '' : h`<div class="field"><label for="a-phone">mobile number <span class="muted">(optional)</span></label><input id="a-phone" name="phone" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="10-digit number"></div>`}
          <div class="field"><label for="a-pass">password</label><div class="pw"><input id="a-pass" name="password" type="password" autocomplete="${login ? 'current-password' : 'new-password'}" ${raw(login ? '' : 'placeholder="at least 6 characters"')}><button type="button" class="pw-eye" aria-label="Show password" data-eye>${icon('eye', 19)}</button></div></div>
          <button class="btn btn-primary btn-block btn-lg" id="auth-btn">${login ? 'sign in' : 'create account'}</button>
        </form>
        ${login ? h`<div class="demo-box"><b>${icon('sparkle', 16)} demo logins</b><button type="button" data-fill="demo@norvik.com|demo123"><span>customer</span> demo@norvik.com · demo123</button><button type="button" data-fill="admin@norvik.com|admin123"><span>admin</span> admin@norvik.com · admin123</button></div>` : ''}
        <p class="muted sm center">${login ? h`New here? <a class="link" href="#/register">create an account</a>` : h`Already registered? <a class="link" href="#/login">sign in</a>`} · <a class="link" href="#${next.startsWith('/checkout') ? '/checkout' : '/shop'}">${next.startsWith('/checkout') ? 'continue as guest' : 'keep browsing'}</a></p>
      </div></section>`);
    const form = root.querySelector('#auth-form');
    root.querySelector('[data-eye]').addEventListener('click', (e) => { const i = form.elements.password; i.type = i.type === 'password' ? 'text' : 'password'; });
    root.querySelectorAll('[data-fill]').forEach((b) => b.addEventListener('click', () => { const [e, p] = b.dataset.fill.split('|'); form.elements.email.value = e; form.elements.password.value = p; form.elements.password.focus(); }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); clearErrors(form);
      const d = formData(form), btn = root.querySelector('#auth-btn');
      if (mode === 'register' && (d.name || '').trim().length < 2) return fieldError(form, 'name', 'Please enter your name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email || '')) return fieldError(form, 'email', 'Enter a valid email address');
      if (mode === 'register' && d.phone && !/^[6-9]\d{9}$/.test(d.phone)) return fieldError(form, 'phone', 'Enter a valid 10-digit mobile number');
      if (!d.password) return fieldError(form, 'password', 'Please enter your password');
      if (mode === 'register' && d.password.length < 6) return fieldError(form, 'password', 'Use at least 6 characters');
      setBusy(btn, true, mode === 'login' ? 'signing in' : 'creating account');
      try {
        const r = await api.post(mode === 'login' ? '/api/auth/login' : '/api/auth/register', d);
        await setUser(r.user);
        toast(mode === 'login' ? `Welcome back, ${r.user.name.split(' ')[0]}!` : 'Your account is ready — welcome to norvik!');
        if (r.user.role === 'admin' && next === '/account') { navigate('/account'); return; }
        navigate(next.startsWith('/') ? next : '/account');
      } catch (err) { setBusy(btn, false); err.status === 401 ? fieldError(form, 'password', err.message) : err.status === 409 ? fieldError(form, 'email', err.message) : toast(err.message, 'err'); }
    });
  }
  draw();
}
