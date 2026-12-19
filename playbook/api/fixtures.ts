// What every API spec imports instead of '@playwright/test':
//
//   import { test, expect, valueAt } from '../../api/fixtures';
//   test('TC-001 Adding 2 items gives the right total', async ({ api }) => {
//     const token = await api.login('shopper@shoplab.test', 'shoplab-demo');
//     const res = await api.call('POST', '/api/cart/items', { token, body: { sku: 'TR2', quantity: 2 } });
//     expect(res.status).toBe(201);
//     expect(valueAt(res.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2);
//   });
//
// Every request and reply is recorded and attached to the test as "api-calls", so the console's
// report can show what was sent and what came back (the API's version of a screenshot).
// No browser starts for these tests.
import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { valueAt, query } from './jsonpath.mjs';

export { expect, valueAt, query };

export type Reply = { status: number; body: any; headers: Record<string, string> };
export type CallOptions = { body?: unknown; token?: string; headers?: Record<string, string>; query?: Record<string, string | number> };
type Recorded = { method: string; url: string; request?: unknown; status: number; reply: unknown; ms: number };

export class Api {
  readonly calls: Recorded[] = [];
  constructor(readonly request: APIRequestContext) {}

  /** Sends one request and returns its status and JSON body (or text when the reply is not JSON). */
  async call(method: string, path: string, opts: CallOptions = {}): Promise<Reply> {
    const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers || {}) };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const started = Date.now();
    const res = await this.request.fetch(path, {
      method, headers, params: opts.query,
      data: opts.body === undefined ? undefined : opts.body,
      failOnStatusCode: false,
    });
    const text = await res.text();
    let body: any = text;
    try { body = text ? JSON.parse(text) : null; } catch { /* not JSON: keep the text */ }
    // Reports keep requests and replies, but never secrets: tokens and passwords are hidden.
    this.calls.push({ method, url: res.url(), request: hideSecrets(opts.body), status: res.status(), reply: hideSecrets(body), ms: Date.now() - started });
    return { status: res.status(), body, headers: res.headers() };
  }

  /** ShopLab: logs in and returns the token. Fails the test with the reply when login does not work. */
  async login(email: string, password: string): Promise<string> {
    const res = await this.call('POST', '/api/login', { body: { email, password } });
    expect(res.status, `Login failed: ${JSON.stringify(res.body)}`).toBe(200);
    return valueAt(res.body, '$.token');
  }
}

const SECRET = /token|password|secret|authorization|api[-_]?key/i;
function hideSecrets(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(hideSecrets);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET.test(k) && typeof x === 'string' ? '••• hidden' : hideSecrets(x)]));
  }
  return v;
}

export const test = base.extend<{ api: Api }>({
  api: async ({ request }, use, testInfo) => {
    const api = new Api(request);
    await use(api);
    if (api.calls.length) {
      await testInfo.attach('api-calls', { body: JSON.stringify(api.calls, null, 2), contentType: 'application/json' });
    }
  },
});
