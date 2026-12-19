#!/usr/bin/env node
// Sends one request to the app's API and prints the status, the reply, and every JSONPath in the reply
// with its value. The API scout uses it to see real replies before saving endpoints (the API version of scan.mjs).
//
//   node playbook/tools/api-call.mjs GET /api/products
//   node playbook/tools/api-call.mjs GET /api/products --query='{"search":"rain"}'
//   node playbook/tools/api-call.mjs POST /api/cart/items --setup=tools/setups/api-login.mjs --body='{"sku":"TR2","quantity":2}'
//
// --setup   a setup module (see tools/setups/api-login.mjs); its headers are sent, so the call is logged in
// --body    JSON to send · --query  JSON of query parameters
// --before  JSON list of calls to make first with the same login, for example to fill the cart:
//           --before='[{"method":"POST","path":"/api/cart/items","body":{"sku":"TR2","quantity":1}}]'
// Uses APP_URL (the console sets it), else http://localhost:4100.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PLAYBOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.APP_URL || 'http://localhost:4100';

const pos = [], opts = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([\w-]+)=(.*)$/s);
  if (m) opts[m[1]] = m[2]; else pos.push(a);
}
const fail = msg => { console.error(`✗ ${msg}`); process.exit(2); };
const [method, p] = pos;
if (!method || !p) fail('Usage: node playbook/tools/api-call.mjs <METHOD> <path> [--setup=…] [--body=JSON] [--query=JSON] [--before=JSON]');
if (!/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/i.test(method)) fail(`Unknown method "${method}".`);
if (!p.startsWith('/')) fail('The path must start with /, for example /api/cart.');
const json = (name) => { if (opts[name] === undefined) return undefined; try { return JSON.parse(opts[name]); } catch (e) { fail(`--${name} is not valid JSON: ${e.message}`); } };
const body = json('body'), qs = json('query'), before = json('before') || [];

let headers = {};
if (opts.setup) {
  try { headers = (await (await import(pathToFileURL(path.resolve(PLAYBOOK, opts.setup)).href)).default(BASE_URL)).headers || {}; }
  catch (e) { fail(`setup ${opts.setup} failed: ${e.message}`); }
}

async function send(m, pth, b, q) {
  const url = new URL(pth, BASE_URL);
  for (const [k, v] of Object.entries(q || {})) url.searchParams.set(k, String(v));
  const h = { Accept: 'application/json', ...headers, ...(b !== undefined ? { 'Content-Type': 'application/json' } : {}) };
  let res;
  try { res = await fetch(url, { method: m.toUpperCase(), headers: h, body: b === undefined ? undefined : JSON.stringify(b), signal: AbortSignal.timeout(15000) }); }
  catch (e) { fail(`${m} ${url} failed: ${e.message}. Is the app running at ${BASE_URL}?`); }
  const text = await res.text();
  let parsed = text;
  try { parsed = text ? JSON.parse(text) : null; } catch { /* text */ }
  return { url, status: res.status, body: parsed };
}

for (const c of before) {
  const r = await send(c.method || 'GET', c.path, c.body, c.query);
  console.log(`(before) ${c.method || 'GET'} ${c.path} → ${r.status}`);
}
const r = await send(method, p, body, qs);
console.log(`${method.toUpperCase()} ${r.url.pathname}${r.url.search} → ${r.status}\n`);
console.log(typeof r.body === 'string' ? r.body : JSON.stringify(r.body, null, 2));

// Every JSONPath in the reply, so the scout can copy exact paths.
if (r.body && typeof r.body === 'object') {
  console.log('\nJSONPaths in this reply:');
  const walk = (v, pth) => {
    if (Array.isArray(v)) {
      console.log(`  ${pth}.length = ${v.length}`);
      v.slice(0, 3).forEach((x, i) => walk(x, `${pth}[${i}]`));
      if (v.length > 3) console.log(`  … ${v.length - 3} more items`);
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) walk(x, /^[A-Za-z_$][\w$]*$/.test(k) ? `${pth}.${k}` : `${pth}['${k}']`);
    } else console.log(`  ${pth} = ${JSON.stringify(v)}`);
  };
  walk(r.body, '$');
}
