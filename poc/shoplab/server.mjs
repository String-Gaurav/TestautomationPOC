// Mini ShopLab: Login, Products, Cart and a Checkout stub. Every element a test can touch
// carries data-gt (the hidden answer key). Switches change the markup on purpose.
import http from 'node:http';
import { seed } from './seed.mjs';
import { activeSwitches, SWITCHES } from './switches.mjs';
import { createApi } from './api.mjs';

const PORT = Number(process.env.SHOPLAB_PORT || 4100);
const { release, on } = activeSwitches();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = n => `€${n.toFixed(2)}`;

const STYLE = `
  body{font-family:system-ui,sans-serif;margin:0;background:#f6f7f9;color:#1b2330}
  header{display:flex;gap:16px;align-items:center;padding:12px 24px;background:#fff;border-bottom:1px solid #dde1e6}
  header .logo{font-weight:700;text-decoration:none;color:#1b2330;margin-right:auto}
  main{max-width:880px;margin:24px auto;padding:0 24px}
  .btn{padding:8px 14px;border-radius:6px;border:1px solid #3b6fd8;background:#e8f0fe;cursor:pointer;font:inherit;text-decoration:none;color:#1b2330;display:inline-block}
  .btn-primary,.button--main{background:#3b6fd8;color:#fff}
  .btn-danger{border-color:#d04545;background:#fdecec}
  .btn-link{border:none;background:none;color:#3b6fd8}
  .field{display:flex;flex-direction:column;gap:4px;margin-bottom:12px;max-width:320px}
  .field input{padding:8px;border:1px solid #98a1ac;border-radius:6px}
  .form-actions{display:flex;gap:8px;margin-top:12px}
  .form-error{color:#d04545;margin-top:12px}
  .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
  .product-card{background:#fff;border:1px solid #dde1e6;border-radius:10px;padding:16px}
  .badge{background:#3b6fd8;color:#fff;border-radius:10px;padding:1px 7px;font-size:12px}
  .cart-layout{display:flex;gap:24px;align-items:flex-start}
  table{background:#fff;border-collapse:collapse;flex:1} td,th{padding:8px 12px;border-bottom:1px solid #dde1e6;text-align:left}
  .summary{background:#fff;border:1px solid #dde1e6;border-radius:10px;padding:16px;min-width:220px}
  [role=dialog]{background:#fff;border:2px solid #d04545;border-radius:10px;padding:16px;margin-top:16px;max-width:360px}
  .toast{position:fixed;bottom:16px;right:16px;background:#1b2330;color:#fff;padding:8px 14px;border-radius:6px}
  .release{font-size:12px;color:#5a6473}`;

// Shared client code: cart and login state live in localStorage, so each browser context is isolated.
const CLIENT = `
  const CART_KEY = 'shoplab.cart', USER_KEY = 'shoplab.user';
  const getCart = () => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; } };
  const setCart = c => { localStorage.setItem(CART_KEY, JSON.stringify(c)); renderBadge(); };
  function renderBadge() {
    const n = Object.values(getCart()).reduce((a, b) => a + b, 0);
    document.querySelector('[data-gt="app.cartCount"]').textContent = String(n);
  }
  function renderAccount() {
    const slot = document.getElementById('account-slot');
    slot.innerHTML = localStorage.getItem(USER_KEY)
      ? '<button id="account-menu" class="btn btn-link" data-gt="app.account">Account</button>'
      : '<a href="/login" class="header-link" data-gt="app.myAccount">My account</a>';
  }
  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('data-gt', 'app.toast'); t.textContent = text;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2500);
  }
  renderBadge(); renderAccount();`;

