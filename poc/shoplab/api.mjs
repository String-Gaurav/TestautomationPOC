// ShopLab's JSON API, under /api. State lives in memory: each login gets a new token with its own
// empty cart, so tests that run at the same time never share a cart.
//
//   POST   /api/login            { email, password }  → 200 { token, user: { email } } | 401
//   GET    /api/products         ?search=text         → 200 { data: [{ sku, name, price }], total }
//   GET    /api/products/:sku                         → 200 { sku, name, price } | 404
//   GET    /api/cart             (token)              → 200 cart | 401
//   POST   /api/cart/items       (token) { sku, quantity } → 201 cart | 400 | 404 | 401
//   DELETE /api/cart/items/:sku  (token)              → 200 cart | 404 | 401
//   DELETE /api/cart             (token)              → 204 | 401
//
// A cart: { items: [{ sku, name, price, quantity, lineTotal }], itemCount, subtotal, vatRate, vat, total, currency }
// Send the token as "Authorization: Bearer <token>". Errors are { error: "message" }.
import crypto from 'node:crypto';
import { seed } from './seed.mjs';

const round = n => Math.round(n * 100) / 100;

export function createApi(on) {
  const sessions = new Map(); // token → { email, cart: Map(sku → quantity) }
  const vatRate = on.has('B01') ? 0.16 : 0.19;
  const qtyField = on.has('AC1') ? 'qty' : 'quantity';
  const product = sku => seed.products.find(p => p.sku === sku);

  function cartBody(cart) {
    const items = [...cart].map(([sku, q]) => {
      const p = product(sku);
      return { sku, name: p.name, price: p.price, [qtyField]: q, lineTotal: round(p.price * q) };
    });
    const subtotal = round(items.reduce((a, i) => a + i.lineTotal, 0));
    const vat = round(subtotal * vatRate);
    return { items, itemCount: [...cart.values()].reduce((a, b) => a + b, 0), subtotal, vatRate, vat, total: round(subtotal + vat), currency: 'EUR' };
  }

  function session(req) {
    const m = String(req.headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
    return m ? sessions.get(m[1]) : undefined;
  }

  // Returns { status, body } or null when the path is not an API route.
  function route(method, pathname, query, body, req) {
    const err = (status, error) => ({ status, body: { error } });

    if (pathname === '/api/login') {
      if (method !== 'POST') return err(405, 'Use POST.');
      const user = Object.values(seed.users).find(u => u.email === body?.email && u.password === body?.password);
      if (!user) return err(401, 'Wrong email or password');
      const token = crypto.randomBytes(16).toString('hex');
      sessions.set(token, { email: user.email, cart: new Map() });
      return { status: 200, body: { token, user: { email: user.email } } };
    }

    if (pathname === '/api/products') {
      if (method !== 'GET') return err(405, 'Use GET.');
      const q = String(query.get('search') || '').toLowerCase();
      const data = seed.products.filter(p => !q || p.name.toLowerCase().includes(q));
      return { status: 200, body: { data, total: data.length } };
    }

    let m = pathname.match(/^\/api\/products\/([\w-]+)$/);
    if (m) {
      if (method !== 'GET') return err(405, 'Use GET.');
      const p = product(m[1]);
      return p ? { status: 200, body: p } : err(404, `No product with sku "${m[1]}"`);
    }

    if (pathname === '/api/cart' || pathname.startsWith('/api/cart/')) {
      const s = session(req);
      if (!s) {
        if (on.has('AB2') && method === 'GET' && pathname === '/api/cart') return { status: 200, body: cartBody(new Map()) };
        return err(401, 'Log in first: send Authorization: Bearer <token>.');
      }
      if (pathname === '/api/cart') {
        if (method === 'GET') return { status: 200, body: cartBody(s.cart) };
        if (method === 'DELETE') { s.cart.clear(); return { status: 204, body: null }; }
        return err(405, 'Use GET or DELETE.');
      }
      if (pathname === '/api/cart/items') {
        if (method !== 'POST') return err(405, 'Use POST.');
        const { sku, quantity } = body || {};
        if (!product(sku)) return err(404, `No product with sku "${sku}"`);
        const minQty = on.has('AB1') ? 0 : 1;
        if (!Number.isInteger(quantity) || quantity < minQty || quantity > 99) return err(400, 'quantity must be a whole number from 1 to 99');
        s.cart.set(sku, (s.cart.get(sku) || 0) + quantity);
        return { status: 201, body: cartBody(s.cart) };
      }
      m = pathname.match(/^\/api\/cart\/items\/([\w-]+)$/);
      if (m) {
        if (method !== 'DELETE') return err(405, 'Use DELETE.');
        if (!s.cart.has(m[1])) return err(404, `"${m[1]}" is not in the cart`);
        s.cart.delete(m[1]);
        return { status: 200, body: cartBody(s.cart) };
      }
    }

    if (pathname.startsWith('/api/')) return err(404, `No API route ${method} ${pathname}`);
    return null;
  }

  return async function handle(req, res, pathname, query) {
    if (pathname !== '/api' && !pathname.startsWith('/api/')) return false;
    let body = null;
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      let raw = '';
      for await (const c of req) { raw += c; if (raw.length > 100_000) break; }
      if (raw) {
        try { body = JSON.parse(raw); }
        catch { send(res, 400, { error: 'The body is not valid JSON.' }); return true; }
      }
    }
    const out = route(req.method, pathname, query, body, req) || { status: 404, body: { error: 'Not found' } };
    send(res, out.status, out.body);
    return true;
  };
}

function send(res, status, body) {
  res.writeHead(status, body == null ? {} : { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body == null ? '' : JSON.stringify(body));
}
