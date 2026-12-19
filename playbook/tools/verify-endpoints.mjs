#!/usr/bin/env node
// Checks every saved endpoint in playbook/endpoints/*.json against the running app:
// it sends the endpoint's example request, checks the status code, and checks that every
// JSONPath in "fields" finds something in the real reply. This is the API version of verify-locators.
//
//   node playbook/tools/verify-endpoints.mjs          (all areas)
//   node playbook/tools/verify-endpoints.mjs Cart     (one area)
//
// An endpoint file (one per area, for example Cart.json):
// {
//   "area": "Cart",
//   "setup": "tools/setups/api-login.mjs",          optional; logs in, see that file
//   "endpoints": {
//     "addItem": {
//       "method": "POST", "path": "/api/cart/items", "auth": true,
//       "description": "Adds a product to the cart",
//       "example": { "body": { "sku": "TR2", "quantity": 2 } },
//       "status": 201,
//       "fields": { "total": "$.total", "trQuantity": "$.items[?(@.sku=='TR2')].quantity" },
//       "addedBy": "STORY-006"
//     }
//   }
// }
// "auth": true sends the setup's headers. "verify": false lists the endpoint without calling it.
// Fields are checked in the order they are saved; a field may find several values only if its path uses [*] or a filter.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { query } from '../api/jsonpath.mjs';

const PLAYBOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.PLAYBOOK_SITE || '';
const DIR = path.join(PLAYBOOK, 'endpoints', SITE);
const BASE_URL = process.env.APP_URL || 'http://localhost:4100';

const only = process.argv.slice(2).map(a => a.replace(/\.json$/, ''));
const files = (fs.existsSync(DIR) ? fs.readdirSync(DIR) : []).filter(f => f.endsWith('.json') && (!only.length || only.includes(f.replace(/\.json$/, ''))));
if (!files.length) { console.log(`No endpoint files found in ${path.relative(path.dirname(PLAYBOOK), DIR)}/.`); process.exit(only.length ? 1 : 0); }

try { await fetch(BASE_URL, { signal: AbortSignal.timeout(3000) }); }
catch { console.error(`✗ The app is not answering at ${BASE_URL}. Start it first (the console does this for Live runs).`); process.exit(2); }

const fill = (v, vars) => JSON.parse(JSON.stringify(v ?? null).replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m)));
const short = v => { const s = JSON.stringify(v); return s && s.length > 80 ? `${s.slice(0, 80)}…` : s; };
const many = p => /\[\*\]|\[\?\(/.test(p);

let problems = 0;
for (const file of files) {
  let store;
  try { store = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')); }
  catch (e) { console.log(`\n✗ ${file}: not valid JSON (${e.message})`); problems++; continue; }
  console.log(`\n${store.area || file.replace(/\.json$/, '')}`);

  let ctx = { headers: {}, vars: {} };
  if (store.setup) {
    try {
      const mod = await import(pathToFileURL(path.resolve(PLAYBOOK, store.setup)).href);
      ctx = { headers: {}, vars: {}, ...(await mod.default(BASE_URL)) };
    } catch (e) { console.log(`  ✗ setup ${store.setup} failed: ${e.message}`); problems++; continue; }
  }

  for (const [name, ep] of Object.entries(store.endpoints || {})) {
    const label = `${name}: ${ep.method || '?'} ${ep.path || '?'}`;
    if (!ep.method || !ep.path) { console.log(`  ✗ ${label}: needs "method" and "path"`); problems++; continue; }
    if (ep.verify === false) { console.log(`  • ${label}: not called ("verify": false)`); continue; }
    const ex = fill(ep.example || {}, ctx.vars);
    const url = new URL(fill(ep.path, ctx.vars), BASE_URL);
    for (const [k, v] of Object.entries(ex.query || {})) url.searchParams.set(k, String(v));
    const headers = { Accept: 'application/json', ...(ep.auth ? ctx.headers : {}) };
    if (ex.body !== undefined) headers['Content-Type'] = 'application/json';
    let status, body;
    try {
      const res = await fetch(url, { method: ep.method, headers, body: ex.body === undefined ? undefined : JSON.stringify(ex.body), signal: AbortSignal.timeout(15000) });
      status = res.status;
      const text = await res.text();
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    } catch (e) { console.log(`  ✗ ${label}: request failed (${e.message})`); problems++; continue; }

    const wantStatus = ep.status ?? 200;
    const statusOk = status === wantStatus;
    if (!statusOk) problems++;
    console.log(`  ${statusOk ? '✓' : '✗'} ${label} → ${status}${statusOk ? '' : ` (expected ${wantStatus}): ${short(body)}`}`);
    for (const [field, p] of Object.entries(ep.fields || {})) {
      let found;
      try { found = query(body, p); } catch (e) { console.log(`      ✗ ${field} ${p}: ${e.message}`); problems++; continue; }
      const ok = found.length === 1 || (many(p) && found.length >= 1);
      if (!ok) problems++;
      console.log(`      ${ok ? '✓' : '✗'} ${field} ${p} → ${found.length ? (found.length === 1 ? short(found[0]) : `${found.length} values`) : 'not found'}`);
    }
  }
}
console.log(problems ? `\n${problems} problem(s). Fix the endpoint files (or report what changed in the API).` : '\nAll endpoints OK.');
process.exit(problems ? 1 : 0);
