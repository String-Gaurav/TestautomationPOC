// Client for playbook/endpoints/Cart.json (ShopLab cart API). One method per endpoint.
// Pass a token for the logged-in calls; leave it out for the "without token" calls.
import type { Api, Reply } from '../fixtures';

export class CartApi {
  constructor(private api: Api, private token?: string) {}

  /** POST /api/cart/items { sku, quantity } → 201 whole cart | 400 | 404 | 401.
   *  `quantity` is `unknown` on purpose so tests can send wrong types (1.5, "2", null). */
  addItem(sku: string, quantity: unknown): Promise<Reply> {
    return this.api.call('POST', '/api/cart/items', { token: this.token, body: { sku, quantity } });
  }

  /** POST /api/cart/items with any body (for example, one with no quantity at all). */
  addItemBody(body: Record<string, unknown>): Promise<Reply> {
    return this.api.call('POST', '/api/cart/items', { token: this.token, body });
  }

  /** GET /api/cart → 200 cart | 401. `headers` lets a test send its own Authorization header. */
  get(headers?: Record<string, string>): Promise<Reply> {
    return this.api.call('GET', '/api/cart', { token: this.token, headers });
  }

  /** DELETE /api/cart → 204, empties the cart (used for cleanup). */
  empty(): Promise<Reply> {
    return this.api.call('DELETE', '/api/cart', { token: this.token });
  }
}