function layout(title, body, script = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ShopLab</title><style>${STYLE}</style></head><body>
<header>
  <a href="/products" class="logo" data-gt="app.logo">ShopLab</a>
  <a href="/products" class="nav-link" data-gt="app.nav.products">Products</a>
  <a href="/cart" class="nav-link" data-gt="app.nav.cart">Cart <span class="badge" data-testid="cart-count" aria-label="Items in cart" data-gt="app.cartCount">0</span></a>
  <span id="account-slot"></span>
  <span class="release">release ${esc(release)}</span>
</header>
<main>${body}</main>
<script>window.SHOPLAB = ${JSON.stringify({ products: seed.products, demoCart: seed.demoCart, vatRate: on.has('B01') ? 0.16 : 0.19 })};${CLIENT}${script}</script>
</body></html>`;
}

function loginPage(query) {
  const remember = on.has('X01') ? '' : `
    <div class="field-inline"><input type="checkbox" id="remember" data-gt="login.remember"> <label for="remember">Remember me</label></div>`;
  const email = on.has('CX2')
    ? `<label for="email">E-mail address</label>
      <input id="email" name="email" type="email" placeholder="you@example.com" data-gt="login.email">`
    : `<label for="email">Email</label>
      <input id="email" name="email" type="email" placeholder="you@example.com" data-testid="login-email" data-gt="login.email">`;
  const submit = on.has('CX1')
    ? `<button id="submit-btn" class="btn btn-primary btn-lg" data-testid="signin-submit" type="submit" data-gt="login.submit">Sign in</button>
      <button id="login-passkey" type="button" class="btn btn-secondary" data-testid="login-passkey" data-gt="login.passkey">Log in with passkey</button>`
    : `<button id="login-btn" class="btn btn-primary btn-lg" data-testid="${on.has('A06') ? 'signin-submit' : 'login-submit'}" type="submit" data-gt="login.submit">Log in</button>`;
  const sso = `<button type="button" class="btn btn-secondary" data-testid="login-sso" data-gt="login.sso">Continue with SSO</button>`;
  const expired = query.get('expired') ? `<p role="alert" data-gt="sys.expired">Your session expired. Please log in again.</p>` : '';
  const body = `<h1 data-gt="login.heading">Log in</h1>${expired}
  <form id="login-form" novalidate>
    <div class="field">${email}</div>
    <div class="field"><label for="password">Password</label>
      <input id="password" name="password" type="password" data-testid="login-password" data-gt="login.password"></div>${remember}
    <div class="form-actions">
      ${on.has('CX6') ? `${sso}\n      ${submit}` : `${submit}\n      ${sso}`}
    </div>
    <div role="alert" class="form-error" data-testid="login-error" data-gt="login.error" hidden></div>
  </form>`;
  const script = `
  const USERS = ${JSON.stringify(Object.values(seed.users))};
  document.getElementById('login-form').addEventListener('submit', e => {
    e.preventDefault();
    const email = document.getElementById('email').value, password = document.getElementById('password').value;
    if (USERS.some(u => u.email === email && u.password === password)) {
      localStorage.setItem(USER_KEY, email); location.href = '/products';
    } else if (!${on.has('CX9')}) {
      const err = document.querySelector('[data-gt="login.error"]'); err.textContent = 'Wrong email or password'; err.hidden = false;
    }
  });`;
  return layout('Log in', body, script);
}

function productsPage() {
  const addClass = on.has('A05') || on.has('CX3') ? 'cart-add' : 'add-to-cart';
  const products = on.has('CX3') ? [...seed.products].reverse() : seed.products;
  const cards = products.map(p => `
    <article class="product-card" data-testid="product-card" data-sku="${p.sku}" data-gt="plp.card">
      <h3 class="product-name" data-gt="plp.card.name">${esc(p.name)}</h3>
      <p class="price" data-gt="plp.card.price">${money(p.price)}</p>
      <button class="btn ${addClass}" data-gt="plp.card.add">Add to cart</button>
    </article>`).join('');
  // CX5: the grid arrives 3.5 s after the page loads, like a slow product API.
  const slow = on.has('CX5');
  const body = `<h1 data-gt="plp.heading">Products</h1><div class="grid" id="grid">${slow ? '<p>Loading…</p>' : cards}</div>`;
  const script = `
  function wire() {
    document.querySelectorAll('[data-gt="plp.card.add"]').forEach(b => b.addEventListener('click', () => {
      const sku = b.closest('[data-sku]').dataset.sku, c = getCart();
      c[sku] = (c[sku] || 0) + 1; setCart(c); toast('Added to cart');
    }));
  }
  ${slow ? `setTimeout(() => { document.getElementById('grid').innerHTML = ${JSON.stringify(cards)}; wire(); }, 3500);` : 'wire();'}`;
  return layout('Products', body, script);
}

function cartPage() {
  const checkout = on.has('A16')
    ? `<a href="/checkout" id="go-checkout" class="button button--main" data-testid="proceed" data-gt="cart.checkout">Proceed to checkout</a>`
    : on.has('CX4')
      ? `<button type="button" onclick="location.href='/checkout'" id="checkout-btn" class="btn btn-primary" data-testid="go-checkout" data-gt="cart.checkout">Proceed to checkout</button>`
      : `<a href="/checkout" id="checkout-btn" class="btn btn-primary" data-testid="checkout" data-gt="cart.checkout">Proceed to checkout</a>`;
  const yes = on.has('CX8') ? 'Yes, clear everything' : 'Yes, empty cart';
  const keep = on.has('CX8') ? 'Keep my cart' : 'Keep items';
  const confirmBtn = `<button class="btn btn-danger" data-gt="cart.empty.confirm">${yes}</button>`;
  const keepBtn = `<button class="btn btn-secondary" data-gt="cart.empty.keep">${keep}</button>`;
  const empty = on.has('D05')
    ? `<button id="clear-cart" class="btn btn-danger" data-testid="clear-cart" data-gt="cart.empty">Clear cart</button>`
    : `<button id="empty-cart" class="btn btn-danger" data-testid="empty-cart" data-gt="cart.empty">Empty cart</button>`;
  const body = `<h1 data-gt="cart.heading">Your cart</h1>
  <div id="cart-full" class="cart-layout">
    <table data-gt="cart.table"><thead><tr><th>Product</th><th>Qty</th><th>Total</th></tr></thead><tbody id="rows"></tbody></table>
    <aside class="summary" data-gt="cart.summary">
      <h2>Order summary</h2>
      <p>Subtotal: <span data-testid="summary-subtotal" data-gt="cart.summary.subtotal"></span></p>
      <p>VAT 19%: <span data-testid="summary-vat" data-gt="cart.summary.vat"></span></p>
      <p>Total: <strong data-testid="summary-total" aria-label="Order total" data-gt="cart.summary.total"></strong></p>
      ${checkout}
    </aside>
  </div>
  <p id="cart-actions">${empty}</p>
  <div role="dialog" aria-label="Empty cart?" id="empty-modal" data-gt="cart.empty.modal" hidden>
    <p>Remove all items from your cart?</p>
    ${on.has('CX8') ? `${keepBtn}\n    ${confirmBtn}` : `${confirmBtn}\n    ${keepBtn}`}
  </div>
  <p class="empty-state" data-gt="cart.emptyState" hidden>Your cart is empty</p>`;
  const script = `
  if (new URLSearchParams(location.search).get('seed') === 'demo') setCart(window.SHOPLAB.demoCart);
  const money = n => '€' + n.toFixed(2);
  function renderCart() {
    const cart = getCart(), items = Object.entries(cart).filter(([, q]) => q > 0);
    const full = items.length > 0;
    document.getElementById('cart-full').hidden = !full;
    document.getElementById('cart-actions').hidden = !full;
    document.querySelector('[data-gt="cart.emptyState"]').hidden = full;
    let subtotal = 0;
    document.getElementById('rows').innerHTML = items.map(([sku, q]) => {
      const p = window.SHOPLAB.products.find(x => x.sku === sku); subtotal += p.price * q;
      return '<tr class="cart-row" data-sku="' + sku + '" data-gt="cart.row"><td>' + p.name + '</td><td>' + q + '</td><td>' + money(p.price * q) + '</td></tr>';
    }).join('');
    const vat = Math.round(subtotal * window.SHOPLAB.vatRate * 100) / 100;
    document.querySelector('[data-gt="cart.summary.subtotal"]').textContent = money(subtotal);
    document.querySelector('[data-gt="cart.summary.vat"]').textContent = money(vat);
    document.querySelector('[data-gt="cart.summary.total"]').textContent = money(subtotal + vat);
  }
  const modal = document.getElementById('empty-modal');
  document.querySelector('[data-gt="cart.empty"]').addEventListener('click', () => { modal.hidden = false; });
  document.querySelector('[data-gt="cart.empty.keep"]').addEventListener('click', () => { modal.hidden = true; });
  document.querySelector('[data-gt="cart.empty.confirm"]').addEventListener('click', () => { modal.hidden = true; setCart({}); renderCart(); });
  renderCart();`;
  return layout('Cart', body, script);
}

function checkoutPage() {
  return layout('Checkout', `<h1 data-gt="co.heading">Checkout</h1><p data-gt="co.step">Step 1 of 4: Address</p>`);
}

const routes = {
  '/': () => ({ status: 302, headers: { Location: '/products' } }),
  '/login': loginPage,
  '/products': productsPage,
  '/cart': cartPage,
  '/checkout': checkoutPage,
  '/health': () => ({ status: 200, type: 'text/plain', body: 'ok' }),
  '/__lab': () => ({ status: 200, type: 'application/json',
    body: JSON.stringify({ release, switches: [...on].map(id => ({ id, ...SWITCHES[id] })) }, null, 2) }),
};

const handleApi = createApi(on);

http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://x');
  if (await handleApi(req, res, pathname, searchParams)) return;
  // CX7: the session "expired", so the cart sends the browser to Login.
  if (pathname === '/cart' && on.has('CX7')) { res.writeHead(302, { Location: '/login?expired=1' }); res.end(); return; }
  const route = routes[pathname];
  if (!route) { res.writeHead(404, { 'Content-Type': 'text/html' }); res.end(layout('Not found', '<h1>Page not found</h1>')); return; }
  const out = route(searchParams);
  if (typeof out === 'string') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(out); return; }
  res.writeHead(out.status, { 'Content-Type': out.type || 'text/html', ...(out.headers || {}) });
  res.end(out.body || '');
}).listen(PORT, () => {
  console.log(`ShopLab ${release} on http://localhost:${PORT} (switches: ${[...on].join(', ') || 'none'})`);
});
